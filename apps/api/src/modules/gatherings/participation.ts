import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Header, Injectable, NotFoundException, Param, Post, Req } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createGatheringSchema, editGatheringSchema, hostDecisionSchema, revisionSchema, myTableSchema, tableMemberSchema, hostDraftSchema } from "@bg/contracts";
import type { GatheringDraft } from "@bg/contracts";
import { Database } from "../../infrastructure/database";
import { AuthService, checkOrigin, type Request } from "../auth/auth";
import { publicInclude, tableDetails, type Gathering } from "./discovery";

type Tx = Prisma.TransactionClient;
async function notifyPlayers(tx:Tx,tableId:string,hostId:string,kind:"CHANGED"|"CANCELLED"){
  const seats=await tx.participation.findMany({where:{gatheringId:tableId,userId:{not:hostId},status:{in:["INTERESTED","PENDING","CONFIRMED"]}},select:{userId:true}});
  if(seats.length)await tx.notification.createMany({data:seats.map(({userId:recipientId})=>({recipientId,tableId,kind}))});
}
function parse<T>(schema: { safeParse(value: unknown): {success:true;data:T}|{success:false} }, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new BadRequestException("Invalid input");
  return parsed.data;
}
function assertId(id:string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new NotFoundException();
}
function open(row: Gathering) {
  return (row.plan === "FORMING" || row.plan === "SCHEDULED") && (!row.startsAt || row.startsAt > new Date());
}
function checkRevision(row: Gathering, revision:number) {
  if(row.revision!==revision) throw new ConflictException("Plan changed; reload");
}
function assertHost(row: Gathering, userId:string) {
  if(row.hostId!==userId) throw new ForbiddenException();
}
function available(row: Gathering) {
  return row.capacity !== null && row.capacity > row.externalGuests + row._count.seats;
}

@Injectable()
export class ParticipationService {
  constructor(private readonly db:Database, private readonly auth:AuthService) {}

  async profile(req:Request) {
    const account=await this.auth.requireAccount(req);
    if(!account.profileId || !account.onboardingDone) throw new ForbiddenException("Complete profile first");
    return account.profileId;
  }

  private async locked(tx:Tx,id:string) {
    assertId(id);
    const found=await tx.$queryRaw<{id:string}[]>`SELECT id FROM gatherings WHERE id=${id}::uuid AND visibility='PUBLIC' FOR UPDATE`;
    if(!found.length) throw new NotFoundException();
    return tx.gathering.findUniqueOrThrow({where:{id},include:publicInclude});
  }

  private async draftData(tx:Tx,draft:GatheringDraft) {
    if(draft.startsAt && new Date(draft.startsAt)<=new Date()) throw new BadRequestException("Choose a future time");
    if(draft.gameIds.length && await tx.game.count({where:{id:{in:draft.gameIds}}})!==draft.gameIds.length) throw new BadRequestException("Unknown game");
    const cafe=draft.cafeId ? await tx.cafe.findUnique({where:{id:draft.cafeId}}) : null;
    if(draft.cafeId && (!cafe || cafe.city!==draft.city || (draft.area && draft.area!==cafe.area))) throw new BadRequestException("Invalid venue");
    const area=cafe?.area ?? draft.area;
    return {
      city:draft.city,area,cafeId:draft.cafeId,startsAt:draft.startsAt ? new Date(draft.startsAt):null,
      endsAt:draft.endsAt ? new Date(draft.endsAt):null, description:draft.description,teaching:draft.teaching,
      capacity:draft.capacity,externalGuests:draft.existingPlayers-1,
      joiningRule:draft.joiningRule,experience:draft.experience,groupPreference:draft.groupPreference,
      minimumAge:draft.minimumAge,maximumAge:draft.maximumAge,booking:draft.booking,
      plan:draft.startsAt && area ? "SCHEDULED" as const : "FORMING" as const,
      costKind:"UNKNOWN" as const,costToman:null,
    };
  }

