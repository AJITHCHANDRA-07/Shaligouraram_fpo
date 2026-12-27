# Active Context

- **Status**: All 5 phases implemented and verified (`tsc` + `vite build` passed).
- **Dev Server**: Running on dynamic OS-assigned port via `vite --port 0 --host 127.0.0.1`.
- **Next for User**: Configure `.env` from `.env.example`, run the 4 SQL files in `supabase/` in order (`schema.sql` -> `rls.sql` -> `functions.sql` -> `seed.sql`), and enable Test Phone Numbers in Supabase Auth.
