import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { Armchair, ArrowRight, CalendarDays, Check, Clock3, Coffee, Copy, GraduationCap, Info, MapPin, Share2, Users, Wallet } from "lucide-react";
import { tableDetailsSchema } from "@bg/contracts";
import type { GatheringFee, TableDetails } from "@bg/contracts";
import { Badge, Button, Surface } from "../../ui/primitives";
import { formatNumber, formatToman } from "../../ui/format";
import { GameCover, tableTime } from "../discover/TableCard";
import { TableMembership } from "./TableMembership";

class TableFetchError extends Error {
  constructor(readonly status: number) { super("Unable to load table"); }
}

const dateFormatter = new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", weekday: "long", day: "numeric", month: "long", year: "numeric" });

const planLabels = {
  FORMING: "در حال شکل‌گیری",
  SCHEDULED: "زمان مشخص شده",
  CANCELLED: "لغو شده",
  COMPLETED: "برگزار شده",
};

const bookingLabels = {
  UNKNOWN: "وضعیت رزرو نامشخصه",
  UNRESERVED: "هنوز رزرو نشده",
  PENDING: "در انتظار رزرو",
  RESERVED: "رزرو شده توسط میزدار",
  UNNECESSARY: "نیاز به رزرو نیست",
};

const joiningLabels = {
  UNSPECIFIED: "هنوز مشخص نشده",
  INSTANT: "عضویت آزاد",
  APPROVAL: "با تأیید میزدار",
};

const experienceLabels = {
  ANY: "همه سطح‌ها",
  BEGINNER_FRIENDLY: "مناسب تازه‌کارها",
  EXPERIENCED: "بازیکن باتجربه",
};

const groupLabels = {
  ANY: "بدون ترجیح اعلام‌شده",
  WOMEN: "بانوان",
  MEN: "آقایان",
  MIXED: "جمع مختلط",
  FAMILY: "خانوادگی",
};

function feeValue(fee: GatheringFee | undefined) {
  if (!fee) return "نامشخص";
  switch (fee.kind) {
    case "FREE": return "رایگان";
    case "FIXED": return fee.amountToman === null ? "نامشخص" : formatToman(fee.amountToman);
    case "HOURLY": return fee.amountToman === null ? "نامشخص" : `ساعتی ${formatToman(fee.amountToman)}`;
    case "ORDER_REQUIRED": return "سفارش الزامی";
    case "UNKNOWN": return "نامشخص";
  }
}

function summaryCost(table: TableDetails) {
  switch (table.costKind) {
    case "FREE": return "کاملاً رایگان";
    case "FIXED": return table.costToman === null ? "هزینه نامشخص" : formatToman(table.costToman);
    case "HOURLY": return table.costToman === null ? "هزینه نامشخص" : `ساعتی ${formatToman(table.costToman)}`;
    case "ORDER_REQUIRED": return "سفارش کافه الزامیه";
    case "MULTIPLE": return "هزینه‌های جداگانه";
    case "UNKNOWN": return "هزینه هنوز مشخص نشده";
  }
}

function agePreference(table: TableDetails) {
  const { minimumAge, maximumAge } = table;
  if (minimumAge !== null && maximumAge !== null) return `${formatNumber(minimumAge)} تا ${formatNumber(maximumAge)} سال`;
  if (minimumAge !== null) return `${formatNumber(minimumAge)} سال به بالا`;
  if (maximumAge !== null) return `تا ${formatNumber(maximumAge)} سال`;
  return "بدون ترجیح اعلام‌شده";
}

function ShareTable({ id }: { id: string }) {
  const [feedback, setFeedback] = useState<"idle" | "copied" | "manual">("idle");
  const url = new URL(`/tables/${id}`, window.location.origin).href;
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "قرار بازی در بچینیم", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setFeedback("copied");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFeedback("manual");
    }
  }
  return <div className="detail-share">
    <Button variant="outline" aria-label="اشتراک‌گذاری قرار" onClick={() => void share()}>{feedback === "copied" ? <Check size={18} /> : <Share2 size={18} />} {feedback === "copied" ? "لینک کپی شد" : "اشتراک‌گذاری"}</Button>
    {feedback === "manual" && <label className="share-link"><Copy size={16} aria-hidden="true" /> لینک قرار
      <input aria-label="لینک قرار" dir="ltr" readOnly value={url} onFocus={event => event.currentTarget.select()} />
    </label>}
    <span role="status" className="sr-only">{feedback === "copied" ? "لینک قرار کپی شد" : ""}</span>
  </div>;
}

