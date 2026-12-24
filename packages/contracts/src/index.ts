import { z } from "zod";

export const healthSchema = z.object({
  status: z.literal("ok"),
  games: z.number().int().nonnegative(),
  gatherings: z.number().int().nonnegative(),
  postgis: z.string().min(1),
});
export type Health = z.infer<typeof healthSchema>;

export const discoveryFiltersSchema = z.object({
  q: z.string().trim().max(100).default(""),
  gameId: z.union([z.literal(""),z.string().uuid()]).default(""),
  cafeId: z.union([z.literal(""),z.string().uuid()]).default(""),
  area: z.string().trim().max(80).default(""),
  date: z.enum(["any", "today", "tomorrow", "undated"]).default("any"),
  price: z.enum(["any", "free", "paid"]).default("any"),
  teaching: z.enum(["any", "yes"]).default("any"),
});
export type DiscoveryFilters = z.infer<typeof discoveryFiltersSchema>;

export const publicTableSchema = z.object({
  id: z.string().uuid(),
  city: z.string(),
  area: z.string().nullable(),
  cafeName: z.string().nullable(),
  cafeId: z.string().uuid().nullable(),
  startsAt: z.string().nullable(),
  plan: z.enum(["FORMING", "SCHEDULED"]),
  booking: z.enum(["UNKNOWN", "UNRESERVED", "PENDING", "RESERVED", "UNNECESSARY"]),
  capacity: z.number().int().nullable(),
  availableSeats: z.number().int().nonnegative().nullable(),
  teaching: z.boolean(),
  costKind: z.enum(["UNKNOWN", "FREE", "FIXED", "ORDER_REQUIRED", "HOURLY", "MULTIPLE"]),
  costToman: z.number().int().positive().nullable(),
  games: z.array(z.object({ id: z.string().uuid(), titleFa: z.string(), titleEn: z.string(), coverUrl: z.string().nullable() })),
});
export type PublicTable = z.infer<typeof publicTableSchema>;
export const discoveryResponseSchema = z.object({
  tables: z.array(publicTableSchema),
  areas: z.array(z.string()),
});

export const feeSchema = z.object({
  source: z.enum(["ORGANIZER", "VENUE"]),
  kind: z.enum(["UNKNOWN", "FREE", "FIXED", "HOURLY", "ORDER_REQUIRED"]),
  amountToman: z.number().int().positive().nullable(),
  note: z.string().nullable(),
});
export const tableDetailsSchema = publicTableSchema.extend({
  revision: z.number().int().nonnegative(),
  plan: z.enum(["FORMING", "SCHEDULED", "CANCELLED", "COMPLETED"]),
  endsAt: z.string().nullable(),
  cafeAddress: z.string().nullable(),
  description: z.string().nullable(),
  occupiedSeats: z.number().int().nonnegative(),
  joiningRule: z.enum(["UNSPECIFIED", "INSTANT", "APPROVAL"]),
  experience: z.enum(["ANY", "BEGINNER_FRIENDLY", "EXPERIENCED"]),
  groupPreference: z.enum(["ANY", "WOMEN", "MEN", "MIXED", "FAMILY"]),
  minimumAge: z.number().int().nonnegative().nullable(),
  maximumAge: z.number().int().nonnegative().nullable(),
  fees: z.array(feeSchema),
});
export type TableDetails = z.infer<typeof tableDetailsSchema>;
export type GatheringFee = z.infer<typeof feeSchema>;

