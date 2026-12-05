# campus-gig-board

## Neon development database

The Express backend can load a separate Neon development connection from
`server/.env.neon-development`. It overrides `DATABASE_URL` from other local
environment sources for the backend only. Keep the existing `.env` files as
they are; do not put database credentials in the frontend or commit them.

Copy `server/neon-development.env.example` to
`server/.env.neon-development` and replace its placeholder with the pooled
connection string for the Neon **development** branch. The example uses a
pooled host and Prisma connection timeout. The development env file is ignored
by Git.

For a partner, provide a dedicated least-privilege development credential
through an approved password manager or secret manager, never in source
control, chat, or frontend `NEXT_PUBLIC_` variables. Do not share production or
owner credentials. If Neon project membership would expose the production
branch, use a separate development project for partner access instead.

The checked-in initial migration has been applied to the Neon development
branch; no seed data was added. Future migrations and seeds are not run
automatically. Before importing a local database, create/choose a separate
empty development database and confirm the target. Export with `pg_dump` and
restore with `pg_restore` without `--clean` or `--if-exists`; restoring into a
non-empty database can fail on existing tables or duplicate keys. Keep the
original local database and dump unchanged until the restore is verified.

Example backup and restore commands (replace environment variable names with
the connection strings for your local database and chosen Neon development
target):

```powershell
pg_dump --format=custom --no-owner --no-acl --dbname="$env:LOCAL_DATABASE_URL" --file="campus-gig-board.dump"
pg_restore --no-owner --no-acl --dbname="$env:NEON_DEVELOPMENT_URL" "campus-gig-board.dump"
```

These import commands are examples only; they are not run by the app. Do not
point a full restore at a database that already contains the application
schema. If restoring into the migrated development branch, use a reviewed
data-only dump instead and confirm the local and Neon schemas match first.
