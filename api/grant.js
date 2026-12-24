import { workflow } from "../lib/workflow.js";
import { randomBytes } from "node:crypto";
import { validate, estimate, modern } from "../public/rules.js";
import { average, score, finalists } from "../lib/scoring.js";
import { database, connected } from "../lib/db.js";
import {
  digest,
  hashPassword,
  checkPassword,
  passwordProblem,
  temporaryPassword,
} from "../lib/auth.js";
const id = () => randomBytes(12).toString("hex");
const text = (s) => typeof s === "string" && s.trim() && s.length <= 5000;
function requireThat(ok, msg = "Ruxsat berilmagan", status = 403) {
  if (!ok) throw Object.assign(Error(msg), { status });
}
const validPhone = (p) => /^\+998\d{9}$/.test(p);
const day = 86400000;
export const staffRoles = [
  "admin",
  "office",
  "expert",
  "chair",
  "appeals",
  "coordinator",
  "finance",
  "auditor",
];
const defaults = {
  year: 2027,
  open: "",
  close: "",
  contact: "",
  phone: "+998 90 001 20 07",
  socials: {},
  privacy:
    "Telefon raqamingiz, ismingiz va loyiha maʼlumotlari arizani körib çiqiş uçun umumiy serverda saqlanadi. Ularni faqat vakolatli tanlov xodimlari köradi.",
  docs: {},
};
// "admin" and "+998 90 123-45-67" style input both become a stored login.
function normalize(login) {
  const s = String(login ?? "")
    .trim()
    .toLowerCase();
  const digits = s.replace(/[\s()+-]/g, "");
  if (/^998\d{9}$/.test(digits)) return "+" + digits;
  if (/^\d{9}$/.test(digits)) return "+998" + digits;
  return s;
}
// Attempt limits are kept per running server.
const attempts = new Map();
function limited(key, max, now, add) {
  if (attempts.size > 5000) attempts.clear();
  const list = (attempts.get(key) || []).filter((t) => t > now - 900000);
  if (add) list.push(now);
  attempts.set(key, list);
  return list.length >= max;
}
function period(c) {
  const start = Date.parse(c.open + "T00:00:00+05:00"),
    end = Date.parse(c.close + "T00:00:00+05:00") + day;
  return { start, end, scheduled: end - start >= 20 * day };
}
const months =
  "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
    " ",
  );
