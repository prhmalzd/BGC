import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { ArrowRight, Check, Search, UserRound } from "lucide-react";
import { challengeSchema, gameOptionSchema, normalizeDigits, phoneSchema, profileInputSchema, sessionSchema, discoveryResponseSchema } from "@bg/contracts";
import type { AccountSession, GameRelationships, GameOption, PublicTable } from "@bg/contracts";
import { emptyGameRelationships } from "@bg/contracts";
import { RelationshipChoices,relationshipOptions } from "../games/RelationshipChoices";
import { Button, Surface } from "../../ui/primitives";
import { formatNumber } from "../../ui/format";
import { GameCover, TableCard } from "../discover/TableCard";
import { accountApi, ApiError, onboardingPath, safeNext, sessionKey, signinPath, useSession } from "./api";

function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429) return "کمی صبر کن و دوباره امتحان کن.";
    if (error.status === 401) return "کد اشتباهه یا منقضی شده. دوباره امتحان کن.";
    if (error.status === 503) return "ارسال پیامک فعلاً در دسترس نیست.";
  }
  return "مشکلی پیش اومد. دوباره امتحان کن.";
}

export function SignInPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<ReturnType<typeof challengeSchema.parse> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));

  async function send() {
    if (!phoneSchema.safeParse(phone).success) { setError("شماره موبایل ایران رو درست وارد کن."); return; }
    setBusy(true); setError("");
    try {
      const result = challengeSchema.parse(await accountApi("start", { phone }));
      setChallenge(result); setCode(""); setRetryAt(Date.now() + result.retryAfter * 1000);
    } catch (error) { setError(message(error)); }
    finally { setBusy(false); }
  }

  async function verify() {
    if (!challenge || !/^\d{6}$/.test(normalizeDigits(code))) { setError("کد ۶ رقمی رو وارد کن."); return; }
    setBusy(true); setError("");
    try {
      const account = sessionSchema.parse(await accountApi("verify", { challengeId: challenge.challengeId, code }));
      queryClient.setQueryData(sessionKey, account);
      navigate(account.profile && account.onboardingDone ? next : onboardingPath(next), { replace: true });
    } catch (error) { setError(message(error)); }
    finally { setBusy(false); }
  }

  if (session.data) return <Navigate to={session.data.profile && session.data.onboardingDone ? next : onboardingPath(next)} replace />;
  return <div className="account-page page-stack">
    <Link to={next} className="preview-back"><ArrowRight size={18} /> برگشت</Link>
    <Surface className="account-panel">
      <img src="/logo.svg" width="48" height="48" alt="" />
      <h1>{challenge ? "کد رو وارد کن" : "به بچینیم خوش اومدی!"}</h1>
      <p className="detail-muted">{challenge ? "کد تأیید برای شماره‌ایه که وارد کردی." : "با شماره موبایلت وارد شو. شماره‌ات خصوصی می‌مونه."}</p>
      <form className="account-form" onSubmit={event => { event.preventDefault(); void (challenge ? verify() : send()); }}>
        {challenge ? <>
          <label>کد تأیید<input autoComplete="one-time-code" inputMode="numeric" dir="ltr" value={code} maxLength={6} onChange={event => setCode(normalizeDigits(event.target.value).replace(/\D/g,""))} /></label>
          {challenge.devCode && <div className="dev-code" role="status">کد آزمایشی محلی: <strong dir="ltr">{challenge.devCode}</strong></div>}
          <Button type="submit" disabled={busy}>تأیید و ادامه</Button>
          <Button variant="outline" disabled={busy || remaining > 0} onClick={() => void send()}>{remaining ? `ارسال دوباره تا ${formatNumber(remaining)} ثانیه` : "ارسال دوباره کد"}</Button>
          <Button variant="quiet" disabled={busy} onClick={() => { setChallenge(null); setCode(""); setError(""); }}>تغییر شماره</Button>
        </> : <>
          <label>شماره موبایل<input autoComplete="tel" inputMode="tel" dir="ltr" placeholder="09123456789" value={phone} onChange={event => setPhone(event.target.value)} /></label>
          <Button type="submit" disabled={busy}>دریافت کد تأیید</Button>
        </>}
        {error && <p role="alert" className="account-error">{error}</p>}
      </form>
    </Surface>
  </div>;
}


