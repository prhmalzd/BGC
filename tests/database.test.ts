import { test, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";

test("fresh PostGIS schema, repeatable seeds and party constraints", async () => {
  const db = await PGlite.create({ extensions: { postgis } });
  try {
    await db.exec(await readFile("apps/api/prisma/migrations/202612160001_base/migration.sql","utf8"));
    await db.exec(await readFile("apps/api/prisma/migrations/202612190001_discovery/migration.sql","utf8"));
    await db.exec(await readFile("apps/api/prisma/migrations/202612190002_table_details/migration.sql","utf8"));
    await db.exec(await readFile("apps/api/prisma/migrations/202612190003_auth/migration.sql","utf8"));
    await db.exec(await readFile("apps/api/prisma/migrations/202612190004_participation/migration.sql","utf8"));
    await db.exec(await readFile("apps/api/prisma/migrations/202612200001_game_shelves/migration.sql","utf8"));
    const seed = await readFile("infra/seed.sql","utf8");
    await db.exec(seed);
    await db.exec(seed);
    expect((await db.query("SELECT * FROM games")).rows).toHaveLength(3);
    await db.exec(await readFile("infra/games-seed.sql","utf8"));
    expect((await db.query('SELECT "minimumPlayers","maximumPlayers" FROM games WHERE "titleEn"=\'Catan\'')).rows).toEqual([{minimumPlayers:3,maximumPlayers:4}]);
    await expect(db.exec('UPDATE games SET "minimumPlayers"=5 WHERE "titleEn"=\'Catan\'')).rejects.toThrow(/valid_player_range/);
    const nearby = await db.query("SELECT name FROM cafes WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint(51.41,35.76),4326)::geography, 100)");
    expect(nearby.rows).toHaveLength(1);
    const seats = await db.query(`SELECT capacity - "externalGuests" - COUNT(*)::int AS free
      FROM gatherings g JOIN participations p ON p."gatheringId" = g.id
      WHERE p.status='CONFIRMED' GROUP BY g.id`);
    expect(seats.rows).toEqual([{free: 2}]);
    const discoverySeed = await readFile("infra/discovery-seed.sql","utf8");
    await db.exec(discoverySeed);
    await db.exec(discoverySeed);
    expect((await db.query("SELECT id FROM gatherings")).rows).toHaveLength(4);
    expect((await db.query("SELECT id FROM gatherings WHERE \"costKind\"='FREE'")).rows).toHaveLength(1);
    const detailsSeed = await readFile("infra/details-seed.sql","utf8");
    await db.exec(detailsSeed);
    await db.exec(detailsSeed);
    expect((await db.query("SELECT * FROM gathering_fees")).rows).toHaveLength(8);
    expect((await db.query("SELECT id FROM gatherings")).rows).toHaveLength(7);
    await expect(db.exec("UPDATE gathering_fees SET \"amountToman\"=0 WHERE kind='HOURLY'")).rejects.toThrow(/valid_fee_amount/);
    await expect(db.exec("UPDATE gatherings SET \"endsAt\"=\"startsAt\" WHERE \"startsAt\" IS NOT NULL")).rejects.toThrow(/valid_end_time/);
    await expect(db.exec("UPDATE gatherings SET \"costToman\"=0 WHERE \"costKind\"='FIXED'")).rejects.toThrow(/valid_discovery_cost/);
    await expect(db.exec("UPDATE gatherings SET capacity=1")).rejects.toThrow(/valid_party/);
    await expect(db.exec("INSERT INTO participations SELECT * FROM participations")).rejects.toThrow(/duplicate key/);
  } finally { await db.close(); }
}, 90000);
