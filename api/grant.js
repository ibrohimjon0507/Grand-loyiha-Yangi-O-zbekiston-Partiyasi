import { workflow } from "../lib/workflow.js";
import postgres from "postgres";
import {
  randomBytes,
  randomInt,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { validate, estimate } from "../public/rules.js";
import { average, score, finalists } from "../lib/scoring.js";
const env = process.env;
let db;
const id = () => randomBytes(12).toString("hex"),
  hash = (s) => createHmac("sha256", env.AUTH_KEY).update(s).digest("hex");
const text = (s) => typeof s === "string" && s.trim() && s.length <= 5000;
function requireThat(ok, msg = "Ruxsat berilmagan", status = 403) {
  if (!ok) throw Object.assign(Error(msg), { status });
}
const validPhone = (p) => /^\+998\d{9}$/.test(p);
function same(a, b) {
  return (
    typeof a === "string" &&
    typeof b === "string" &&
    a.length >= 12 &&
    timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
  );
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    requireThat(
      req.method === "POST" &&
        req.headers["content-type"]?.split(";")[0] === "application/json",
      "JSON talab qilinadi",
      400,
    );
    const b = req.body,
      { action, phone } = b,
      now = Date.now(),
      year = Number(env.GRANT_YEAR || 2027);
    let start = Date.parse(env.OPEN_AT),
      end = Date.parse(env.CLOSE_AT);
    let enabled = !!(
      env.DATABASE_URL &&
      env.AUTH_KEY?.length >= 32 &&
      env.SMS_URL?.startsWith("https://") &&
      env.SMS_KEY &&
      env.PRIVACY &&
      env.CONTACT
    );
    let scheduled = enabled && end - start >= 20 * 86400000;
    let open = scheduled && now >= start && now < end;
    const day = (t) => new Date(t + 18000000).toISOString().slice(0, 10);
    let state = {
      year,
      enabled,
      open,
      closed: scheduled && now >= end,
      contact: env.CONTACT,
      privacy: env.PRIVACY,
      results: [],
    };
    if (scheduled) {
      state.end = day(end - 1);
      state.period =
        day(start).slice(8) +
        "–" +
        state.end.slice(8) +
        " " +
        [
          "yanvar",
          "fevral",
          "mart",
          "aprel",
          "may",
          "iyun",
          "iyul",
          "avgust",
          "sentabr",
          "oktabr",
          "noyabr",
          "dekabr",
        ][Number(state.end.slice(5, 7)) - 1] +
        " " +
        year;
    }
    if (!enabled) {
      if (action === "state") return res.json(state);
      if (action === "verify")
        return res
          .status(503)
          .json({ error: "Sertifikatlar reyestri hali ulanmagan." });
      requireThat(false, "Xizmat hali ulanmagan", 503);
    }
    db ??= postgres(env.DATABASE_URL, {
      max: 3,
      prepare: false,
      idle_timeout: 15,
    });
    let staff = JSON.parse(env.STAFF_JSON || "{}");
    if (action === "otp" || action === "login") {
      requireThat(validPhone(phone), "Telefon raqamini tekshiring", 400);
      let outcome = await db.begin(async (q) => {
        await q`select pg_advisory_xact_lock(hashtext(${phone}))`;
        let [o] = await q`select * from otp where phone=${phone}`;
        requireThat(
          !(o?.locked > now),
          "15 daqiqadan so‘ng urinib ko‘ring",
          429,
        );
        if (action === "otp") {
          let history = (o?.history || []).filter((t) => t > now - 3600000);
          requireThat(
            history.length < 5 && (!o || now - o.sent >= 60000),
            "SMS yuborish chegarasiga yetdingiz. Keyinroq urinib ko‘ring.",
            429,
          );
          const code = String(randomInt(100000, 1000000)),
            digest = hash(phone + code);
          history.push(now);
          await q`insert into otp values(${phone},${digest},${now},0,0,${q.json(history)}) on conflict(phone) do update set digest=excluded.digest,sent=excluded.sent,history=excluded.history,attempts=0,locked=0`;
          let r = await fetch(env.SMS_URL, {
            method: "POST",
            headers: {
              Authorization: "Bearer " + env.SMS_KEY,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ phone, code }),
            signal: AbortSignal.timeout(8000),
          });
          requireThat(r.ok, "SMS yetkazilmadi", 502);
          return true;
        }
        if (
          !o ||
          !o.digest ||
          now - o.sent >= 180000 ||
          o.digest !== hash(phone + String(b.otp))
        ) {
          if (o)
            await q`update otp set attempts=attempts+1,locked=${o.attempts >= 4 ? now + 900000 : 0} where phone=${phone}`;
          return false;
        }
        let token = randomBytes(32).toString("hex");
        await q`update otp set digest=null where phone=${phone}`;
        await q`insert into sessions values(${hash(token)},${phone},${now + 1800000})`;
        res.setHeader(
          "Set-Cookie",
          "grant=" +
            token +
            "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=1800",
        );
        return true;
      });
      requireThat(outcome, "Kod xato yoki muddati tugagan", 401);
      return res.json({ ok: true });
    }
    if (action === "verify") {
      let [r] =
        await db`select valid from certificates where code=${String(b.code).trim()}`;
      return res.json({ valid: !!r?.valid });
    }
    let token = hash(
      req.headers.cookie?.match(/(?:^|; )grant=([a-f0-9]{64})/)?.[1] || "",
    );
    let [session] =
      await db`select phone from sessions where token=${token} and expires>${now}`;
    let user = session?.phone,
      role = staff[user]?.role;
    if (action === "state") {
      state.results =
        await db`select year,code,title,region,grant_type as grant,score,amount from publications order by year desc,score desc`;
      if (user) {
        let [draft] =
          await db`select data from drafts where year=${year} and phone=${user}`;
        let [a] =
          await db`select code,status,revision,amount,received as time from applications where year=${year} and phone=${user}`;
        let invites =
          await db`select id,leader,title,role,state from invites where year=${year} and phone=${user} and (expires>${now} or state='Tasdiqlandi')`;
        let messages =
          await db`select body from messages where phone=${user} and year=${year} order by at_time desc`;
        state.account = {
          phone: user,
          staff: role,
          award: a
            ? (
                await db`select amount,contract from awards where code=${a.code}`
              )[0]
            : null,
          payments: a
            ? await db`select part,amount,approved_by is not null as paid from payments where code=${a.code}`
            : [],
          draft: draft?.data,
          submission: a,
          invites,
          messages: messages.map((m) => m.body),
        };
      }
      return res.json(state);
    }
    requireThat(user, "Qayta kiring", 401);
    if (action === "logout") {
      await db`delete from sessions where token=${token}`;
      return res.json({ ok: true });
    }
    let data = await db.begin(async (q) => {
      let code = b.code || "",
        key = id();
      const notify = async (p, m) =>
        q`insert into messages values(${year},${p},${m},${now})`;
      await q`insert into audit(actor,action,ref) values(${hash(user)},${action},${String(code).slice(0, 50)})`;
      if (action === "help") {
        requireThat(text(b.message));
        await q`insert into tickets values(${key},${year},${user},${b.message},null)`;
        return { code: key };
      }
      if (action === "report") {
        requireThat(
          text(b.message) && ["Oylik", "Oraliq", "Yakuniy"].includes(b.kind),
        );
        let [w] =
          await q`select a.code from applications a join awards w using(code) where a.year=${year} and a.phone=${user} and w.contract is not null`;
        requireThat(w);
        await q`insert into reports values(${key},${w.code},${b.kind},${b.message},${now},null)`;
        return { code: key };
      }
      if (action === "appeal") {
        let [a] =
          await q`select * from applications where year=${year} and phone=${user} for update`;
        requireThat(
          a &&
            text(b.message) &&
            ["Rad etildi", "Hududiy natija", "Yakuniy natija"].includes(
              a.status,
            ),
        );
        await q`insert into appeals values(${key},${a.code},${b.message},null,${now})`;
        return { code: key };
      }
      if (["draft", "invite", "accept", "reject", "submit"].includes(action)) {
        requireThat(!role);
        if (action === "draft") {
          requireThat(
            b.draft &&
              Array.isArray(b.draft.members) &&
              b.draft.members.length <= 4 &&
              JSON.stringify(b.draft).length < 100000,
            "Qoralamani tekshiring",
            400,
          );
          await q`insert into drafts values(${year},${user},${q.json(b.draft)}) on conflict(year,phone) do update set data=excluded.data`;
          return;
        }
        requireThat(open, "Qabul yopiq");
        if (["accept", "reject"].includes(action)) {
          let [t] =
            await q`select * from invites where id=${b.id} and year=${year} and phone=${user} and state='Kutilmoqda' and expires>${now} for update`;
          requireThat(t, "Taklif faol emas");
          if (action === "accept")
            await q`insert into members values(${year},${user},${t.leader})`;
          let label = action === "accept" ? "Tasdiqlandi" : "Rad etildi";
          await q`update invites set state=${label} where id=${b.id}`;
          await notify(t.leader, user + " · " + label);
          return;
        }
        let [row] =
          await q`select data from drafts where year=${year} and phone=${user} for update`;
        let d = row?.data;
        requireThat(d && text(d.title), "Loyiha nomini kiriting", 400);
        let [a] =
          await q`select * from applications where year=${year} and phone=${user} for update`;
        if (action === "invite") {
          requireThat(
            !a && d.members.length <= 4,
            "Tarkibni o‘zgartirish yopiq",
          );
          await q`delete from members where year=${year} and leader=${user}`;
          await q`delete from invites where year=${year} and leader=${user}`;
          await q`insert into members values(${year},${user},${user})`;
          for (let m of d.members) {
            requireThat(
              validPhone(m.phone) && m.phone !== user && text(m.role),
              "Telefon yoki vazifani tekshiring",
              400,
            );
            await q`insert into invites values(${id()},${year},${m.phone},${user},${d.title},${m.role},'Kutilmoqda',${Math.min(now + 172800000, end)})`;
          }
          return;
        }
        if (
          a &&
          b.revision === a.revision - 1 &&
          JSON.stringify(d) === JSON.stringify(a.data)
        )
          return { code: a.code, revision: a.revision };
        requireThat(
          b.revision === (a?.revision || 0),
          "Ariza yangilangan",
          409,
        );
        let msg = validate(d, state.end);
        requireThat(!msg, msg, 400);
        requireThat(
          !d.external,
          "Rozilik xati uchun yopiq ombor talab qilinadi",
        );
        let accepted =
          await q`select * from invites where year=${year} and leader=${user} and state='Tasdiqlandi' for update`;
        requireThat(
          accepted.length === d.members.length &&
            d.members.every((m) =>
              accepted.some(
                (t) =>
                  t.phone === m.phone &&
                  t.role === m.role &&
                  t.title === d.title,
              ),
            ),
          "Jamoa tasdiqlari yetishmaydi",
        );
        await q`insert into members values(${year},${user},${user}) on conflict do nothing`;
        let [membership] =
          await q`select leader from members where year=${year} and phone=${user}`;
        requireThat(
          membership.leader === user,
          "Boshqa loyihada ishtirok etyapsiz",
          409,
        );
        code = a?.code || "OO-" + year + "-" + key.slice(0, 10).toUpperCase();
        let revision = b.revision + 1,
          amount = estimate(d).grant;
        await q`insert into applications(year,phone,code,revision,status,amount,data,received) values(${year},${user},${code},${revision},'Shaxsni tekshirish kutilmoqda',${amount},${q.json(d)},${now}) on conflict(year,phone) do update set revision=excluded.revision,data=excluded.data,received=excluded.received,amount=excluded.amount,status=excluded.status`;
        await q`insert into versions values(${code},${revision},${q.json(d)},${now})`;
        await notify(user, code + " · Ariza qabul qilindi");
        return { code, revision };
      }
      requireThat(
        role && same(b.factor, staff[user].factor),
        "Xodim tasdig‘i talab qilinadi",
      );
      if (action === "queue") {
        if (role === "expert")
          return {
            rows: await q`select a.code,a.anonymous,x.stage from applications a join assignments x using(code) where a.year=${year} and x.expert=${user} and x.points is null`,
          };
        if (role === "appeals")
          return {
            rows: await q`select x.code,x.id,x.body as title from appeals x join applications a using(code) where year=${year} and x.decision is null and not exists(select 1 from opinions o where o.actor=${user} and o.appeal=x.id)`,
          };
        if (role === "coordinator")
          return {
            rows: await q`select r.code,r.id,r.body as title,r.kind as status from reports r join applications a using(code) where year=${year} and r.review is null`,
          };
        if (role === "finance")
          return {
            rows: await q`select w.code,w.amount,w.contract as title,coalesce((select json_agg(json_build_object('bank',p.bank_id,'part',p.part,'amount',p.amount,'proof',p.proof,'paid',p.approved_by is not null)) from payments p where p.code=w.code),'[]') as payments from awards w where w.year=${year} and w.contract is not null`,
          };
        requireThat(["office", "chair", "auditor"].includes(role));
        let rows =
          await q`select code,status,amount,data->>'title' as title,regional,final from applications where year=${year} order by regional+final desc nulls last,regional desc nulls last`;
        return {
          rows,
          tickets:
            role === "office"
              ? await q`select id,body from tickets where year=${year} and answer is null`
              : [],
        };
      }
      if (action === "answer" && role === "office" && text(b.reason)) {
        let [t] =
          await q`update tickets set answer=${b.reason} where id=${code} and year=${year} and answer is null returning phone`;
        requireThat(t);
        await notify(t.phone, code + " · " + b.reason);
        return;
      }
      let [a] =
        await q`select * from applications where year=${year} and code=${code} for update`;
      requireThat(a && state.closed);
      if (["finance", "chair", "coordinator", "appeals"].includes(role))
        return workflow({
          q,
          role,
          user,
          action,
          a,
          year,
          now,
          requireThat,
          notify,
          text,
          b,
          key,
        });
      if (role === "office") {
        if (action === "inspect") return { data: a.data };
        if (
          action === "rejectApp" &&
          a.regional === null &&
          a.anonymous === null &&
          text(b.reason)
        ) {
          await q`update applications set status='Rad etildi' where code=${code}`;
          await notify(a.phone, "Rad etildi · " + b.reason);
          return;
        }
        if (action === "assign") {
          requireThat(
            b.checked &&
              text(b.anonymous) &&
              a.status !== "Rad etildi" &&
              a.final === null,
          );
          let stage = a.regional === null ? "R" : "F";
          if (stage === "F") {
            let rows =
              await q`select code,regional from applications where year=${year}`;
            requireThat(
              finalists(rows).some((r) => r.code === code),
              "Finalchilar ro‘yxatiga kirmagan",
            );
          }
          let existing =
            await q`select points from assignments where code=${code} and stage=${stage}`;
          requireThat(
            (!existing.length && b.experts.length === 3) ||
              (existing.length === 3 &&
                existing.every((e) => e.points !== null) &&
                b.experts.length === 2),
            "Uch ekspert yoki farq katta bo‘lsa yana ikki ekspert kerak",
          );
          for (let e of b.experts) {
            requireThat(staff[e]?.role === "expert");
            await q`insert into assignments(code,expert,stage) values(${code},${e},${stage})`;
          }
          await q`update applications set anonymous=${b.anonymous},status=${stage === "R" ? "Hududiy baholash" : "Himoya"} where code=${code}`;
          return;
        }
      }
      if (role === "expert" && action === "score") {
        let stage = b.stage;
        requireThat(["R", "F"].includes(stage) && b.checked && text(b.reason));
        let points = score(b.levels, stage === "F");
        let changed =
          await q`update assignments set points=${points},levels=${q.json(b.levels)},reason=${b.reason} where code=${code} and stage=${stage} and expert=${user} and points is null returning code`;
        requireThat(changed.length);
        let rows =
          await q`select points from assignments where code=${code} and stage=${stage} and points is not null`;
        let avg = average(
          rows.map((r) => Number(r.points)),
          stage === "F" ? 60 : 40,
        );
        if (rows.length === 5) {
          let sorted = rows.map((r) => Number(r.points)).sort((x, y) => x - y);
          avg = average(sorted.slice(1, 4), Infinity);
        }
        if (rows.length === 4) return;
        if (avg !== null) {
          if (stage === "R")
            await q`update applications set regional=${avg},status='Hududiy natija' where code=${code}`;
          else
            await q`update applications set final=${avg},status='Yakuniy natija' where code=${code}`;
          await notify(a.phone, stage + " · " + avg + " ball");
        } else if (rows.length === 3)
          await q`update applications set status='Yana 2 ekspert kerak' where code=${code}`;
        return;
      }
      requireThat(false);
    });
    res.json(data || { ok: true });
  } catch (e) {
    let conflict = e.code === "23505";
    res.status(e.status || (conflict ? 409 : 500)).json({
      error: e.status
        ? e.message
        : conflict
          ? "Takroriy ishtirok yoki yozuv"
          : "So‘rov bajarilmadi. Ma’lumotlarni tekshiring.",
    });
  }
}
