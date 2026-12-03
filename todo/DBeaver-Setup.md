# Local PostgreSQL and DBeaver setup

PostgreSQL is installed and the local server is accepting connections on `localhost:5432`. DBeaver is installed and already has a local `postgres` connection profile. The profile is open, so this guide uses DBeaver's UI and does not edit its workspace files.

## 1. Check the existing database and role

In DBeaver, connect to the existing local `postgres` connection, open an SQL Editor, and run [`prisma/dbeaver-inspect.sql`](prisma/dbeaver-inspect.sql). This only reads database and role names/ownership.

Do not recreate or change an existing database or role. If `flowtasks` or `flowtasks_user` already exists, use the existing database and its current password. Ask for help if its owner or purpose is unclear.

## 2. Create only missing resources

If the role query returns no rows, run this statement as the PostgreSQL administrator:

```sql
CREATE ROLE flowtasks_user WITH LOGIN;
```

Then set a strong local password in DBeaver: **Databases → Roles → flowtasks_user → Edit Role → Definition → Password**, then save.

If the database query returns no rows, run this as a separate statement while connected to `postgres` (not inside a transaction):

```sql
CREATE DATABASE flowtasks OWNER flowtasks_user;
```

These commands create missing resources only. They do not drop or reset anything.

## 3. Set the app connection string

Edit `todo/.env` and replace `CHANGE_ME` with the password you set for `flowtasks_user`:

```env
DATABASE_URL="postgresql://flowtasks_user:CHANGE_ME@localhost:5432/flowtasks?schema=public"
```

If your password includes URL-reserved characters, percent-encode them in the URL. Keep `.env` local; Git ignores it.

## 4. Add a DBeaver connection for the app

In DBeaver, choose **Database → New Database Connection → PostgreSQL**, then enter:

| Field | Value |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Database | `flowtasks` |
| Username | `flowtasks_user` |
| Password | The local password set in step 2 |

Choose **Test Connection**, then **Finish**. DBeaver stores the connection profile; Prisma remains the application's ORM.

After these steps, from `todo/`, run `npm run db:generate` and `npm run db:deploy`. `db:deploy` applies the checked-in migration and does not reset the database.
