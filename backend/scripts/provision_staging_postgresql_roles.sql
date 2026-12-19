-- Qubira staging-only least-privilege role provisioning template.
-- Run only against a disposable or approved staging PostgreSQL database.
-- Pass database_name and owner_role using psql variables. The script does not
-- set credential values or connect to Neon. Secrets must be assigned by the database
-- administrator outside this file.

\set ON_ERROR_STOP on

-- Replace these role names only when the approved staging change record says to.
CREATE ROLE qubira_staging_preflight NOLOGIN;
CREATE ROLE qubira_staging_migration NOLOGIN;
CREATE ROLE qubira_staging_runtime NOLOGIN;

REVOKE ALL ON DATABASE :"database_name" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"database_name" TO qubira_staging_preflight;
GRANT CONNECT ON DATABASE :"database_name" TO qubira_staging_migration;
GRANT CONNECT ON DATABASE :"database_name" TO qubira_staging_runtime;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO qubira_staging_preflight;
GRANT USAGE, CREATE ON SCHEMA public TO qubira_staging_migration;
GRANT USAGE ON SCHEMA public TO qubira_staging_runtime;

-- Preflight: schema metadata and data counts only.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO qubira_staging_preflight;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO qubira_staging_preflight;

-- Migration: no unnecessary database-administrator privileges. PostgreSQL
-- object ownership or membership in the existing owner role is required for
-- ALTER TABLE and migration operations. The approved staging owner is passed
-- explicitly and is not a superuser grant.
GRANT :"owner_role" TO qubira_staging_migration;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO qubira_staging_migration;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO qubira_staging_migration;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_role" IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO qubira_staging_migration;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_role" IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO qubira_staging_migration;

-- Application runtime: row data operations only; no schema DDL.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  TO qubira_staging_runtime;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public
  TO qubira_staging_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO qubira_staging_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_role" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO qubira_staging_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_role" IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO qubira_staging_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner_role" IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO qubira_staging_runtime;
