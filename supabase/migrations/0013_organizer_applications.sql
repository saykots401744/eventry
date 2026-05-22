-- Migration 0013: Organizer application & approval gate

CREATE TABLE public.organizer_applications (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  org_name         TEXT NOT NULL,
  org_description  TEXT,
  why_organize     TEXT,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  reviewed_by      UUID REFERENCES profiles(id),
  reviewed_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_organizer_apps_user   ON organizer_applications(user_id);
CREATE INDEX idx_organizer_apps_status ON organizer_applications(status);

ALTER TABLE organizer_applications ENABLE ROW LEVEL SECURITY;

-- Users can see their own applications; super_admin can see all
CREATE POLICY "own_application_select" ON organizer_applications
  FOR SELECT USING (user_id = auth.uid() OR is_super_admin());

-- Users can submit their own application
CREATE POLICY "own_application_insert" ON organizer_applications
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Users can delete their own rejected applications (to re-apply)
CREATE POLICY "own_application_delete" ON organizer_applications
  FOR DELETE USING (user_id = auth.uid() AND status = 'rejected');
