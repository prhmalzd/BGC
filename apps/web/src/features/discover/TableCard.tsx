import { Armchair, ChevronLeft, GraduationCap, MapPin, Coffee, Gift, Coins, Dices } from "lucide-react";
import { Link } from "react-router-dom";
import type { PublicTable } from "@bg/contracts";
import { Badge } from "../../ui/primitives";
import { formatNumber, formatToman } from "../../ui/format";

const tehranDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" });
const displayDay = new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", weekday: "long", month: "long", day: "numeric" });
const displayTime = new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function tableTime(startsAt: string | null) {
  if (!startsAt) return { day: "زمان نامشخص", time: "" };
  const date = new Date(startsAt);
  const now = new Date();
  const day = tehranDay.format(date);
  const today = tehranDay.format(now);
  const tomorrow = tehranDay.format(new Date(now.getTime() + 86400000));
  return { day: day === today ? "امروز" : day === tomorrow ? "فردا" : displayDay.format(date), time: displayTime.format(date) };
}

export function GameCover({ game }: { game: PublicTable["games"][number] | undefined }) {
  const demo = game?.coverUrl?.match(/^\/demo-games\.jpg#(root|azul|catan)$/)?.[1];
  if (demo) return <div aria-hidden="true" className={`game-cover demo-cover demo-cover--${demo}`} />;
  if (game?.coverUrl) return <img className="game-cover" src={game.coverUrl} alt="" loading="lazy" />;
  return <div className="game-cover game-cover-fallback" aria-hidden="true"><Dices size={30} /></div>;
}

export function CostBadge({ table }: { table: PublicTable }) {
  switch (table.costKind) {
    case "FREE": return <Badge tone="success"><Gift size={16} aria-hidden="true" /> رایگان</Badge>;
    case "FIXED": return <Badge tone="success"><Coins size={16} aria-hidden="true" /> {table.costToman === null ? "هزینه نامشخص" : formatToman(table.costToman)}</Badge>;
    case "ORDER_REQUIRED": return <Badge tone="warning"><Coffee size={16} aria-hidden="true" /> سفارش کافه الزامیه</Badge>;
    case "HOURLY": return <Badge tone="warning"><Coins size={16} aria-hidden="true" /> ساعتی {table.costToman === null ? "نامشخص" : formatToman(table.costToman)}</Badge>;
    case "MULTIPLE": return <Badge tone="warning"><Coins size={16} aria-hidden="true" /> هزینه دارد · جزئیات</Badge>;
    default: return <Badge>هزینه نامشخص</Badge>;
  }
}

export function TableCard({ table, from }: { table: PublicTable; from: string }) {
  const game = table.games[0];
  const { day, time } = tableTime(table.startsAt);
  return <Link className="table-card" to={`/tables/${table.id}`} state={{ from }}>
    <GameCover game={game} />
    <div className="table-card-body">
      <div className="table-card-title"><h2>{game ? <>{game.titleFa} <bdi dir="ltr" className="game-english">{game.titleEn}</bdi>{table.games.length > 1 && <span> +{formatNumber(table.games.length - 1)}</span>}</> : "با هم انتخاب می‌کنیم"}</h2><Badge tone="warning">{day}</Badge></div>
      <div className="table-card-location"><MapPin size={16} aria-hidden="true" /> <span>{table.area ?? "مکان نامشخص"}</span>{time && <><span className="metadata-divider" /> <time dateTime={table.startsAt ?? undefined}>{time}</time></>}</div>
      <div className="table-card-meta">
        <Badge tone="success"><Armchair size={16} aria-hidden="true" /> {table.availableSeats === null ? "ظرفیت نامشخص" : `${formatNumber(table.availableSeats)} جای خالی`}</Badge>
        {table.teaching && <Badge tone="success"><GraduationCap size={16} aria-hidden="true" /> آموزش بازی</Badge>}
        <CostBadge table={table} />
      </div>
    </div>
    <ChevronLeft className="card-chevron" size={20} aria-hidden="true" />
  </Link>;
}
