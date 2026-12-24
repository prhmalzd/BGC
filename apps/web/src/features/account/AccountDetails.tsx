import { useState } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { Link,useNavigate } from "react-router-dom";
import { Bell,BookOpen,Coffee,Dices,Settings,Sparkles,UserRound } from "lucide-react";
import { gameOptionSchema,inboxSchema,privateProfileSchema,profileEditSchema } from "@bg/contracts";
import type { ProfileEdit } from "@bg/contracts";
import { Badge,Button,Surface } from "../../ui/primitives";
import { formatNumber } from "../../ui/format";
import { accountApi,ApiError,sessionKey,useSession } from "./api";
import { gamesApi } from "../games/api";

async function meApi(path:string,body?:unknown,signal?:AbortSignal):Promise<unknown>{
  const response=await fetch("/api/v1/me/"+path,{
    method:body===undefined?"GET":"POST",headers:body===undefined?undefined:{"Content-Type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body),credentials:"same-origin",cache:"no-store",signal,
  });
  if(!response.ok)throw new ApiError(response.status);
  return response.json();
}

export function useInbox(){
  const session=useSession();
  const userId=session.data?.profile?.id;
  return useQuery({queryKey:["inbox",userId],enabled:!!userId&&!!session.data?.onboardingDone,refetchInterval:30000,
    queryFn:async({signal})=>inboxSchema.parse(await meApi("alerts",undefined,signal))});
}

const roles={PLAYER:"بازیکن",COLLECTOR:"کلکسیونر",TEACHER:"مدرس بازی",ORGANIZER:"برگزارکننده",CAFE_OWNER:"صاحب کافه"};
const styles={CASUAL:"دورهمی و سبک",STRATEGY:"استراتژیک",COOPERATIVE:"همکاری",PARTY:"مهمانی"};
const avatars={DICE:{Icon:Dices,label:"تاس"},BOOK:{Icon:BookOpen,label:"کتاب"},COFFEE:{Icon:Coffee,label:"فنجان"},SPARK:{Icon:Sparkles,label:"درخشش"}};
type PrivateProfile=ReturnType<typeof privateProfileSchema.parse>;

export function ProfileDetailsPage(){
  const session=useSession();
  const id=session.data?.profile?.id;
  const query=useQuery({queryKey:["private-profile",id],enabled:!!id,
    queryFn:async({signal})=>privateProfileSchema.parse(await meApi("profile",undefined,signal))});
  if(query.isPending)return <p role="status">در حال بارگذاری پروفایل…</p>;
  if(query.isError)return <Button variant="outline" onClick={()=>void query.refetch()}>دوباره تلاش کن</Button>;
  return <ProfileEditor key={query.data.id} profile={query.data}/>;
}

function ProfileEditor({profile}:{profile:PrivateProfile}){
  const client=useQueryClient();
  const [draft,setDraft]=useState<ProfileEdit|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  function change<K extends keyof ProfileEdit>(key:K,value:ProfileEdit[K]){
    setDraft(current=>current?{...current,[key]:value}:current);
  }
  async function save(){
    const parsed=profileEditSchema.safeParse(draft);
    if(!parsed.success){setError("اسم نمایشی باید بین ۲ تا ۴۰ حرف باشه.");return;}
    setBusy(true);setError("");
    try{
      const result=privateProfileSchema.parse(await meApi("profile",parsed.data));
      client.setQueryData(["private-profile",profile.id],result);
      await client.invalidateQueries({queryKey:sessionKey});
      setDraft(null);
    }catch{setError("تغییرات ذخیره نشدن. دوباره امتحان کن.");}
    finally{setBusy(false);}
  }
  const Avatar=profile.avatar?avatars[profile.avatar].Icon:UserRound;
  return <div className="page-stack">
    <Surface className="account-panel">
      <div className="profile-heading">
        <span className="placeholder-icon"><Avatar size={28} aria-hidden="true"/></span>
        <div><h1>{profile.nickname}</h1><p className="detail-muted">{profile.city}</p></div>
      </div>
      {draft?<form className="account-form" onSubmit={event=>{event.preventDefault();void save();}}>
        <label>اسم نمایشی<input value={draft.nickname} maxLength={40} onChange={event=>change("nickname",event.target.value)}/></label>
        <label>معرفی کوتاه<textarea value={draft.bio??""} maxLength={280} rows={3} onChange={event=>change("bio",event.target.value)}/></label>
        <fieldset><legend>آواتار</legend><div className="relationship-options">{Object.entries(avatars).map(([key,{Icon,label}])=>{
          const value=key as NonNullable<ProfileEdit["avatar"]>;
          return <Button key={key} variant={draft.avatar===value?"primary":"outline"} aria-pressed={draft.avatar===value} onClick={()=>change("avatar",draft.avatar===value?null:value)}><Icon size={18}/>{label}</Button>;
        })}</div></fieldset>
        <fieldset><legend>نقش‌ها</legend><div className="relationship-options">{Object.entries(roles).map(([key,label])=>{
          const value=key as ProfileEdit["tags"][number];const selected=draft.tags.includes(value);
          return <Button key={key} variant={selected?"primary":"outline"} aria-pressed={selected} onClick={()=>change("tags",selected?draft.tags.filter(tag=>tag!==value):[...draft.tags,value])}>{label}</Button>;
        })}</div></fieldset>
        <label>سبک بازی<select value={draft.playStyle??""} onChange={event=>change("playStyle",(event.target.value||null) as ProfileEdit["playStyle"])}><option value="">هنوز انتخاب نکردم</option>{Object.entries(styles).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        {error&&<p role="alert" className="account-error">{error}</p>}
        <div className="game-actions"><Button type="submit" disabled={busy}>ذخیره تغییرات</Button><Button variant="outline" disabled={busy} onClick={()=>{setDraft(null);setError("");}}>انصراف</Button></div>
      </form>:<>
        {profile.bio&&<p className="detail-description">{profile.bio}</p>}
        {profile.tags.length>0&&<div className="relationship-options">{profile.tags.map(tag=><Badge key={tag} tone="success">{roles[tag]}</Badge>)}</div>}
        {profile.playStyle&&<p>سبک بازی · {styles[profile.playStyle]}</p>}
        <Button variant="outline" onClick={()=>setDraft(profileEditSchema.parse(profile))}>ویرایش پروفایل</Button>
      </>}
    </Surface>
    <Surface className="detail-section"><h2>بازی‌های موردعلاقه</h2>
      {profile.favorites.length?<div className="relationship-options">{profile.favorites.map(game=><Link key={game.id} className="ui-button ui-button--outline" to={"/games/"+game.id}>{game.titleFa}</Link>)}</div>:<p className="detail-muted">هنوز بازی موردعلاقه‌ای ثبت نکردی.</p>}
      <Link className="ui-button ui-button--outline" to="/me/shelf">قفسه من</Link>
    </Surface>
    <Link className="ui-button ui-button--outline" to="/me/settings"><Settings size={18}/> تنظیمات</Link>
  </div>;
}

export function SettingsPage(){
  const session=useSession();
  const client=useQueryClient();
  const navigate=useNavigate();
  const id=session.data?.profile?.id;
  const list=useQuery({queryKey:["game-subscriptions",id],enabled:!!id,
    queryFn:async({signal})=>gameOptionSchema.array().parse(await meApi("subscriptions",undefined,signal))});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function disableAlert(gameId:string){
    setBusy(true);setError("");
    try{
      await gamesApi("/"+gameId+"/alerts",{enabled:false});
      await Promise.all([client.invalidateQueries({queryKey:["game-subscriptions",id]}),client.invalidateQueries({queryKey:["game-personal",id,gameId]})]);
    }catch{setError("تغییر اعلان ذخیره نشد.");}finally{setBusy(false);}
  }
  async function signOut(){
    setBusy(true);setError("");
    try{await accountApi("logout",{});client.clear();client.setQueryData(sessionKey,null);navigate("/",{replace:true});}
    catch{setError("خروج انجام نشد. دوباره امتحان کن.");}finally{setBusy(false);}
  }
  return <div className="page-stack"><h1>تنظیمات</h1>
    <Surface className="detail-section"><h2>حریم خصوصی</h2><p>شماره موبایل و جزئیات پروفایل خصوصی‌اند. میزدار هنگام بررسی درخواست، اسم نمایشی‌ات رو می‌بینه.</p></Surface>
    <Surface className="detail-section"><h2>اعلان بازی‌ها</h2><p className="detail-muted">اعلان‌ها داخل بچینیم نمایش داده می‌شن.</p>
      {list.isPending?<p role="status">در حال بارگذاری…</p>:list.isError?<Button variant="outline" onClick={()=>void list.refetch()}>دوباره تلاش کن</Button>:list.data.length?list.data.map(game=><div className="request-row" key={game.id}><Link to={"/games/"+game.id}>{game.titleFa}</Link><Button variant="outline" disabled={busy} onClick={()=>void disableAlert(game.id)}>خاموش کردن اعلان</Button></div>):<p>اعلان بازی فعالی نداری.</p>}
      <Link className="ui-button ui-button--outline" to="/me/alerts">صندوق اعلان‌ها</Link>
    </Surface>
    {error&&<p role="alert" className="account-error">{error}</p>}
    <Button variant="quiet" disabled={busy} onClick={()=>void signOut()}>خروج از حساب</Button>
  </div>;
}

const messages={REQUESTED:"درخواست تازه‌ای برای میزت ثبت شد",ACCEPTED:"میزدار درخواستت رو پذیرفت",DECLINED:"میزدار درخواستت رو نپذیرفت",CHANGED:"جزئیات قرار تغییر کرد",CANCELLED:"قرار لغو شد",GAME_MATCH:"برای یکی از بازی‌هات میز جدید چیدن"};
const dateFormat=new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",dateStyle:"short",timeStyle:"short"});
export function AlertsPage(){
  const inbox=useInbox();
  const client=useQueryClient();
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function read(id?:string,tableId?:string|null){
    setBusy(true);setError("");
    try{await meApi("alerts/read",id?{id}:{});await client.invalidateQueries({queryKey:["inbox"]});if(tableId)navigate("/tables/"+tableId,{state:{from:"/me/alerts"}});}
    catch{setError("اعلان به‌روز نشد. دوباره امتحان کن.");}
    finally{setBusy(false);}
  }
  return <div className="page-stack"><div className="local-status-heading"><h1>اعلان‌ها</h1>
    {!!inbox.data?.unread&&<Button variant="quiet" disabled={busy} onClick={()=>void read()}>خواندن همه</Button>}
    </div>
    {error&&<p role="alert" className="account-error">{error}</p>}
    {inbox.isPending?<p role="status">در حال بارگذاری…</p>:inbox.isError?<Button variant="outline" onClick={()=>void inbox.refetch()}>دوباره تلاش کن</Button>:inbox.data.items.length?
      <section className="table-list" aria-label="اعلان‌ها">{inbox.data.items.map(item=><Surface key={item.id} className="detail-section">
        <div className="local-status-heading"><h2>{item.title??"قرار در دسترس نیست"}</h2>{!item.readAt&&<Badge tone="success">جدید</Badge>}</div>
        <p>{item.tableId?messages[item.kind]:"این اعلان دیگه به قرار عمومی دسترسی نداره."}</p>
        <time className="detail-muted" dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
        {item.tableId?<Button variant="outline" disabled={busy} onClick={()=>void read(item.id,item.tableId)}>دیدن قرار</Button>:!item.readAt&&<Button variant="quiet" disabled={busy} onClick={()=>void read(item.id)}>خواندم</Button>}
      </Surface>)}</section>:<Surface className="discovery-message"><Bell size={26} aria-hidden="true"/><h2>هنوز اعلانی نداری</h2><Link className="ui-button ui-button--primary" to="/">پیدا کن</Link></Surface>}
  </div>;
}
