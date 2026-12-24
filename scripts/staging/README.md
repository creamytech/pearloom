# The local stack

A stand-in for Supabase, so Pearloom runs on a laptop or in CI with nothing but
Postgres 16. No Docker and no accounts.

| Piece | What it does |
|---|---|
| `migrate.mjs` | Builds the database from `supabase/migrations` alone. If it needs a patch by hand, a migration is missing. |
| `pearlrest.mjs` | Answers on `:54321` the way Supabase's REST and storage do, for the parts Pearloom uses. |

```sh
PGPASSWORD=pearloom npm run db:migrate
PGPASSWORD=pearloom npm run staging:rest &
```

Then run the app with the first group of `.env.example`. It does not imitate
row-level security, because Pearloom only talks to the database from the server.
