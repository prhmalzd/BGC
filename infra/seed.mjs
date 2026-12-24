import { readFile } from "node:fs/promises";
import pg from "pg";

// Only target the dedicated loopback development database.
const db = new pg.Client({connectionString:"postgresql://bechinim:local_only@127.0.0.1:55432/bechinim"});
await db.connect();
try {
  await db.query("BEGIN");
  await db.query(await readFile("infra/seed.sql", "utf8"));
  await db.query(await readFile("infra/discovery-seed.sql", "utf8"));
  await db.query(await readFile("infra/details-seed.sql", "utf8"));
  await db.query(await readFile("infra/games-seed.sql", "utf8"));
  await db.query(await readFile("infra/cafes-seed.sql", "utf8"));
  await db.query("COMMIT");
  console.log("Development fixtures present");
} finally {
  await db.end();
}
