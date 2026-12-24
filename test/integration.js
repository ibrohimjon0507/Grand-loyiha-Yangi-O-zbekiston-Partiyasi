import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { grants, regions, fields, kpi, task, cost } from "../public/rules.js";

// By default the embedded shared store is used. Set GRANT_TEST_DB to an empty,
// throwaway PostgreSQL database to run the same scenario there.
const file = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), "grant-")),
  "store.json",
);
for (const k of ["DATABASE_URL", "POSTGRES_URL", "BLOB_READ_WRITE_TOKEN"])
  delete process.env[k];
if (process.env.GRANT_TEST_DB)
  process.env.DATABASE_URL = process.env.GRANT_TEST_DB;
else process.env.LOCAL_STORE = file;
const { hashPassword } = await import("../lib/auth.js");
const { initialAdmin } = await import("../lib/seed.js");
const first = "Boshlang1ch" + randomBytes(4).toString("hex");
initialAdmin.hash = hashPassword(first);
const { default: handler } = await import("../api/grant.js");
const { database } = await import("../lib/db.js");

test("accounts, submission, review, award and payments in one shared store", async () => {
  let now = Date.now(),
    day = 86400000,
    iso = (n) => new Date(now + n * day).toISOString(),
    date = (n) => new Date(now + n * day + 18000000).toISOString().slice(0, 10);
  let phones = Array.from({ length: 10 }, (_, i) => "+99890000000" + i);
  let cookies = {};
  async function call(i, action, body = {}, status = 200) {
    let response,
      n = 200;
    await handler(
      {
        body: { action, ...body },
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cookies[i],
          "x-forwarded-for": "10.0.0." + i,
        },
      },
      {
        setHeader(k, v) {
          if (k === "Set-Cookie") cookies[i] = v.split(";")[0];
        },
        status(s) {
          n = s;
          return this;
        },
        json(r) {
          response = r;
        },
      },
    );
    assert.equal(n, status, action + " " + (response?.error || ""));
    return response;
  }
  const A = 50,
    pass = "Yangi-parol-2027";
  await call(A, "login", { login: "admin", password: "notogri1" }, 401);
  assert.equal(
    (await call(A, "login", { login: "admin", password: first })).must,
    true,
  );
  await call(A, "overview", {}, 403);
  await call(A, "password", { old: first, password: "qisqa1" }, 400);
  await call(A, "password", { old: first, password: pass });
  await call(51, "login", { login: "admin", password: first }, 401);
  await call(A, "overview");
  const config = (open, close) => ({
    config: {
      year: 2027,
      open: date(open),
      close: date(close),
      contact: "test",
      privacy: "test",
      docs: {},
    },
  });
  await call(A, "config", config(-1, 3), 400);
  await call(A, "config", config(-10, 11));
  const names = [
    null,
    "office",
    "expert",
    "expert",
    "expert",
    null,
    "chair",
    "finance",
    "finance",
    "coordinator",
  ];
  const logins = [];
  for (let [i, phone] of phones.entries()) {
    if (!names[i]) {
      await call(i, "register", {
        login: phone,
        name: "Test " + i,
        password: "ishtirok2027",
        consent: true,
      });
      await call(
        i,
        "register",
        { login: phone, name: "Test", password: "ishtirok2027", consent: true },
        409,
      );
      logins[i] = phone;
      continue;
    }
    logins[i] = names[i] + i;
    const t = await call(A, "staffAdd", {
      login: logins[i],
      name: "Xodim " + i,
      role: names[i],
    });
    await call(i, "login", t);
    await call(i, "queue", {}, 403);
    await call(i, "password", { old: t.password, password: pass });
  }
  await call(0, "overview", {}, 403);
  await call(1, "overview", {}, 404);
  await call(0, "queue", {}, 403);
  const fill = (obj) =>
    Object.fromEntries(Object.keys(obj).map((k) => [k, "Test"]));
  let draft = {
    ...fill(fields),
    ...fill(kpi),
    surname: "Test",
    name: "Test",
    dob: iso(-22 * 365).slice(0, 10),
    citizen: true,
    contribution: "Test",
    grant: grants[0],
    region: regions[0],
    title: "Test loyiha 1",
    source: "https://example.org",
    members: [{ phone: phones[5], role: "Test" }],
    tasks: [
      {
        ...fill(task),
        start: iso(14).slice(0, 10),
        end: iso(15).slice(0, 10),
      },
    ],
    costs: [
      {
        ...fill(cost),
        link: "Test",
        qty: "1",
        price: "1000",
        funding: "Grant",
      },
    ],
    confirmed: true,
  };
  await call(0, "draft", { draft });
  // The same account sees its draft from another device.
  await call(60, "login", { login: "90 000 00 00", password: "ishtirok2027" });
  assert.equal((await call(60, "state")).account.draft.title, draft.title);
  assert.equal((await call(61, "state")).account, undefined);
  await call(0, "invite");
  let { invites } = (await call(5, "state")).account;
  await call(5, "accept", { id: invites[0].id });
  let { code } = await call(0, "submit", { revision: 0 });
  assert.equal((await call(0, "submit", { revision: 0 })).code, code);
  await call(1, "assign", { code }, 403);
  await call(A, "config", config(-22, -1));
  await call(0, "inspect", { code }, 403);
  await call(1, "inspect", { code });
  for (let stage of ["R", "F"]) {
    await call(1, "assign", {
      code,
      checked: true,
      anonymous: "test",
      experts: logins.slice(2, 5),
    });
    for (let i = 2; i < 5; i++) {
      let { rows } = await call(i, "queue");
      assert.ok(
        rows.some((r) => r.code === code && r.stage === stage && !r.data),
      );
      await call(i, "score", {
        code,
        stage,
        checked: true,
        reason: "Test",
        levels: Array(stage === "R" ? 4 : 5).fill(4),
      });
    }
  }
  let r = (await call(1, "queue")).rows.find((x) => x.code === code);
  assert.equal(+r.final, 60);
  assert.equal(+r.regional, 40);

  await call(
    6,
    "award",
    {
      code,
      checked: true,
      participants: 4,
      total: 7,
      reason: "Test",
    },
    403,
  );
  await call(6, "award", {
    code,
    checked: true,
    participants: 5,
    total: 7,
    reason: "Test",
  });
  await call(6, "contract", { code, checked: true, reason: "Test" });
  await call(6, "publish", { code, checked: true, title: "Test" });
  let bank = code + "-1";
  await call(7, "payment", {
    code,
    bank,
    part: 1,
    amount: 600,
    reason: "Test",
  });
  await call(7, "approve", { code, bank }, 403);
  await call(8, "approve", { code, bank });
  let part2 = {
    code,
    bank: code + "-2",
    part: 2,
    amount: 400,
    reason: "Test",
    checked: true,
  };
  await call(7, "payment", part2, 403);
  let result = await call(0, "report", { kind: "Oraliq", message: "Test" });
  await call(9, "review", {
    code,
    id: result.code,
    checked: true,
    reason: "Test",
  });
  await call(7, "payment", part2);
  assert.equal((await call(0, "state")).account.payments.length, 2);
  assert.equal((await call(70, "state")).results.length, 1);
  const conf = config(-22, -1);
  conf.config.socials = { telegram: "javascript:alert(1)" };
  await call(A, "config", conf, 400);
  conf.config.socials = { telegram: "https://t.me/example" };
  await call(A, "config", conf);
  const open = await call(70, "state");
  assert.deepEqual(open.socials, { telegram: "https://t.me/example" });
  assert.equal(open.phone, "+998 90 001 20 07");
  const cert = await call(A, "certAdd", { holder: "Test", kind: "Diplom" });
  assert.equal((await call(70, "verify", { code: cert.code })).valid, true);
  await call(A, "certToggle", { code: cert.code });
  assert.equal((await call(70, "verify", { code: cert.code })).valid, false);
  await call(1, "certAdd", { holder: "Test", kind: "Diplom" }, 404);
  // Reset and block close existing sessions.
  const t = await call(A, "accountReset", { login: phones[0] });
  await call(0, "draft", { draft }, 401);
  await call(0, "login", t);
  await call(A, "accountToggle", { login: phones[0] });
  await call(0, "login", t, 401);
});
test(
  "another server's change is not overwritten",
  { skip: !!process.env.GRANT_TEST_DB },
  async () => {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    const settings = JSON.parse(saved.tables.settings);
    settings.push({ key: "other", value: 1 });
    let raced = false;
    await database(async (q) => {
      await q`insert into settings values('mine','2') on conflict do nothing`;
      if (!raced) {
        raced = true;
        saved.tables.settings = JSON.stringify(settings);
        fs.writeFileSync(file, JSON.stringify(saved));
      }
    });
    const keys = await database(
      (q) => q`select key from settings order by key`,
      { write: false },
    );
    assert.deepEqual(
      keys.map((k) => k.key),
      ["config", "mine", "other"],
    );
  },
);
