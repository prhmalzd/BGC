import { useState } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { Link,NavLink,useLocation,useParams,useSearchParams } from "react-router-dom";
import { ArrowRight, Bell, BookOpen, Search, Users, X } from "lucide-react";
import { gameOptionSchema,gameDetailSchema,gamePersonalSchema,shelfFilterSchema,shelfEntrySchema } from "@bg/contracts";
import type { GameDetail,GameOption,GameRelationships,ShelfFilter } from "@bg/contracts";
import { Button,Surface,Badge } from "../../ui/primitives";
import { formatNumber } from "../../ui/format";
import { GameCover,TableCard } from "../discover/TableCard";
import { ApiError,signinPath,onboardingPath,useSession } from "../account/api";
import { gamesApi } from "./api";
import { RelationshipChoices,relationshipOptions } from "./RelationshipChoices";

function GamesTabs(){
  return <nav className="games-tabs" aria-label="بخش بازی‌ها">
    <NavLink end to="/games" className={({isActive})=>isActive?"games-tab active":"games-tab"}>همه بازی‌ها</NavLink>
    <NavLink end to="/me/shelf" className={({isActive})=>isActive?"games-tab active":"games-tab"}>قفسه من</NavLink>
  </nav>;
}

function GameTile({game,relationships,from}:{game:GameOption;relationships?:GameRelationships;from:string}){
  return <Link className="catalog-game" to={"/games/"+game.id} state={{from}}>
    <GameCover game={game}/>
    <div className="catalog-title"><strong>{game.titleFa}</strong><bdi dir="ltr">{game.titleEn}</bdi></div>
    {relationships&&<div className="catalog-badges">{relationshipOptions.filter(([key])=>relationships[key]).map(([key,label])=><Badge key={key} tone="success">{label}</Badge>)}</div>}
  </Link>;
}

export function GamesPage(){
  const [params,setParams]=useSearchParams();
  const search=(params.get("q")??"").slice(0,100);
  const games=useQuery({queryKey:["game-catalog",search],queryFn:async({signal})=>gameOptionSchema.array().parse(await gamesApi("?"+new URLSearchParams({q:search}),undefined,signal))});
  const update=(q:string)=>setParams(q?{q}:{},{replace:true});
  const from="/games"+(params.size?"?"+params.toString():"");
  return <div className="page-stack">
    <h1>بازی‌ها</h1><GamesTabs/>
    <label className="discovery-search"><Search size={22} aria-hidden="true"/><input aria-label="جستجوی بازی" placeholder="اسم بازی رو جستجو کن" value={search} maxLength={100} onChange={event=>update(event.target.value)}/>{search&&<button type="button" aria-label="پاک کردن جستجو" className="icon-link clear-search" onClick={()=>update("")}><X size={18}/></button>}</label>
    {games.isPending?<p role="status">داریم بازی‌ها رو پیدا می‌کنیم…</p>:games.isError?<Surface className="discovery-message"><p>فعلاً نتونستیم بازی‌ها رو پیدا کنیم.</p><Button variant="outline" onClick={()=>void games.refetch()}>دوباره تلاش کن</Button></Surface>:games.data.length===0?<Surface className="discovery-message"><h2>این بازی رو پیدا نکردیم</h2><p>اسم فارسی، انگلیسی یا یه املای دیگه رو امتحان کن.</p><Button variant="outline" onClick={()=>update("")}>همه بازی‌ها</Button></Surface>:<>
      <p className="detail-muted">{formatNumber(games.data.length)} بازی</p>
      <section className="catalog-grid" aria-label="بازی‌ها">{games.data.map(game=><GameTile key={game.id} game={game} from={from}/>)}</section>
    </>}
  </div>;
}

