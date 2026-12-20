ALTER TABLE profiles ADD COLUMN city TEXT NOT NULL DEFAULT 'تهران';
CREATE TABLE accounts (
  id UUID PRIMARY KEY, phone TEXT NOT NULL UNIQUE,
  "profileId" UUID UNIQUE REFERENCES profiles(id),
  "onboardingDone" BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE auth_sessions (
  "tokenHash" TEXT PRIMARY KEY, "accountId" UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX auth_sessions_account_idx ON auth_sessions("accountId");
CREATE TABLE verification_challenges (
  id UUID PRIMARY KEY, phone TEXT NOT NULL, "codeHash" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL, "consumedAt" TIMESTAMPTZ(3),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
CREATE INDEX verification_phone_created_idx ON verification_challenges(phone,"createdAt");
