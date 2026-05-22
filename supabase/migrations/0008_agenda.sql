-- Migration 0008: Agenda — tracks, sessions, speakers

CREATE TABLE public.tracks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL DEFAULT '#3B82F6',
  location    TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_tracks_event ON tracks(event_id);
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tracks_select_public" ON tracks FOR SELECT
  USING (EXISTS (SELECT 1 FROM events WHERE id = event_id AND status = 'published' AND deleted_at IS NULL));

CREATE POLICY "tracks_select_org" ON tracks FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "tracks_manage_org" ON tracks FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "tracks_update_org" ON tracks FOR UPDATE
  USING (can_manage_event(event_id));

CREATE POLICY "tracks_delete_org" ON tracks FOR DELETE
  USING (can_manage_event(event_id));

-- Speakers
CREATE TABLE public.speakers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  profile_id      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  name            TEXT NOT NULL,
  title           TEXT,
  company         TEXT,
  bio             TEXT,
  avatar_url      TEXT,
  linkedin_url    TEXT,
  twitter_url     TEXT,
  website_url     TEXT,
  is_featured     BOOLEAN NOT NULL DEFAULT false,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_speakers_event ON speakers(event_id);
CREATE TRIGGER speakers_updated_at BEFORE UPDATE ON speakers FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
ALTER TABLE speakers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "speakers_select_public" ON speakers FOR SELECT
  USING (EXISTS (SELECT 1 FROM events WHERE id = event_id AND status = 'published' AND deleted_at IS NULL));

CREATE POLICY "speakers_select_org" ON speakers FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "speakers_insert_org" ON speakers FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "speakers_update_org" ON speakers FOR UPDATE
  USING (can_manage_event(event_id));

CREATE POLICY "speakers_delete_org" ON speakers FOR DELETE
  USING (can_manage_event(event_id));

-- Sessions
CREATE TABLE public.sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  track_id        UUID REFERENCES tracks(id) ON DELETE SET NULL,
  title           TEXT NOT NULL,
  description     TEXT,
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL,
  location        TEXT,
  session_type    TEXT NOT NULL DEFAULT 'talk'
                    CHECK (session_type IN ('talk', 'workshop', 'panel', 'break', 'networking', 'keynote')),
  virtual_url     TEXT,
  recording_url   TEXT,
  capacity        INTEGER,
  is_published    BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT session_ends_after_starts CHECK (ends_at > starts_at)
);

CREATE INDEX idx_sessions_event ON sessions(event_id);
CREATE INDEX idx_sessions_track ON sessions(track_id);
CREATE INDEX idx_sessions_time  ON sessions(event_id, starts_at, ends_at);
CREATE TRIGGER sessions_updated_at BEFORE UPDATE ON sessions FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sessions_select_public" ON sessions FOR SELECT
  USING (
    is_published = true
    AND EXISTS (SELECT 1 FROM events WHERE id = event_id AND status = 'published' AND deleted_at IS NULL)
  );

CREATE POLICY "sessions_select_org" ON sessions FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "sessions_insert_org" ON sessions FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "sessions_update_org" ON sessions FOR UPDATE
  USING (can_manage_event(event_id));

CREATE POLICY "sessions_delete_org" ON sessions FOR DELETE
  USING (can_manage_event(event_id));

-- Session speakers (many-to-many)
CREATE TABLE public.session_speakers (
  session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  speaker_id  UUID NOT NULL REFERENCES speakers(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'speaker'
                CHECK (role IN ('speaker', 'moderator', 'panelist')),
  PRIMARY KEY(session_id, speaker_id)
);

ALTER TABLE session_speakers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "session_speakers_select" ON session_speakers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      JOIN events e ON e.id = s.event_id
      WHERE s.id = session_id AND (e.status = 'published' OR can_manage_event(s.event_id))
    )
  );

CREATE POLICY "session_speakers_manage" ON session_speakers FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM sessions WHERE id = session_id AND can_manage_event(event_id))
  );

CREATE POLICY "session_speakers_delete" ON session_speakers FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM sessions WHERE id = session_id AND can_manage_event(event_id))
  );
