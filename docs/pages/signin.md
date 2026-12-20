# ورود

[Page guide](README.md) · /signin · Guest

**Goal** — Verify privately and continue the original task.

**Phase 4 implemented locally** — Iranian mobile normalization, six-digit test OTPs with five-minute expiry, resend and attempt limits, HttpOnly sessions, sign-out, and return URLs. A real SMS provider and production-grade distributed rate limiting remain pending. Local code delivery requires AUTH_DEV_MODE=true and is disabled in production mode.

## Behavior

- Collect mobile number, then verification code. Keep the number private. Allow correction, code resend and retry on expiration.
- Existing users return to their previous action. New users complete [account setup](onboarding.md). Preserve draft and original destination.
- On interrupted verification keep public browsing available. Do not treat number verification as proof of identity.

## Acceptance check

Returning from a shared link neither joins automatically nor redirects to the homepage.