const shelfFilters: readonly (readonly [ShelfFilter,string])[]=[["all","همه"],...relationshipOptions];
export function ShelfPage(){
  const session=useSession();
  const [params,setParams]=useSearchParams();
  const parsed=shelfFilterSchema.safeParse(params.get("filter")??"all");
  const filter=parsed.success?parsed.data:"all";
  const shelf=useQuery({queryKey:["game-shelf",session.data?.profile?.id,filter],enabled:!!session.data?.profile,
    queryFn:async({signal})=>shelfEntrySchema.array().parse(await gamesApi("/shelf?"+new URLSearchParams({filter}),undefined,signal))});
  const select=(value:ShelfFilter)=>setParams(value==="all"?{}:{filter:value},{replace:true});
  const from="/me/shelf"+(params.size?"?"+params.toString():"");
  return <div className="page-stack">
    <h1>بازی‌ها</h1><GamesTabs/>
    <div className="relationship-options" aria-label="فیلتر قفسه">{shelfFilters.map(([value,label])=><button key={value} type="button" aria-pressed={filter===value} className={`filter-control ${filter===value?"relationship-selected":""}`} onClick={()=>select(value)}>{label}</button>)}</div>
    {shelf.isPending?<p role="status">در حال بارگذاری قفسه…</p>:shelf.isError?<Surface className="discovery-message"><p>قفسه بارگذاری نشد.</p><Button variant="outline" onClick={()=>void shelf.refetch()}>دوباره تلاش کن</Button></Surface>:shelf.data.length===0?<Surface className="discovery-message"><BookOpen size={30} aria-hidden="true"/><h2>{filter==="all"?"قفسه‌ات هنوز خالیه":"توی این دسته بازی‌ای نداری"}</h2><p>بازی‌هایی که دوست داری رو پیدا کن و به قفسه‌ات اضافه کن.</p>{filter!=="all"&&<Button variant="outline" onClick={()=>select("all")}>نمایش همه بازی‌هام</Button>}<Link className="ui-button ui-button--primary" to="/games">پیدا کردن بازی</Link></Surface>:<>
      <p className="detail-muted">{formatNumber(shelf.data.length)} بازی</p>
      <section className="catalog-grid" aria-label="قفسه من">{shelf.data.map(({game,relationships})=><GameTile key={game.id} game={game} relationships={relationships} from={from}/>)}</section>
    </>}
  </div>;
}

function PersonalGame({game}:{game:GameDetail}){
  const session=useSession();
  const profile=session.data?.profile;
  const client=useQueryClient();
  const next="/games/"+game.id;
  const [editing,setEditing]=useState<GameRelationships|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const personalKey=["game-personal",profile?.id,game.id];
  const personal=useQuery({queryKey:personalKey,enabled:!!profile&&!!session.data?.onboardingDone,
    queryFn:async({signal})=>gamePersonalSchema.parse(await gamesApi("/"+game.id+"/personal",undefined,signal))});
  async function save(){
    if(!editing)return;
    setBusy(true);setError("");
    try{
      const updated=gamePersonalSchema.parse(await gamesApi("/"+game.id+"/relationships",editing));
      client.setQueryData(personalKey,updated);
      setEditing(null);
      await Promise.all([client.invalidateQueries({queryKey:["game-shelf",profile?.id]}),client.invalidateQueries({queryKey:["game-detail",game.id]}),client.invalidateQueries({queryKey:["private-profile",profile?.id]})]);
    }catch{setError("رابطه‌ها ذخیره نشدن. دوباره امتحان کن.");}
    finally{setBusy(false);}
  }
  async function setAlert(enabled:boolean){
    setBusy(true);setError("");
    try{
      client.setQueryData(personalKey,gamePersonalSchema.parse(await gamesApi("/"+game.id+"/alerts",{enabled})));
      await client.invalidateQueries({queryKey:["game-subscriptions",profile?.id]});
    }
    catch{setError("تنظیم اعلان ذخیره نشد.");}
    finally{setBusy(false);}
  }
  if(session.isPending)return <p role="status">در حال بررسی ورود…</p>;
  if(session.isError)return <Button variant="outline" onClick={()=>void session.refetch()}>بررسی دوباره ورود</Button>;
  if(!profile||!session.data?.onboardingDone)return <Surface className="detail-section">
    <h2>رابطه‌ام با بازی</h2><p className="detail-muted">وارد شو تا این بازی رو به قفسه‌ات اضافه کنی.</p>
    <Link className="ui-button ui-button--primary" to={session.data?onboardingPath(next):signinPath(next)}>ورود و افزودن به قفسه</Link>
  </Surface>;
  if(personal.isPending)return <p role="status">در حال بررسی قفسه…</p>;
  if(personal.isError)return <Button variant="outline" onClick={()=>void personal.refetch()}>بررسی دوباره قفسه</Button>;
  const selected=relationshipOptions.filter(([key])=>personal.data.relationships[key]);
  return <div className="page-stack">
    <Surface className="detail-section">
      <h2>رابطه‌ام با بازی</h2>
      {editing?<><RelationshipChoices value={editing} onChange={setEditing} disabled={busy}/>
        <div className="game-actions"><Button disabled={busy} onClick={()=>void save()}>ردیفه</Button><Button disabled={busy} variant="outline" onClick={()=>{setEditing(null);setError("");}}>انصراف</Button></div></>:
        <>{selected.length?<div className="relationship-options">{selected.map(([key,label])=><Badge key={key} tone="success">{label}</Badge>)}</div>:<p className="detail-muted">هنوز رابطه‌ای با این بازی ثبت نکردی.</p>}
        <Button variant="outline" onClick={()=>{setEditing({...personal.data.relationships});setError("");}}>{selected.length?"ویرایش رابطه‌ها":"افزودن به قفسه"}</Button></>}
    </Surface>
    <Surface className="detail-section">
      <h2><Bell size={20} aria-hidden="true"/> اعلان بازی</h2>
      <p className="detail-muted">وقتی میز جدیدی برای این بازی منتشر بشه، توی صندوق اعلان‌ها خبر می‌گیری.</p>
      <label className="editor-checkbox game-alert"><input type="checkbox" checked={personal.data.alertsEnabled} disabled={busy} onChange={event=>void setAlert(event.target.checked)}/> برای این بازی خبرم کن</label>
    </Surface>
    {error&&<p role="alert" className="account-error">{error}</p>}
  </div>;
}

