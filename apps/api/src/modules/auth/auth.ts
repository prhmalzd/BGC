import { BadRequestException, Body, Controller, ForbiddenException, Get, Header, HttpException, Injectable, Post, Query, Req, Res, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { Database } from "../../infrastructure/database";
import { searchCatalog } from "../games/catalog";
import { startVerificationSchema, verifySchema, profileInputSchema, onboardingGamesSchema, sessionSchema } from "@bg/contracts";

export type Request = { headers: Record<string, string | undefined> };
type Response = { cookie(name: string, value: string, options: Record<string, unknown>): void; clearCookie(name: string, options: Record<string, unknown>): void };
const cookieName = "bechinim_session";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const otpSecret = randomBytes(32);
const digest = (id: string, code: string) => createHmac("sha256", otpSecret).update(id + ":" + code).digest("hex");
const ttl = 30 * 24 * 60 * 60 * 1000;
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/v1" });
const token = (request: Request) => request.headers.cookie?.split(";").map(value => value.trim()).find(value => value.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
export function checkOrigin(request: Request) {
  const allowed = process.env.NODE_ENV === "production" ? [process.env.APP_ORIGIN] : ["http://localhost:5173", "http://127.0.0.1:5173"];
  if (!request.headers.origin || !allowed.includes(request.headers.origin)) throw new ForbiddenException("Invalid origin");
}

@Injectable()
export class AuthService {
  constructor(private readonly db: Database) {}

  async account(request: Request) {
    const raw = token(request);
    if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
    const session = await this.db.authSession.findUnique({ where: { tokenHash: hash(raw) }, include: { account: { include: { profile: true } } } });
    return session && session.expiresAt > new Date() ? session.account : null;
  }

  async requireAccount(request: Request) {
    const account = await this.account(request);
    if (!account) throw new UnauthorizedException();
    return account;
  }

  async start(phone: string) {
    if (process.env.NODE_ENV === "production" || process.env.AUTH_DEV_MODE !== "true") throw new ServiceUnavailableException("SMS provider is not configured");
    const now = new Date();
    const code = String(randomInt(100000, 1000000));
    const id = randomUUID();
    await this.db.$transaction(async tx => {
      // Local development limits. A production SMS adapter will need distributed rate limiting.
      const recent = await tx.verificationChallenge.count({ where: { phone, createdAt: { gte: new Date(now.getTime() - 60000) } } });
      const hourly = await tx.verificationChallenge.count({ where: { phone, createdAt: { gte: new Date(now.getTime() - 3600000) } } });
      const global = await tx.verificationChallenge.count({ where: { createdAt: { gte: new Date(now.getTime() - 3600000) } } });
      if (recent || hourly >= 5 || global >= 100) throw new HttpException("Too many requests", 429);
      await tx.verificationChallenge.updateMany({ where: { phone, consumedAt: null }, data: { consumedAt: now } });
      await tx.verificationChallenge.create({ data: { id, phone, codeHash: digest(id, code), expiresAt: new Date(now.getTime() + 300000) } });
    });
    // Explicit local-only delivery. Never include a code in a production response or log.
    return { challengeId: id, expiresIn: 300, retryAfter: 60, devCode: code };
  }

  async verify(input: { challengeId: string; code: string }, response: Response, request: Request) {
    const result = await this.db.$transaction(async tx => {
      const now = new Date();
      const challenge = await tx.verificationChallenge.findUnique({ where: { id: input.challengeId } });
      if (!challenge || challenge.consumedAt || challenge.expiresAt <= now || challenge.attempts >= 5) return null;
      const valid = timingSafeEqual(Buffer.from(challenge.codeHash, "hex"), Buffer.from(digest(challenge.id, input.code), "hex"));
      const changed = await tx.verificationChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, expiresAt: { gt: now }, attempts: { lt: 5 } },
        data: { attempts: { increment: 1 }, ...(valid ? { consumedAt: now } : {}) },
      });
      if (!valid || !changed.count) return null;
      const account = await tx.account.upsert({ where: { phone: challenge.phone }, create: { phone: challenge.phone }, update: {}, include: { profile: true } });
      const old = token(request);
      if (old) await tx.authSession.deleteMany({ where: { tokenHash: hash(old) } });
      const raw = randomBytes(32).toString("hex");
      await tx.authSession.create({ data: { tokenHash: hash(raw), accountId: account.id, expiresAt: new Date(now.getTime() + ttl) } });
      return { raw, account };
    });
    if (!result) throw new UnauthorizedException("Invalid or expired code");
    response.cookie(cookieName, result.raw, { ...cookieOptions(), maxAge: ttl });
    return sessionSchema.parse(result.account);
  }

  async profile(request: Request, input: { nickname: string; city: string }) {
    const account = await this.requireAccount(request);
    return this.db.$transaction(async tx => {
      if (account.profileId) await tx.profile.update({ where: { id: account.profileId }, data: input });
      else {
        const profile = await tx.profile.create({ data: input });
        const linked = await tx.account.updateMany({ where: { id: account.id, profileId: null }, data: { profileId: profile.id } });
        if (!linked.count) throw new HttpException("Profile already created", 409);
      }
      return sessionSchema.parse(await tx.account.findUniqueOrThrow({ where: { id: account.id }, include: { profile: true } }));
    });
  }

  async finish(request: Request, input: ReturnType<typeof onboardingGamesSchema.parse>) {
    const account = await this.requireAccount(request);
    if (!account.profileId) throw new BadRequestException("Create profile first");
    const userId = account.profileId;
    return this.db.$transaction(async tx => {
      const claimed = await tx.account.updateMany({ where: { id: account.id, onboardingDone: false }, data: { onboardingDone: true } });
      if (claimed.count) {
        const count = await tx.game.count({ where: { id: { in: input.games.map(row => row.gameId) } } });
        if (count !== input.games.length) throw new BadRequestException("Invalid game");
        for (const { gameId, ...flags } of input.games) await tx.userGame.upsert({ where: { userId_gameId: { userId, gameId } }, create: { userId, gameId, ...flags }, update: flags });
      }
      return sessionSchema.parse(await tx.account.findUniqueOrThrow({ where: { id: account.id }, include: { profile: true } }));
    });
  }

  async logout(request: Request, response: Response) {
    const raw = token(request);
    if (raw) await this.db.authSession.deleteMany({ where: { tokenHash: hash(raw) } });
    response.clearCookie(cookieName, cookieOptions());
    return { ok: true };
  }

  async games(query: string) {
    return searchCatalog(this.db,query);
  }
}

function parse<T>(schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException("Invalid input");
  return result.data;
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post("start") @Header("Cache-Control", "no-store") start(@Body() body: unknown, @Req() req: Request) { checkOrigin(req); return this.auth.start(parse(startVerificationSchema, body).phone); }
  @Post("verify") @Header("Cache-Control", "no-store") verify(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) { checkOrigin(req); return this.auth.verify(parse(verifySchema, body), res, req); }
  @Get("session") @Header("Cache-Control", "no-store") async session(@Req() req: Request) { const account = await this.auth.account(req); return { session: account ? sessionSchema.parse(account) : null }; }
  @Post("profile") profile(@Body() body: unknown, @Req() req: Request) { checkOrigin(req); return this.auth.profile(req, parse(profileInputSchema, body)); }
  @Post("onboarding") finish(@Body() body: unknown, @Req() req: Request) { checkOrigin(req); return this.auth.finish(req, parse(onboardingGamesSchema, body)); }
  @Post("logout") logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { checkOrigin(req); return this.auth.logout(req,res); }
  @Get("games") games(@Query("q") q: unknown) { if (q !== undefined && (typeof q !== "string" || q.length > 100)) throw new BadRequestException(); return this.auth.games(typeof q === "string" ? q : ""); }
}
