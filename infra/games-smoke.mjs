import assert from "node:assert/strict";
import { randomInt } from "node:crypto";

const origin = "http://127.0.0.1:5173";
let cookie;
function request(path, body, authenticated = true) {
  const headers = { Origin: origin };
  if (authenticated && cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(origin + "/api/v1/" + path, {
    headers,
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function json(path, body) {
  const response = await request(path, body);
  assert.ok(response.ok, await response.clone().text());
  return response.json();
}

const search = value => json("games?" + new URLSearchParams({ q: value }));
const [root] = await search("Root");
assert.ok(root);
assert.deepEqual(await search("روت"), [root]);
assert.deepEqual(await search("no-such-title"), []);
const game = "games/" + root.id;
const detail = await json(game);
assert.equal(detail.minimumPlayers, 2);
assert.ok(detail.tables.length > 0);
assert.ok(detail.tables.every(table => table.games.some(item => item.id === root.id)));
assert.ok(detail.interestCount === null || detail.interestCount >= 5);
assert.equal((await request("games/shelf")).status, 401);
assert.equal((await request(game + "/personal")).status, 401);
const { challengeId, devCode } = await json("auth/start", { phone: "0999" + randomInt(1000000, 10000000) });
const verified = await request("auth/verify", { challengeId, code: devCode });
assert.ok(verified.ok, await verified.clone().text());
cookie = verified.headers.get("set-cookie").split(";")[0];
try {
  await json("auth/profile", { nickname: "آزمایش قفسه", city: "تهران" });
  await json("auth/onboarding", { games: [] });
  assert.deepEqual(await json("games/shelf"), []);
  const flags = { gameId: root.id, owns: true, wants: true, teaches: false, played: false, favorite: true };
  assert.equal((await json(game + "/relationships", flags)).alertsEnabled, false);
  assert.equal((await json("games/shelf?filter=owns")).length, 1);
  await json(game + "/relationships", { ...flags, owns: false });
  assert.deepEqual(await json("games/shelf?filter=owns"), []);
  assert.equal((await json("games/shelf?filter=favorite"))[0].relationships.wants, true);
  await json(game + "/alerts", { enabled: true });
  await json(game + "/relationships", { ...flags, owns: false, wants: false, favorite: false });
  assert.deepEqual(await json("games/shelf"), []);
  assert.equal((await json(game + "/personal")).alertsEnabled, true);
  assert.equal((await request(game + "/personal", undefined, false)).status, 401);
  assert.equal((await json(game + "/alerts", { enabled: false })).alertsEnabled, false);
} finally {
  await json("auth/logout", {});
}
console.log("Games smoke passed: bilingual search, exact tables, private shelf, independent flags and alerts");
