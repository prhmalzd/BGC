import { mkdir, readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createServer } from "node:net";

const host = "127.0.0.1", port = 55432;
// Refuse a second server before opening the same on-disk files.
await new Promise((resolve, reject) => {
  const probe = createServer().once("error", reject);
  probe.listen(port, host, () => probe.close(resolve));
});
await mkdir(".local", { recursive: true });
const db = await PGlite.create(".local/bechinim", { extensions: { postgis } });
const dir = "apps/api/prisma/migrations";
await db.exec("CREATE TABLE IF NOT EXISTS local_migrations(name text PRIMARY KEY, digest text NOT NULL)");
for (const name of (await readdir(dir)).filter(n => /^\d+_/.test(n)).sort()) {
  const sql = (await readFile(dir + "/" + name + "/migration.sql", "utf8")).replaceAll("\r\n","\n");
  const digest = createHash("sha256").update(sql).digest("hex");
  const { rows } = await db.query("SELECT digest FROM local_migrations WHERE name=$1", [name]);
  if (rows.length) {
    if (rows[0].digest !== digest) throw new Error("Changed migration: " + name);
    continue;
  }
  await db.transaction(async tx => {
    await tx.exec(sql);
    await tx.query("INSERT INTO local_migrations VALUES ($1,$2)", [name,digest]);
  });
  console.log("Applied", name);
}
const server = new PGLiteSocketServer({ db, host, port, maxConnections: 4 });
await server.start();
console.log("Local PGlite + PostGIS ready on 127.0.0.1:55432");
async function close() {
  await server.stop();
  await db.close();
  process.exit(0);
}
process.once("SIGINT", close);
process.once("SIGTERM", close);
