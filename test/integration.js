import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { grants, regions, fields, kpi, task, cost } from "../public/rules.js";
import handler from "../api/grant.js";
test(
  "Local isolated PostgreSQL: sign in, submit, review and score",
  {
    skip:
      process.env.GRANT_TEST_DB !== "postgres://grant@127.0.0.1:56483/postgres",
  },
  async () => {
    let now = Date.now(),
      day = 86400000,
      iso = (n) => new Date(now + n * day).toISOString();
    let phones = Array.from(
      { length: 10 },
      (_, i) =>
        "+99800" + String(Math.floor(Math.random() * 1e7)).padStart(7, "0"),
    );
    let factor = randomBytes(24).toString("hex");
    Object.assign(process.env, {
      GRANT_YEAR: "2027",
      OPEN_AT: iso(-10),
      CLOSE_AT: iso(11),
      CONTACT: "test",
      PRIVACY: "test",
      AUTH_KEY: randomBytes(32).toString("hex"),
      DATABASE_URL: process.env.GRANT_TEST_DB,
      SMS_URL: "https://test.invalid",
      SMS_KEY: "local",
      STAFF_JSON: JSON.stringify(
        Object.fromEntries(
          phones.map((p, i) => [
            p,
            {
              factor,
              role: [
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
              ][i],
            },
          ]),
        ),
      ),
    });
    let cookies = [],
      otp;
    global.fetch = async (_, options) => {
      otp = JSON.parse(options.body).code;
      return { ok: true };
    };
    async function call(i, action, body = {}, status = 200) {
      let response,
        n = 200;
      await handler(
        {
          body: { action, ...body },
          method: "POST",
          headers: { "content-type": "application/json", cookie: cookies[i] },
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
    for (let [i, phone] of phones.entries()) {
      await call(i, "otp", { phone });
      await call(i, "login", { phone, otp });
    }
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
    await call(0, "invite");
    let { invites } = (await call(5, "state")).account;
    await call(5, "accept", { id: invites[0].id });
    let { code } = await call(0, "submit", { revision: 0 });
    assert.equal((await call(0, "submit", { revision: 0 })).code, code);
    process.env.CLOSE_AT = iso(-1);
    process.env.OPEN_AT = iso(-22);
    await call(0, "inspect", { code, factor }, 403);
    await call(1, "inspect", { code, factor });
    for (let stage of ["R", "F"]) {
      await call(1, "assign", {
        factor,
        code,
        checked: true,
        anonymous: "test",
        experts: phones.slice(2, 5),
      });
      for (let i = 2; i < 5; i++) {
        let { rows } = await call(i, "queue", { factor });
        assert.ok(
          rows.some((r) => r.code === code && r.stage === stage && !r.data),
        );
        await call(i, "score", {
          code,
          stage,
          checked: true,
          factor,
          reason: "Test",
          levels: Array(stage === "R" ? 4 : 5).fill(4),
        });
      }
    }
    let r = (await call(1, "queue", { factor })).rows.find(
      (x) => x.code === code,
    );
    assert.equal(+r.final, 60);
    assert.equal(+r.regional, 40);

    await call(
      6,
      "award",
      {
        factor,
        code,
        checked: true,
        participants: 4,
        total: 7,
        reason: "Test",
      },
      403,
    );
    await call(6, "award", {
      factor,
      code,
      checked: true,
      participants: 5,
      total: 7,
      reason: "Test",
    });
    await call(6, "contract", { factor, code, checked: true, reason: "Test" });
    await call(6, "publish", { factor, code, checked: true, title: "Test" });
    let bank = code + "-1";
    await call(7, "payment", {
      factor,
      code,
      bank,
      part: 1,
      amount: 600,
      reason: "Test",
    });
    await call(7, "approve", { factor, code, bank }, 403);
    await call(8, "approve", { factor, code, bank });
    let part2 = {
      factor,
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
      factor,
      code,
      id: result.code,
      checked: true,
      reason: "Test",
    });
    await call(7, "payment", part2);
    assert.equal((await call(0, "state")).account.payments.length, 2);
  },
);
