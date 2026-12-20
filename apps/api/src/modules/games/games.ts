import { BadRequestException,Body,Controller,ForbiddenException,Get,Header,Injectable,NotFoundException,Param,Post,Query,Req } from "@nestjs/common";
import { discoveryFiltersSchema,emptyGameRelationships,gameAlertInputSchema,gameDetailSchema,gamePersonalSchema,gameRelationshipsSchema,shelfEntrySchema,shelfFilterSchema } from "@bg/contracts";
import type { GameRelationships,ShelfFilter } from "@bg/contracts";
import { Database } from "../../infrastructure/database";
import { AuthService,checkOrigin,type Request } from "../auth/auth";
import { DiscoveryService } from "../gatherings/discovery";
import { searchCatalog } from "./catalog";

function assertId(id:string) {
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))throw new NotFoundException("Game not found");
}
function parse<T>(schema:{safeParse(value:unknown):{success:true;data:T}|{success:false}},value:unknown):T{
  const parsed=schema.safeParse(value);
  if(!parsed.success)throw new BadRequestException("Invalid input");
  return parsed.data;
}

@Injectable()
export class GamesService {
  constructor(private readonly db:Database,private readonly auth:AuthService,private readonly discovery:DiscoveryService){}

  async profile(req:Request){
    const account=await this.auth.requireAccount(req);
    if(!account.profileId||!account.onboardingDone)throw new ForbiddenException("Complete profile first");
    return account.profileId;
  }
  async catalog(q:unknown){return searchCatalog(this.db,q);}

  async detail(id:string){
    assertId(id);
    const game=await this.db.game.findUnique({where:{id}});
    if(!game)throw new NotFoundException("Game not found");
    const [interest,result]=await Promise.all([
      this.db.userGame.count({where:{gameId:id,wants:true,user:{city:"تهران",account:{is:{onboardingDone:true}}}}}),
      this.discovery.list(discoveryFiltersSchema.parse({gameId:id})),
    ]);
    return gameDetailSchema.parse({...game,interestCount:interest>=5?interest:null,tables:result.tables});
  }

  private async ensureGame(id:string){
    assertId(id);
    if(!await this.db.game.findUnique({where:{id},select:{id:true}}))throw new NotFoundException("Game not found");
  }

  async personal(userId:string,id:string){
    await this.ensureGame(id);
    const [relationships,subscription]=await Promise.all([
      this.db.userGame.findUnique({where:{userId_gameId:{userId,gameId:id}}}),
      this.db.gameSubscription.findUnique({where:{userId_gameId:{userId,gameId:id}}}),
    ]);
    return gamePersonalSchema.parse({relationships:relationships??emptyGameRelationships(id),alertsEnabled:!!subscription});
  }

  async setRelationships(userId:string,id:string,relationships:GameRelationships){
    await this.ensureGame(id);
    if(relationships.gameId!==id)throw new BadRequestException("Mismatched game");
    const {gameId,...flags}=relationships;
    if(Object.values(flags).some(Boolean)){
      await this.db.userGame.upsert({where:{userId_gameId:{userId,gameId}},create:{userId,gameId,...flags},update:flags});
    }else{
      await this.db.userGame.deleteMany({where:{userId,gameId}});
    }
    return this.personal(userId,id);
  }

  async setAlert(userId:string,id:string,enabled:boolean){
    await this.ensureGame(id);
    if(enabled)await this.db.gameSubscription.upsert({where:{userId_gameId:{userId,gameId:id}},create:{userId,gameId:id},update:{}});
    else await this.db.gameSubscription.deleteMany({where:{userId,gameId:id}});
    return this.personal(userId,id);
  }

  async shelf(userId:string,filter:ShelfFilter){
    const rows=await this.db.userGame.findMany({
      where:{userId,...(filter==="all"?{OR:[{owns:true},{wants:true},{teaches:true},{played:true},{favorite:true}]}:{[filter]:true})},
      include:{game:true},orderBy:[{game:{titleFa:"asc"}},{gameId:"asc"}],
    });
    return rows.map(({game,...relationships})=>shelfEntrySchema.parse({game,relationships}));
  }
}

@Controller("games")
export class GamesController {
  constructor(private readonly games:GamesService){}
  @Get() catalog(@Query("q") q:unknown){return this.games.catalog(q);}
  @Get("shelf") @Header("Cache-Control","no-store") async shelf(@Req() req:Request,@Query("filter") filter:unknown){
    return this.games.shelf(await this.games.profile(req),parse(shelfFilterSchema,filter??"all"));
  }
  @Get(":id/personal") @Header("Cache-Control","no-store") async personal(@Req() req:Request,@Param("id") id:string){
    return this.games.personal(await this.games.profile(req),id);
  }
  @Post(":id/relationships") @Header("Cache-Control","no-store") async relationships(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){
    checkOrigin(req);
    return this.games.setRelationships(await this.games.profile(req),id,parse(gameRelationshipsSchema,body));
  }
  @Post(":id/alerts") @Header("Cache-Control","no-store") async alerts(@Req() req:Request,@Param("id") id:string,@Body() body:unknown){
    checkOrigin(req);
    return this.games.setAlert(await this.games.profile(req),id,parse(gameAlertInputSchema,body).enabled);
  }
  @Get(":id") detail(@Param("id") id:string){return this.games.detail(id);}
}