function GameSelection({ next, alreadyDone }: { next: string; alreadyDone: boolean }) {
  const [search, setSearch] = useState("");
  const [choices, setChoices] = useState<{game:GameOption; flags:GameRelationships}[]>([]);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const client = useQueryClient();
  const games = useQuery({ queryKey:["onboarding-games",search], queryFn:async ({signal}) => gameOptionSchema.array().parse(await accountApi("games?" + new URLSearchParams({q:search}), undefined, signal)), enabled: !alreadyDone });
  const matches = useQuery({
    queryKey:["onboarding-matches",choices.map(item=>item.game.id)],
    enabled:finished,
    queryFn:async ({signal}) => {
      const results = await Promise.all(choices.map(async ({game}) => {
        const response = await fetch("/api/v1/tables?" + new URLSearchParams({gameId:game.id}),{signal});
        if (!response.ok) throw new Error("Unable to load matches");
        return discoveryResponseSchema.parse(await response.json()).tables;
      }));
      return [...new Map<string,PublicTable>(results.flat().map(table=>[table.id,table])).values()];
    },
  });
  async function finish(skip = false) {
    setError("");
    if (!skip && choices.some(({flags})=>!relationshipOptions.some(([key])=>flags[key]))) { setError("برای هر بازی حداقل یه گزینه انتخاب کن."); return; }
    setBusy(true);
    try {
      const account = sessionSchema.parse(await accountApi("onboarding",{games:skip?[]:choices.map(item=>item.flags)}));
      if (skip || !choices.length) { client.setQueryData(sessionKey,account); navigate(next,{replace:true}); }
      else { setFinished(true); client.setQueryData(sessionKey,account); }
    } catch(error) { setError(message(error)); }
    finally { setBusy(false); }
  }
  if (finished) return <div className="page-stack"><h1>ردیفه!</h1>
    {matches.isPending ? <p role="status">در حال پیدا کردن میزها…</p> : matches.isError ? <Surface><p>نتونستیم میزها رو بررسی کنیم.</p><Button variant="outline" onClick={()=>void matches.refetch()}>دوباره تلاش کن</Button></Surface> : matches.data.length ? <><h2>برای بازی‌هات میز پیدا کردیم</h2>{matches.data.map(table=><TableCard key={table.id} table={table} from="/" />)}</> : <Surface className="discovery-message"><h2>هنوز برای این بازی‌ها میزی نیست</h2><Link className="ui-button ui-button--primary" to={"/tables/new?" + new URLSearchParams({q:choices[0].game.titleEn})}>میز بچین</Link></Surface>}
    <Link className="ui-button ui-button--primary" to="/">پیدا کردن میزهای دیگه</Link>
    {next!=="/" && <Link className="ui-button ui-button--outline" to={next}>ادامه به بخش قبلی</Link>}
  </div>;
  if(alreadyDone) return <Navigate to={next} replace/>;
  return <div className="page-stack">
    <h1>تا سه تا بازی انتخاب کن</h1><p className="detail-muted">بعداً می‌تونی بازی‌های بیشتری اضافه کنی. انتخاب بازی اختیاریه.</p>
    <label className="discovery-search"><Search size={20} /><input aria-label="جستجوی بازی" placeholder="اسم بازی رو جستجو کن" value={search} maxLength={100} onChange={event=>setSearch(event.target.value)} /></label>
    <p>{formatNumber(choices.length)} از ۳ بازی انتخاب شده</p>
    {games.isPending ? <p role="status">در حال بارگذاری…</p> : games.isError ? <Button variant="outline" onClick={()=>void games.refetch()}>دوباره تلاش کن</Button> : games.data.length===0 ? <p>بازی پیدا نشد.</p> : <div className="onboarding-game-grid">{games.data.map(game=>{
      const selected=choices.some(item=>item.game.id===game.id);
      return <button key={game.id} type="button" className={`game-choice ${selected?"game-choice--selected":""}`} aria-pressed={selected} disabled={!selected&&choices.length===3} onClick={()=>setChoices(current=>selected?current.filter(item=>item.game.id!==game.id):[...current,{game,flags:emptyGameRelationships(game.id)}])}>
        <GameCover game={game} /><span>{game.titleFa} <bdi dir="ltr">{game.titleEn}</bdi></span>{selected&&<Check size={18} aria-hidden="true" />}
      </button>;
    })}</div>}
    {choices.map(({game,flags})=><Surface key={game.id} className="relationship-panel"><h2>{game.titleFa} <bdi dir="ltr">{game.titleEn}</bdi></h2><RelationshipChoices value={flags} onChange={next=>setChoices(current=>current.map(item=>item.game.id===game.id?{...item,flags:next}:item))}/></Surface>)}
    {error&&<p role="alert" className="account-error">{error}</p>}
    <Button disabled={busy||!choices.length} onClick={()=>void finish()}>ردیفه</Button><Button variant="quiet" disabled={busy} onClick={()=>void finish(true)}>فعلاً بی‌خیال</Button>
  </div>;
}

