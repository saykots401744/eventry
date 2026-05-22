-- Seed data for local development
-- Run after migrations are applied: supabase db reset

-- Note: In local dev, Supabase Auth creates users with specific UUIDs.
-- Replace these UUIDs with real ones from your auth.users table after seeding.

-- Create a test organizer profile (assumes auth user already exists)
-- INSERT INTO profiles (id, email, full_name, role)
-- VALUES ('00000000-0000-0000-0000-000000000001', 'organizer@example.com', 'Test Organizer', 'organizer');

-- Create a test org via RPC (run as the organizer user)
-- SELECT create_organization('TechConf Inc.', 'techconf-inc', 'Premier tech conference organizer');

-- Insert a sample published event (after org is created)
-- INSERT INTO events (
--   organization_id, slug, title, short_description,
--   starts_at, ends_at, timezone, status, visibility,
--   venue_name, venue_city, venue_state, created_by
-- )
-- VALUES (
--   (SELECT id FROM organizations WHERE slug = 'techconf-inc'),
--   'techconf-summer-2026',
--   'TechConf Summer 2026',
--   'The premier summer tech conference for developers and designers',
--   '2026-08-15 09:00:00+00',
--   '2026-08-17 18:00:00+00',
--   'America/New_York',
--   'published',
--   'public',
--   'Javits Center',
--   'New York',
--   'NY',
--   (SELECT id FROM profiles WHERE email = 'organizer@example.com')
-- );

-- To use seed data:
-- 1. supabase start
-- 2. supabase db reset (runs all migrations + this seed file)
-- 3. Sign up via the app UI to create a user
-- 4. Uncomment and run the INSERT statements above with real UUIDs

SELECT 'Seed file ready — sign up via the app to create your first user' AS message;
