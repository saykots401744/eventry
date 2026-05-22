-- Migration 0009: Attendee engagement — Q&A, polls, announcements

-- Q&A questions
CREATE TABLE public.questions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  session_id    UUID REFERENCES sessions(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES profiles(id),
  content       TEXT NOT NULL CHECK (char_length(content) <= 500),
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'answered', 'rejected')),
  upvote_count  INTEGER NOT NULL DEFAULT 0,
  answered_at   TIMESTAMPTZ,
  is_anonymous  BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_questions_event   ON questions(event_id, status);
CREATE INDEX idx_questions_session ON questions(session_id);
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "questions_select" ON questions FOR SELECT
  USING (
    status IN ('approved', 'answered')
    OR user_id = auth.uid()
    OR can_manage_event(event_id)
  );

CREATE POLICY "questions_insert" ON questions FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM tickets WHERE event_id = questions.event_id AND user_id = auth.uid() AND status = 'active')
  );

CREATE POLICY "questions_update_org" ON questions FOR UPDATE
  USING (can_manage_event(event_id));

-- Question votes (upvotes)
CREATE TABLE public.question_votes (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  PRIMARY KEY(question_id, user_id)
);

ALTER TABLE question_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "votes_select" ON question_votes FOR SELECT USING (true);
CREATE POLICY "votes_insert" ON question_votes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "votes_delete" ON question_votes FOR DELETE USING (user_id = auth.uid());

-- Auto-increment upvote_count on vote
CREATE OR REPLACE FUNCTION public.handle_question_vote()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE questions SET upvote_count = upvote_count + 1 WHERE id = NEW.question_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE questions SET upvote_count = GREATEST(0, upvote_count - 1) WHERE id = OLD.question_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER question_vote_count
  AFTER INSERT OR DELETE ON question_votes
  FOR EACH ROW EXECUTE FUNCTION handle_question_vote();

-- Polls
CREATE TABLE public.polls (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  session_id    UUID REFERENCES sessions(id) ON DELETE CASCADE,
  created_by    UUID NOT NULL REFERENCES profiles(id),
  question      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'active', 'closed')),
  ends_at       TIMESTAMPTZ,
  show_results  BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_polls_event ON polls(event_id, status);
ALTER TABLE polls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "polls_select_public" ON polls FOR SELECT
  USING (status IN ('active', 'closed') OR can_manage_event(event_id));

CREATE POLICY "polls_manage_org" ON polls FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "polls_update_org" ON polls FOR UPDATE
  USING (can_manage_event(event_id));

-- Poll options
CREATE TABLE public.poll_options (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id     UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE poll_options ENABLE ROW LEVEL SECURITY;

CREATE POLICY "poll_options_select" ON poll_options FOR SELECT USING (true);
CREATE POLICY "poll_options_manage" ON poll_options FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM polls WHERE id = poll_id AND can_manage_event(event_id)));

-- Poll responses (one per user per poll)
CREATE TABLE public.poll_responses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id         UUID NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  poll_option_id  UUID NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES profiles(id),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(poll_id, user_id)
);

CREATE INDEX idx_poll_responses_poll ON poll_responses(poll_id);
ALTER TABLE poll_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "poll_responses_select_own" ON poll_responses FOR SELECT
  USING (user_id = auth.uid() OR can_manage_event((SELECT event_id FROM polls WHERE id = poll_id)));

CREATE POLICY "poll_responses_insert" ON poll_responses FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM polls WHERE id = poll_id AND status = 'active')
  );

-- Announcements (organizer → attendees)
CREATE TABLE public.announcements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_by  UUID NOT NULL REFERENCES profiles(id),
  title       TEXT NOT NULL,
  content     TEXT NOT NULL,
  type        TEXT NOT NULL DEFAULT 'info'
                CHECK (type IN ('info', 'warning', 'urgent')),
  send_push   BOOLEAN NOT NULL DEFAULT false,
  sent_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_announcements_event ON announcements(event_id, created_at DESC);
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "announcements_select" ON announcements FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM tickets WHERE event_id = announcements.event_id AND user_id = auth.uid() AND status IN ('active', 'checked_in'))
    OR can_manage_event(event_id)
  );

CREATE POLICY "announcements_insert_org" ON announcements FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "announcements_update_org" ON announcements FOR UPDATE
  USING (can_manage_event(event_id));
