# Day 320A — Driver Authentication V2

## Scope and rollout

This is an additive soft migration. Existing User, Session, OTP, Rider Web, and Rider Mobile data are not backfilled or deleted. Driver credentials are created only when a driver completes OTP verification and chooses a password.

- New Driver app builds use phone/password login.
- First-time setup verifies the phone by SMS, then requires a password.
- Legacy Driver OTP remains available for accounts without a DriverCredential.
- Legacy OTP login and new setup OTP are refused after that account has a password.
- Existing signed-in Driver sessions are upgraded in the new app without asking for credentials again. Setting a password from an existing session requires a fresh OTP once; the current session is rotated and retained.
- Rider OTP routes and Rider clients are unchanged.
- Admin recovery controls are available to ADMIN only; STAFF cannot issue codes or revoke sessions.

## Database migration

Back up the database, then from the project root run:

    corepack pnpm --filter @goviet247/api exec prisma migrate deploy
    corepack pnpm --filter @goviet247/api exec prisma generate

Migration 20261130120000_driver_auth_v2 adds DriverCredential, DriverSession, DriverRecoveryCode, and DriverAuthAuditLog. It does not issue passwords or invalidate existing sessions. Do not run migrate dev against production.

Deploy this migration before deploying the new API, because the API checks Driver credentials on legacy OTP and token paths.

## Deployment order

1. Back up the database and apply the additive migration.
2. Confirm JWT_SECRET is present and CORS_ORIGINS contains every exact production origin used by Driver Web. Web refresh cookies are host-only, HttpOnly, SameSite=Strict, and Secure over HTTPS. Web refresh is rejected if its origin is not configured.
3. Deploy the API. Keep SMS delivery enabled for first-time Driver setup. Do not change Rider OTP configuration.
4. Deploy Admin Web and Admin Mobile so support staff can issue one-time recovery codes and revoke Driver sessions.
5. Release the new Driver Mobile build. Old builds remain usable for drivers who have not set a password. Drivers who set a password must use the new app to log in.
6. Validate with isolated test accounts before broad rollout. Do not use real trips or production SMS as a test.

## Recovery and session policy

- Passwords use Argon2id with 19 MiB memory, two iterations, and one lane.
- Passwords require at least 15 Unicode characters, allow passphrases, and are limited to 256 UTF-8 bytes.
- Access tokens expire after 30 minutes.
- Refresh tokens rotate on use and expire after 365 days of inactivity. Reuse of an older signed refresh token revokes that session.
- Native clients store refresh tokens in SecureStore. Web clients receive the refresh token only through an HttpOnly cookie; the short-lived access token remains in the app's existing token storage.
- Admin recovery codes are random, hashed at rest, single-use, expire in 30 minutes, and allow at most five guesses. Issuing a new code invalidates older active codes.
- Password change, recovery, logout, and Admin revocation revoke or rotate the relevant Driver sessions and disconnect active Driver sockets.

## Test safety

The automated Day 320A tests use Argon2 and in-memory session records. They do not connect to the database, send SMS, create trips, broadcast to drivers, or deploy. A separate integration run requires an explicitly isolated test database and an OTP test provider.
