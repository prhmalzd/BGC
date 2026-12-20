import assert from "node:assert/strict";
const base = "http://127.0.0.1:5173";
const page = await fetch(base);
assert.ok(page.ok);
assert.match(await page.text(), /dir="rtl"/);
// Check Vite's actual transforms as well as the HTML shell.
for (const path of ["/src/main.tsx", "/src/style.css"]) {
  const asset = await fetch(base + path);
  assert.ok(asset.ok, `Development asset failed: ${path} (${asset.status})`);
}
const response = await fetch(base+"/api/v1/health");
assert.ok(response.ok, await response.clone().text());
const data = await response.json();
assert.equal(data.status,"ok");
assert.ok(data.games >= 3 && data.gatherings >= 1 && data.postgis);
console.log("Web → API → seeded database OK",data);

async function list(params = "") {
  const result = await fetch(base + "/api/v1/tables?" + params);
  assert.ok(result.ok, await result.clone().text());
  return (await result.json()).tables;
}
const all = await list();
assert.ok(all.length >= 4);
const free = await list("price=free");
assert.ok(free.length && free.every(table => table.costKind === "FREE"));
const paid = await list("price=paid");
assert.ok(paid.some(table => table.costKind === "ORDER_REQUIRED"));
assert.ok(paid.every(table => ["FIXED","ORDER_REQUIRED"].includes(table.costKind)));
const latin = await list("q=Azul");
const persian = await list(new URLSearchParams({ q: "آزول", area: "پونک" }));
assert.deepEqual(latin.map(table => table.id), persian.map(table => table.id));
assert.ok(latin.some(table => table.availableSeats === 3));
assert.ok((await list("date=undated")).every(table => table.startsAt === null));
assert.ok((await list("date=today")).every(table => table.startsAt !== null));
assert.ok(all.every(table => !("hostId" in table) && !("seats" in table)));
async function detail(id) {
  const result = await fetch(base + "/api/v1/tables/" + id);
  assert.ok(result.ok, await result.clone().text());
  return result.json();
}
const azul = await detail(latin[0].id);
assert.equal(azul.id, latin[0].id);
assert.equal(azul.joiningRule,"INSTANT");
assert.equal(azul.occupiedSeats,1);
assert.equal(azul.fees.find(fee => fee.source === "VENUE").amountToman,75000);
assert.ok(azul.description && azul.endsAt);
assert.equal(azul.booking,"UNRESERVED");
const full = await detail("00000000-0000-4000-8000-000000000035");
assert.equal(full.availableSeats,0);
assert.equal(full.occupiedSeats,2);
assert.equal(full.costKind,"MULTIPLE");
assert.ok(full.fees.some(fee => fee.kind === "HOURLY"));
const cancelled = await detail("00000000-0000-4000-8000-000000000036");
assert.equal(cancelled.plan,"CANCELLED");
assert.ok(all.every(table => ![full.id,cancelled.id,"00000000-0000-4000-8000-000000000037"].includes(table.id)));
const restricted = await fetch(base + "/api/v1/tables/00000000-0000-4000-8000-000000000037");
assert.equal(restricted.status,404);
assert.ok(!("hostId" in azul) && !("seats" in azul));
console.log("Discovery search, filters, seat counts and details OK");