function Seats({ table }: { table: TableDetails }) {
  const capacity = table.capacity;
  const canDiagram = capacity !== null && capacity >= 1 && capacity <= 8 && table.occupiedSeats <= capacity;
  return <Surface className="detail-section">
    <h2><Users size={20} aria-hidden="true" /> ظرفیت میز</h2>
    <div className="seat-summary">
      {canDiagram && <div className="seat-diagram" aria-hidden="true">
        <div className="seat-table"><Armchair size={23} strokeWidth={1.5} /></div>
        {Array.from({ length: capacity }, (_, index) => {
          const angle = -Math.PI / 2 + index * 2 * Math.PI / capacity;
          return <span key={index} className={index < table.occupiedSeats ? "seat-dot occupied" : "seat-dot open"}
            style={{ left: `${50 + 39 * Math.cos(angle)}%`, top: `${50 + 39 * Math.sin(angle)}%` }} />;
        })}
      </div>}
      <div>
        <strong className="seat-availability">{table.availableSeats === null ? "ظرفیت نامشخص" : table.availableSeats === 0 ? "میز پره" : `${formatNumber(table.availableSeats)} جای خالی`}</strong>
        <p>{formatNumber(table.occupiedSeats)} نفر قطعی{capacity !== null && ` از ${formatNumber(capacity)} نفر`}</p>
        {capacity !== null && <span className="seat-legend"><span className="legend-dot filled" /> پر <span className="legend-dot empty" /> خالی</span>}
      </div>
    </div>
    <p className="detail-muted">تعداد صندلی‌ها شامل میزدار و مهمان‌های قطعی می‌شه.</p>
  </Surface>;
}

function FeeBreakdown({ table }: { table: TableDetails }) {
  return <Surface className="detail-section">
    <h2><Wallet size={20} aria-hidden="true" /> هزینه‌ها</h2>
    <strong className="detail-cost-total">{summaryCost(table)}</strong>
    <dl className="detail-facts">
      {(["ORGANIZER", "VENUE"] as const).map(source => {
        const fee = table.fees.find(item => item.source === source);
        return <div key={source}>
          <dt>{source === "ORGANIZER" ? "هزینه میزدار" : "هزینه کافه / مکان"}</dt>
          <dd>{feeValue(fee)}{fee?.note && <small>{fee.note}</small>}</dd>
        </div>;
      })}
    </dl>
    {table.fees.length === 0 && <p className="detail-muted">جزئیات جداگانه هزینه‌ها هنوز اعلام نشده.</p>}
    {table.costKind === "MULTIPLE" && <p className="detail-muted">مبلغ نهایی به شرایط هزینه‌ها بستگی داره.</p>}
  </Surface>;
}

