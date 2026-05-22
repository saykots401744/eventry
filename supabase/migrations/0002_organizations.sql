-- Migration 0002: Organizations and membership

CREATE TABLE public.organizations (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                    TEXT UNIQUE NOT NULL,
  name                    TEXT NOT NULL,
  description             TEXT,
  logo_url                TEXT,
  website_url             TEXT,
  stripe_account_id       TEXT UNIQUE,
  stripe_account_status   TEXT DEFAULT 'pending'
                            CHECK (stripe_account_status IN ('pending', 'active', 'restricted', 'rejected')),
  stripe_charges_enabled  BOOLEAN DEFAULT false,
  stripe_payouts_enabled  BOOLEAN DEFAULT false,
  platform_fee_percent    NUMERIC(5,2) DEFAULT 5.00,
  email                   TEXT,
  phone                   TEXT,
  timezone                TEXT DEFAULT 'UTC',
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),
  deleted_at              TIMESTAMPTZ
);

CREATE INDEX idx_organizations_slug ON organizations(slug) WHERE deleted_at IS NULL;

CREATE TRIGGER organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Organization members (owner/admin/member/staff)
CREATE TABLE public.organization_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'member'
                    CHECK (role IN ('owner', 'admin', 'member', 'staff')),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(organization_id, user_id)
);

CREATE INDEX idx_org_members_user ON organization_members(user_id);
CREATE INDEX idx_org_members_org  ON organization_members(organization_id);

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS: Organizations
-- ============================================================

-- Anyone can read basic org info for public events
CREATE POLICY "orgs_select_public" ON organizations FOR SELECT
  USING (deleted_at IS NULL);

-- Only org members can see the full org details (same policy, but org members see all)
CREATE POLICY "orgs_select_member" ON organizations FOR SELECT
  USING (is_org_member(id));

-- Any authenticated user can create an org
CREATE POLICY "orgs_insert_auth" ON organizations FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Only owner/admin can update org
CREATE POLICY "orgs_update_admin" ON organizations FOR UPDATE
  USING (get_user_org_role(id) IN ('owner', 'admin'));

-- Soft delete only by owner
CREATE POLICY "orgs_delete_owner" ON organizations FOR DELETE
  USING (get_user_org_role(id) = 'owner');

-- ============================================================
-- RLS: Organization Members
-- ============================================================

CREATE POLICY "org_members_select" ON organization_members FOR SELECT
  USING (user_id = auth.uid() OR is_org_member(organization_id) OR is_super_admin());

-- Only owners/admins can add members
CREATE POLICY "org_members_insert" ON organization_members FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL AND (
      -- Owner/admin can add members
      get_user_org_role(organization_id) IN ('owner', 'admin')
      -- OR the user is adding themselves as the first owner (new org creation)
      OR NOT EXISTS (SELECT 1 FROM organization_members WHERE organization_id = organization_members.organization_id)
    )
  );

CREATE POLICY "org_members_delete" ON organization_members FOR DELETE
  USING (get_user_org_role(organization_id) IN ('owner', 'admin') OR user_id = auth.uid());

-- ============================================================
-- Function: create org + owner membership atomically
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_organization(
  p_name TEXT,
  p_slug TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_org_id UUID;
BEGIN
  INSERT INTO public.organizations (name, slug, description)
  VALUES (p_name, p_slug, p_description)
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_org_id, auth.uid(), 'owner');

  -- Upgrade profile role to organizer
  UPDATE public.profiles SET role = 'organizer' WHERE id = auth.uid();

  RETURN v_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
