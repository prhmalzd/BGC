import { useState } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { tableMemberSchema,myTableSchema } from "@bg/contracts";
import type { TableDetails,ParticipationStatus } from "@bg/contracts";
import { Button,Surface,Badge } from "../../ui/primitives";
import { onboardingPath,signinPath,useSession } from "../account/api";
import { tableApi,tableError } from "./api";
import { tableTime } from "../discover/TableCard";

const statusNames:Record<ParticipationStatus,string>={
  INTERESTED:"علاقه‌مندم",PENDING:"درخواستت فرستاده شد",CONFIRMED:"جات سر میزه",WITHDRAWN:"انصراف دادی",DECLINED:"درخواست پذیرفته نشد"
};
export function TableMembership({table,closed}:{table:TableDetails;closed:boolean}){
  const session=useSession();
  const client=useQueryClient();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirm,setConfirm]=useState<"cancel"|"withdraw"|null>(null);
  const profile=session.data?.profile;
  const next="/tables/"+table.id;
  const member=useQuery({queryKey:["table-member",table.id,profile?.id],enabled:!!profile&&!!session.data?.onboardingDone,
    queryFn:async({signal})=>tableMemberSchema.parse(await tableApi(table.id+"/member",undefined,signal))});
  async function act(action:string,body:unknown={}){
    setBusy(true);setError("");setConfirm(null);
    try {await tableApi(table.id+"/"+action,body);}
    catch(error){setError(tableError(error));}
    finally{
      await Promise.all([client.invalidateQueries({queryKey:["table-details",table.id]}),client.invalidateQueries({queryKey:["table-member",table.id]}),client.invalidateQueries({queryKey:["my-tables"]}),client.invalidateQueries({queryKey:["discovery"]})]);
      setBusy(false);
    }
  }
  const similar=table.games[0]?"/?"+new URLSearchParams({q:table.games[0].titleEn}):"/";
  if(session.isPending)return <p role="status">در حال بررسی ورود…</p>;
  if(session.isError)return <Button variant="outline" onClick={()=>void session.refetch()}>بررسی دوباره ورود</Button>;
  if(!profile||!session.data?.onboardingDone)return closed
    ? <Link className="ui-button ui-button--primary" to={similar}>پیدا کردن میزهای مشابه</Link>
    : <Link className="ui-button ui-button--primary" to={session.data?onboardingPath(next):signinPath(next)}>{table.plan==="FORMING"?"علاقه دارم":"پایه‌ام"} · ورود</Link>;
  if(member.isPending)return <p role="status">در حال بررسی عضویت…</p>;
  if(member.isError)return <Button variant="outline" onClick={()=>void member.refetch()}>بررسی دوباره عضویت</Button>;
  const own=member.data;
  const tentative=table.plan==="FORMING"||table.capacity===null;
  const canWithdraw=own.status==="PENDING"||own.status==="CONFIRMED"||own.status==="INTERESTED";
  const planOpen=(table.plan==="FORMING"||table.plan==="SCHEDULED")&&(!table.startsAt||new Date(table.startsAt)>new Date());
  return <div className="page-stack">
    <Surface className="detail-section">
      {own.host?<><h2>مدیریت قرار</h2>
        {planOpen&&<><Link className="ui-button ui-button--outline" to={next+"/edit"}>ویرایش قرار</Link>
        {own.requests.length>0&&<div className="page-stack"><h2>درخواست‌های عضویت</h2>{own.requests.map(request=><div className="request-row" key={request.id}><strong>{request.nickname}</strong><Button disabled={busy||closed||table.plan!=="SCHEDULED"||table.capacity===null} onClick={()=>void act("decision",{revision:table.revision,userId:request.id,accept:true})}>تأیید</Button><Button variant="outline" disabled={busy} onClick={()=>void act("decision",{revision:table.revision,userId:request.id,accept:false})}>رد</Button></div>)}</div>}
        <Button variant="outline" disabled={busy} onClick={()=>setConfirm("cancel")}>لغو قرار</Button></>}
      </>:<>
        {own.status&&<Badge tone={own.status==="CONFIRMED"?"success":own.status==="DECLINED"?"danger":"neutral"}>{statusNames[own.status]}</Badge>}
        {own.status==="PENDING"&&<p>منتظر تأیید میزدار باش. هنوز صندلی قطعی نداری.</p>}
        {own.status==="INTERESTED"&&<p>علاقه‌ات ثبت شده، هنوز صندلی قطعی نداری.</p>}
        {!closed&&(!own.status||own.status==="WITHDRAWN"||(own.status==="INTERESTED"&&!tentative))&&<Button disabled={busy} onClick={()=>void act("join",{revision:table.revision})}>{tentative?"علاقه دارم":own.status==="INTERESTED"?"تأیید برنامه و درخواست عضویت":"پایه‌ام"}</Button>}
        {planOpen&&canWithdraw&&<Button variant="outline" disabled={busy} onClick={()=>setConfirm("withdraw")}>انصراف از قرار</Button>}
        {closed&&<Link className="ui-button ui-button--primary" to={similar}>پیدا کردن میزهای مشابه</Link>}
      </>}
      {confirm&&<div className="detail-section"><p>{confirm==="cancel"?"قرار برای همه لغو می‌شه. مطمئنی؟":"می‌خوای از این قرار انصراف بدی؟"}</p><Button disabled={busy} onClick={()=>void act(confirm,confirm==="cancel"?{revision:table.revision}:{})}>تأیید</Button><Button variant="quiet" onClick={()=>setConfirm(null)}>برگشت</Button></div>}
      {error&&<p className="account-error" role="alert">{error}</p>}
    </Surface>
    {own.updates.length>0&&<Surface className="detail-section"><h2>خبرهای قرار</h2>{own.updates.map(update=><p key={update.id}>{update.kind==="CANCELLED"?"قرار لغو شد":"جزئیات قرار به‌روزرسانی شد"} · {new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",dateStyle:"short",timeStyle:"short"}).format(new Date(update.createdAt))}</p>)}</Surface>}
  </div>;
}

export function MyTablesPage(){
  const session=useSession();
  const [filter,setFilter]=useState<"all"|"upcoming"|"pending"|"hosting">("all");
  const data=useQuery({queryKey:["my-tables",session.data?.profile?.id],queryFn:async({signal})=>myTableSchema.array().parse(await tableApi("mine",undefined,signal)),enabled:!!session.data?.profile});
  const rows=data.data?.filter(item=>filter==="all"||filter==="hosting"&&item.host||filter==="pending"&&(item.status==="PENDING"||item.status==="INTERESTED")||filter==="upcoming"&&(item.table.plan==="SCHEDULED"||item.table.plan==="FORMING")&&(item.host||item.status==="CONFIRMED"))??[];
  return <div className="page-stack"><h1>قرارهام</h1>
    <div className="relationship-options">{Object.entries({all:"همه",upcoming:"پیش رو",pending:"درخواست‌ها",hosting:"میزهای من"}).map(([value,label])=><button type="button" className={`filter-control ${value===filter?"relationship-selected":""}`} aria-pressed={value===filter} key={value} onClick={()=>setFilter(value as typeof filter)}>{label}</button>)}</div>
    {data.isPending?<p role="status">در حال بارگذاری…</p>:data.isError?<Button variant="outline" onClick={()=>void data.refetch()}>دوباره تلاش کن</Button>:rows.length===0?<Surface className="discovery-message"><p>هنوز قراری اینجا نداری.</p><Link className="ui-button ui-button--primary" to="/">پیدا کن</Link><Link className="ui-button ui-button--outline" to="/tables/new">میز بچین</Link></Surface>:rows.map(({table,host,status})=>
      <Link key={table.id} className="my-table-link" to={"/tables/"+table.id} state={{from:"/me/tables"}}><Surface className="detail-section"><h2>{table.games.map(game=>game.titleFa).join("، ")||"قرار بازی"}</h2><p>{tableTime(table.startsAt).day} {tableTime(table.startsAt).time} · {table.area??"مکان نامشخص"}</p><div className="relationship-options">{table.plan==="CANCELLED"?<Badge tone="danger">لغو شده</Badge>:table.plan==="COMPLETED"?<Badge>برگزار شده</Badge>:null}{host?<Badge tone="success">میزدار</Badge>:status&&<Badge>{statusNames[status]}</Badge>}</div></Surface></Link>)}
  </div>;
}
