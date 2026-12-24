import { Controller, Get } from "@nestjs/common";
import { cafeCardSchema } from "@bg/contracts";
import { Database } from "../../infrastructure/database";

@Controller("cafes")
export class CafesController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(){
    const [venues,points]=await Promise.all([
      this.db.cafe.findMany({where:{city:"تهران"},include:{games:{include:{game:true}}},orderBy:[{name:"asc"},{id:"asc"}]}),
      this.db.$queryRaw<{id:string;latitude:number;longitude:number}[]>`
        SELECT id, ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude
        FROM cafes WHERE city='تهران' AND location IS NOT NULL
      `,
    ]);
    const byId=new Map(points.map(point=>[point.id,point]));
    return venues.map(venue=>cafeCardSchema.parse({
      ...venue,
      latitude:byId.get(venue.id)?.latitude??null,
      longitude:byId.get(venue.id)?.longitude??null,
      games:venue.games.map(({game})=>game),
    }));
  }
}
