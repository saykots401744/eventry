-- Migration 0012: Storage buckets for image uploads

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('event-covers', 'event-covers', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
  ('org-logos',    'org-logos',    true, 2097152, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
  ('avatars',      'avatars',      true, 2097152, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read for all three buckets
CREATE POLICY "Public read event covers"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'event-covers');

CREATE POLICY "Auth users upload event covers"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'event-covers' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users update event covers"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'event-covers' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users delete event covers"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'event-covers' AND auth.role() = 'authenticated');

CREATE POLICY "Public read org logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'org-logos');

CREATE POLICY "Auth users upload org logos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'org-logos' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users update org logos"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'org-logos' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users delete org logos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'org-logos' AND auth.role() = 'authenticated');

CREATE POLICY "Public read avatars"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "Auth users upload avatars"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users update avatars"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "Auth users delete avatars"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');
