import {
  grants,
  regions,
  money,
  estimate,
  fields,
  task,
  cost,
  kpi,
} from "./rules.js";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const roles = {
  admin: "Bosh administrator",
  office: "Kotibiyat",
  expert: "Ekspert",
  chair: "Hay’at raisi",
  appeals: "Apellyatsiya hay’ati",
  coordinator: "Koordinator",
  finance: "Moliya",
  auditor: "Auditor",
};
const actionNames = {
  register: "Ro‘yxatdan o‘tish",
  password: "Parol almashtirildi",
  config: "Sozlamalar saqlandi",
  staffAdd: "Xodim qo‘shildi",
  accountReset: "Parol tiklandi",
  accountToggle: "Hisob holati o‘zgardi",
  certAdd: "Hujjat berildi",
  certToggle: "Hujjat holati o‘zgardi",
  submit: "Ariza yuborildi",
  invite: "Jamoa taklifi",
  accept: "Taklif qabul qilindi",
  reject: "Taklif rad etildi",
  help: "Savol yuborildi",
  answer: "Savolga javob",
  rejectApp: "Ariza rad etildi",
  assign: "Ekspert biriktirildi",
  score: "Baho qo‘yildi",
  award: "Grant tasdiqlandi",
  contract: "Shartnoma",
  publish: "Natija e’lon qilindi",
  payment: "To‘lov qaydi",
  approve: "To‘lov tasdig‘i",
  review: "Hisobot tasdig‘i",
  report: "Hisobot",
  appeal: "Apellyatsiya",
  opinion: "Apellyatsiya xulosasi",
};
const dialog = $("dialog");
let account,
  config,
  view,
  busy = 0;
