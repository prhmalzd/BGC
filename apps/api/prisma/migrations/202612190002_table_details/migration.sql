CREATE TYPE "FeeKind" AS ENUM ('UNKNOWN', 'FREE', 'FIXED', 'HOURLY', 'ORDER_REQUIRED');
CREATE TYPE "FeeSource" AS ENUM ('ORGANIZER', 'VENUE');
CREATE TYPE "JoiningRule" AS ENUM ('UNSPECIFIED', 'INSTANT', 'APPROVAL');
CREATE TYPE "ExperiencePreference" AS ENUM ('ANY', 'BEGINNER_FRIENDLY', 'EXPERIENCED');
CREATE TYPE "GroupPreference" AS ENUM ('ANY', 'WOMEN', 'MEN', 'MIXED', 'FAMILY');
ALTER TABLE cafes ADD COLUMN address TEXT;
ALTER TABLE gatherings ADD COLUMN "endsAt" TIMESTAMPTZ(3),
  ADD COLUMN description TEXT,
  ADD COLUMN "joiningRule" "JoiningRule" NOT NULL DEFAULT 'UNSPECIFIED',
  ADD COLUMN experience "ExperiencePreference" NOT NULL DEFAULT 'ANY',
  ADD COLUMN "groupPreference" "GroupPreference" NOT NULL DEFAULT 'ANY',
  ADD COLUMN "minimumAge" INTEGER,
  ADD COLUMN "maximumAge" INTEGER;
ALTER TABLE gatherings ADD CONSTRAINT valid_end_time CHECK ("endsAt" IS NULL OR ("startsAt" IS NOT NULL AND "endsAt" > "startsAt"));
ALTER TABLE gatherings ADD CONSTRAINT valid_age_preference CHECK (
  ("minimumAge" IS NULL OR "minimumAge" >= 0)
  AND ("maximumAge" IS NULL OR "maximumAge" >= 0)
  AND ("minimumAge" IS NULL OR "maximumAge" IS NULL OR "minimumAge" <= "maximumAge")
);
CREATE TABLE gathering_fees (
  "gatheringId" UUID NOT NULL REFERENCES gatherings(id) ON DELETE CASCADE,
  source "FeeSource" NOT NULL,
  kind "FeeKind" NOT NULL,
  "amountToman" INTEGER,
  note TEXT,
  PRIMARY KEY ("gatheringId", source),
  CONSTRAINT valid_fee_amount CHECK (
    (kind IN ('FIXED', 'HOURLY') AND "amountToman" IS NOT NULL AND "amountToman" > 0) OR
    (kind NOT IN ('FIXED', 'HOURLY') AND "amountToman" IS NULL)
  )
);
