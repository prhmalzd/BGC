import { lazy,Suspense,useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { cafeCardSchema } from "@bg/contracts";
import type { CafeCard,PublicTable } from "@bg/contracts";
import { Coffee,MapPin } from "lucide-react";
import { Button,Surface } from "../../ui/primitives";
import { TableCard } from "./TableCard";

const ExploreMap=lazy(()=>import("./ExploreMap"));
const noTables:PublicTable[]=[];
const noCafes:CafeCard[]=[];

function CafeDetails({cafe,params,onTables}:{cafe:CafeCard;params:URLSearchParams;onTables:()=>void}){
  const create=new URLSearchParams({cafeId:cafe.id,area:cafe.area});
  return <Surface className="detail-section">
    <h2>{cafe.name}</h2><p><MapPin size={16} aria-hidden="true"/> {cafe.area}</p>
    <dl className="detail-facts">
      {([["نشانی",cafe.address],["ساعات کاری",cafe.openingHours],["تماس",cafe.contact],["هزینه",cafe.fees]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??"نامشخص"}</dd></div>)}
      <div><dt>بازی‌ها</dt><dd>{cafe.games.length?cafe.games.map(game=><Link key={game.id} to={"/games/"+game.id}>{game.titleFa} </Link>):"فهرست بازی‌ها اعلام نشده"}</dd></div>
    </dl>
    <p className="detail-muted">انتخاب کافه به معنی رزرو میز نیست.</p>
    <div className="relationship-options">
      <Button variant="outline" onClick={onTables}>میزهای این کافه</Button>
      <Link className="ui-button ui-button--primary" state={{from:"/?"+params}} to={"/tables/new?"+create}>میز بچین</Link>
    </div>
  </Surface>;
}

export function PlacesView({view,params,tables,onSelect,onList,onVenueTables}:{view:"map"|"cafes";params:URLSearchParams;tables?:PublicTable[];onSelect:(key:string)=>void;onList:()=>void;onVenueTables:(cafe:CafeCard)=>void}){
  const query=useQuery({queryKey:["public-cafes"],queryFn:async({signal})=>{
    const response=await fetch("/api/v1/cafes",{signal});
    if(!response.ok)throw new Error("Cafes unavailable");
    return cafeCardSchema.array().parse(await response.json());
  }});
  const all=query.data??noCafes;
  const area=params.get("area");
  const cafes=useMemo(()=>area?all.filter(cafe=>cafe.area===area):all,[all,area]);
  if(query.isPending)return <p role="status">در حال بارگذاری کافه‌ها…</p>;
  if(query.isError)return <Surface className="discovery-message"><p>کافه‌ها بارگذاری نشدن.</p><Button variant="outline" onClick={()=>void query.refetch()}>دوباره تلاش کن</Button><Button variant="quiet" onClick={onList}>برگشت به میزها</Button></Surface>;
  const selected=params.get("place")??"";
  const cafe=all.find(item=>"cafe:"+item.id===selected);
  const rows=tables??noTables;
  const chosenTables=rows.filter(table=>cafe?table.cafeId===cafe.id
    :selected.startsWith("area:")?table.area===selected.slice(5)&&!table.cafeId:selected==="venue:"+table.cafeId);
  return <div className="page-stack">
    {view==="map"&&<Suspense fallback={<p role="status">در حال آماده‌کردن نقشه…</p>}>
      <ExploreMap cafes={cafes} tables={rows} onSelect={onSelect} onList={onList}/>
    </Suspense>}
    {cafe&&<CafeDetails cafe={cafe} params={params} onTables={()=>onVenueTables(cafe)}/>}
    {view==="map"&&chosenTables.length>0&&<section className="table-list" aria-label="میزهای این مکان">{chosenTables.map(table=><TableCard key={table.id} table={table} from={"/?"+params}/>)}</section>}
    {view==="map"&&<Button variant="outline" onClick={onList}>همه میزهای فیلترشده در فهرست</Button>}
    {view==="cafes"&&(cafes.length?<section className="table-list" aria-label="کافه‌ها">{cafes.map(item=><Button key={item.id} variant="outline" aria-pressed={cafe?.id===item.id} onClick={()=>onSelect(cafe?.id===item.id?"":"cafe:"+item.id)}><Coffee size={18}/>{item.name} · {item.area}</Button>)}</section>:<p>توی این محله کافه‌ای ثبت نشده.</p>)}
  </div>;
}
