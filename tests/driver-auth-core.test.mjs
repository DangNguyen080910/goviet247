import test from "node:test";
import assert from "node:assert/strict";
import argon2 from "argon2";
import { hashDriverPassword, validateDriverPassword, normalizeDriverPhone, createDriverSession, refreshDriverSession, verifyDriverAccess } from "../apps/api/src/services/driverAuth.js";

test("Driver password uses Argon2id and accepts a long passphrase", async () => {
  const password = "Binh minh tren song Sai Gon 247";
  const encoded = await hashDriverPassword(password);
  assert.match(encoded, /^\$argon2id\$/);
  assert.equal(await argon2.verify(encoded, password), true);
  assert.equal(await argon2.verify(encoded, password + "!"), false);
  assert.throws(() => validateDriverPassword("Ab123"), { code: "PASSWORD_POLICY" });
  assert.throws(() => validateDriverPassword("passwordpassword"), { code: "PASSWORD_POLICY" });
  const shortPassword = "Ab1cD2";
  assert.equal(validateDriverPassword(shortPassword), shortPassword);
  assert.equal(await argon2.verify(await hashDriverPassword(shortPassword), shortPassword), true);
  assert.equal(validateDriverPassword("đá🍀xe9"), "đá🍀xe9");
  assert.throws(() => validateDriverPassword("đá🍀xe"), { code: "PASSWORD_POLICY" });
  assert.throws(() => validateDriverPassword("a".repeat(257)), { code: "PASSWORD_POLICY" });
});

test("Vietnamese phone normalization is stable", () => {
  assert.equal(normalizeDriverPhone("0901234567"), "+84901234567");
  assert.equal(normalizeDriverPhone("+84901234567"), "+84901234567");
  assert.equal(normalizeDriverPhone("invalid"), "");
});

function memoryDb() {
  const rows = new Map();
  const db = {
    rows,
    driverSession: {
      async create({ data }) { rows.set(data.id, { ...data }); return rows.get(data.id); },
      async findUnique({ where }) { return rows.get(where.id) || null; },
      async findFirst({ where }) {
        const hashes = where.OR.map((item) => item.refreshTokenHash || item.previousRefreshTokenHash);
        return [...rows.values()].find((row) => hashes.includes(row.refreshTokenHash) || hashes.includes(row.previousRefreshTokenHash)) || null;
      },
      async update({ where, data }) { const row = rows.get(where.id); for (const [key, value] of Object.entries(data)) row[key] = value && typeof value === "object" && "increment" in value ? row[key] + value.increment : value; return row; },
    },
    async $queryRaw() { return []; },
    async $queryRawUnsafe() { return []; },
    async $transaction(fn) { return typeof fn === "function" ? fn(db) : Promise.all(fn); },
  };
  return db;
}

test("Driver refresh rotates token, rejects replay, and revokes the compromised session", async () => {
  const db = memoryDb();
  const initial = await createDriverSession("driver-test-user", { headers: { "user-agent": "isolated-test" } }, db);
  const firstClaims = await verifyDriverAccess(initial.access_token, db);
  assert.equal(firstClaims.uid, "driver-test-user");
  const rotated = await refreshDriverSession(initial.refresh_token, db);
  assert.notEqual(rotated.refresh_token, initial.refresh_token);
  assert.equal((await verifyDriverAccess(rotated.access_token, db)).uid, "driver-test-user");
  await assert.rejects(refreshDriverSession(initial.refresh_token, db));
  const session = [...db.rows.values()][0];
  assert.ok(session.revokedAt instanceof Date);
  await assert.rejects(verifyDriverAccess(rotated.access_token, db));
});

test("Driver refresh can recover the exact result of a lost response with both old credentials", async () => {
  const db = memoryDb();
  const original = await createDriverSession("driver-retry-test", {}, db);
  const first = await refreshDriverSession(original.refresh_token, db, original.access_token);
  const retry = await refreshDriverSession(original.refresh_token, db, original.access_token);
  assert.deepEqual(retry, first);
  assert.equal((await verifyDriverAccess(retry.access_token, db)).uid, "driver-retry-test");
  await assert.rejects(refreshDriverSession(original.refresh_token, db));
});
