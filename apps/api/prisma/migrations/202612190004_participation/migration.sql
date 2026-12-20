ALTER TABLE gatherings ADD COLUMN "createKey" UUID, ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX gatherings_host_create_key ON gatherings("hostId","createKey");
CREATE TABLE gathering_updates (
  id UUID PRIMARY KEY,
  "gatheringId" UUID NOT NULL REFERENCES gatherings(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('CHANGED','CANCELLED')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL
);
CREATE INDEX gathering_updates_gathering_date ON gathering_updates("gatheringId","createdAt");