export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)));
}
export const phoneSchema = z.string().max(30).transform(value => normalizeDigits(value).replace(/[\s()-]/g, "").replace(/^(?:\+98|0098|98)/, "0")).pipe(z.string().regex(/^09\d{9}$/));
export const startVerificationSchema = z.object({ phone: phoneSchema });
export const verifySchema = z.object({ challengeId: z.string().uuid(), code: z.string().transform(normalizeDigits).pipe(z.string().regex(/^\d{6}$/)) });
export const challengeSchema = z.object({ challengeId: z.string().uuid(), expiresIn: z.number(), retryAfter: z.number(), devCode: z.string().optional() });
export const profileInputSchema = z.object({ nickname: z.string().trim().min(2).max(40), city: z.enum(["تهران"]) });
export const sessionSchema = z.object({
  profile: z.object({ id: z.string().uuid(), nickname: z.string(), city: z.string() }).nullable(),
  onboardingDone: z.boolean(),
});
export type AccountSession = z.infer<typeof sessionSchema>;
export const gameOptionSchema = z.object({ id: z.string().uuid(), titleFa: z.string(), titleEn: z.string(), coverUrl: z.string().nullable() });
export type GameOption = z.infer<typeof gameOptionSchema>;
export const gameRelationshipsSchema = z.object({ gameId: z.string().uuid(), owns: z.boolean(), wants: z.boolean(), teaches: z.boolean(), played: z.boolean(), favorite: z.boolean() });
export type GameRelationships = z.infer<typeof gameRelationshipsSchema>;
export const onboardingGamesSchema = z.object({ games: z.array(gameRelationshipsSchema).max(3).refine(rows => new Set(rows.map(row => row.gameId)).size === rows.length && rows.every(row => row.owns || row.wants || row.teaches || row.played || row.favorite), "Choose a relationship for each unique game") });

const draftFeeSchema = feeSchema.extend({note:z.string().trim().max(200).nullable()}).refine(fee =>
  fee.kind === "FIXED" || fee.kind === "HOURLY" ? fee.amountToman !== null && fee.amountToman <= 100000000 : fee.amountToman === null);

export const gatheringDraftSchema = z.object({
  city: z.literal("تهران"),
  area: z.string().trim().min(1).max(80).nullable(),
  cafeId: z.string().uuid().nullable(),
  startsAt: z.iso.datetime({ offset: true }).nullable(),
  endsAt: z.iso.datetime({ offset: true }).nullable(),
  gameIds: z.array(z.string().uuid()).max(5).refine(ids => new Set(ids).size === ids.length),
  capacity: z.number().int().min(1).max(100).nullable(),
  existingPlayers: z.number().int().min(1).max(100),
  description: z.string().trim().max(800).nullable(),
  teaching: z.boolean(),
  experience: tableDetailsSchema.shape.experience,
  groupPreference: tableDetailsSchema.shape.groupPreference,
  minimumAge: z.number().int().min(0).max(120).nullable(),
  maximumAge: z.number().int().min(0).max(120).nullable(),
  joiningRule: z.enum(["INSTANT", "APPROVAL"]),
  booking: tableDetailsSchema.shape.booking,
  fees: z.array(draftFeeSchema).length(2).refine(fees => new Set(fees.map(fee => fee.source)).size === 2),
}).superRefine((draft, ctx) => {
  if (!draft.startsAt && !draft.area && !draft.cafeId && !draft.gameIds.length) ctx.addIssue({code:"custom",message:"Choose a time, place, or game",path:["startsAt"]});
  if (draft.endsAt && (!draft.startsAt || new Date(draft.endsAt) <= new Date(draft.startsAt))) ctx.addIssue({code:"custom",message:"Invalid end time",path:["endsAt"]});
  if (draft.capacity !== null && draft.capacity < draft.existingPlayers) ctx.addIssue({code:"custom",message:"Capacity below existing players",path:["capacity"]});
  if (draft.minimumAge !== null && draft.maximumAge !== null && draft.minimumAge > draft.maximumAge) ctx.addIssue({code:"custom",message:"Invalid age range",path:["maximumAge"]});
  if (!draft.area && !draft.cafeId && draft.booking !== "UNKNOWN") ctx.addIssue({code:"custom",message:"Choose location before reservation status",path:["booking"]});
});
export type GatheringDraft = z.infer<typeof gatheringDraftSchema>;
export const createGatheringSchema = z.object({ key: z.string().uuid(), draft: gatheringDraftSchema });
export const editGatheringSchema = z.object({ revision: z.number().int().nonnegative(), draft: gatheringDraftSchema });
export const revisionSchema = z.object({ revision: z.number().int().nonnegative() });
export const participationStatusSchema = z.enum(["INTERESTED","PENDING","CONFIRMED","WITHDRAWN","DECLINED"]);
export type ParticipationStatus = z.infer<typeof participationStatusSchema>;
export const tableMemberSchema = z.object({
  host: z.boolean(),
  status: participationStatusSchema.nullable(),
  requests: z.array(z.object({id:z.string().uuid(), nickname:z.string(), status:participationStatusSchema})),
  updates: z.array(z.object({id:z.string().uuid(), kind:z.enum(["CHANGED","CANCELLED"]), createdAt:z.string(), revision:z.number().int()})),
});
export const myTableSchema = z.object({ table: tableDetailsSchema, host:z.boolean(), status:participationStatusSchema.nullable() });
export const hostDraftSchema = z.object({ revision:z.number().int(), confirmedOthers:z.number().int().nonnegative(), draft:gatheringDraftSchema });
export const hostDecisionSchema = revisionSchema.extend({ userId:z.string().uuid(), accept:z.boolean() });
export const venueOptionSchema = z.object({id:z.string().uuid(),name:z.string(),area:z.string()});
export const cafeCardSchema = venueOptionSchema.extend({
  address:z.string().nullable(), openingHours:z.string().nullable(), contact:z.string().nullable(),
  fees:z.string().nullable(), latitude:z.number().min(-90).max(90).nullable(),
  longitude:z.number().min(-180).max(180).nullable(),
  games:z.array(gameOptionSchema),
});
export type CafeCard = z.infer<typeof cafeCardSchema>;
export const publishedGatheringSchema = z.object({id:z.string().uuid()});