function playerRange(game:GameDetail){
  const {minimumPlayers:min,maximumPlayers:max}=game;
  if(min!==null&&max!==null)return min===max?formatNumber(min)+" نفر":formatNumber(min)+" تا "+formatNumber(max)+" نفر";
  if(min!==null)return "حداقل "+formatNumber(min)+" نفر";
  if(max!==null)return "حداکثر "+formatNumber(max)+" نفر";
  return "تعداد بازیکن نامشخص";
}

export function GameDetailPage(){
  const {id}=useParams();
  const {state}=useLocation();
  const from=typeof state?.from==="string"&&(/^\/games(?:\?|$)/.test(state.from)||/^\/me\/shelf(?:\?|$)/.test(state.from))?state.from:"/games";
  const detail=useQuery({queryKey:["game-detail",id],queryFn:async({signal})=>gameDetailSchema.parse(await gamesApi("/"+encodeURIComponent(id??""),undefined,signal)),retry:(count,error)=>!(error instanceof ApiError&&error.status===404)&&count<1});
  return <div className="page-stack">
    <Link to={from} className="preview-back"><ArrowRight size={20} aria-hidden="true"/> برگشت به بازی‌ها</Link>
    {detail.isPending?<p role="status">در حال بارگذاری بازی…</p>:detail.isError?<Surface className="discovery-message"><h1>{detail.error instanceof ApiError&&detail.error.status===404?"بازی پیدا نشد":"بازی بارگذاری نشد"}</h1>{!(detail.error instanceof ApiError&&detail.error.status===404)&&<Button variant="outline" onClick={()=>void detail.refetch()}>دوباره تلاش کن</Button>}<Link to="/games" className="ui-button ui-button--primary">همه بازی‌ها</Link></Surface>:<>
      <Surface className="detail-hero"><div className="detail-hero-main"><GameCover game={detail.data}/><div><h1>{detail.data.titleFa}</h1><bdi dir="ltr" className="game-detail-english">{detail.data.titleEn}</bdi><p className="game-player-range"><Users size={18} aria-hidden="true"/> {playerRange(detail.data)}</p></div></div></Surface>
      <Surface className="detail-section">
        <h2>علاقه به این بازی در تهران</h2>
        <p>{detail.data.interestCount===null?"تعداد علاقه‌مندها هنوز برای نمایش کافی نیست.":formatNumber(detail.data.interestCount)+" نفر علاقه‌مند به بازی"}</p>
        <Link className="ui-button ui-button--primary" to={"/tables/new?"+new URLSearchParams({gameId:detail.data.id,q:detail.data.titleEn})}>میز بچین</Link>
      </Surface>
      <PersonalGame key={detail.data.id} game={detail.data}/>
      <div className="page-stack"><h2>قرارهای بازی</h2>
        {detail.data.tables.length?<section className="table-list" aria-label="میزهای این بازی">{detail.data.tables.map(table=><TableCard key={table.id} table={table} from={"/games/"+detail.data.id}/>)}</section>:
          <Surface className="discovery-message"><p>هنوز برای این بازی میزی نچیدن.</p><Link className="ui-button ui-button--primary" to={"/tables/new?"+new URLSearchParams({gameId:detail.data.id,q:detail.data.titleEn})}>خودت میز بچین</Link></Surface>}
      </div>
    </>}
  </div>;
}
