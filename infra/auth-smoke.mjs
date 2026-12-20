import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import pg from "pg";
const origin = "http://127.0.0.1:5173";
const base = origin + "/api/v1/auth/";
const phone = "0999" + String(randomInt(1000000,10000000));
let cookie = "";
async function request(path, body, authenticated = true) {
  const headers = { Origin: origin };
  if (authenticated && cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(base + path, { method: body === undefined ? "GET" : "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
assert.equal((await (await request("session")).json()).session,null);
assert.equal((await request("profile",{nickname:"test",city:"تهران"})).status,401);
const challengeResponse=await request("start",{phone});
assert.ok(challengeResponse.ok, await challengeResponse.clone().text());
const challenge=await challengeResponse.json();
assert.match(challenge.devCode,/^\d{6}$/);
assert.equal((await request("start",{phone})).status,429);
const bad=challenge.devCode==="000000"?"111111":"000000";
assert.equal((await request("verify",{challengeId:challenge.challengeId,code:bad})).status,401);
const verified=await request("verify",{challengeId:challenge.challengeId,code:challenge.devCode});
assert.ok(verified.ok,await verified.clone().text());
const issued=verified.headers.get("set-cookie");
assert.match(issued,/HttpOnly/i);
cookie=issued.split(";")[0];
assert.equal((await verified.json()).profile,null);
assert.equal((await request("verify",{challengeId:challenge.challengeId,code:challenge.devCode})).status,401);
const profile=await request("profile",{nickname:"بازیکن آزمایشی",city:"تهران"});
assert.ok(profile.ok,await profile.clone().text());
const game=(await (await request("games?q=Root")).json())[0];
const flags={gameId:game.id,owns:false,wants:true,teaches:false,played:false,favorite:true};
assert.equal((await request("onboarding",{games:[flags,flags]})).status,400);
const done=await request("onboarding",{games:[flags]});
assert.ok(done.ok,await done.clone().text());
assert.equal((await done.json()).onboardingDone,true);
const session=(await (await request("session")).json()).session;
assert.equal(session.profile.nickname,"بازیکن آزمایشی");
assert.ok(!("phone" in session) && !("phone" in session.profile));
assert.ok((await request("logout",{})).ok);
assert.equal((await (await request("session")).json()).session,null);
const db = new pg.Client({connectionString:"postgresql://bechinim:local_only@127.0.0.1:55432/bechinim"});
await db.connect();
try {
  const { rows } = await db.query('SELECT owns,wants,teaches,played,favorite FROM user_games WHERE "userId"=$1 AND "gameId"=$2',[session.profile.id, game.id]);
  assert.deepEqual(rows,[{owns:false,wants:true,teaches:false,played:false,favorite:true}]);
} finally {
  await db.end();
}
console.log("Auth smoke passed: OTP, throttling, session, profile, onboarding, logout");
