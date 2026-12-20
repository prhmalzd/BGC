import assert from "node:assert/strict";
import { randomInt,randomUUID } from "node:crypto";
const origin="http://127.0.0.1:5173";
const api=origin+"/api/v1/";
async function request(path,body,cookie) {
  const headers={Origin:origin};
  if(cookie) headers.Cookie=cookie;
  if(body!==undefined)headers["Content-Type"]="application/json";
  return fetch(api+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body)});
}
async function json(response){assert.ok(response.ok,await response.clone().text());return response.json();}
async function player(nickname){
  const challenge=await json(await request("auth/start",{phone:"0999"+String(randomInt(1000000,10000000))}));
  const verified=await request("auth/verify",{challengeId:challenge.challengeId,code:challenge.devCode});
  assert.ok(verified.ok,await verified.clone().text());
  const cookie=verified.headers.get("set-cookie").split(";")[0];
  const profile=await json(await request("auth/profile",{nickname,city:"تهران"},cookie));
  await json(await request("auth/onboarding",{games:[]},cookie));
  return {id:profile.profile.id,cookie};
}
const host=await player("میزدار نمونه مرحله پنج");
const a=await player("بازیکن نمونه الف");
const b=await player("بازیکن نمونه ب");
const root=(await json(await request("auth/games?q=Root")))[0];
const fees=[{source:"ORGANIZER",kind:"FREE",amountToman:null,note:null},{source:"VENUE",kind:"UNKNOWN",amountToman:null,note:null}];
const draft={city:"تهران",area:"ونک",cafeId:null,startsAt:new Date(Date.now()+86400000).toISOString(),endsAt:null,gameIds:[root.id],capacity:4,existingPlayers:3,description:"آزمایش گردش کار",teaching:true,experience:"ANY",groupPreference:"ANY",minimumAge:null,maximumAge:null,joiningRule:"APPROVAL",booking:"UNRESERVED",fees};
const created=[];
const post=(id,action,body,person)=>request("participation/"+id+"/"+action,body,person.cookie);
const detail=async id=>json(await request("tables/"+id));
const member=async(id,person)=>json(await request("participation/"+id+"/member",undefined,person.cookie));
async function create(data){
  const key=randomUUID();
  const result=await json(await request("participation/create",{key,draft:data},host.cookie));
  created.push(result.id);
  assert.equal((await json(await request("participation/create",{key,draft:data},host.cookie))).id,result.id);
  return result.id;
}
try{
  assert.equal((await request("participation/create",{key:randomUUID(),draft},undefined)).status,401);
  assert.equal((await request("participation/create",{key:randomUUID(),draft:{...draft,area:null,startsAt:null,gameIds:[]}},host.cookie)).status,400);
  const id=await create(draft);
  let table=await detail(id);
  assert.equal(table.availableSeats,1);
  assert.equal(table.occupiedSeats,3);
  assert.equal((await post(id,"edit",{revision:table.revision,draft},a)).status,403);
  assert.equal((await request("participation/"+id+"/draft",undefined,a.cookie)).status,403);
  assert.equal((await post(id,"cancel",{revision:table.revision},a)).status,403);
  assert.equal((await json(await post(id,"join",{revision:table.revision},a))).status,"PENDING");
  assert.equal((await json(await post(id,"join",{revision:table.revision},a))).status,"PENDING");
  assert.equal((await json(await post(id,"join",{revision:table.revision},b))).status,"PENDING");
  assert.equal((await member(id,host)).requests.length,2);
  assert.deepEqual((await member(id,a)).requests,[]);
  assert.equal((await detail(id)).availableSeats,1);
  const results=await Promise.all([a,b].map(person=>post(id,"decision",{revision:table.revision,userId:person.id,accept:true},host)));
  assert.equal(results.filter(result=>result.ok).length,1);
  assert.equal(results.filter(result=>result.status===409).length,1);
  const accepted=results[0].ok?a:b,waiting=results[0].ok?b:a;
  assert.equal((await detail(id)).availableSeats,0);
  assert.equal((await member(id,accepted)).status,"CONFIRMED");
  assert.equal((await post(id,"edit",{revision:table.revision,draft:{...draft,capacity:3}},host)).status,409);
  await json(await post(id,"withdraw",{},accepted));
  assert.equal((await detail(id)).availableSeats,1);
  await json(await post(id,"decision",{revision:table.revision,userId:waiting.id,accept:true},host));
  await json(await post(id,"edit",{revision:table.revision,draft:{...draft,booking:"RESERVED"}},host));
  const changed=await detail(id);
  assert.equal(changed.booking,"RESERVED");
  assert.equal(changed.revision,table.revision+1);
  assert.equal((await member(id,waiting)).updates[0].kind,"CHANGED");
  assert.equal((await post(id,"edit",{revision:table.revision,draft},host)).status,409);
  await json(await post(id,"cancel",{revision:changed.revision},host));
  assert.equal((await detail(id)).plan,"CANCELLED");
  assert.equal((await member(id,waiting)).updates[0].kind,"CANCELLED");
  assert.ok((await json(await request("participation/mine",undefined,waiting.cookie))).some(row=>row.table.id===id&&row.table.plan==="CANCELLED"));

  const instant=await create({...draft,capacity:2,existingPlayers:1,joiningRule:"INSTANT"});
  const attempts=await Promise.all([a,b].map(person=>post(instant,"join",{revision:0},person)));
  assert.equal(attempts.filter(result=>result.ok).length,1);
  assert.equal(attempts.filter(result=>result.status===409).length,1);
  assert.equal((await detail(instant)).availableSeats,0);
  const winner=attempts[0].ok?a:b;
  assert.equal((await json(await post(instant,"join",{revision:0},winner))).status,"CONFIRMED");

  const flexible=await create({...draft,startsAt:null,area:null,booking:"UNKNOWN",capacity:3,existingPlayers:1});
  assert.equal((await detail(flexible)).plan,"FORMING");
  assert.equal((await json(await post(flexible,"join",{revision:0},a))).status,"INTERESTED");
  assert.equal((await detail(flexible)).availableSeats,2);
  await json(await post(flexible,"edit",{revision:0,draft:{...draft,capacity:3,existingPlayers:1}},host));
  assert.equal((await post(flexible,"join",{revision:0},a)).status,409);
  assert.equal((await json(await post(flexible,"join",{revision:1},a))).status,"PENDING");
  console.log("Participation smoke passed: create, idempotency, privacy, permissions, capacity, competing approvals and joins, edits, cancellation, interest");
} finally {
  for(const id of created){
    const table=await detail(id);
    if(table.plan!=="CANCELLED")await json(await post(id,"cancel",{revision:table.revision},host));
  }
  for(const person of [host,a,b])await request("auth/logout",{},person.cookie);
}