const reads = ["state", "verify", "queue", "inspect", "overview"];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    requireThat(
      req.method === "POST" &&
        req.headers["content-type"]?.split(";")[0] === "application/json" &&
        req.body &&
        typeof req.body === "object",
      "JSON talab qilinadi",
      400,
    );
    const b = req.body,
      { action } = b,
      now = Date.now(),
      ip = String(req.headers["x-forwarded-for"] || "").split(",")[0],
      raw = req.headers.cookie?.match(/(?:^|; )grant=([a-f0-9]{64})/)?.[1],
      token = raw && digest(raw);
    if (!connected()) {
      if (action === "state")
        return res.json({ year: defaults.year, enabled: false, results: [] });
      requireThat(false, "Umumiy baza ulanmagan", 503);
    }
    const setCookie = (value, age) =>
      res.setHeader(
        "Set-Cookie",
        `grant=${value}; HttpOnly; ${process.env.VERCEL ? "Secure; " : ""}SameSite=Strict; Path=/; Max-Age=${age}`,
      );
    async function signIn(q, login, role) {
      const next = randomBytes(32).toString("hex"),
        life = role ? 8 * 3600000 : 7 * day;
      await q`delete from sessions where expires<${now}`;
      await q`insert into sessions values(${digest(next)},${login},${now + life})`;
      setCookie(next, life / 1000);
    }

    let data = await database(
      async (q) => {
        const [saved] = await q`select value from settings where key='config'`;
        const config = { ...defaults, ...saved?.value },
          year = config.year;
        // The built-in notice may have been saved in the previous spelling.
        if (modern(config.privacy) === defaults.privacy)
          config.privacy = defaults.privacy;
        const { start, end, scheduled } = period(config);
        const open = scheduled && now >= start && now < end;
        const state = {
          year,
          enabled: true,
          open,
          closed: scheduled && now >= end,
          contact: config.contact,
          phone: config.phone,
          socials: config.socials,
          privacy: config.privacy,
          docs: config.docs,
          results: [],
        };
        if (scheduled) {
          state.end = config.close;
          state.startsAt = start;
          state.endsAt = end;
          const [, m1, d1] = config.open.split("-"),
            [, m2, d2] = config.close.split("-");
          state.period = `${+d1}${m1 === m2 ? "" : "-" + months[m1 - 1]}–${+d2}-${months[m2 - 1]} ${year}`;
        }

        if (action === "register") {
          const login = normalize(b.login);
          requireThat(
            !limited("reg" + ip, 10, now, true),
            "Urinişlar köp. 15 daqiqadan söng qayta urinib köring.",
            429,
          );
          requireThat(validPhone(login), "Telefon raqamini tekşiring", 400);
          requireThat(
            text(b.name) && b.name.length <= 120 && b.consent === true,
            "Ism va rozilikni tekşiring",
            400,
          );
          const problem = passwordProblem(b.password, login);
          requireThat(!problem, problem, 400);
          requireThat(
            !(await q`select 1 from accounts where login=${login}`).length,
            "Bu raqam röyxatdan ötgan. Parol bilan kiring.",
            409,
          );
          await q`insert into accounts(login,name,role,hash,must_change,created) values(${login},${b.name.trim()},null,${hashPassword(b.password)},false,${now})`;
          await signIn(q, login, null);
          return { ok: true };
        }
        if (action === "login") {
          const login = normalize(b.login),
            key = "in" + ip + login;
          requireThat(
            !limited(key, 5, now),
            "Urinişlar köp. 15 daqiqadan söng qayta urinib köring.",
            429,
          );
          const [u] = await q`select * from accounts where login=${login}`;
          if (!checkPassword(b.password ?? "", u?.hash) || u.disabled) {
            limited(key, 5, now, true);
            requireThat(false, "Login yoki parol notöğri", 401);
          }
          attempts.delete(key);
          await signIn(q, login, u.role);
          return { ok: true, staff: u.role, must: u.must_change };
        }
        if (action === "verify") {
          const [r] =
            await q`select holder,kind,valid from certificates where code=${String(
              b.code ?? "",
            )
              .trim()
              .toUpperCase()}`;
          return r?.valid
            ? { valid: true, holder: r.holder, kind: r.kind }
            : { valid: false };
        }

        const [me] = token
          ? await q`select a.login,a.name,a.role,a.must_change,a.hash from sessions s join accounts a using(login) where s.token=${token} and s.expires>${now} and not a.disabled`
          : [];
        const user = me?.login,
          role = me?.role;
        if (action === "state") {
          state.results =
            await q`select year,code,title,region,grant_type as grant,score,amount from publications order by year desc,score desc`;
          if (me?.must_change || role)
            state.account = {
              phone: user,
              name: me.name,
              staff: role,
              must: me.must_change,
              invites: [],
              messages: [],
              payments: [],
            };
          else if (user) {
            const [draft] =
              await q`select data from drafts where year=${year} and phone=${user}`;
            const [a] =
              await q`select code,status,revision,amount,received as time from applications where year=${year} and phone=${user}`;
            const invites =
              await q`select id,leader,title,role,state from invites where year=${year} and phone=${user} and (expires>${now} or state='Tasdiqlandi')`;
            const team =
              await q`select phone,role,state from invites where year=${year} and leader=${user}`;
            const messages =
              await q`select body from messages where phone=${user} and year=${year} order by at_time desc`;
            state.account = {
              phone: user,
              name: me.name,
              award: a
                ? (
                    await q`select amount,contract from awards where code=${a.code}`
                  )[0]
                : null,
              payments: a
                ? await q`select part,amount,approved_by is not null as paid from payments where code=${a.code}`
                : [],
              draft: draft?.data,
              submission: a,
              invites,
              team,
              messages: messages.map((m) => m.body),
            };
          }
          return state;
        }
        requireThat(user, "Qayta kiring", 401);
        if (action === "logout") {
          await q`delete from sessions where token=${token}`;
          setCookie("", 0);
          return;
        }
        if (action === "password") {
          const key = "pw" + user;
          requireThat(
            !limited(key, 5, now),
            "Urinişlar köp. 15 daqiqa kuting.",
            429,
          );
          if (!checkPassword(b.old ?? "", me.hash)) {
            limited(key, 5, now, true);
            requireThat(false, "Joriy parol notöğri", 403);
          }
          const problem = passwordProblem(b.password, user);
          requireThat(!problem, problem, 400);
          requireThat(
            b.password !== b.old,
            "Yangi parol avvalgisidan farq qilsin",
            400,
          );
          await q`update accounts set hash=${hashPassword(b.password)},must_change=false where login=${user}`;
          await q`delete from sessions where login=${user}`;
          await signIn(q, user, role);
          await q`insert into audit(actor,action,ref) values(${user},'password','')`;
          return;
        }
        requireThat(!me.must_change, "Avval yangi parol örnating", 403);
        const code = String(b.code || "").slice(0, 60),
          key = id();
        const notify = async (p, m) =>
          q`insert into messages values(${year},${p},${m},${now})`;
        if (!reads.includes(action) && action !== "draft")
          await q`insert into audit(actor,action,ref) values(${user},${String(action).slice(0, 40)},${code || String(b.login || "").slice(0, 60)})`;
        if (action === "help") {
          requireThat(text(b.message) && !role);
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
        if (
          ["draft", "invite", "accept", "reject", "submit"].includes(action)
        ) {
          requireThat(!role);
          if (action === "draft") {
            requireThat(
              b.draft &&
                Array.isArray(b.draft.members) &&
                b.draft.members.length <= 4 &&
                JSON.stringify(b.draft).length < 100000,
              "Qoralamani tekşiring",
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
              "Tarkibni özgartiriş yopiq",
            );
            await q`delete from members where year=${year} and leader=${user}`;
            await q`delete from invites where year=${year} and leader=${user}`;
            await q`insert into members values(${year},${user},${user})`;
            for (let m of d.members) {
              requireThat(
                validPhone(m.phone) && m.phone !== user && text(m.role),
                "Telefon yoki vazifani tekşiring",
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
            "Rozilik xati uçun yopiq ombor talab qilinadi",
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
            "Jamoa tasdiqlari yetişmaydi",
          );
          await q`insert into members values(${year},${user},${user}) on conflict do nothing`;
          let [membership] =
            await q`select leader from members where year=${year} and phone=${user}`;
          requireThat(
            membership.leader === user,
            "Boşqa loyihada iştirok etyapsiz",
            409,
          );
          const newCode =
            a?.code || "OO-" + year + "-" + key.slice(0, 10).toUpperCase();
          let revision = b.revision + 1,
            amount = estimate(d).grant;
          await q`insert into applications(year,phone,code,revision,status,amount,data,received) values(${year},${user},${newCode},${revision},'Şaxsni tekşiriş kutilmoqda',${amount},${q.json(d)},${now}) on conflict(year,phone) do update set revision=excluded.revision,data=excluded.data,received=excluded.received,amount=excluded.amount,status=excluded.status`;
          await q`insert into versions values(${newCode},${revision},${q.json(d)},${now})`;
          await notify(user, newCode + " · Ariza qabul qilindi");
          return { code: newCode, revision };
        }
        requireThat(role, "Xodim huquqi talab qilinadi");
        const office = role === "office" || role === "admin";
        if (role === "admin") {
          if (action === "overview") {
            const counts = {};
            for (const [k, rows] of Object.entries({
              users:
                await q`select count(*) as n from accounts where role is null`,
              drafts:
                await q`select count(*) as n from drafts where year=${year}`,
              applications:
                await q`select count(*) as n from applications where year=${year}`,
              awards:
                await q`select count(*) as n from awards where year=${year}`,
              spent:
                await q`select coalesce(sum(amount),0) as n from awards where year=${year}`,
            }))
              counts[k] = Number(rows[0].n);
            return {
              counts,
              config,
              staff:
                await q`select login,name,role,disabled,must_change as must from accounts where role is not null order by created,login`,
              users:
                await q`select login,name,disabled,created from accounts where role is null order by created desc limit 1000`,
              certificates:
                await q`select code,holder,kind,valid from certificates order by created desc limit 500`,
              audit:
                await q`select actor,action,ref,at_time as time from audit order by at_time desc limit 150`,
            };
          }
          if (action === "config") {
            const c = b.config || {},
              when = /^\d{4}-\d\d-\d\d$/;
            requireThat(
              Number.isInteger(c.year) && c.year >= 2026 && c.year <= 2100,
              "Tanlov yilini tekşiring",
              400,
            );
            const dates = !!(c.open || c.close);
            requireThat(
              !dates ||
                (when.test(c.open) &&
                  when.test(c.close) &&
                  period(c).scheduled),
              "Qabul kamida 20 kun davom etişi kerak. Sanalarni tekşiring.",
              400,
            );
            requireThat(
              !dates || (text(c.contact) && text(c.privacy)),
              "Qabul sanasidan oldin aloqa va maxfiylik matnini kiriting",
              400,
            );
            const docs = {};
            for (const k of ["nizom", "dastur", "shartnoma"]) {
              const v = String(c.docs?.[k] || "").trim();
              requireThat(
                !v || /^https:\/\/[^\s"<>]+$/.test(v),
                "Hujjat havolasi https:// bilan boşlansin",
                400,
              );
              if (v) docs[k] = v;
            }
            const socials = {};
            for (const k of ["telegram", "instagram", "facebook", "youtube"]) {
              const v = String((c.socials || config.socials)[k] || "").trim();
              requireThat(
                !v || /^https:\/\/[^\s"<>]+$/.test(v),
                "Ijtimoiy tarmoq havolasi https:// bilan boşlansin",
                400,
              );
              if (v) socials[k] = v;
            }
            const phone = String(c.phone ?? config.phone).trim();
            requireThat(
              !phone || /^\+?[\d ()-]{7,25}$/.test(phone),
              "Aloqa telefonini tekşiring",
              400,
            );
            const next = {
              phone,
              socials,
              year: c.year,
              open: dates ? c.open : "",
              close: dates ? c.close : "",
              contact: String(c.contact || "").slice(0, 500),
              privacy:
                String(c.privacy || "").slice(0, 5000) || defaults.privacy,
              docs,
            };
            await q`insert into settings values('config',${q.json(next)}) on conflict(key) do update set value=excluded.value`;
            return;
          }
          if (action === "staffAdd") {
            const login = normalize(b.login);
            requireThat(
              (/^[a-z][a-z0-9._-]{2,29}$/.test(login) || validPhone(login)) &&
                text(b.name) &&
                staffRoles.includes(b.role),
              "Login (3–30 lotin harfi yoki raqam), ism va rolni tekşiring",
              400,
            );
            requireThat(
              !(await q`select 1 from accounts where login=${login}`).length,
              "Bu login band",
              409,
            );
            const password = temporaryPassword();
            await q`insert into accounts(login,name,role,hash,must_change,created) values(${login},${b.name.trim()},${b.role},${hashPassword(password)},true,${now})`;
            return { login, password };
          }
          if (action === "accountReset" || action === "accountToggle") {
            requireThat(
              b.login !== user,
              "Öz hisobingiz uçun “Parolni almaştiriş”dan foydalaning",
            );
            const [u] =
              await q`select login from accounts where login=${b.login}`;
            requireThat(u, "Hisob topilmadi", 404);
            await q`delete from sessions where login=${u.login}`;
            if (action === "accountToggle") {
              await q`update accounts set disabled=not disabled where login=${u.login}`;
              return;
            }
            const password = temporaryPassword();
            await q`update accounts set hash=${hashPassword(password)},must_change=true where login=${u.login}`;
            return { login: u.login, password };
          }
          if (action === "certAdd") {
            requireThat(
              text(b.holder) &&
                b.holder.length <= 200 &&
                ["Diplom", "Sertifikat"].includes(b.kind),
              "Maʼlumotlarni tekşiring",
              400,
            );
            const cert = "UZ-" + year + "-" + key.slice(0, 8).toUpperCase();
            await q`insert into certificates values(${cert},${b.holder.trim()},${b.kind},true,${now})`;
            return { code: cert };
          }
          if (action === "certToggle") {
            await q`update certificates set valid=not valid where code=${code}`;
            return;
          }
        }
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
          const rows =
            await q`select a.code,a.status,a.amount,a.data->>'title' as title,a.data->>'region' as region,a.data->>'grant' as grant,a.received as time,a.regional,a.final,w.contract from applications a left join awards w using(code) where a.year=${year} order by a.regional+a.final desc nulls last,a.regional desc nulls last,a.received`;
          return {
            rows,
            closed: state.closed,
            tickets: office
              ? await q`select id,body,phone from tickets where year=${year} and answer is null`
              : [],
            experts: office
              ? await q`select login,name from accounts where role='expert' and not disabled order by name`
              : [],
          };
        }
        if (action === "answer" && office && text(b.reason)) {
          let [t] =
            await q`update tickets set answer=${b.reason} where id=${code} and year=${year} and answer is null returning phone`;
          requireThat(t);
          await notify(t.phone, code + " · " + b.reason);
          return;
        }
        let [a] =
          await q`select * from applications where year=${year} and code=${code} for update`;
        requireThat(a, "Ariza topilmadi", 404);
        if (action === "inspect") {
          requireThat(office);
          const [owner] =
            await q`select name,login as phone from accounts where login=${a.phone}`;
          return {
            data: a.data,
            owner,
            reviews:
              await q`select expert,stage,points,reason from assignments where code=${code} order by stage,expert`,
          };
        }
        requireThat(state.closed, "Bu amal qabul yopilgandan keyin oçiladi");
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
        if (office) {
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
                Array.isArray(b.experts) &&
                new Set(b.experts).size === b.experts.length &&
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
                "Finalçilar röyxatiga kirmagan",
              );
            }
            let existing =
              await q`select points from assignments where code=${code} and stage=${stage}`;
            requireThat(
              (!existing.length && b.experts.length === 3) ||
                (existing.length === 3 &&
                  existing.every((e) => e.points !== null) &&
                  b.experts.length === 2),
              "Uç ekspert yoki farq katta bölsa yana ikki ekspert kerak",
            );
            for (let e of b.experts) {
              requireThat(
                (
                  await q`select 1 from accounts where login=${e} and role='expert' and not disabled`
                ).length,
                "Ekspert topilmadi: " + e,
                400,
              );
              await q`insert into assignments(code,expert,stage) values(${code},${e},${stage})`;
            }
            await q`update applications set anonymous=${b.anonymous},status=${stage === "R" ? "Hududiy baholaş" : "Himoya"} where code=${code}`;
            return;
          }
        }
        if (role === "expert" && action === "score") {
          let stage = b.stage;
          requireThat(
            ["R", "F"].includes(stage) && b.checked && text(b.reason),
          );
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
            let sorted = rows
              .map((r) => Number(r.points))
              .sort((x, y) => x - y);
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
      },
      {
        write: !reads.includes(action),
        fresh: !!token || !["state", "verify"].includes(action),
      },
    );
    res.json(data || { ok: true });
  } catch (e) {
    const conflict = e.code === "23505";
    if (!e.status && !conflict) console.error(e);
    res.status(e.status || (conflict ? 409 : 500)).json({
      error: e.status
        ? e.message
        : conflict
          ? "Takroriy iştirok yoki yozuv"
          : "Sörov bajarilmadi. Maʼlumotlarni tekşiring.",
    });
  }
}
