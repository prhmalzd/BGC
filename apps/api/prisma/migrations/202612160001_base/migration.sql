CREATE EXTENSION IF NOT EXISTS postgis;
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('FORMING', 'SCHEDULED', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "Seat" AS ENUM ('INTERESTED', 'PENDING', 'CONFIRMED', 'WITHDRAWN', 'DECLINED');

-- CreateEnum
CREATE TYPE "Booking" AS ENUM ('UNKNOWN', 'UNRESERVED', 'PENDING', 'RESERVED', 'UNNECESSARY');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "nickname" TEXT NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "games" (
    "id" UUID NOT NULL,
    "titleFa" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "aliases" TEXT[],

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_games" (
    "userId" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "owns" BOOLEAN NOT NULL DEFAULT false,
    "wants" BOOLEAN NOT NULL DEFAULT false,
    "teaches" BOOLEAN NOT NULL DEFAULT false,
    "played" BOOLEAN NOT NULL DEFAULT false,
    "favorite" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "user_games_pkey" PRIMARY KEY ("userId","gameId")
);

-- CreateTable
CREATE TABLE "cafes" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "location" geography(Point,4326),

    CONSTRAINT "cafes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gatherings" (
    "id" UUID NOT NULL,
    "hostId" UUID NOT NULL,
    "city" TEXT NOT NULL,
    "area" TEXT,
    "cafeId" UUID,
    "startsAt" TIMESTAMPTZ(3),
    "capacity" INTEGER,
    "externalGuests" INTEGER NOT NULL DEFAULT 0,
    "plan" "Plan" NOT NULL DEFAULT 'FORMING',
    "booking" "Booking" NOT NULL DEFAULT 'UNKNOWN',

    CONSTRAINT "gatherings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gathering_games" (
    "gatheringId" UUID NOT NULL,
    "gameId" UUID NOT NULL,

    CONSTRAINT "gathering_games_pkey" PRIMARY KEY ("gatheringId","gameId")
);

-- CreateTable
CREATE TABLE "participations" (
    "gatheringId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "Seat" NOT NULL,

    CONSTRAINT "participations_pkey" PRIMARY KEY ("gatheringId","userId")
);

-- CreateIndex
CREATE INDEX "user_games_gameId_wants_idx" ON "user_games"("gameId", "wants");

-- CreateIndex
CREATE INDEX "gatherings_city_plan_startsAt_idx" ON "gatherings"("city", "plan", "startsAt");

-- CreateIndex
CREATE INDEX "gathering_games_gameId_idx" ON "gathering_games"("gameId");

-- CreateIndex
CREATE INDEX "participations_userId_status_idx" ON "participations"("userId", "status");

-- AddForeignKey
ALTER TABLE "user_games" ADD CONSTRAINT "user_games_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_games" ADD CONSTRAINT "user_games_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "cafes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gathering_games" ADD CONSTRAINT "gathering_games_gatheringId_fkey" FOREIGN KEY ("gatheringId") REFERENCES "gatherings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gathering_games" ADD CONSTRAINT "gathering_games_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "games"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participations" ADD CONSTRAINT "participations_gatheringId_fkey" FOREIGN KEY ("gatheringId") REFERENCES "gatherings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participations" ADD CONSTRAINT "participations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX cafes_location_idx ON cafes USING gist(location);
ALTER TABLE gatherings ADD CONSTRAINT valid_party CHECK ("externalGuests" >= 0 AND (capacity IS NULL OR capacity > "externalGuests"));
