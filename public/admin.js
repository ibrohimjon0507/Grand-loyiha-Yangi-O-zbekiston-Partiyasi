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
  admin: "Boş administrator",
  office: "Kotibiyat",
  expert: "Ekspert",
  chair: "Hayʼat raisi",
  appeals: "Apellyatsiya hayʼati",
  coordinator: "Koordinator",
  finance: "Moliya",
  auditor: "Auditor",
};
const actionNames = {
  register: "Röyxatdan ötiş",
  password: "Parol almaştirildi",
  config: "Sozlamalar saqlandi",
  staffAdd: "Xodim qöşildi",
  accountReset: "Parol tiklandi",
  accountToggle: "Hisob holati özgardi",
  certAdd: "Hujjat berildi",
  certToggle: "Hujjat holati özgardi",
  submit: "Ariza yuborildi",
  invite: "Jamoa taklifi",
  accept: "Taklif qabul qilindi",
  reject: "Taklif rad etildi",
  help: "Savol yuborildi",
  answer: "Savolga javob",
  rejectApp: "Ariza rad etildi",
  assign: "Ekspert biriktirildi",
  score: "Baho qöyildi",
  award: "Grant tasdiqlandi",
  contract: "Şartnoma",
  publish: "Natija eʼlon qilindi",
  payment: "Tölov qaydi",
  approve: "Tölov tasdiği",
  review: "Hisobot tasdiği",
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
  `<label>${l}<span class="pw"><input type="password" name="${n}" autocomplete="${auto}" required><button type="button" data-show>Körsatiş</button></span></label>`;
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
  b.textContent = i.type === "password" ? "Körsatiş" : "Yaşiriş";
});

// ---- sign-in
function gate(message = "", must = false) {
  $("#app").innerHTML =
    `<div class="gate"><div class="gate-photo"><div><h1>Özimizning Özbekiston</h1><p>Grantlar tanlovini boşqariş. Arizalar, baholaş, natijalar va xodimlar bitta joyda.</p></div></div>
  <main class="gate-form"><span class="brand"><img src="/logo.png" alt="">Yangi Özbekiston<br>partiyasi</span>
  ${
    must
      ? `<h2>Yangi parol örnating</h2><p>Vaqtinçalik parol bir marta işlatiladi. Davom etiş uçun öz parolingizni tanlang.</p><form>${secret("old", "Vaqtinçalik parol", "current-password")}${secret("password", "Yangi parol (kamida 8 belgi, harf va raqam)", "new-password")}${secret("again", "Yangi parolni takrorlang", "new-password")}${save("Saqlaş va davom etiş")}</form>`
      : `<h2>Boşqaruv paneliga kiriş</h2><p>Administrator va tanlov xodimlari uçun.</p><form>${input("login", "Login", "", "text", 'required autocomplete="username" autocapitalize="none"')}${secret("password", "Parol", "current-password")}${save("Kiriş")}</form>`
  }
  <p class="message" role="alert">${esc(message)}</p><a class="back" href="/">Saytga qaytiş</a></main></div>`;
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
        users: "Foydalanuvçilar",
        certs: "Diplom va sertifikatlar",
        settings: "Sozlamalar",
        audit: "Amallar tarixi",
      }
    : account.staff === "office"
      ? { apps: "Arizalar", questions: "Savollar" }
      : {
          apps:
            {
              expert: "Baholaş",
              appeals: "Apellyatsiyalar",
              coordinator: "Hisobotlar",
              finance: "Tölovlar",
            }[account.staff] || "Arizalar",
        };
