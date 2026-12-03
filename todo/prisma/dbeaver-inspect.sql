-- Run this read-only check in DBeaver while connected to the local "postgres" database.
SELECT datname AS database_name,
       pg_get_userbyid(datdba) AS owner
FROM pg_database
WHERE datname = 'flowtasks';

SELECT rolname AS role_name,
       rolcanlogin AS can_login
FROM pg_roles
WHERE rolname = 'flowtasks_user';
