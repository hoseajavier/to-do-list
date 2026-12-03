# FlowTasks

FlowTasks is a local-first Kanban board built with Next.js App Router, TypeScript, PostgreSQL, Prisma, Tailwind CSS, and dnd-kit.

## Local setup

1. Install Node.js 22.12 or newer and PostgreSQL. Create a dedicated database named `flowtasks` and a non-superuser application role.
2. Set `DATABASE_URL` in `.env` to the local PostgreSQL connection string. See [DBeaver-Setup.md](DBeaver-Setup.md) for the existing local PostgreSQL setup and DBeaver steps. Do not commit `.env`.
3. Run `npm install` and `npm run db:generate`.
4. Apply the checked-in, non-destructive initial migration with `npm run db:deploy`.
5. Start the app with `npm run dev` and open `http://localhost:3000`.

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