export const gameDetailSchema = gameOptionSchema.extend({
  minimumPlayers: z.number().int().positive().nullable(),
  maximumPlayers: z.number().int().positive().nullable(),
  interestCount: z.number().int().min(5).nullable(),
  tables: z.array(publicTableSchema),
});
export type GameDetail = z.infer<typeof gameDetailSchema>;
export const shelfFilterSchema = z.enum(["all","owns","wants","teaches","played","favorite"]);
export type ShelfFilter = z.infer<typeof shelfFilterSchema>;
export const shelfEntrySchema = z.object({game:gameOptionSchema,relationships:gameRelationshipsSchema});
export const gamePersonalSchema = z.object({relationships:gameRelationshipsSchema,alertsEnabled:z.boolean()});
export const gameAlertInputSchema = z.object({enabled:z.boolean()});
export function normalizeGameSearch(value:string) {
  return value.normalize("NFKC").replace(/ي|ى/g,"ی").replace(/ك/g,"ک").replace(/[\u200c\s]+/g," ").trim().toLowerCase();
}
export function emptyGameRelationships(gameId:string):GameRelationships {
  return {gameId,owns:false,wants:false,teaches:false,played:false,favorite:false};
}

export const profileTagsSchema = z.enum(["PLAYER","COLLECTOR","TEACHER","ORGANIZER","CAFE_OWNER"]);
export const profileAvatarSchema = z.enum(["DICE","BOOK","COFFEE","SPARK"]);
export const playStyleSchema = z.enum(["CASUAL","STRATEGY","COOPERATIVE","PARTY"]);
export const profileEditSchema = profileInputSchema.extend({
  bio:z.string().trim().max(280).nullable(),
  avatar:profileAvatarSchema.nullable(),
  tags:z.array(profileTagsSchema).max(5).refine(tags=>new Set(tags).size===tags.length),
  playStyle:playStyleSchema.nullable(),
});
export type ProfileEdit=z.infer<typeof profileEditSchema>;
export const privateProfileSchema=profileEditSchema.extend({
  id:z.string().uuid(), favorites:z.array(gameOptionSchema),
});
export const notificationKindSchema=z.enum(["REQUESTED","ACCEPTED","DECLINED","CHANGED","CANCELLED","GAME_MATCH"]);
export const notificationSchema=z.object({
  id:z.string().uuid(),kind:notificationKindSchema,createdAt:z.string(),readAt:z.string().nullable(),
  tableId:z.string().uuid().nullable(),title:z.string().nullable(),
});
export const inboxSchema=z.object({items:z.array(notificationSchema),unread:z.number().int().nonnegative()});
export const readNotificationSchema=z.object({id:z.string().uuid().optional()});
