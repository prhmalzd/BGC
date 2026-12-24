import { BadRequestException,Body,Controller,ForbiddenException,Get,Header,Post,Req } from "@nestjs/common";
import { gameOptionSchema,inboxSchema,privateProfileSchema,profileEditSchema,readNotificationSchema } from "@bg/contracts";
import { Database } from "../../infrastructure/database";
import { AuthService,checkOrigin,type Request } from "../auth/auth";

function parse<T>(schema:{safeParse(value:unknown):{success:true;data:T}|{success:false}},value:unknown):T {
  const result=schema.safeParse(value);
  if(!result.success)throw new BadRequestException("Invalid input");
  return result.data;
}

@Controller("me")
export class AccountDetailsController {
  constructor(private readonly db:Database,private readonly auth:AuthService){}

  private async userId(req:Request){
    const account=await this.auth.requireAccount(req);
    if(!account.profileId||!account.onboardingDone)throw new ForbiddenException("Complete profile first");
    return account.profileId;
  }

  @Get("profile") @Header("Cache-Control","no-store")
  async profile(@Req() req:Request){
    const id=await this.userId(req);
    const profile=await this.db.profile.findUniqueOrThrow({where:{id},include:{
      shelf:{where:{favorite:true},include:{game:true},orderBy:{game:{titleFa:"asc"}}},
    }});
    return privateProfileSchema.parse({...profile,favorites:profile.shelf.map(row=>row.game)});
  }

  @Post("profile") @Header("Cache-Control","no-store")
  async updateProfile(@Req() req:Request,@Body() body:unknown){
    checkOrigin(req);
    const id=await this.userId(req);
    const input=parse(profileEditSchema,body);
    await this.db.profile.update({where:{id},data:{...input,bio:input.bio||null}});
    return this.profile(req);
  }

  @Get("subscriptions") @Header("Cache-Control","no-store")
  async subscriptions(@Req() req:Request){
    const userId=await this.userId(req);
    const rows=await this.db.gameSubscription.findMany({where:{userId},include:{game:true},orderBy:{game:{titleFa:"asc"}}});
    return rows.map(row=>gameOptionSchema.parse(row.game));
  }

  @Get("alerts") @Header("Cache-Control","no-store")
  async alerts(@Req() req:Request){
    const recipientId=await this.userId(req);
    const [rows,unread]=await Promise.all([
      this.db.notification.findMany({where:{recipientId},orderBy:[{createdAt:"desc"},{id:"desc"}],take:50,include:{
        table:{select:{visibility:true,games:{take:1,orderBy:{gameId:"asc"},select:{game:{select:{titleFa:true}}}}}},
      }}),
      this.db.notification.count({where:{recipientId,readAt:null}}),
    ]);
    return inboxSchema.parse({unread,items:rows.map(row=>({
      id:row.id,kind:row.kind,createdAt:row.createdAt.toISOString(),readAt:row.readAt?.toISOString()??null,
      tableId:row.table.visibility==="PUBLIC"?row.tableId:null,
      title:row.table.visibility==="PUBLIC"?row.table.games[0]?.game.titleFa??"قرار بازی":null,
    }))});
  }

  @Post("alerts/read") @Header("Cache-Control","no-store")
  async read(@Req() req:Request,@Body() body:unknown){
    checkOrigin(req);
    const recipientId=await this.userId(req);
    const {id}=parse(readNotificationSchema,body);
    await this.db.notification.updateMany({where:{recipientId,id,readAt:null},data:{readAt:new Date()}});
    return {ok:true};
  }
}