function TableContent({ table }: { table: TableDetails }) {
  const ended = table.endsAt ? new Date(table.endsAt).getTime() <= Date.now() : table.startsAt !== null && new Date(table.startsAt).getTime() < Date.now();
  const started = table.startsAt !== null && new Date(table.startsAt).getTime() <= Date.now();
  const closed = table.plan === "CANCELLED" || table.plan === "COMPLETED" || ended || started || table.availableSeats === 0;
  const forming = table.plan === "FORMING";
  const date = table.startsAt ? dateFormatter.format(new Date(table.startsAt)) : "هنوز مشخص نشده";
  const start = tableTime(table.startsAt).time;
  const end = tableTime(table.endsAt).time;
  return <>
    <Surface className="detail-hero">
      <div className="detail-hero-main">
        <GameCover game={table.games[0]} />
        <div>
          <Badge tone={table.plan === "CANCELLED" ? "danger" : forming ? "warning" : "success"}>{planLabels[table.plan]}</Badge>
          <h1>{table.games[0]?.titleFa ?? "قرار بازی"} {table.games[0] && <bdi dir="ltr">{table.games[0].titleEn}</bdi>}</h1>
          <p>{table.area ? `${table.city}، ${table.area}` : table.city}</p>
        </div>
      </div>
      {table.games.length > 1 && <div className="detail-game-list">{table.games.slice(1).map(game => <span key={game.id}>{game.titleFa} <bdi dir="ltr">{game.titleEn}</bdi></span>)}</div>}
      {table.games.length === 0 && <p>با هم انتخاب می‌کنیم.</p>}
      {table.description && <p className="detail-description">{table.description}</p>}
      <ShareTable key={table.id} id={table.id} />
    </Surface>
    {closed && <Surface className="detail-notice" role="status"><Info size={20} /><div><strong>{table.plan === "CANCELLED" ? "این قرار لغو شده" : table.plan === "COMPLETED" || ended ? "زمان این قرار گذشته" : started ? "زمان شروع این قرار گذشته" : "ظرفیت این میز تکمیل شده"}</strong><p>می‌تونی قرارهای مشابه رو پیدا کنی.</p></div></Surface>}
    <Surface className="detail-section">
      <h2><CalendarDays size={20} aria-hidden="true" /> زمان و مکان</h2>
      <dl className="detail-facts">
        <div><dt><Clock3 size={16} /> زمان</dt><dd>{date}{start && <small>{start}{end && ` تا ${end}`}</small>}</dd></div>
        <div><dt><MapPin size={16} /> مکان</dt><dd>{table.cafeName ?? table.area ?? "هنوز مشخص نشده"}{table.cafeName && table.area && <small>{table.area}</small>}{!table.cafeName && table.area && <small>مکان دقیق هنوز مشخص نشده</small>}{table.cafeAddress && <small>{table.cafeAddress}</small>}</dd></div>
        <div><dt><Coffee size={16} /> رزرو مکان</dt><dd><Badge tone={table.booking === "RESERVED" || table.booking === "UNNECESSARY" ? "success" : "warning"}>{bookingLabels[table.booking]}</Badge></dd></div>
      </dl>
      <p className="detail-muted">وضعیت رزرو توسط میزدار اعلام شده.</p>
    </Surface>
    <Seats table={table} />
    <Surface className="detail-section">
      <h2><GraduationCap size={20} aria-hidden="true" /> شرایط بازی</h2>
      <dl className="detail-facts">
        <div><dt>آموزش</dt><dd>{table.teaching ? "آموزش بازی داریم" : "آموزش اعلام نشده"}</dd></div>
        <div><dt>سطح بازیکن</dt><dd>{experienceLabels[table.experience]}</dd></div>
        <div><dt>نحوه عضویت</dt><dd>{joiningLabels[table.joiningRule]}</dd></div>
        <div><dt>ترجیح جمع</dt><dd>{groupLabels[table.groupPreference]}</dd></div>
        <div><dt>ترجیح سنی</dt><dd>{agePreference(table)}</dd></div>
      </dl>
    </Surface>
    <FeeBreakdown table={table} />
    <TableMembership table={table} closed={closed} />
  </>;
}

export function TableDetailsPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const from = typeof state?.from === "string" && (state.from === "/" || state.from.startsWith("/?") || state.from === "/me/tables" || state.from === "/me/alerts" || /^\/games\/[0-9a-f-]{36}$/i.test(state.from)) ? state.from : "/";
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["table-details", id],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/v1/tables/${encodeURIComponent(id ?? "")}`, { signal });
      if (!response.ok) throw new TableFetchError(response.status);
      return tableDetailsSchema.parse(await response.json());
    },
    retry: (count, error) => !(error instanceof TableFetchError && error.status === 404) && count < 1,
  });
  const unavailable = error instanceof TableFetchError && error.status === 404;
  return <div className="page-stack table-details">
    <Link to={from} className="preview-back"><ArrowRight size={20} aria-hidden="true" /> {from.startsWith("/games/")?"برگشت به بازی":from==="/me/alerts"?"برگشت به اعلان‌ها":"برگشت به میزها"}</Link>
    {isPending ? <div role="status" className="discovery-message">در حال بارگذاری قرار…</div>
      : isError ? <Surface className="discovery-message"><h1>{unavailable ? "قرار در دسترس نیست" : "نتونستیم قرار رو پیدا کنیم"}</h1>
        {!unavailable && <Button variant="outline" onClick={() => void refetch()}>دوباره تلاش کن</Button>}
        <Link className="ui-button ui-button--primary" to={from}>پیدا کردن میزها</Link>
      </Surface> : <TableContent table={data} />}
  </div>;
}