function ProfileSetup({ account,next }: {account:AccountSession; next:string}) {
  const [nickname,setNickname]=useState(account.profile?.nickname??"");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const client=useQueryClient();
  const navigate=useNavigate();
  async function save() {
    const parsed=profileInputSchema.safeParse({nickname,city:"تهران"});
    if(!parsed.success){setError("اسم نمایشی باید بین ۲ تا ۴۰ حرف باشه.");return;}
    setBusy(true);setError("");
    try{
      let updated=sessionSchema.parse(await accountApi("profile",parsed.data));
      if(next.startsWith("/tables/")){
        updated=sessionSchema.parse(await accountApi("onboarding",{games:[]}));
        client.setQueryData(sessionKey,updated);navigate(next,{replace:true});
      }else client.setQueryData(sessionKey,updated);
    }catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <Surface className="account-panel"><h1>چی صدات کنیم؟</h1><p className="detail-muted">یه اسم نمایشی برای دورهمی‌های بازی انتخاب کن.</p>
    <form className="account-form" onSubmit={event=>{event.preventDefault();void save();}}>
      <label>اسم نمایشی<input value={nickname} maxLength={40} onChange={event=>setNickname(event.target.value)} /></label>
      <label>شهر<select defaultValue="تهران"><option>تهران</option></select></label>
      {error&&<p role="alert" className="account-error">{error}</p>}<Button type="submit" disabled={busy}>ادامه</Button>
    </form>
  </Surface>;
}

export function OnboardingPage() {
  const session=useSession();
  const [params]=useSearchParams();
  const next=safeNext(params.get("next"));
  if(session.isPending) return <p role="status">در حال بررسی ورود…</p>;
  if(session.isError) return <Button onClick={()=>void session.refetch()}>دوباره تلاش کن</Button>;
  if(!session.data) return <Navigate to={signinPath(next)} replace/>;
  return <div className="account-page">{session.data.profile
    ? next.startsWith("/tables/") && !session.data.onboardingDone
      ? <ResumeTable next={next}/>
      : <GameSelection next={next} alreadyDone={session.data.onboardingDone}/>
    : <ProfileSetup account={session.data} next={next}/>}</div>;
}

function ResumeTable({next}:{next:string}) {
  const client=useQueryClient();
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function resume() {
    setBusy(true);setError("");
    try {
      const account=sessionSchema.parse(await accountApi("onboarding",{games:[]}));
      client.setQueryData(sessionKey,account);
      navigate(next,{replace:true});
    }catch(error){setError(message(error));}finally{setBusy(false);}
  }
  return <Surface className="account-panel"><h1>برگردیم به قرار بازی</h1><p>بازی‌ها رو بعداً هم می‌تونی به قفسه‌ات اضافه کنی.</p><Button disabled={busy} onClick={()=>void resume()}>ادامه</Button>{error&&<p role="alert" className="account-error">{error}</p>}</Surface>;
}

export function AccountGate({children}: {children:React.ReactNode}) {
  const {pathname,search}=useLocation(); const session=useSession();
  const next=pathname+search;
  if(session.isPending) return <p role="status">در حال بررسی ورود…</p>;
  if(session.isError) return <Button onClick={()=>void session.refetch()}>دوباره تلاش کن</Button>;
  if(!session.data) return <Navigate to={signinPath(next)} replace/>;
  if(!session.data.profile||!session.data.onboardingDone) return <Navigate to={onboardingPath(next)} replace/>;
  return children;
}

export function ProfilePage() {
  const session=useSession();const client=useQueryClient();const navigate=useNavigate();
  const [error,setError]=useState("");const [busy,setBusy]=useState(false);
  async function logout(){setBusy(true);setError("");try{await accountApi("logout",{});client.setQueryData(sessionKey,null);navigate("/",{replace:true});}catch(error){setError(message(error));}finally{setBusy(false);}}
  return <Surface className="account-panel"><span className="placeholder-icon"><UserRound size={28}/></span><h1>{session.data?.profile?.nickname}</h1><p>{session.data?.profile?.city}</p><Link className="ui-button ui-button--outline" to="/me/shelf">قفسه من</Link><Button variant="quiet" disabled={busy} onClick={()=>void logout()}>خروج از حساب</Button>{error&&<p role="alert">{error}</p>}</Surface>;
}
