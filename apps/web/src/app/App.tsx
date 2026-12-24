import { Bell, CalendarDays, Dices, Plus, Search, UserRound, MapPin, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useLayoutEffect, useRef } from "react";
import { Button, Surface } from "../ui/primitives";
import type { ReactNode } from "react";
import { DiscoverPage } from "../features/discover/DiscoverPage";
import { TableDetailsPage } from "../features/tables/TableDetailsPage";
import { AccountGate, OnboardingPage, SignInPage } from "../features/account/AccountPages";
import { AlertsPage,ProfileDetailsPage,SettingsPage,useInbox } from "../features/account/AccountDetails";
import { formatNumber } from "../ui/format";
import { TableEditorPage } from "../features/tables/TableEditor";
import { MyTablesPage } from "../features/tables/TableMembership";
import { GameDetailPage,GamesPage,ShelfPage } from "../features/games/GamePages";

const destinations = [
  { path: "/", label: "پیدا کن", Icon: Search },
  { path: "/me/tables", label: "قرارهام", Icon: CalendarDays },
  { path: "/tables/new", label: "میز بچین", Icon: Plus },
  { path: "/games", label: "بازی‌ها", Icon: Dices },
  { path: "/me", label: "پروفایل", Icon: UserRound },
];

function Navigation() {
  const location = useLocation();
  return <nav className="bottom-nav" aria-label="ناوبری اصلی">
    {destinations.map(({ path, label, Icon }) => <NavLink key={path} end={path!=="/games"} to={path}
      state={path === "/tables/new" ? { from: location.pathname + location.search } : undefined}
      className={({ isActive }) => `nav-item ${path === "/tables/new" ? "nav-create" : ""} ${isActive || (path==="/games" && location.pathname==="/me/shelf") || (path==="/me" && location.pathname==="/me/settings") ? "nav-item--active" : ""}`}>
      <span className="nav-icon"><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span><span>{label}</span>
    </NavLink>)}
  </nav>;
}

function Header() {
  const {data}=useInbox();
  const unread=data?.unread??0;
  return <header className="app-header">
    <Link className="brand" to="/" aria-label="بچینیم، صفحه اصلی"><img src="/logo.svg" width="36" height="36" alt="" /><span>بچینیم</span></Link>
    <span className="header-divider" aria-hidden="true" />
    <span className="city"><MapPin size={19} aria-hidden="true" /> تهران</span>
    <NavLink className="icon-link header-alerts" to="/me/alerts" aria-label={unread?`اعلان‌ها، ${formatNumber(unread)} خوانده‌نشده`:"اعلان‌ها"}><Bell size={23} aria-hidden="true" />{unread>0&&<span className="unread-badge" aria-hidden="true">{unread>99?"+۹۹":formatNumber(unread)}</span>}</NavLink>
  </header>;
}

function ScrollRestoration() {
  const { pathname, search } = useLocation();
  const positions = useRef(new Map<string, number>());
  const key = pathname + search;
  useLayoutEffect(() => {
    window.scrollTo(0, positions.current.get(key) ?? 0);
    const save = () => positions.current.set(key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [key]);
  return null;
}

function Placeholder({ title, description, Icon, children }: { title: string; description: string; Icon: LucideIcon; children?: ReactNode }) {
  return <div className="page-stack"><h1>{title}</h1>
    <Surface className="section-placeholder">
      <span className="placeholder-icon"><Icon size={28} strokeWidth={1.7} aria-hidden="true" /></span>
      <h2>به‌زودی</h2><p>{description}</p>{children}
    </Surface>
  </div>;
}

function Create() {
  const navigate = useNavigate();
  const { state } = useLocation();
  return <Placeholder title="میز بچین" description="اینجا می‌تونی برای قرار بازی زمان، جا یا بازی رو انتخاب کنی." Icon={Plus}>
    <Button variant="outline" onClick={() => state?.from && state.from !== "/tables/new" ? navigate(state.from, { replace: true }) : navigate("/", { replace: true })}><ArrowRight size={18} aria-hidden="true" /> بازگشت</Button>
  </Placeholder>;
}

export function App({ status }: { status: ReactNode }) {
  return <div className="app-shell">
    <ScrollRestoration />
    <a className="skip-link" href="#main-content">رفتن به محتوا</a>
    <Header />
    <main id="main-content" className="app-content" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<DiscoverPage />} />
        <Route path="/dev-status" element={status} />
        <Route path="/tables/:id" element={<TableDetailsPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/me/tables" element={<AccountGate><MyTablesPage /></AccountGate>} />
        <Route path="/tables/new" element={<TableEditorPage />} />
        <Route path="/tables/:id/edit" element={<AccountGate><TableEditorPage /></AccountGate>} />
        <Route path="/games" element={<GamesPage />} />
        <Route path="/games/:id" element={<GameDetailPage />} />
        <Route path="/me/shelf" element={<AccountGate><ShelfPage /></AccountGate>} />
        <Route path="/me" element={<AccountGate><ProfileDetailsPage /></AccountGate>} />
        <Route path="/me/settings" element={<AccountGate><SettingsPage /></AccountGate>} />
        <Route path="/me/alerts" element={<AccountGate><AlertsPage /></AccountGate>} />
        <Route path="*" element={<Placeholder title="صفحه پیدا نشد" description="از صفحه اصلی دوباره شروع کن." Icon={Search}><Link className="ui-button ui-button--primary" to="/">پیدا کن</Link></Placeholder>} />
      </Routes>
    </main>
    <Navigation />
  </div>;
}
