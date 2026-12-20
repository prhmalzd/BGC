import { useQuery } from "@tanstack/react-query";
import { discoveryFiltersSchema, discoveryResponseSchema } from "@bg/contracts";
import type { DiscoveryFilters } from "@bg/contracts";
import { Search, SlidersHorizontal, Map, X } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, Surface } from "../../ui/primitives";
import { formatNumber } from "../../ui/format";
import { TableCard } from "./TableCard";

async function fetchTableList(params: string, signal: AbortSignal) {
  const response = await fetch(`/api/v1/tables?${params}`, { signal });
  if (!response.ok) throw new Error("Unable to load tables");
  return discoveryResponseSchema.parse(await response.json());
}

export function DiscoverPage() {
  const [params, setParams] = useSearchParams();
  const [advanced, setAdvanced] = useState(false);
  const defaults = discoveryFiltersSchema.parse({});
  const parsed = discoveryFiltersSchema.safeParse(Object.fromEntries(params));
  const filters = parsed.success ? parsed.data : defaults;
  const query = new URLSearchParams(Object.entries(filters)).toString();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["discovery", query], queryFn: ({ signal }) => fetchTableList(query, signal), retry: 1 });
  const setFilter = (key: keyof DiscoveryFilters, value: string) => {
    const next = new URLSearchParams(params);
    if(key==="q")next.delete("gameId");
    if (!value || value === "any") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const active = Object.entries(filters).some(([key, value]) => defaults[key as keyof DiscoveryFilters] !== value);
  const from = "/" + (params.size ? `?${params}` : "");
  const createParams = new URLSearchParams();
  if(filters.gameId)createParams.set("gameId",filters.gameId);
  if (filters.q) createParams.set("q", filters.q);
  if (filters.area) createParams.set("area", filters.area);
  if (filters.date !== "any" && filters.date !== "undated") createParams.set("date", filters.date);
  const createPath = `/tables/new${createParams.size ? `?${createParams}` : ""}`;

  return <div className="discovery-page">
    <div className="discovery-controls">
      <label className="discovery-search">
        <Search size={23} strokeWidth={1.8} aria-hidden="true" />
        <input aria-label="جستجوی بازی" placeholder="دنبال چه بازی‌ای؟" value={params.get("q") ?? ""} maxLength={100} onChange={event => setFilter("q", event.target.value)} />
        {filters.q && <button className="icon-link clear-search" aria-label="پاک کردن جستجو" onClick={() => setFilter("q", "")}><X size={18} /></button>}
      </label>
      <div className="discovery-filters">
        <button className="filter-control" type="button" aria-expanded={advanced} aria-controls="extra-filters" onClick={() => setAdvanced(value => !value)}><SlidersHorizontal size={17} /> فیلترها</button>
        <select className="filter-control" aria-label="زمان" value={filters.date} onChange={event => setFilter("date", event.target.value)}>
          <option value="any">زمان</option><option value="today">امروز</option><option value="tomorrow">فردا</option><option value="undated">زمان نامشخص</option>
        </select>
        <select className="filter-control" aria-label="محله" value={filters.area} onChange={event => setFilter("area", event.target.value)}>
          <option value="">محله</option>{[...new Set([...(data?.areas ?? []), ...(filters.area ? [filters.area] : [])])].map(area => <option key={area}>{area}</option>)}
        </select>
        <select className="filter-control" aria-label="هزینه" value={filters.price} onChange={event => setFilter("price", event.target.value)}>
          <option value="any">هزینه</option><option value="free">رایگان</option><option value="paid">با هزینه</option>
        </select>
        <button type="button" className="filter-control map-pending" disabled title="نقشه در مرحله بعد اضافه می‌شه"><Map size={17} /> نقشه</button>
      </div>
      {advanced && <Surface id="extra-filters" className="extra-filters"><label><input type="checkbox" checked={filters.teaching === "yes"} onChange={event => setFilter("teaching", event.target.checked ? "yes" : "any")} /> آموزش بازی داشته باشه</label><Button variant="quiet" onClick={() => setParams({}, { replace: true })}>پاک کردن فیلترها</Button></Surface>}
    </div>
    <div className="discovery-heading"><h1>میزهای بازی در تهران</h1>{data && <p>{formatNumber(data.tables.length)} قرار بازی {active && <button className="clear-filters" onClick={() => setParams({}, { replace: true })}>پاک کردن فیلترها</button>}</p>}</div>
    {isPending ? <div role="status" className="discovery-message">در حال پیدا کردن میزها…</div>
      : isError ? <Surface className="discovery-message"><p>فعلاً نتونستیم میزها رو پیدا کنیم.</p><Button variant="outline" onClick={() => void refetch()}>دوباره تلاش کن</Button></Surface>
      : data.tables.length === 0 ? <Surface className="discovery-message"><h2>هنوز میزی پیدا نشد</h2><p>خودت یه میز می‌چینی؟</p><Link className="ui-button ui-button--primary" state={{ from }} to={createPath}>میز بچین</Link>{active && <Button variant="outline" onClick={() => setParams({}, { replace: true })}>پاک کردن فیلترها</Button>}</Surface>
      : <section aria-label="قرارهای بازی" className="table-list">{data.tables.map(table => <TableCard key={table.id} table={table} from={from} />)}</section>}
  </div>;
}

