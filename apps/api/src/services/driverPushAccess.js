// Fail closed for old unbound devices: drivers re-register on their next app launch.
export async function activeDriverDevices(db, devices, { requireVerified = false } = {}) {
  const now = new Date();
  // A persistent upgrade keeps the same session key. The device may still carry
  // the old JWT expiry, so a tracked session is the authority for expiry/revocation.
  const candidates = devices.filter(d => d.pushSessionId);
  if (!candidates.length) return [];
  const sessionIds = [...new Set(candidates.map(d => d.pushSessionId))];
  const [sessions, driverSessions] = await Promise.all([
    db.session.findMany({ where: { id: { in: sessionIds } }, select: { id: true, userId: true, expiresAt: true } }),
    db.driverSession.findMany({ where: { id: { in: sessionIds } }, select: { id: true, userId: true, expiresAt: true, revokedAt: true } }),
  ]);
  const byId = new Map(sessions.map(s => [s.id, s]));
  const byDriverId = new Map(driverSessions.map(s => [s.id, s]));
  const verified = requireVerified ? new Set((await db.driverProfile.findMany({ where: { userId: { in: [...new Set(candidates.map(d => d.userId))] }, status: "VERIFIED" }, select: { userId: true } })).map(p => p.userId)) : null;
  return candidates.filter(d => {
    const session = byId.get(d.pushSessionId);
    const driverSession = byDriverId.get(d.pushSessionId);
    // Legacy JWTs may have no session row until logout; they still have a hard token expiry.
    const valid = session
      ? session.userId === d.userId && (!session.expiresAt || session.expiresAt > now)
      : driverSession
        ? driverSession.userId === d.userId && !driverSession.revokedAt && driverSession.expiresAt > now
        : d.pushSessionId.startsWith("legacy_") && d.pushExpiresAt && d.pushExpiresAt > now;
    return valid && (!verified || verified.has(d.userId));
  });
}
