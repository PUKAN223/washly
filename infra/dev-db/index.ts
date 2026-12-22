// Dev-only PostgreSQL (real server binaries via npm, no install/Docker). Data persists in ./data.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const dir = new URL("./data", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "washly", password: "washly", port: 5432, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!existsSync(dir + "/PG_VERSION")) await pg.initialise();
await pg.start();
try { await pg.createDatabase("washly"); } catch { /* exists */ }
console.log("[db] postgres://washly:washly@localhost:5432/washly");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