function shell() {
  const p = pages();
  $("#app").innerHTML =
    `<div class="shell"><aside class="side"><a class="brand" href="/"><img src="/logo.png" alt="">Boşqaruv<br>paneli</a>${Object.entries(
      p,
    )
      .map(([k, l]) => `<button data-page="${k}">${l}</button>`)
      .join(
        "",
      )}<span class="spacer"></span><a class="item" href="/">Saytni oçiş</a><button id="pass">Parolni almaştiriş</button><button id="out">Çiqiş</button></aside><main class="view"></main></div>`;
  all("[data-page]").forEach(
    (b) => (b.onclick = () => (location.hash = b.dataset.page)),
  );
  $("#pass").onclick = () => {
    modal(
      "Parolni almaştiriş",
      `<form>${secret("old", "Joriy parol", "current-password")}${secret("password", "Yangi parol (kamida 8 belgi, harf va raqam)", "new-password")}${secret("again", "Yangi parolni takrorlang", "new-password")}${save("Saqlaş")}</form>`,
    );
    bindModal(async (d) => {
      await changePassword(d);
      dialog.close();
      toast("Parol almaştirildi. Boşqa qurilmalardagi seanslar yopildi.");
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
    `<p>Login</p><p class="secret">${esc(v.login)}</p><p>Vaqtinçalik parol</p><p class="secret">${esc(v.password)}</p><p>Parol faqat hozir körsatiladi. Uni egasiga şaxsan yetkazing. Birinçi kirişda yangi parol söraladi.</p>`,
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
    : `<button class="link" data-reset="${esc(u.login)}">Parolni tiklaş</button><button class="link" data-toggle="${esc(u.login)}">${u.disabled ? "Oçiş" : "Bloklaş"}</button>`;
function accountActions() {
  all("[data-reset]").forEach(
    (b) =>
      (b.onclick = () => {
        modal(
          "Parolni tiklaş",
          `<p>${esc(b.dataset.reset)} uçun eski parol bekor böladi va barça seanslari yopiladi.</p><form>${save("Vaqtinçalik parol yaratiş")}</form>`,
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
          "Hisob holati özgardi",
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
      [s.contact, "Aloqa maʼlumotlarini kiriting", "settings"],
      [s.open, "Qabul sanalarini belgilang", "settings"],
      [s.docs?.nizom, "Tasdiqlangan nizom havolasini qöying", "settings"],
    ].filter(([done]) => !done);
    return {
      html: `<div class="numbers"><div><b>${c.applications}</b>Yuborilgan ariza</div><div><b>${c.drafts}</b>Qoralama</div><div><b>${c.users}</b>Foydalanuvçi</div><div><b>${c.awards} / 40</b>Tasdiqlangan grant</div><div><b>${money(c.spent / 1e6)} mln</b>1 000 mln sömdan ajratilgan</div></div>
      <div class="box"><h3>Qabul holati</h3><p>${config.open ? "Qabul oçiq · " + esc(config.period) : config.closed ? "Qabul yakunlangan. Baholaş bosqiçi oçiq." : config.period ? "Qabul rejalaştirilgan · " + esc(config.period) : "Qabul sanasi belgilanmagan. Foydalanuvçilar röyxatdan ötib, qoralama tayyorlay oladi."}</p></div>
      ${steps.length ? `<div class="box"><h3>Bajarilişi kerak</h3>${steps.map(([, l, to]) => `<p><button class="link" data-go="${to}">${l}</button></p>`).join("")}</div>` : ""}`,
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
              `<tr><td><b>${esc(r.code)}</b></td><td>${esc((r.title || r.anonymous || "").slice(0, 160))}</td><td>${esc({ R: "Hududiy bosqiç", F: "Yakuniy himoya" }[r.stage] || r.status || (r.amount ? money(r.amount) + " söm" : ""))}</td><td><button class="link" data-row="${i}">Oçiş</button></td></tr>`,
          ),
          "Hozirça sizga biriktirilgan iş yöq.",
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
      html: `<div class="box"><div class="filters"><input id="find" placeholder="Kod yoki loyiha nomi" aria-label="Qidiriş"><select id="fr" aria-label="Hudud">${options([["", "Barça hududlar"], ...same(regions)])}</select><select id="fg" aria-label="Grant">${options([["", "Barça grantlar"], ...same(grants)])}</select><button class="link" id="csv">CSV yuklaş</button></div><div id="rows"></div></div>`,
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
            ["Kod", "Loyiha", "Hudud", "Summa, söm", "Ball", "Holat", ""],
            shown.map(
              (r, i) =>
                `<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.title)}</td><td>${esc(r.region)}</td><td class="num">${money(r.amount)}</td><td class="num">${r.regional === null ? "—" : Number(r.regional) + (r.final === null ? "" : " + " + Number(r.final))}</td><td>${statusTag(r.status)}</td><td>${account.staff === "auditor" ? "" : `<button class="link" data-row="${i}">Oçiş</button>`}</td></tr>`,
            ),
            q.rows.length
              ? "Mos ariza topilmadi."
              : "Hali ariza yuborilmagan. Qabul oçilgaç arizalar şu yerda körinadi.",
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
                `<div class="box"><p>${esc(t.phone)}</p><p><b>${esc(t.body)}</b></p><button class="link" data-answer="${i}">Javob yoziş</button></div>`,
            )
            .join("")
        : '<div class="box"><p class="empty">Javob kutayotgan savol yöq.</p></div>',
      ready: () =>
        all("[data-answer]").forEach(
          (b) =>
            (b.onclick = () => {
              const t = tickets[b.dataset.answer];
              modal(
                "Javob yoziş",
                `<p>${esc(t.body)}</p><form><label>Javob<textarea name="reason" required maxlength="5000"></textarea></label>${save("Yuboriş")}</form>`,
              );
              bindModal(async (d) => {
                await api("answer", { code: t.id, reason: d.reason });
                dialog.close();
                toast("Javob foydalanuvçi kabinetiga yuborildi");
                open();
              });
            }),
        ),
    };
  },
  async staff() {
    const { staff } = await api("overview");
    return {
      html: `<div class="box"><h3>Yangi xodim</h3><form id="add"><div class="grid2">${input("name", "Ism va familiya", "", "text", 'required maxlength="120"')}${input("login", "Login (lotin harflari yoki telefon)", "", "text", 'required autocapitalize="none" autocomplete="off"')}${select("role", "Rol", Object.entries(roles), "office")}</div>${save("Qöşiş")}<p class="message" role="alert"></p></form></div><div class="box">${table(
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
            reveal(v, "Xodim qöşildi");
          },
          $("#add .message"),
        );
      },
    };
  },
  async users() {
    const { users } = await api("overview");
    return {
      html: `<div class="box"><div class="filters"><input id="find" placeholder="Ism yoki telefon" aria-label="Qidiriş"></div>${table(
        ["Ism", "Telefon", "Röyxatdan ötgan", "Holat", ""],
        users.map(
          (u) =>
            `<tr data-text="${esc((u.name + " " + u.login).toLowerCase())}"><td><b>${esc(u.name)}</b></td><td>${esc(u.login)}</td><td>${when(+u.created)}</td><td>${accountTag(u)}</td><td>${accountButtons(u)}</td></tr>`,
        ),
        "Hali heç kim röyxatdan ötmagan.",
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
      html: `<div class="box"><h3>Yangi hujjat</h3><form id="add"><div class="grid2">${input("holder", "Kimga berildi", "", "text", 'required maxlength="200"')}${select("kind", "Turi", same(["Diplom", "Sertifikat"]))}</div>${save("Kod yaratiş")}<p class="message" role="alert"></p></form></div><div class="box">${table(
        ["Tekşiruv kodi", "Egasi", "Turi", "Holat", ""],
        certificates.map(
          (c) =>
            `<tr><td><b>${esc(c.code)}</b></td><td>${esc(c.holder)}</td><td>${esc(c.kind)}</td><td><span class="tag ${c.valid ? "ok" : "off"}">${c.valid ? "Amal qiladi" : "Bekor qilingan"}</span></td><td><button class="link" data-cert="${esc(c.code)}">${c.valid ? "Bekor qiliş" : "Tiklaş"}</button></td></tr>`,
        ),
        "Hali hujjat berilmagan. Kod yaratilgaç, uni saytda istalgan kişi tekşira oladi.",
      )}</div>`,
      ready() {
        all("[data-cert]").forEach(
          (b) =>
            (b.onclick = () =>
              act(
                "certToggle",
                { code: b.dataset.cert },
                "Hujjat holati özgardi",
              )),
        );
        bind(
          $("#add"),
          async (d) => {
            const v = await api("certAdd", d);
            await open();
            modal(
              "Hujjat yaratildi",
              `<p>Tekşiruv kodi</p><p class="secret">${esc(v.code)}</p>`,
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
      html: `<form class="box" id="conf"><h3>Qabul</h3><div class="grid2">${input("year", "Tanlov yili", c.year, "number", 'required min="2026" max="2100"')}<span></span>${input("open", "Birinçi kun", c.open, "date", "")}${input("close", "Oxirgi kun (şu kun ham kiradi)", c.close, "date", "")}<p class="wide">Qabul kamida 20 kun. Sanalar böş bölsa, qabul yopiq turadi. Vaqt Toşkent böyiça.</p>
      ${input("phone", "Aloqa telefoni", c.phone, "tel", "")}<span></span><label class="wide">Aloqa va iş vaqti<input name="contact" maxlength="500" value="${esc(c.contact)}"></label><label class="wide">Maxfiylik xabarnomasi<textarea name="privacy" maxlength="5000">${esc(c.privacy)}</textarea></label></div>
      <h3>Ijtimoiy tarmoqlar</h3><p>Havola kiritilmagan tarmoq saytda “Tez orada” deb turadi.</p><div class="grid2">${[
        ["telegram", "Telegram"],
        ["instagram", "Instagram"],
        ["facebook", "Facebook"],
        ["youtube", "YouTube"],
      ]
        .map(([k, l]) => input(k, l + " (https://)", c.socials?.[k], "url", ""))
        .join("")}</div>
      <h3>Hujjatlar</h3><div class="grid2">${input("nizom", "Tanlov nizomi (https://)", c.docs?.nizom, "url", "")}${input("dastur", "Partiya dasturi (https://)", c.docs?.dastur, "url", "")}${input("shartnoma", "Şartnoma namunasi (https://)", c.docs?.shartnoma, "url", "")}</div>${save("Saqlaş")}<p class="message" role="alert"></p></form>`,
      ready: () =>
        bind(
          $("#conf"),
          async ({
            nizom,
            dastur,
            shartnoma,
            telegram,
            instagram,
            facebook,
            youtube,
            year,
            ...d
          }) => {
            await api("config", {
              config: {
                ...d,
                year: +year,
                docs: { nizom, dastur, shartnoma },
                socials: { telegram, instagram, facebook, youtube },
              },
            });
            config = await api("state");
            toast("Sozlamalar saqlandi va saytda körinadi");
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
    `${statusTag(row.status)}<h3>${esc(d.title)}</h3><p>${esc(d.grant)} · ${esc(d.region)} · grant ${money(sum.grant)} söm, jami ${money(sum.total)} söm</p>
    <details open><summary>Rahbar va jamoa</summary>${list({ surname: "Familiya", name: "Ism", middle: "Otasining ismi", dob: "Tuğilgan sana", contribution: "Şaxsiy hissa" }, d)}<p>${esc(v.owner?.phone)}</p>${d.members.map((m) => `<p>${esc(m.phone)} · ${esc(m.role)}</p>`).join("")}</details>
    <details><summary>Loyiha pasporti</summary>${list({ ...fields, expansion: "Kengaytiriş rejasi", previous: "Oldingi işlar" }, d)}</details>
    <details><summary>Iş rejasi va körsatkiç</summary>${d.tasks.map((t) => `<div class="panel">${list(task, t)}</div>`).join("")}${list(kpi, d)}</details>
    <details><summary>Smeta</summary>${d.costs.map((c) => `<div class="panel">${list({ ...cost, funding: "Manba", link: "Vazifa" }, c)}</div>`).join("")}</details>
    ${v.reviews.length ? `<details open><summary>Ekspertlar</summary>${v.reviews.map((r) => `<p>${r.stage === "R" ? "Hududiy" : "Yakuniy"} · ${esc(r.expert)} · ${r.points === null ? "baho kutilmoqda" : Number(r.points) + " ball · " + esc(r.reason)}</p>`).join("")}</details>` : ""}
    ${
      can
        ? `<form>${select("operation", "Amal", [["assign", "Ekspertlarga yuboriş"], ...(v.reviews.length ? [] : [["rejectApp", "Rad etiş"]])])}<fieldset id="experts"><legend>${need} ta ekspertni tanlang</legend>${
            q.experts
              .filter((e) => !done.some((r) => r.expert === e.login))
              .map(
                (e) =>
                  `<label class="check"><input type="checkbox" name="expert" value="${esc(e.login)}">${esc(e.name)}</label>`,
              )
              .join("") ||
            "<p>Avval “Xodimlar” bölimida ekspert qöşilişi kerak.</p>"
          }</fieldset><label><span id="why"></span><textarea name="reason" required maxlength="5000"></textarea></label><label class="check"><input type="checkbox" required>Şaxs, hujjatlar va maxfiylik tekşirildi</label>${save("Tasdiqlaş")}</form>`
        : `<p>${q.closed ? (need ? "" : "Ekspertlar bahosi kutilmoqda.") : "Baholaş qabul yopilgandan keyin oçiladi."}</p>`
    }`,
  );
  if (!can) return;
  const op = $("[name=operation]");
  (op.onchange = () => {
    const assign = op.value === "assign";
    $("#experts").hidden = !assign;
    $("#why").textContent = assign
      ? "Ekspert köradigan anonim matn (ism va telefonlarsiz)"
      : "Rad etiş sababi";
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
          ["Iş rejasi", 10],
          ["Narx asosi", 10],
        ]
      : [
          ["Natija", 20],
          ["Yeçim", 15],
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
          `${l} (${m} ballgaça)`,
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
      )}<label>Asos<textarea name="reason" required maxlength="5000"></textarea></label><label class="check"><input type="checkbox" required>Manfaatlar töqnaşuvi yöq</label>${save("Bahoni tasdiqlaş")}</form>`,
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
      award: "Bayonnoma asosida grantni tasdiqlaş",
      contract: "Imzolangan şartnomani qayd etiş",
      publish: "Oçiq natijani eʼlon qiliş",
    },
    finance: { payment: "Tölov qaydi", approve: "Tölovni tasdiqlaş" },
    coordinator: { review: "Hisobotni tasdiqlaş" },
    appeals: { opinion: "Xulosa beriş" },
  }[account.staff];
  modal(
    code,
    `<p style="white-space:pre-wrap">${esc(row.title)}</p>${row.amount ? `<p>${money(row.amount)} söm</p>` : ""}${payments.map((p) => `<div class="panel">${esc(p.bank)} · ${p.part}-qism · ${money(p.amount)} söm · ${esc(p.proof)} · ${p.paid ? "Tasdiqlandi" : "Kutilmoqda"}</div>`).join("")}<form>${select("operation", "Amal", Object.entries(choices))}<div id="params"></div><label class="check"><input type="checkbox" required>Hujjatlar, roziliklar va xarajatlar tekşirildi</label>${save("Tasdiqlaş")}</form>`,
  );
  const op = $("[name=operation]");
  (op.onchange = () => {
    const k = op.value;
    $("#params").innerHTML =
      ({
        award:
          input("total", "Hayʼat soni", "", "number") +
          input("participants", "Qatnaşganlar", "", "number"),
        publish: input("title", "Oçiq nom", row.title),
        payment:
          input("bank", "Bank operatsiyasi raqami") +
          select("part", "Qism", [
            ["1", "1-qism (60%)"],
            ["2", "2-qism (40%)"],
          ]) +
          input("amount", "Summa, söm", "", "number"),
        approve: input("bank", "Bank operatsiyasi raqami"),
      }[k] || "") +
      (["publish", "approve"].includes(k)
        ? ""
        : input(
            "reason",
            k === "contract"
              ? "Şartnoma raqami va sanasi"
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
