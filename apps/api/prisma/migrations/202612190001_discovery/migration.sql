CREATE TYPE "CostKind" AS ENUM ('UNKNOWN', 'FREE', 'FIXED', 'ORDER_REQUIRED');
ALTER TABLE games ADD COLUMN "coverUrl" TEXT;
ALTER TABLE gatherings ADD COLUMN teaching BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "costKind" "CostKind" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "costToman" INTEGER,
  ADD COLUMN visibility TEXT NOT NULL DEFAULT 'PUBLIC';
ALTER TABLE gatherings ADD CONSTRAINT valid_discovery_cost CHECK (
  ("costKind" = 'FIXED' AND "costToman" IS NOT NULL AND "costToman" > 0) OR
  ("costKind" <> 'FIXED' AND "costToman" IS NULL)
);
ALTER TABLE gatherings ADD CONSTRAINT valid_visibility CHECK (visibility IN ('PUBLIC', 'LINK_ONLY'));
