import { BadRequestException, Controller, Get, Injectable, NotFoundException, Param, Query } from "@nestjs/common";
import { discoveryFiltersSchema, discoveryResponseSchema, publicTableSchema, tableDetailsSchema, normalizeGameSearch } from "@bg/contracts";
import type { DiscoveryFilters, PublicTable } from "@bg/contracts";
import { Prisma } from "@prisma/client";
import { Database } from "../../infrastructure/database";

export const publicInclude = {
  cafe: { select: { name: true, area: true, address: true } },
  games: { include: { game: true } },
  fees: true,
  _count: { select: { seats: { where: { status: "CONFIRMED" } } } },
} satisfies Prisma.GatheringInclude;

export type Gathering = Prisma.GatheringGetPayload<{ include: typeof publicInclude }>;

function dayRange(date: "today" | "tomorrow", now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)!.value;
  const midnight = new Date(`${part("year")}-${part("month")}-${part("day")}T00:00:00+03:30`);
  const start = new Date(midnight.getTime() + (date === "tomorrow" ? 86400000 : 0));
  return { gte: start > now ? start : now, lt: new Date(start.getTime() + 86400000) };
}

function isAvailable(row: Gathering) {
  return row.capacity === null || row.capacity > row.externalGuests + row._count.seats;
}

function costSummary(row: Gathering): Pick<PublicTable, "costKind" | "costToman"> {
  if (!row.fees.length) return { costKind: row.costKind, costToman: row.costToman };
  const knownPaid = row.fees.filter(fee => fee.kind !== "FREE" && fee.kind !== "UNKNOWN");
  const complete = row.fees.length === 2 && row.fees.every(fee => fee.kind !== "UNKNOWN");
  if (!knownPaid.length) return { costKind: complete ? "FREE" : "UNKNOWN", costToman: null };
  if (complete && knownPaid.every(fee => fee.kind === "FIXED")) {
    return { costKind: "FIXED", costToman: knownPaid.reduce((total, fee) => total + (fee.amountToman ?? 0), 0) };
  }
  if (complete && knownPaid.length === 1) return { costKind: knownPaid[0].kind, costToman: knownPaid[0].amountToman };
  return { costKind: "MULTIPLE", costToman: null };
}

function tableFields(row: Gathering) {
  return {
    id: row.id, city: row.city, area: row.area ?? row.cafe?.area ?? null,
    cafeName: row.cafe?.name ?? null, cafeId:row.cafeId, startsAt: row.startsAt?.toISOString() ?? null,
    plan: row.plan, booking: row.booking, capacity: row.capacity,
    availableSeats: row.capacity === null ? null : Math.max(0, row.capacity - row.externalGuests - row._count.seats),
    teaching: row.teaching, ...costSummary(row),
    games: row.games.map(({ game }) => ({ id: game.id, titleFa: game.titleFa, titleEn: game.titleEn, coverUrl: game.coverUrl })),
  };
}

function publicTable(row: Gathering): PublicTable {
  return publicTableSchema.parse(tableFields(row));
}

export function tableDetails(row: Gathering) {
  return tableDetailsSchema.parse({
    ...tableFields(row), revision: row.revision,
    endsAt: row.endsAt?.toISOString() ?? null, cafeAddress: row.cafe?.address ?? null,
    description: row.description, occupiedSeats: row.externalGuests + row._count.seats,
    joiningRule: row.joiningRule, experience: row.experience, groupPreference: row.groupPreference,
    minimumAge: row.minimumAge, maximumAge: row.maximumAge,
    fees: row.fees.map(({ source, kind, amountToman, note }) => ({ source, kind, amountToman, note })),
  });
}

@Injectable()
export class DiscoveryService {
  constructor(private readonly db: Database) {}

  async list(filters: DiscoveryFilters) {
    const now = new Date();
    const base: Prisma.GatheringWhereInput = {
      city: "تهران", visibility: "PUBLIC", plan: { in: ["FORMING", "SCHEDULED"] },
      OR: [{ startsAt: null }, { startsAt: { gte: now } }],
    };
    const and: Prisma.GatheringWhereInput[] = [base];
    if (filters.gameId) and.push({games:{some:{gameId:filters.gameId}}});
    if (filters.cafeId) and.push({cafeId:filters.cafeId});
    if (filters.area) and.push({ OR: [{ area: filters.area }, { area: null, cafe: { area: filters.area } }] });
    if (filters.date === "undated") and.push({ startsAt: null });
    else if (filters.date !== "any") and.push({ startsAt: dayRange(filters.date, now) });
    if (filters.teaching === "yes") and.push({ teaching: true });

    const [rows, areaRows] = await Promise.all([
      this.db.gathering.findMany({ where: { AND: and }, include: publicInclude, orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }, { id: "asc" }] }),
      this.db.gathering.findMany({ where: base, select: { area: true, cafe: { select: { area: true } } } }),
    ]);
    const query = normalizeGameSearch(filters.q);
    const matches = rows.filter(row => isAvailable(row) && (!query || row.games.some(({ game }) =>
      [game.titleFa, game.titleEn, ...game.aliases].some(value => normalizeGameSearch(value).includes(query)))));
    const areas = [...new Set(areaRows.map(row => row.area ?? row.cafe?.area).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "fa"));
    const tables = matches.map(publicTable).filter(table => filters.price === "any" ||
      (filters.price === "free" ? table.costKind === "FREE" : table.costKind !== "FREE" && table.costKind !== "UNKNOWN"));
    return discoveryResponseSchema.parse({ tables, areas });
  }

  async detail(id: string) {
    const row = await this.db.gathering.findFirst({ where: { id, visibility: "PUBLIC" }, include: publicInclude });
    if (!row) throw new NotFoundException("Table unavailable");
    return tableDetails(row);
  }
}

@Controller("tables")
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    const parsed = discoveryFiltersSchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException("Invalid discovery filters");
    return this.discovery.list(parsed.data);
  }

  @Get(":id")
  detail(@Param("id") id: string) {
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new NotFoundException("Table unavailable");
    return this.discovery.detail(id);
  }
}
