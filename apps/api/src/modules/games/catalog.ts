import { BadRequestException } from "@nestjs/common";
import { gameOptionSchema,normalizeGameSearch } from "@bg/contracts";
import { Database } from "../../infrastructure/database";

export async function searchCatalog(db:Database,query:unknown) {
  if(query!==undefined&&(typeof query!=="string"||query.length>100))throw new BadRequestException("Invalid search");
  const search=normalizeGameSearch(typeof query==="string"?query:"");
  const rows=await db.game.findMany({orderBy:[{titleFa:"asc"},{id:"asc"}]});
  return rows.filter(game=>!search||[game.titleFa,game.titleEn,...game.aliases].some(value=>normalizeGameSearch(value).includes(search)))
    .slice(0,60).map(game=>gameOptionSchema.parse(game));
}