  async create(userId:string,input:ReturnType<typeof createGatheringSchema.parse>) {
    return this.db.$transaction(async tx=>{
      // Serializes retries for the same host, before checking the idempotency key.
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${userId}::uuid FOR UPDATE`;
      const existing=await tx.gathering.findUnique({where:{hostId_createKey:{hostId:userId,createKey:input.key}}});
      if(existing) return {id:existing.id};
      const data=await this.draftData(tx,input.draft);
      const row=await tx.gathering.create({data:{
        ...data,hostId:userId,createKey:input.key,
        games:{create:input.draft.gameIds.map(gameId=>({gameId}))},
        seats:{create:{userId,status:"CONFIRMED"}},
        fees:{create:input.draft.fees},
      },select:{id:true}});
      if(input.draft.gameIds.length&&(data.capacity===null||data.capacity>input.draft.existingPlayers)){
        const recipients=await tx.gameSubscription.findMany({
          where:{gameId:{in:input.draft.gameIds},userId:{not:userId},user:{city:input.draft.city,account:{is:{onboardingDone:true}}}},
          select:{userId:true},distinct:["userId"],
        });
        if(recipients.length)await tx.notification.createMany({data:recipients.map(({userId:recipientId})=>({recipientId,tableId:row.id,kind:"GAME_MATCH"}))});
      }
      return row;
    });
  }

  async edit(userId:string,id:string,input:ReturnType<typeof editGatheringSchema.parse>) {
    return this.db.$transaction(async tx=>{
      const row=await this.locked(tx,id); assertHost(row,userId); checkRevision(row,input.revision);
      if(!open(row)) throw new ConflictException("Table closed");
      const data=await this.draftData(tx,input.draft);
      if(data.capacity!==null && data.capacity<data.externalGuests+row._count.seats) throw new ConflictException("Capacity below confirmed occupancy");
      // Changes to time/place or rules stay visible to participants via revision updates.
      await tx.gatheringGame.deleteMany({where:{gatheringId:id}});
      await tx.gatheringFee.deleteMany({where:{gatheringId:id}});
      await tx.gathering.update({where:{id},data:{...data,revision:{increment:1},
        games:{create:input.draft.gameIds.map(gameId=>({gameId}))},
        fees:{create:input.draft.fees},
        updates:{create:{kind:"CHANGED",revision:row.revision+1}},
      }});
      await notifyPlayers(tx,id,userId,"CHANGED");
      return {id};
    });
  }

  async cancel(userId:string,id:string,revision:number) {
    return this.db.$transaction(async tx=>{
      const row=await this.locked(tx,id); assertHost(row,userId);
      if(row.plan==="CANCELLED") return {id};
      checkRevision(row,revision);
      if(!open(row)) throw new ConflictException("Table closed");
      await tx.gathering.update({where:{id},data:{plan:"CANCELLED",revision:{increment:1},updates:{create:{kind:"CANCELLED",revision:row.revision+1}}}});
      await notifyPlayers(tx,id,userId,"CANCELLED");
      return {id};
    });
  }

  async join(userId:string,id:string,revision:number) {
    return this.db.$transaction(async tx=>{
      const row=await this.locked(tx,id); checkRevision(row,revision);
      if(!open(row)) throw new ConflictException("Table closed");
      const existing=await tx.participation.findUnique({where:{gatheringId_userId:{gatheringId:id,userId}}});
      if(existing?.status==="CONFIRMED"||existing?.status==="PENDING") return {status:existing.status};
      if(existing?.status==="DECLINED") throw new ConflictException("Request was declined");
      if(row.capacity!==null && !available(row)) throw new ConflictException("Table full");
      const status=row.plan==="FORMING"||row.capacity===null ? "INTERESTED" : row.joiningRule==="INSTANT" ? "CONFIRMED" : "PENDING";
      await tx.participation.upsert({where:{gatheringId_userId:{gatheringId:id,userId}},create:{gatheringId:id,userId,status},update:{status}});
      if(status==="PENDING")await tx.notification.create({data:{recipientId:row.hostId,tableId:id,kind:"REQUESTED"}});
      return {status};
    });
  }

  async withdraw(userId:string,id:string) {
    return this.db.$transaction(async tx=>{
      const row=await this.locked(tx,id);
      if(row.hostId===userId) throw new ForbiddenException("Host must cancel the table");
      if(!open(row)) throw new ConflictException("Table closed");
      await tx.participation.updateMany({where:{gatheringId:id,userId,status:{in:["INTERESTED","PENDING","CONFIRMED"]}},data:{status:"WITHDRAWN"}});
      return {status:"WITHDRAWN"};
    });
  }

  async decide(hostId:string,id:string,input:ReturnType<typeof hostDecisionSchema.parse>) {
    return this.db.$transaction(async tx=>{
      const row=await this.locked(tx,id); assertHost(row,hostId); checkRevision(row,input.revision);
      if(!open(row) || input.userId===hostId) throw new ConflictException("Request unavailable");
      const existing=await tx.participation.findUnique({where:{gatheringId_userId:{gatheringId:id,userId:input.userId}}});
      const status=input.accept?"CONFIRMED":"DECLINED";
      if(existing?.status===status) return {status};
      if(existing?.status!=="PENDING") throw new ConflictException("Request changed");
      if(input.accept && (row.plan!=="SCHEDULED" || !available(row))) throw new ConflictException("No available seats");
      await tx.participation.update({where:{gatheringId_userId:{gatheringId:id,userId:input.userId}},data:{status}});
      await tx.notification.create({data:{recipientId:input.userId,tableId:id,kind:input.accept?"ACCEPTED":"DECLINED"}});
      return {status};
    });
  }

  async member(userId:string,id:string) {
    assertId(id);
    const row=await this.db.gathering.findFirst({where:{id,visibility:"PUBLIC"},select:{hostId:true}});
    if(!row) throw new NotFoundException();
    const host=row.hostId===userId;
    const own=await this.db.participation.findUnique({where:{gatheringId_userId:{gatheringId:id,userId}},select:{status:true}});
    const requests=host ? await this.db.participation.findMany({where:{gatheringId:id,status:"PENDING"},select:{userId:true,status:true,user:{select:{nickname:true}}}}):[];
    const updates=host||own?.status==="CONFIRMED" ? await this.db.gatheringUpdate.findMany({where:{gatheringId:id},orderBy:{createdAt:"desc"},take:30}):[];
    return tableMemberSchema.parse({host,status:own?.status??null,
      requests:requests.map(request=>({id:request.userId,nickname:request.user.nickname,status:request.status})),
      updates:updates.map(update=>({...update,createdAt:update.createdAt.toISOString()}))});
  }

  async mine(userId:string) {
    const rows=await this.db.gathering.findMany({where:{visibility:"PUBLIC",OR:[{hostId:userId},{seats:{some:{userId,status:{in:["INTERESTED","PENDING","CONFIRMED","DECLINED"]}}}}]},include:{
      ...publicInclude,seats:{where:{userId},select:{status:true}}
    },orderBy:[{startsAt:{sort:"asc",nulls:"last"}},{id:"desc"}]});
    return rows.map(row=>myTableSchema.parse({table:tableDetails(row),host:row.hostId===userId,status:row.seats[0]?.status??null}));
  }

  async venues() {
    return this.db.cafe.findMany({where:{city:"تهران"},select:{id:true,name:true,area:true},orderBy:{name:"asc"}});
  }

  async hostDraft(userId:string,id:string) {
    assertId(id);
    const row=await this.db.gathering.findFirst({where:{id,visibility:"PUBLIC"},include:publicInclude});
    if(!row) throw new NotFoundException(); assertHost(row,userId);
    const fees=(["ORGANIZER","VENUE"] as const).map(source=>row.fees.find(fee=>fee.source===source)??{source,kind:"UNKNOWN",amountToman:null,note:null});
    return hostDraftSchema.parse({revision:row.revision,confirmedOthers:Math.max(0,row._count.seats-1),draft:{
      city:row.city,area:row.area,cafeId:row.cafeId,startsAt:row.startsAt?.toISOString()??null,endsAt:row.endsAt?.toISOString()??null,
      gameIds:row.games.map(game=>game.gameId),capacity:row.capacity,existingPlayers:row.externalGuests+1,
      description:row.description,teaching:row.teaching,experience:row.experience,groupPreference:row.groupPreference,
      minimumAge:row.minimumAge,maximumAge:row.maximumAge,joiningRule:row.joiningRule==="INSTANT"?"INSTANT":"APPROVAL",
      booking:row.booking,fees,
    }});
  }
}

@Controller("participation")
export class ParticipationController {
  constructor(private readonly service:ParticipationService) {}
  @Post("create") async create(@Req() req:Request,@Body() body:unknown){checkOrigin(req);return this.service.create(await this.service.profile(req),parse(createGatheringSchema,body));}
  @Get("mine") @Header("Cache-Control","no-store") async mine(@Req() req:Request){return this.service.mine(await this.service.profile(req));}
  @Get("venues") async venues(){return this.service.venues();}
  @Get(":id/member") @Header("Cache-Control","no-store") async member(@Req() req:Request,@Param("id") id:string){return this.service.member(await this.service.profile(req),id);}
  @Get(":id/draft") @Header("Cache-Control","no-store") async draft(@Req() req:Request,@Param("id") id:string){return this.service.hostDraft(await this.service.profile(req),id);}
  @Post(":id/edit") async edit(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){checkOrigin(req);return this.service.edit(await this.service.profile(req),id,parse(editGatheringSchema,body));}
  @Post(":id/cancel") async cancel(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){checkOrigin(req);return this.service.cancel(await this.service.profile(req),id,parse(revisionSchema,body).revision);}
  @Post(":id/join") async join(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){checkOrigin(req);return this.service.join(await this.service.profile(req),id,parse(revisionSchema,body).revision);}
  @Post(":id/withdraw") async withdraw(@Req() req:Request,@Param("id") id:string){checkOrigin(req);return this.service.withdraw(await this.service.profile(req),id);}
  @Post(":id/decision") async decision(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){checkOrigin(req);return this.service.decide(await this.service.profile(req),id,parse(hostDecisionSchema,body));}
}
