ALTER TABLE profiles ADD COLUMN bio TEXT, ADD COLUMN avatar TEXT,
  ADD COLUMN tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "playStyle" TEXT;
CREATE TYPE "NotificationKind" AS ENUM ('REQUESTED','ACCEPTED','DECLINED','CHANGED','CANCELLED','GAME_MATCH');
CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  "recipientId" UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  "tableId" UUID NOT NULL REFERENCES gatherings(id) ON DELETE CASCADE,
  kind "NotificationKind" NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "readAt" TIMESTAMPTZ(3)
);
CREATE INDEX notifications_recipient_date_idx ON notifications("recipientId","createdAt");
CREATE INDEX notifications_recipient_read_idx ON notifications("recipientId","readAt");
