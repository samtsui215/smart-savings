// Dump the database at DIRECT_URL to ~/.savings-db/backups.
// Run with `npm run db:backup`. Needs a pg_dump at least as new as the server
// (Postgres 18): `brew install postgresql@18`, or set PG_DUMP to its path.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

if (!process.env.DIRECT_URL) throw new Error("DIRECT_URL is not set");
const url = new URL(process.env.DIRECT_URL);
const brewed = "/opt/homebrew/opt/postgresql@18/bin/pg_dump";
const pgDump = process.env.PG_DUMP ?? (existsSync(brewed) ? brewed : "pg_dump");

process.umask(0o077);
const dir = join(homedir(), ".savings-db", "backups");
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const file = join(dir, `savings-neon-${stamp}.dump`);

// Credentials go through the environment so they don't show up in `ps`.
const { status, error } = spawnSync(pgDump, ["-Fc", "-f", file], {
  stdio: "inherit",
  env: {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    PGSSLMODE: "require",
  },
});
if (error || status !== 0) {
  rmSync(file, { force: true });
  console.error("Backup failed.", error?.message ?? "");
  process.exit(1);
}
console.log(`Backup written to ${file}`);
