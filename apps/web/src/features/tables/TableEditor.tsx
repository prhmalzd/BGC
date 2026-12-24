import { useState,useEffect,useRef } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { Link,useLocation,useNavigate,useParams,useSearchParams } from "react-router-dom";
import { gameOptionSchema,gatheringDraftSchema,hostDraftSchema,publishedGatheringSchema,venueOptionSchema } from "@bg/contracts";
import type { GatheringDraft,GatheringFee } from "@bg/contracts";
import { Button,Surface } from "../../ui/primitives";
import { formatNumber,formatToman } from "../../ui/format";
import { accountApi,onboardingPath,signinPath,useSession } from "../account/api";
import { tableApi,tableError } from "./api";

const storageKey="bechinim-table-draft-v1";
const makeDraft=(area:string|null=null):GatheringDraft=>({
  city:"تهران",area,cafeId:null,startsAt:null,endsAt:null,gameIds:[],capacity:null,existingPlayers:1,
  description:null,teaching:false,experience:"ANY",groupPreference:"ANY",minimumAge:null,maximumAge:null,
  joiningRule:"APPROVAL",booking:"UNKNOWN",fees:[
    {source:"ORGANIZER",kind:"UNKNOWN",amountToman:null,note:null},
    {source:"VENUE",kind:"UNKNOWN",amountToman:null,note:null},
  ],
});
type Stored={key:string;draft:GatheringDraft;preview:boolean;sourceGameId?:string;sourceCafeId?:string;from?:string};
function readDraft():Stored|null {
  try {const raw=sessionStorage.getItem(storageKey);return raw?JSON.parse(raw):null;}catch{return null;}
}
function tehranInput(iso:string|null){
  if(!iso) return "";
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tehran",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(iso));
  const part=(type:string)=>parts.find(p=>p.type===type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
const toIso=(value:string)=>value?new Date(value+":00+03:30").toISOString():null;
function suggestedTime(date:string|null){
  if(date!=="today"&&date!=="tomorrow") return null;
  const now=new Date(Date.now()+(date==="tomorrow"?86400000:0));
  const day=tehranInput(now.toISOString()).slice(0,10);
  const evening=toIso(day+"T19:00");
  return evening&&new Date(evening)>new Date()?evening:null;
}
const feeNames={UNKNOWN:"نامشخص",FREE:"رایگان",FIXED:"مبلغ ثابت",HOURLY:"ساعتی",ORDER_REQUIRED:"سفارش الزامی"};
const bookingNames={UNKNOWN:"نامشخص",UNRESERVED:"رزرو نشده",PENDING:"در انتظار رزرو",RESERVED:"رزرو شده توسط میزدار",UNNECESSARY:"نیاز به رزرو نیست"};
function feeText(fee:GatheringFee){
  return fee.amountToman!==null?`${fee.kind==="HOURLY"?"ساعتی ":""}${formatToman(fee.amountToman)}`:feeNames[fee.kind];
}

export function TableEditorPage(){
  const {id}=useParams();
  const query=useQuery({queryKey:["host-draft",id],enabled:!!id,queryFn:async({signal})=>hostDraftSchema.parse(await tableApi(id+"/draft",undefined,signal))});
  if(id&&query.isPending)return <p role="status">در حال بارگذاری…</p>;
  if(id&&query.isError)return <Surface><p>ویرایش این قرار در دسترس نیست.</p><Link to="/me/tables">قرارهام</Link></Surface>;
  return <Editor key={id??"new"} id={id} original={query.data}/>;
}

function Editor({id,original}:{id?:string;original?:ReturnType<typeof hostDraftSchema.parse>}){
  const [params]=useSearchParams();
  const saved=useRef(id?null:readDraft());
  const requested=gameOptionSchema.shape.id.safeParse(params.get("gameId"));
  const sourceGameId=requested.success?requested.data:undefined;
  const cafeParam=venueOptionSchema.shape.id.safeParse(params.get("cafeId"));
  const sourceCafeId=cafeParam.success?cafeParam.data:undefined;
  const newCafeContext=!!sourceCafeId&&saved.current?.sourceCafeId!==sourceCafeId;
  const location=useLocation();
  const returnCandidate=location.state?.from??saved.current?.from;
  const returnPath=typeof returnCandidate==="string"&&(returnCandidate==="/"||returnCandidate.startsWith("/?"))?returnCandidate:"/";
  const newGameContext=!!sourceGameId&&saved.current?.sourceGameId!==sourceGameId;
  const [key]=useState(()=>saved.current?.key??crypto.randomUUID());
  const [draft,setDraft]=useState<GatheringDraft>(()=>{
    const base=original?.draft??saved.current?.draft??{...makeDraft(params.get("area")),startsAt:suggestedTime(params.get("date"))};
    const current=!id&&newCafeContext&&sourceCafeId?{...base,cafeId:sourceCafeId,area:params.get("area"),booking:"UNKNOWN" as const}:base;
    return !id&&newGameContext&&sourceGameId&&!current.gameIds.includes(sourceGameId)&&current.gameIds.length<5
      ? {...current,gameIds:[...current.gameIds,sourceGameId]}:current;
  });
  const [preview,setPreview]=useState(newGameContext||newCafeContext?false:saved.current?.preview??false);
  const [advanced,setAdvanced]=useState(false);
  const [search,setSearch]=useState(params.get("q")??"");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [pickedGames,setPickedGames]=useState<Record<string,string>>({});
  const prefill=useRef(!original&&!saved.current&&!sourceGameId&&!!params.get("q"));
  const session=useSession();
  const client=useQueryClient();
  const navigate=useNavigate();
  const games=useQuery({queryKey:["table-game-options",search],queryFn:async({signal})=>gameOptionSchema.array().parse(await accountApi("games?"+new URLSearchParams({q:search}),undefined,signal))});
  const allGames=useQuery({queryKey:["table-game-labels"],queryFn:async({signal})=>gameOptionSchema.array().parse(await accountApi("games",undefined,signal))});
  const venues=useQuery({queryKey:["table-venues"],queryFn:async({signal})=>venueOptionSchema.array().parse(await tableApi("venues",undefined,signal))});
  useEffect(()=>{
    if(!prefill.current||!games.data)return;
    prefill.current=false;
    const match=games.data.find(game=>[game.titleEn.toLowerCase(),game.titleFa].includes(search.trim().toLowerCase()));
    if(match){setDraft(current=>({...current,gameIds:[match.id]}));setPickedGames(current=>({...current,[match.id]:match.titleFa}));}
  },[games.data,search]);
  useEffect(()=>{if(!id)sessionStorage.setItem(storageKey,JSON.stringify({key,draft,preview,sourceGameId,sourceCafeId,from:returnPath}));},[id,key,draft,preview,sourceGameId,sourceCafeId,returnPath]);
  const change=<K extends keyof GatheringDraft>(field:K,value:GatheringDraft[K])=>{setDraft(current=>({...current,[field]:value}));setError("");};
  const gameLabels=draft.gameIds.map(gameId=>pickedGames[gameId]??allGames.data?.find(game=>game.id===gameId)?.titleFa??"بازی انتخاب‌شده");
  const selectedCafe=venues.data?.find(venue=>venue.id===draft.cafeId);
  const confirmedOthers=original?.confirmedOthers??0;
  function validate(){
    const result=gatheringDraftSchema.safeParse(draft);
    if(!result.success){
      const field=result.error.issues[0]?.path[0];
      setError(field==="startsAt"?"زمان، جا یا بازی رو مشخص کن. یکی کافیه.":field==="capacity"?"ظرفیت نمی‌تونه از تعداد فعلی کمتر باشه.":field==="endsAt"?"زمان پایان باید بعد از شروع باشه.":"اطلاعات قرار رو بررسی کن.");
      return null;
    }
    if(draft.startsAt&&new Date(draft.startsAt)<=new Date()){setError("زمانی در آینده انتخاب کن.");return null;}
    if(draft.capacity!==null&&draft.capacity<draft.existingPlayers+confirmedOthers){setError("ظرفیت نمی‌تونه از تعداد قطعی کمتر باشه.");return null;}
    return result.data;
  }
  async function publish(){
    const data=validate();if(!data)return;
    if(!session.isSuccess){setError("وضعیت ورود رو دوباره بررسی کن.");return;}
    const next=location.pathname+location.search;
    if(!session.data){navigate(signinPath(next));return;}
    if(!session.data.profile||!session.data.onboardingDone){navigate(onboardingPath(next));return;}
    setBusy(true);setError("");
    try{
      const result=publishedGatheringSchema.parse(await tableApi(id?id+"/edit":"create",id?{revision:original!.revision,draft:data}:{key,draft:data}));
      if(!id)sessionStorage.removeItem(storageKey);
      await Promise.all([client.invalidateQueries({queryKey:["discovery"]}),client.invalidateQueries({queryKey:["table-details",result.id]}),client.invalidateQueries({queryKey:["my-tables"]}),client.invalidateQueries({queryKey:["table-member"]})]);
      navigate("/tables/"+result.id,{replace:true});
    }catch(error){setError(tableError(error));}finally{setBusy(false);}
  }
  const freeSeats=draft.capacity===null?null:Math.max(0,draft.capacity-draft.existingPlayers-confirmedOthers);
  if(preview)return <div className="page-stack">
    <h1>پیش‌نمایش قرار</h1>
    <Surface className="detail-section">
      <h2>{gameLabels.join("، ")||"با هم انتخاب می‌کنیم"}</h2>
      <p>{draft.city} · {selectedCafe?.name??draft.area??"مکان نامشخص"}</p>
      <p>{draft.startsAt?new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",dateStyle:"full",timeStyle:"short"}).format(new Date(draft.startsAt)):"زمان نامشخص"}{draft.endsAt&&" تا "+tehranInput(draft.endsAt).slice(11)}</p>
      <p>{formatNumber(draft.existingPlayers+confirmedOthers)} نفر قطعی · {freeSeats===null?"ظرفیت نامشخص":formatNumber(freeSeats)+" جای خالی"}</p>
      <p>{draft.startsAt&&(draft.area||draft.cafeId)?"زمان و مکان مشخص":"در حال شکل‌گیری"} · {draft.joiningRule==="APPROVAL"?"با تأیید میزدار":"عضویت آزاد"}</p>
      <p>{draft.teaching?"آموزش داریم":"آموزش اعلام نشده"} · {bookingNames[draft.booking]}</p>
      <dl className="detail-facts">{draft.fees.map(fee=><div key={fee.source}><dt>{fee.source==="ORGANIZER"?"هزینه میزدار":"هزینه مکان"}</dt><dd>{feeText(fee)}{fee.note&&<small>{fee.note}</small>}</dd></div>)}</dl>
      {draft.description&&<p>{draft.description}</p>}
    </Surface>
    {error&&<p role="alert" className="account-error">{error}</p>}
    <Button disabled={busy||session.isPending} onClick={()=>void publish()}>{id?"ثبت تغییرات":session.data?.profile?"انتشار قرار":"ورود و انتشار قرار"}</Button>
    <Button variant="outline" onClick={()=>setPreview(false)}>ویرایش اطلاعات</Button>
  </div>;
  return <div className="page-stack">
    <h1>{id?"ویرایش قرار":"بچینیم؟"}</h1>
    <Surface className="detail-section table-editor">
      <p>شهر <strong>تهران</strong></p>
      <label>دلم می‌خواد کی بازی کنم؟<input type="datetime-local" value={tehranInput(draft.startsAt)} onChange={event=>change("startsAt",toIso(event.target.value))}/><small>ساعت تهران · اختیاری</small></label>
      <label>کجا؟<input placeholder="محله یا با هم انتخاب کنیم" value={draft.area??""} maxLength={80} onChange={event=>{setDraft(current=>({...current,area:event.target.value||null,cafeId:null,booking:event.target.value?current.booking:"UNKNOWN"}));setError("");}}/></label>
      <label>کافه (اختیاری)<select value={draft.cafeId??""} onChange={event=>{const cafe=venues.data?.find(item=>item.id===event.target.value);setDraft(current=>({...current,cafeId:cafe?.id??null,area:cafe?.area??current.area,booking:"UNKNOWN"}));}}><option value="">هنوز انتخاب نشده</option>{venues.data?.map(cafe=><option key={cafe.id} value={cafe.id}>{cafe.name} · {cafe.area}</option>)}</select></label>
      <label>چی بازی کنیم؟<input value={search} placeholder="هر بازی‌ای / جستجوی بازی" onChange={event=>setSearch(event.target.value)} maxLength={100}/></label>
      <div className="relationship-options">{games.data?.map(game=><button type="button" className={`filter-control ${draft.gameIds.includes(game.id)?"relationship-selected":""}`} key={game.id} aria-pressed={draft.gameIds.includes(game.id)} disabled={!draft.gameIds.includes(game.id)&&draft.gameIds.length>=5} onClick={()=>{setPickedGames(current=>({...current,[game.id]:game.titleFa}));change("gameIds",draft.gameIds.includes(game.id)?draft.gameIds.filter(value=>value!==game.id):[...draft.gameIds,game.id]);}}>{game.titleFa} <bdi dir="ltr">{game.titleEn}</bdi></button>)}</div>
      {gameLabels.length>0&&<p>انتخاب‌شده: {gameLabels.join("، ")}</p>}
      <label>چند نفر باشیم؟<input type="number" min={1} max={100} placeholder="هنوز معلوم نیست" value={draft.capacity??""} onChange={event=>change("capacity",event.target.value?Number(event.target.value):null)}/></label>
      <label>{id?"چند نفر همراه میزدارن؟ (با خود میزدار)":"الان چند نفریم؟ (با میزدار)"}<input type="number" min={1} max={100} value={draft.existingPlayers} onChange={event=>change("existingPlayers",Number(event.target.value))}/></label>
      {confirmedOthers>0&&<p>{formatNumber(confirmedOthers)} نفر دیگه از طریق بچینیم قطعی شدن.</p>}
      {freeSeats!==null&&<p>{formatNumber(freeSeats)} جای خالی</p>}
      <label className="editor-checkbox"><input type="checkbox" checked={draft.teaching} onChange={event=>change("teaching",event.target.checked)}/> آموزش بازی داریم</label>
    </Surface>
    <Button variant="outline" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>تنظیمات بیشتر</Button>
    {advanced&&<Surface className="detail-section table-editor">
      <label>زمان پایان<input type="datetime-local" value={tehranInput(draft.endsAt)} onChange={event=>change("endsAt",toIso(event.target.value))}/></label>
      <label>نحوه عضویت<select value={draft.joiningRule} onChange={event=>change("joiningRule",event.target.value as GatheringDraft["joiningRule"])}><option value="APPROVAL">با تأیید میزدار</option><option value="INSTANT">عضویت آزاد</option></select></label>
      <label>سطح بازیکن<select value={draft.experience} onChange={event=>change("experience",event.target.value as GatheringDraft["experience"])}><option value="ANY">همه سطح‌ها</option><option value="BEGINNER_FRIENDLY">تازه‌کارها خوش اومدن</option><option value="EXPERIENCED">باتجربه</option></select></label>
      <label>ترجیح جمع<select value={draft.groupPreference} onChange={event=>change("groupPreference",event.target.value as GatheringDraft["groupPreference"])}>{Object.entries({ANY:"بدون ترجیح",WOMEN:"بانوان",MEN:"آقایان",MIXED:"مختلط",FAMILY:"خانوادگی"}).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
      <label>حداقل سن<input type="number" min={0} max={120} value={draft.minimumAge??""} onChange={event=>change("minimumAge",event.target.value?Number(event.target.value):null)}/></label>
      <label>حداکثر سن<input type="number" min={0} max={120} value={draft.maximumAge??""} onChange={event=>change("maximumAge",event.target.value?Number(event.target.value):null)}/></label>
      <label>رزرو مکان<select value={draft.booking} disabled={!draft.area&&!draft.cafeId} onChange={event=>change("booking",event.target.value as GatheringDraft["booking"])}>{Object.entries(bookingNames).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
      {draft.fees.map((fee,index)=><fieldset key={fee.source} className="detail-section"><legend>{fee.source==="ORGANIZER"?"هزینه میزدار":"هزینه مکان"}</legend><select aria-label={fee.source==="ORGANIZER"?"نوع هزینه میزدار":"نوع هزینه مکان"} value={fee.kind} onChange={event=>change("fees",draft.fees.map((item,i)=>i===index?{...item,kind:event.target.value as GatheringFee["kind"],amountToman:null}:item))}>{Object.entries(feeNames).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>
      {(fee.kind==="FIXED"||fee.kind==="HOURLY")&&<label>مبلغ تومان<input type="number" min={1} max={100000000} value={fee.amountToman??""} onChange={event=>change("fees",draft.fees.map((item,i)=>i===index?{...item,amountToman:event.target.value?Number(event.target.value):null}:item))}/></label>}
      <label>توضیح هزینه<input maxLength={200} value={fee.note??""} onChange={event=>change("fees",draft.fees.map((item,i)=>i===index?{...item,note:event.target.value||null}:item))}/></label></fieldset>)}
      <label>توضیحات<textarea maxLength={800} value={draft.description??""} onChange={event=>change("description",event.target.value||null)}/></label>
    </Surface>}
    {error&&<p role="alert" className="account-error">{error}</p>}
    <Button onClick={()=>{if(validate())setPreview(true);}}>پیش‌نمایش قرار</Button>
    <Link className="ui-button ui-button--quiet" to={id?"/tables/"+id:returnPath}>برگشت</Link>
  </div>;
}
