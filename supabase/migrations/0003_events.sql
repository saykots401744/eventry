-- Migration 0003: Events

CREATE TABLE public.events (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  slug                    TEXT UNIQUE NOT NULL,
  title                   TEXT NOT NULL,
  description             TEXT,
  short_description       TEXT,
  cover_image_url         TEXT,
  venue_name              TEXT,
  venue_address           TEXT,
  venue_city              TEXT,
  venue_state             TEXT,
  venue_country           TEXT DEFAULT 'US',
  venue_lat               NUMERIC(10,7),
  venue_lng               NUMERIC(10,7),
  venue_map_url           TEXT,
  is_virtual              BOOLEAN NOT NULL DEFAULT false,
  virtual_url             TEXT,
  virtual_platform        TEXT CHECK (virtual_platform IN ('zoom', 'meet', 'teams', 'custom')),
  starts_at               TIMESTAMPTZ NOT NULL,
  ends_at                 TIMESTAMPTZ NOT NULL,
  timezone                TEXT NOT NULL DEFAULT 'UTC',
  status                  TEXT NOT NULL DEFAULT 'draft'
                            CHECK (status IN ('draft', 'published', 'cancelled', 'completed', 'archived')),
  visibility              TEXT NOT NULL DEFAULT 'public'
                            CHECK (visibility IN ('public', 'unlisted', 'private')),
  capacity                INTEGER,
  registration_opens_at   TIMESTAMPTZ,
  registration_closes_at  TIMESTAMPTZ,
  waitlist_enabled        BOOLEAN NOT NULL DEFAULT true,
  refund_policy           TEXT,
  tags                    TEXT[],
  seo_title               TEXT,
  seo_description         TEXT,
  is_featured             BOOLEAN DEFAULT false,
  created_by              UUID NOT NULL REFERENCES profiles(id),
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),
  deleted_at              TIMESTAMPTZ,
  CONSTRAINT ends_after_starts CHECK (ends_at > starts_at)
);

CREATE INDEX idx_events_org           ON events(organization_id);
CREATE INDEX idx_events_status_starts ON events(status, starts_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_events_slug          ON events(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_events_tags          ON events USING GIN(tags);
CREATE INDEX idx_events_location      ON events(venue_city, venue_country) WHERE is_virtual = false AND deleted_at IS NULL;
CREATE INDEX idx_events_featured      ON events(is_featured, starts_at) WHERE status = 'published' AND deleted_at IS NULL;

CREATE TRIGGER events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS: Events
-- ============================================================

-- Public: anyone can read published, non-deleted, public events
CREATE POLICY "events_select_public" ON events FOR SELECT
  USING (
    status = 'published'
    AND deleted_at IS NULL
    AND visibility = 'public'
  );

-- Unlisted: accessible by direct slug (same as public — visibility checked in app)
CREATE POLICY "events_select_unlisted" ON events FOR SELECT
  USING (
    status = 'published'
    AND deleted_at IS NULL
    AND visibility = 'unlisted'
  );

-- Org members see all their own events including drafts
CREATE POLICY "events_select_org" ON events FOR SELECT
  USING (is_org_member(organization_id));

-- Super admin sees all
CREATE POLICY "events_select_admin" ON events FOR SELECT
  USING (is_super_admin());

-- Org owner/admin/member can create events
CREATE POLICY "events_insert_org" ON events FOR INSERT
  WITH CHECK (get_user_org_role(organization_id) IN ('owner', 'admin', 'member'));

-- Org members can update their events
CREATE POLICY "events_update_org" ON events FOR UPDATE
  USING (can_manage_event(id));

-- Soft delete only (set deleted_at), by owner/admin
CREATE POLICY "events_delete_org" ON events FOR DELETE
  USING (get_user_org_role(organization_id) IN ('owner', 'admin'));
