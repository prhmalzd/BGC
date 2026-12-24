import "reflect-metadata";
import "dotenv/config";
import { Controller, Get, Module, ServiceUnavailableException } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { Database } from "./infrastructure/database";
import { DiscoveryController, DiscoveryService } from "./modules/gatherings/discovery";
import { healthSchema } from "@bg/contracts";
import { AuthController, AuthService } from "./modules/auth/auth";
import { ParticipationController, ParticipationService } from "./modules/gatherings/participation";
import { GamesController, GamesService } from "./modules/games/games";
import { CafesController } from "./modules/gatherings/cafes";
import { AccountDetailsController } from "./modules/account/account-details";

@Controller("health")
class HealthController {
  constructor(private readonly db: Database) {}

  @Get()
  async check() {
    try {
      const [row] = await this.db.$queryRaw<{ version: string }[]>`SELECT postgis_lib_version() AS version`;
      return healthSchema.parse({
        status: "ok",
        postgis: row.version,
        games: await this.db.game.count(),
        gatherings: await this.db.gathering.count(),
      });
    } catch {
      throw new ServiceUnavailableException("Database unavailable or migrations missing");
    }
  }
}

@Module({ controllers: [HealthController, DiscoveryController, AuthController, ParticipationController, GamesController, CafesController, AccountDetailsController], providers: [Database, DiscoveryService, AuthService, ParticipationService, GamesService] })
class AppModule {}

async function start() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix("api/v1");
  const config = new DocumentBuilder().setTitle("Bechinim local").setVersion("1").build();
  SwaggerModule.setup("api/docs", app, SwaggerModule.createDocument(app, config));
  await app.listen(3000, "127.0.0.1");
}
void start();
