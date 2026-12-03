# FlowTasks

FlowTasks is a local-first Kanban board built with Next.js App Router, TypeScript, PostgreSQL, Prisma, Tailwind CSS, and dnd-kit.

## Local setup

1. Install Node.js 22.12 or newer and PostgreSQL. Create a dedicated database named `flowtasks` and a non-superuser application role.
2. Set `DATABASE_URL` in `.env` to the local PostgreSQL connection string. See [DBeaver-Setup.md](DBeaver-Setup.md) for the existing local PostgreSQL setup and DBeaver steps. Do not commit `.env`.
3. Run `npm install` and `npm run db:generate`.
4. Apply the checked-in, non-destructive initial migration with `npm run db:deploy`.
5. Start the app with `npm run dev` and open `http://localhost:3000`.

## Deploy with Docker Compose / Portainer

The stack in `docker-compose.yml` runs the Next.js app and PostgreSQL together. PostgreSQL data is stored in the named `flowtasks-postgres-data` volume. The `migrate` service waits for PostgreSQL to become healthy and runs `prisma migrate deploy` before the app starts. The migration does not reset or delete existing rows.

In Portainer, create a Stack from this repository and set the Compose path to `todo/docker-compose.yml`. Add these stack environment variables in Portainer:

- `POSTGRES_PASSWORD`: a strong, unique database password
- `DATABASE_URL`: `postgresql://flowtasks_user:<URL-encoded-password>@db:5432/flowtasks?schema=public`

The database host in the container network must be `db`, not `localhost`. If the password contains URL-reserved characters, percent-encode it in `DATABASE_URL`; use the original unencoded password for `POSTGRES_PASSWORD`. Keep these values in Portainer's environment settings and do not commit them.

For local Docker Compose, copy `.env.docker.example` to `.env.docker`, set the same two password values, then run `docker compose --env-file .env.docker -f docker-compose.yml up -d --build`. The app is available on host port `3001` (forwarded to container port `3000`). Do not run `docker compose down -v` unless you explicitly intend to remove the PostgreSQL data volume.

For local schema development, use `npm run db:migrate -- --name describe_change`. Never use `prisma migrate reset` on a database containing data. The initial schema uses `ON DELETE RESTRICT` for boards, so a board with tasks cannot be deleted accidentally.

## Data migration

On first load, FlowTasks imports the old `tasks` LocalStorage list into an empty default board once. Completed entries map to Done; all other entries map to To Do. The original LocalStorage data is left intact. PostgreSQL becomes the source of truth after import.

## Scripts

- `npm run dev` — local development server
- `npm run build` / `npm run start` — production build and server
- `npm run lint` / `npm run typecheck` — static checks
- `npm run db:generate` — generate the Prisma client
- `npm run db:deploy` — apply checked-in migrations without resetting data
- `npm run db:migrate` — create and apply a development migration
- `npm run db:seed` — add clearly labeled demo tasks only when the board has none
