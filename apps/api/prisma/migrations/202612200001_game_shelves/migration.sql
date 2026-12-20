ALTER TABLE games ADD COLUMN "minimumPlayers" INTEGER, ADD COLUMN "maximumPlayers" INTEGER;
ALTER TABLE games ADD CONSTRAINT valid_player_range CHECK (
  ("minimumPlayers" IS NULL OR "minimumPlayers" > 0) AND
  ("maximumPlayers" IS NULL OR "maximumPlayers" > 0) AND
  ("minimumPlayers" IS NULL OR "maximumPlayers" IS NULL OR "minimumPlayers" <= "maximumPlayers")
);
CREATE TABLE game_subscriptions (
  "userId" UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  "gameId" UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  PRIMARY KEY ("userId","gameId")
);