async function api(action, data = {}) {
  busy++;
  $("#loading").hidden = false;
  try {
    const r = await fetch("/api/grant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, action }),
    });
    const v = await r.json().catch(() => ({ error: "Server javob bermadi" }));
    if (r.status === 401 && !["login"].includes(action)) {
      dialog.close();
      gate("Seans tugadi. Qayta kiring.");
    }
    if (!r.ok) throw Error(v.error || "Amal bajarilmadi");
    return v;
  } finally {
    $("#loading").hidden = --busy === 0;
  }
}
function toast(m) {
  $("#toast").textContent = m;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function modal(title, html) {
  $("#title").textContent = title;
  $("#body").innerHTML = html;
  $("#error").textContent = "";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
function bind(form, fn, out) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = form.querySelector(".primary");
    b.disabled = true;
    out.textContent = "";
    try {
      await fn(Object.fromEntries(new FormData(form)), form);
    } catch (err) {
      out.textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}
const bindModal = (fn) => bind($("#body form"), fn, $("#error"));
const input = (n, l, v = "", t = "text", attrs = "required") =>
  `<label>${l}<input type="${t}" name="${n}" value="${esc(v)}" ${attrs}></label>`;
const secret = (n, l, auto) =>
  `<label>${l}<span class="pw"><input type="password" name="${n}" autocomplete="${auto}" required><button type="button" data-show>Ko‘rsatish</button></span></label>`;
const options = (a, v) =>
  a
    .map(
      ([k, l]) =>
        `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(l)}</option>`,
    )
    .join("");
const select = (n, l, a, v) =>
  `<label>${l}<select name="${n}">${options(a, v)}</select></label>`;
const same = (a) => a.map((x) => [x, x]);
const save = (l) => `<button class="primary">${l}</button>`;
const when = (t) =>
  new Date(typeof t === "string" && /^\d+$/.test(t) ? +t : t).toLocaleString(
    "ru-RU",
    { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" },
  );
const table = (head, rows, empty) =>
  rows.length
    ? `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`
    : `<p class="empty">${empty}</p>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-show]");
  if (!b) return;
  const i = b.previousElementSibling;
  i.type = i.type === "password" ? "text" : "password";
  b.textContent = i.type === "password" ? "Ko‘rsatish" : "Yashirish";
});

// ---- sign-in
function gate(message = "", must = false) {
  $("#app").innerHTML =
    `<div class="gate"><div class="gate-photo"><div><h1>O‘zimizning O‘zbekiston</h1><p>Grantlar tanlovini boshqarish. Arizalar, baholash, natijalar va xodimlar bitta joyda.</p></div></div>
  <main class="gate-form"><span class="brand"><img src="/logo.svg" alt="">Yangi O‘zbekiston<br>partiyasi</span>
  ${
    must
      ? `<h2>Yangi parol o‘rnating</h2><p>Vaqtinchalik parol bir marta ishlatiladi. Davom etish uchun o‘z parolingizni tanlang.</p><form>${secret("old", "Vaqtinchalik parol", "current-password")}${secret("password", "Yangi parol (kamida 8 belgi, harf va raqam)", "new-password")}${secret("again", "Yangi parolni takrorlang", "new-password")}${save("Saqlash va davom etish")}</form>`
      : `<h2>Boshqaruv paneliga kirish</h2><p>Administrator va tanlov xodimlari uchun.</p><form>${input("login", "Login", "", "text", 'required autocomplete="username" autocapitalize="none"')}${secret("password", "Parol", "current-password")}${save("Kirish")}</form>`
  }
  <p class="message" role="alert">${esc(message)}</p><a class="back" href="/">Saytga qaytish</a></main></div>`;
  bind(
    $(".gate-form form"),
    async (d) => {
      if (must) await changePassword(d);
      else {
        const v = await api("login", d);
        if (!v.staff) return (location.href = "/");
      }
      await start();
    },
    $(".message"),
  );
}
async function changePassword(d) {
  if (d.password !== d.again) throw Error("Yangi parollar bir xil emas");
  await api("password", { old: d.old, password: d.password });
}
async function start() {
  let v;
  try {
    v = await api("state");
  } catch (e) {
    return gate(e.message);
  }
  config = v;
  account = v.account;
  if (!v.enabled) return gate("Umumiy baza hali ulanmagan.");
  if (!account) return gate();
  if (!account.staff) return (location.href = "/");
  if (account.must) return gate("", true);
  shell();
}

// ---- frame
const pages = () =>
  account.staff === "admin"
    ? {
        home: "Umumiy holat",
        apps: "Arizalar",
        questions: "Savollar",
        staff: "Xodimlar",
        users: "Foydalanuvchilar",
        certs: "Diplom va sertifikatlar",
        settings: "Sozlamalar",
        audit: "Amallar tarixi",
      }
    : account.staff === "office"
      ? { apps: "Arizalar", questions: "Savollar" }
      : {
          apps:
            {
              expert: "Baholash",
              appeals: "Apellyatsiyalar",
              coordinator: "Hisobotlar",
              finance: "To‘lovlar",
            }[account.staff] || "Arizalar",
        };
function shell() {
  const p = pages();
  $("#app").innerHTML =
    `<div class="shell"><aside class="side"><a class="brand" href="/"><img src="/logo.svg" alt="">Boshqaruv<br>paneli</a>${Object.entries(
      p,
    )
      .map(([k, l]) => `<button data-page="${k}">${l}</button>`)
      .join(
        "",
      )}<span class="spacer"></span><a class="item" href="/">Saytni ochish</a><button id="pass">Parolni almashtirish</button><button id="out">Chiqish</button></aside><main class="view"></main></div>`;
  all("[data-page]").forEach(
    (b) => (b.onclick = () => (location.hash = b.dataset.page)),
  );
  $("#pass").onclick = () => {
    modal(
      "Parolni almashtirish",
      `<form>${secret("old", "Joriy parol", "current-password")}${secret("password", "Yangi parol (kamida 8 belgi, harf va raqam)", "new-password")}${secret("again", "Yangi parolni takrorlang", "new-password")}${save("Saqlash")}</form>`,
    );
    bindModal(async (d) => {
      await changePassword(d);
      dialog.close();
      toast("Parol almashtirildi. Boshqa qurilmalardagi seanslar yopildi.");
    });
  };
  $("#out").onclick = async () => {
    await api("logout");
    account = null;
    gate();
  };
  open();
}
window.onhashchange = () => account && $(".shell") && open();
async function open() {
  const p = pages();
  view = location.hash.slice(1);
  if (!p[view]) view = Object.keys(p)[0];
  all("[data-page]").forEach((b) =>
    b.dataset.page === view
      ? b.setAttribute("aria-current", "page")
      : b.removeAttribute("aria-current"),
  );
  const mine = view;
  try {
    const html = await screens[view]();
    if (mine !== view) return;
    $(".view").innerHTML =
      `<header><h2>${p[view]}</h2><div class="who">${esc(account.name)}<br>${roles[account.staff]}</div></header>` +
      html.html;
    html.ready?.();
  } catch (e) {
    if ($(".view"))
      $(".view").innerHTML = `<p class="box">${esc(e.message)}</p>`;
  }
}
function reveal(v, title) {
  modal(
    title,
    `<p>Login</p><p class="secret">${esc(v.login)}</p><p>Vaqtinchalik parol</p><p class="secret">${esc(v.password)}</p><p>Parol faqat hozir ko‘rsatiladi. Uni egasiga shaxsan yetkazing. Birinchi kirishda yangi parol so‘raladi.</p>`,
  );
}
async function act(name, data, message) {
  try {
    const v = await api(name, data);
    toast(message);
    await open();
    return v;
  } catch (e) {
    toast(e.message);
  }
}
const statusTag = (s) =>
  `<span class="tag ${/Rad/.test(s) ? "off" : /tasdiqlandi|qayd/i.test(s) ? "ok" : /kutilmoqda|kerak/i.test(s) ? "wait" : ""}">${esc(s)}</span>`;
const accountTag = (u) =>
  u.disabled
    ? '<span class="tag off">Bloklangan</span>'
    : u.must
      ? '<span class="tag wait">Parol kutilmoqda</span>'
      : '<span class="tag ok">Faol</span>';
const accountButtons = (u) =>
  u.login === account.phone
    ? "Siz"
    : `<button class="link" data-reset="${esc(u.login)}">Parolni tiklash</button><button class="link" data-toggle="${esc(u.login)}">${u.disabled ? "Ochish" : "Bloklash"}</button>`;
function accountActions() {
  all("[data-reset]").forEach(
    (b) =>
      (b.onclick = () => {
        modal(
          "Parolni tiklash",
          `<p>${esc(b.dataset.reset)} uchun eski parol bekor bo‘ladi va barcha seanslari yopiladi.</p><form>${save("Vaqtinchalik parol yaratish")}</form>`,
        );
        bindModal(async () => {
          const v = await api("accountReset", { login: b.dataset.reset });
          await open();
          reveal(v, "Parol tiklandi");
        });
      }),
  );
  all("[data-toggle]").forEach(
    (b) =>
      (b.onclick = () =>
        act(
          "accountToggle",
          { login: b.dataset.toggle },
          "Hisob holati o‘zgardi",
        )),
  );
}
function csv(rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const lines = [
    [
      "Kod",
      "Loyiha",
      "Hudud",
      "Grant",
      "Summa",
      "Holat",
      "Hududiy ball",
      "Yakuniy ball",
      "Yuborilgan",
    ],
    ...rows.map((r) => [
      r.code,
      r.title,
      r.region,
      r.grant,
      r.amount,
      r.status,
      r.regional,
      r.final,
      when(r.time),
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      ["\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n")],
      { type: "text/csv" },
    ),
  );
  a.download = "arizalar-" + config.year + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

// ---- screens
const screens = {
  async home() {
    const { counts: c, config: s } = await api("overview");
    const steps = [
      [s.contact, "Aloqa ma’lumotlarini kiriting", "settings"],
      [s.open, "Qabul sanalarini belgilang", "settings"],
      [s.docs?.nizom, "Tasdiqlangan nizom havolasini qo‘ying", "settings"],
    ].filter(([done]) => !done);
    return {
      html: `<div class="numbers"><div><b>${c.applications}</b>Yuborilgan ariza</div><div><b>${c.drafts}</b>Qoralama</div><div><b>${c.users}</b>Foydalanuvchi</div><div><b>${c.awards} / 40</b>Tasdiqlangan grant</div><div><b>${money(c.spent / 1e6)} mln</b>1 000 mln so‘mdan ajratilgan</div></div>
      <div class="box"><h3>Qabul holati</h3><p>${config.open ? "Qabul ochiq · " + esc(config.period) : config.closed ? "Qabul yakunlangan. Baholash bosqichi ochiq." : config.period ? "Qabul rejalashtirilgan · " + esc(config.period) : "Qabul sanasi belgilanmagan. Foydalanuvchilar ro‘yxatdan o‘tib, qoralama tayyorlay oladi."}</p></div>
      ${steps.length ? `<div class="box"><h3>Bajarilishi kerak</h3>${steps.map(([, l, to]) => `<p><button class="link" data-go="${to}">${l}</button></p>`).join("")}</div>` : ""}`,
      ready: () =>
        all("[data-go]").forEach(
          (b) => (b.onclick = () => (location.hash = b.dataset.go)),
        ),
    };
  },
  async apps() {
    const q = await api("queue");
    const full = ["admin", "office", "chair", "auditor"].includes(
      account.staff,
    );
    if (!full)
      return {
        html: `<div class="box">${table(
          ["Kod", "Mazmun", "Holat", ""],
          q.rows.map(
            (r, i) =>
              `<tr><td><b>${esc(r.code)}</b></td><td>${esc((r.title || r.anonymous || "").slice(0, 160))}</td><td>${esc({ R: "Hududiy bosqich", F: "Yakuniy himoya" }[r.stage] || r.status || (r.amount ? money(r.amount) + " so‘m" : ""))}</td><td><button class="link" data-row="${i}">Ochish</button></td></tr>`,
          ),
          "Hozircha sizga biriktirilgan ish yo‘q.",
        )}</div>`,
        ready: () =>
          all("[data-row]").forEach(
            (b) =>
              (b.onclick = () =>
                account.staff === "expert"
                  ? grade(q.rows[b.dataset.row])
                  : manage(q.rows[b.dataset.row])),
          ),
      };
    return {
      html: `<div class="box"><div class="filters"><input id="find" placeholder="Kod yoki loyiha nomi" aria-label="Qidirish"><select id="fr" aria-label="Hudud">${options([["", "Barcha hududlar"], ...same(regions)])}</select><select id="fg" aria-label="Grant">${options([["", "Barcha grantlar"], ...same(grants)])}</select><button class="link" id="csv">CSV yuklash</button></div><div id="rows"></div></div>`,
      ready() {
        let shown = q.rows;
        const draw = () => {
          const f = $("#find").value.trim().toLowerCase();
          shown = q.rows.filter(
            (r) =>
              (!f || (r.code + " " + r.title).toLowerCase().includes(f)) &&
              (!$("#fr").value || r.region === $("#fr").value) &&
              (!$("#fg").value || r.grant === $("#fg").value),
          );
          $("#rows").innerHTML = table(
            ["Kod", "Loyiha", "Hudud", "Summa, so‘m", "Ball", "Holat", ""],
            shown.map(
              (r, i) =>
                `<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.title)}</td><td>${esc(r.region)}</td><td class="num">${money(r.amount)}</td><td class="num">${r.regional === null ? "—" : Number(r.regional) + (r.final === null ? "" : " + " + Number(r.final))}</td><td>${statusTag(r.status)}</td><td>${account.staff === "auditor" ? "" : `<button class="link" data-row="${i}">Ochish</button>`}</td></tr>`,
            ),
            q.rows.length
              ? "Mos ariza topilmadi."
              : "Hali ariza yuborilmagan. Qabul ochilgach arizalar shu yerda ko‘rinadi.",
          );
          all("[data-row]").forEach(
            (b) =>
              (b.onclick = () => {
                const r = shown[b.dataset.row];
                account.staff === "chair"
                  ? manage(r)
                  : inspect(r, q).catch((e) => toast(e.message));
              }),
          );
        };
        $(".filters").oninput = draw;
        $("#csv").onclick = () => csv(shown);
        draw();
      },
    };
  },
  async questions() {
    const { tickets } = await api("queue");
    return {
      html: tickets.length
        ? tickets
            .map(
              (t, i) =>
                `<div class="box"><p>${esc(t.phone)}</p><p><b>${esc(t.body)}</b></p><button class="link" data-answer="${i}">Javob yozish</button></div>`,
            )
            .join("")
        : '<div class="box"><p class="empty">Javob kutayotgan savol yo‘q.</p></div>',
      ready: () =>
        all("[data-answer]").forEach(
          (b) =>
            (b.onclick = () => {
              const t = tickets[b.dataset.answer];
              modal(
                "Javob yozish",
                `<p>${esc(t.body)}</p><form><label>Javob<textarea name="reason" required maxlength="5000"></textarea></label>${save("Yuborish")}</form>`,
              );
              bindModal(async (d) => {
                await api("answer", { code: t.id, reason: d.reason });
                dialog.close();
                toast("Javob foydalanuvchi kabinetiga yuborildi");
                open();
              });
            }),
        ),
    };
  },
  async staff() {
    const { staff } = await api("overview");
    return {
      html: `<div class="box"><h3>Yangi xodim</h3><form id="add"><div class="grid2">${input("name", "Ism va familiya", "", "text", 'required maxlength="120"')}${input("login", "Login (lotin harflari yoki telefon)", "", "text", 'required autocapitalize="none" autocomplete="off"')}${select("role", "Rol", Object.entries(roles), "office")}</div>${save("Qo‘shish")}<p class="message" role="alert"></p></form></div><div class="box">${table(
        ["Ism", "Login", "Rol", "Holat", ""],
        staff.map(
          (u) =>
            `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.login)}</td><td>${roles[u.role]}</td><td>${accountTag(u)}</td><td>${accountButtons(u)}</td></tr>`,
        ),
        "",
      )}</div>`,
      ready() {
        accountActions();
        bind(
          $("#add"),
          async (d) => {
            const v = await api("staffAdd", d);
            await open();
            reveal(v, "Xodim qo‘shildi");
          },
          $("#add .message"),
        );
      },
    };
  },
  async users() {
    const { users } = await api("overview");
    return {
      html: `<div class="box"><div class="filters"><input id="find" placeholder="Ism yoki telefon" aria-label="Qidirish"></div>${table(
        ["Ism", "Telefon", "Ro‘yxatdan o‘tgan", "Holat", ""],
        users.map(
          (u) =>
            `<tr data-text="${esc((u.name + " " + u.login).toLowerCase())}"><td><b>${esc(u.name)}</b></td><td>${esc(u.login)}</td><td>${when(+u.created)}</td><td>${accountTag(u)}</td><td>${accountButtons(u)}</td></tr>`,
        ),
        "Hali hech kim ro‘yxatdan o‘tmagan.",
      )}</div>`,
      ready() {
        accountActions();
        $("#find").oninput = (e) =>
          all("[data-text]").forEach(
            (r) =>
              (r.hidden = !r.dataset.text.includes(
                e.target.value.trim().toLowerCase(),
              )),
          );
      },
    };
  },
  async certs() {
    const { certificates } = await api("overview");
    return {
      html: `<div class="box"><h3>Yangi hujjat</h3><form id="add"><div class="grid2">${input("holder", "Kimga berildi", "", "text", 'required maxlength="200"')}${select("kind", "Turi", same(["Diplom", "Sertifikat"]))}</div>${save("Kod yaratish")}<p class="message" role="alert"></p></form></div><div class="box">${table(
        ["Tekshiruv kodi", "Egasi", "Turi", "Holat", ""],
        certificates.map(
          (c) =>
            `<tr><td><b>${esc(c.code)}</b></td><td>${esc(c.holder)}</td><td>${esc(c.kind)}</td><td><span class="tag ${c.valid ? "ok" : "off"}">${c.valid ? "Amal qiladi" : "Bekor qilingan"}</span></td><td><button class="link" data-cert="${esc(c.code)}">${c.valid ? "Bekor qilish" : "Tiklash"}</button></td></tr>`,
        ),
        "Hali hujjat berilmagan. Kod yaratilgach, uni saytda istalgan kishi tekshira oladi.",
      )}</div>`,
      ready() {
        all("[data-cert]").forEach(
          (b) =>
            (b.onclick = () =>
              act(
                "certToggle",
                { code: b.dataset.cert },
                "Hujjat holati o‘zgardi",
              )),
        );
        bind(
          $("#add"),
          async (d) => {
            const v = await api("certAdd", d);
            await open();
            modal(
              "Hujjat yaratildi",
              `<p>Tekshiruv kodi</p><p class="secret">${esc(v.code)}</p>`,
            );
          },
          $("#add .message"),
        );
      },
    };
  },
  async settings() {
    const { config: c } = await api("overview");
    return {
      html: `<form class="box" id="conf"><h3>Qabul</h3><div class="grid2">${input("year", "Tanlov yili", c.year, "number", 'required min="2026" max="2100"')}<span></span>${input("open", "Birinchi kun", c.open, "date", "")}${input("close", "Oxirgi kun (shu kun ham kiradi)", c.close, "date", "")}<p class="wide">Qabul kamida 20 kun. Sanalar bo‘sh bo‘lsa, qabul yopiq turadi. Vaqt Toshkent bo‘yicha.</p>
      <label class="wide">Aloqa va ish vaqti<input name="contact" maxlength="500" value="${esc(c.contact)}"></label><label class="wide">Maxfiylik xabarnomasi<textarea name="privacy" maxlength="5000">${esc(c.privacy)}</textarea></label></div>
      <h3>Hujjatlar</h3><div class="grid2">${input("nizom", "Tanlov nizomi (https://)", c.docs?.nizom, "url", "")}${input("dastur", "Partiya dasturi (https://)", c.docs?.dastur, "url", "")}${input("shartnoma", "Shartnoma namunasi (https://)", c.docs?.shartnoma, "url", "")}</div>${save("Saqlash")}<p class="message" role="alert"></p></form>`,
      ready: () =>
        bind(
          $("#conf"),
          async ({ nizom, dastur, shartnoma, year, ...d }) => {
            await api("config", {
              config: { ...d, year: +year, docs: { nizom, dastur, shartnoma } },
            });
            config = await api("state");
            toast("Sozlamalar saqlandi va saytda ko‘rinadi");
          },
          $("#conf .message"),
        ),
    };
  },
  async audit() {
    const { audit } = await api("overview");
    return {
      html: `<div class="box">${table(
        ["Vaqt", "Kim", "Amal", "Obyekt"],
        audit.map(
          (a) =>
            `<tr><td>${when(a.time)}</td><td>${esc(a.actor)}</td><td>${esc(actionNames[a.action] || a.action)}</td><td>${esc(a.ref)}</td></tr>`,
        ),
        "Hali amal bajarilmagan.",
      )}</div>`,
    };
  },
};

// ---- application work
const list = (labels, d) =>
  `<dl>${Object.entries(labels)
    .map(
      ([k, l]) =>
        `<dt>${l}</dt><dd>${/^https:\/\/[^\s"<>]+$/.test(d[k] || "") ? `<a class="link" href="${esc(d[k])}" target="_blank" rel="noopener noreferrer">${esc(d[k])}</a>` : esc(d[k] || "—")}</dd>`,
    )
    .join("")}</dl>`;
async function inspect(row, q) {
  const v = await api("inspect", { code: row.code }),
    d = v.data,
    sum = estimate(d);
  const stage = row.regional === null ? "R" : "F",
    done = v.reviews.filter((r) => r.stage === stage),
    need =
      done.length === 3 && done.every((r) => r.points !== null)
        ? 2
        : done.length
          ? 0
          : 3;
  const can =
    q.closed && row.final === null && row.status !== "Rad etildi" && need;
  modal(
    row.code,
    `${statusTag(row.status)}<h3>${esc(d.title)}</h3><p>${esc(d.grant)} · ${esc(d.region)} · grant ${money(sum.grant)} so‘m, jami ${money(sum.total)} so‘m</p>
    <details open><summary>Rahbar va jamoa</summary>${list({ surname: "Familiya", name: "Ism", middle: "Otasining ismi", dob: "Tug‘ilgan sana", contribution: "Shaxsiy hissa" }, d)}<p>${esc(v.owner?.phone)}</p>${d.members.map((m) => `<p>${esc(m.phone)} · ${esc(m.role)}</p>`).join("")}</details>
    <details><summary>Loyiha pasporti</summary>${list({ ...fields, expansion: "Kengaytirish rejasi", previous: "Oldingi ishlar" }, d)}</details>
    <details><summary>Ish rejasi va ko‘rsatkich</summary>${d.tasks.map((t) => `<div class="panel">${list(task, t)}</div>`).join("")}${list(kpi, d)}</details>
    <details><summary>Smeta</summary>${d.costs.map((c) => `<div class="panel">${list({ ...cost, funding: "Manba", link: "Vazifa" }, c)}</div>`).join("")}</details>
    ${v.reviews.length ? `<details open><summary>Ekspertlar</summary>${v.reviews.map((r) => `<p>${r.stage === "R" ? "Hududiy" : "Yakuniy"} · ${esc(r.expert)} · ${r.points === null ? "baho kutilmoqda" : Number(r.points) + " ball · " + esc(r.reason)}</p>`).join("")}</details>` : ""}
    ${
      can
        ? `<form>${select("operation", "Amal", [["assign", "Ekspertlarga yuborish"], ...(v.reviews.length ? [] : [["rejectApp", "Rad etish"]])])}<fieldset id="experts"><legend>${need} ta ekspertni tanlang</legend>${
            q.experts
              .filter((e) => !done.some((r) => r.expert === e.login))
              .map(
                (e) =>
                  `<label class="check"><input type="checkbox" name="expert" value="${esc(e.login)}">${esc(e.name)}</label>`,
              )
              .join("") ||
            "<p>Avval “Xodimlar” bo‘limida ekspert qo‘shilishi kerak.</p>"
          }</fieldset><label><span id="why"></span><textarea name="reason" required maxlength="5000"></textarea></label><label class="check"><input type="checkbox" required>Shaxs, hujjatlar va maxfiylik tekshirildi</label>${save("Tasdiqlash")}</form>`
        : `<p>${q.closed ? (need ? "" : "Ekspertlar bahosi kutilmoqda.") : "Baholash qabul yopilgandan keyin ochiladi."}</p>`
    }`,
  );
  if (!can) return;
  const op = $("[name=operation]");
  (op.onchange = () => {
    const assign = op.value === "assign";
    $("#experts").hidden = !assign;
    $("#why").textContent = assign
      ? "Ekspert ko‘radigan anonim matn (ism va telefonlarsiz)"
      : "Rad etish sababi";
  })();
  bindModal(async (f) => {
    const experts = all("[name=expert]:checked").map((e) => e.value);
    if (f.operation === "assign" && experts.length !== need)
      throw Error(need + " ta ekspert tanlang");
    await api(f.operation, {
      code: row.code,
      checked: true,
      anonymous: f.reason,
      reason: f.reason,
      experts,
    });
    dialog.close();
    toast("Saqlandi");
    open();
  });
}
function grade({ code, stage, anonymous }) {
  const criteria =
    stage === "R"
      ? [
          ["Muammo dalillari", 10],
          ["Dasturga moslik", 10],
          ["Ish rejasi", 10],
          ["Narx asosi", 10],
        ]
      : [
          ["Natija", 20],
          ["Yechim", 15],
          ["Sinov", 10],
          ["Davomiylik", 10],
          ["Savol-javob", 5],
        ];
  modal(
    code,
    `<p style="white-space:pre-wrap">${esc(anonymous)}</p><form>${criteria
      .map(([l, m], j) =>
        select(
          "level" + j,
          `${l} (${m} ballgacha)`,
          [
            ["", "Tanlang"],
            ...[0, 1, 2, 3, 4].map((n) => [
              n,
              `${n} daraja · ${(n * m) / 4} ball`,
            ]),
          ],
          "",
        ),
      )
      .join("")
      .replaceAll(
        "<select ",
        "<select required ",
      )}<label>Asos<textarea name="reason" required maxlength="5000"></textarea></label><label class="check"><input type="checkbox" required>Manfaatlar to‘qnashuvi yo‘q</label>${save("Bahoni tasdiqlash")}</form>`,
  );
  bindModal(async (d) => {
    await api("score", {
      code,
      stage,
      levels: criteria.map((_, j) => +d["level" + j]),
      checked: true,
      reason: d.reason,
    });
    dialog.close();
    toast("Baho saqlandi");
    open();
  });
}
function manage(row) {
  const { code, id, payments = [] } = row;
  const choices = {
    chair: {
      award: "Bayonnoma asosida grantni tasdiqlash",
      contract: "Imzolangan shartnomani qayd etish",
      publish: "Ochiq natijani e’lon qilish",
    },
    finance: { payment: "To‘lov qaydi", approve: "To‘lovni tasdiqlash" },
    coordinator: { review: "Hisobotni tasdiqlash" },
    appeals: { opinion: "Xulosa berish" },
  }[account.staff];
  modal(
    code,
    `<p style="white-space:pre-wrap">${esc(row.title)}</p>${row.amount ? `<p>${money(row.amount)} so‘m</p>` : ""}${payments.map((p) => `<div class="panel">${esc(p.bank)} · ${p.part}-qism · ${money(p.amount)} so‘m · ${esc(p.proof)} · ${p.paid ? "Tasdiqlandi" : "Kutilmoqda"}</div>`).join("")}<form>${select("operation", "Amal", Object.entries(choices))}<div id="params"></div><label class="check"><input type="checkbox" required>Hujjatlar, roziliklar va xarajatlar tekshirildi</label>${save("Tasdiqlash")}</form>`,
  );
  const op = $("[name=operation]");
  (op.onchange = () => {
    const k = op.value;
    $("#params").innerHTML =
      ({
        award:
          input("total", "Hay’at soni", "", "number") +
          input("participants", "Qatnashganlar", "", "number"),
        publish: input("title", "Ochiq nom", row.title),
        payment:
          input("bank", "Bank operatsiyasi raqami") +
          select("part", "Qism", [
            ["1", "1-qism (60%)"],
            ["2", "2-qism (40%)"],
          ]) +
          input("amount", "Summa, so‘m", "", "number"),
        approve: input("bank", "Bank operatsiyasi raqami"),
      }[k] || "") +
      (["publish", "approve"].includes(k)
        ? ""
        : input(
            "reason",
            k === "contract"
              ? "Shartnoma raqami va sanasi"
              : "Asos va hujjat raqami",
          ));
  })();
  bindModal(async ({ operation, ...d }) => {
    for (const n of ["participants", "total", "amount", "part"])
      if (d[n]) d[n] = Number(d[n]);
    await api(operation, { ...d, code, id, checked: true });
    dialog.close();
    toast("Saqlandi · " + code);
    open();
  });
}
start();
