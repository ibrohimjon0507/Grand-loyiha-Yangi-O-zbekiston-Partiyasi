import { setupHome, refreshHome } from "./home.js";
import { grants, regions, money, estimate, validate, fields } from "./rules.js";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const paths = {
  eye: "M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  user: "M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2",
  menu: "M3 5h18M3 12h18M3 19h18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  close: "M5 5l14 14M19 5L5 19",
  calc: "M5 2h14v20H5zM9 6h6M9 10h.1m5 0h.1M9 14h.1m5 0h.1M9 18h.1m5 0h.1",
  download: "M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5",
  check: "M4 12l6 6L21 6",
  wallet:
    "M20 9V6H5a2 2 0 0 1 0-4h12v4M3 4v15q0 2 2 2h15v-5M22 10h-6a3 3 0 0 0 0 6h6zM16 13h.1",
  people:
    "M14 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M2 21v-2q0-5 8-5t8 5v2M17 4q6 3 0 7M19 15q3 1 3 6",
  award: "M19 9a7 7 0 1 1-14 0a7 7 0 1 1 14 0M8 15 6 22l6-3 6 3-2-7",
  date: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
};
function icon(i) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
}
all("[data-i]").forEach((e) => (e.innerHTML = icon(e.dataset.i)));
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const dialog = $("dialog"),
  body = $("#body"),
  error = $("#error");
let config = { year: 2027, results: [] },
  account,
  slide = 0,
  timer,
  auto;
function modal(title, html) {
  clearInterval(auto);
  $("#title").textContent = title;
  body.innerHTML = html;
  error.textContent = "";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
dialog.onclose = () => {
  clearInterval(auto);
  if (location.hash === "#tanlov")
    history.replaceState(null, "", location.pathname);
};
$("#eye").onclick = () => document.body.classList.toggle("contrast");
function menu(open) {
  $("nav").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", open);
}
$("#menu").onclick = () => menu(!$("nav").classList.contains("open"));
$("nav").onclick = () => menu(false);
document.onkeydown = (e) => {
  if (e.key === "Escape") menu(false);
};
let pending = 0;
async function api(action, data = {}) {
  pending++;
  $("#loading").hidden = false;
  const button = dialog.open ? dialog.querySelector("form .primary") : null;
  button?.setAttribute("aria-busy","true");
  try {
    let r = await fetch("/api/grant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...data }),
    });
    let v = await r.json();
    if (!r.ok) throw Error(v.error || "Amal bajarilmadi");
    return v;
  } finally {
    button?.removeAttribute("aria-busy");
    $("#loading").hidden = --pending === 0;
  }
}
function fail(e) {
  error.textContent = e.message;
  error.scrollIntoView({ block: "nearest" });
}
function bind(fn) {
  let f = $("#body form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    let b = e.submitter;
    if (b) b.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(f)));
    } catch (err) {
      fail(err);
    } finally {
      if (b) b.disabled = false;
    }
  };
}
const btn = (id, name, kind = "primary") =>
  `<button type="button" id="${id}" class="${kind}">${name}</button>`;
const options = (a, v) =>
  a
    .map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
const select = (n, l, a, v) =>
  `<label>${l}<select name="${n}">${options(a, v)}</select></label>`;
function input(n, l, v = "", t = "text", attrs = "required") {
  return `<label>${l}<input type="${t}" name="${n}" value="${esc(v)}" ${attrs}></label>`;
}
const submit = (l) => `<button class="primary">${l}</button>`;
const slides = [
  [
    "yoshlar",
    "Özimizning<br>Özbekiston",
    "18–30 yoşdagi yoşlar uçun 1 milliard sömlik respublika grantlar tanlovi.",
  ],
  [
    "lab",
    "Ğoyadan<br>ilk sinovgaça",
    "Loyihangiz uçun 10, 25 yoki 50 million sömgaça grant turini tanlang.",
  ],
  [
    "green",
    "Bir jamoa,<br>bir maqsad",
    "Yakka tartibda yoki 2–5 kişilik jamoa bilan iştirok eting.",
  ],
];
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
function play() {
  let b = $("#play");
  b.setAttribute(
    "aria-label",
    paused ? "Karuselni yoqiş" : "Karuselni töxtatiş",
  );
  b.innerHTML = paused
    ? icon("right")
    : '<svg viewBox="0 0 24 24"><path d="M9 5v14m6-14v14" stroke="currentColor" stroke-width="3"/></svg>';
}
$("#play").onclick = () => {
  paused = !paused;
  play();
  show(slide);
};
play();
let photoRequest = 0;
async function changePhoto(name) {
  const request = ++photoRequest;
  const current = $(".cover"), hero = $("#hero");
  const url = name + ".webp";
  hero.removeAttribute("aria-busy");
  if(current.getAttribute("src") === url) return;
  const next = new Image();
  next.className = "cover";
  next.alt = "";
  next.src = url;
  hero.setAttribute("aria-busy","true");
  try {
    await next.decode();
    if (request !== photoRequest) return;
    current.before(next);
    current.classList.add("outgoing");
    current.classList.remove("cover");
    setTimeout(()=>current.remove(),600);
  } catch {
    // Keep the last successfully decoded photograph on slow or failed connections.
  } finally {
    if(request === photoRequest) hero.removeAttribute("aria-busy");
  }
}
function show(i) {
  slide = (i + 3) % 3;
  let [img, title, desc] = slides[slide];
  changePhoto(img);
  $("#count").textContent = "0" + (slide+1) + " / 03";
  title = title.replace("<br>","<br><em>") + "</em>";
  let action = account?.draft
    ? "Davom ettiriş"
    : config.open
      ? "Ariza topşiriş"
      : config.closed
        ? "Natijalar"
        : "Qoidalarni köriş";
  $("#copy").innerHTML =
    `<div class="show"><span class="badge">Respublika grantlar tanlovi · ${config.year}</span><h1>${title}</h1><p>${desc}</p><div class="actions">${btn("cta", action + icon("arrow"))}${btn("types", slide === 1 ? "Hisoblaş" : "Grant turlari", "glass")}</div></div>`;
  $("#cta").onclick = account?.draft
    ? () => wizard()
    : config.open
      ? login
      : config.closed
        ? () => (location.hash = "natijalar")
        : rules;
  $("#types").onclick =
    slide === 1 ? () => calculator() : () => (location.hash = "grantlar");
  $("#dots").innerHTML = slides
    .map(
      (s, j) =>
        `<button class="${j === slide ? "active" : ""}" aria-label="${j + 1}-slayd" aria-pressed="${j === slide}"><img alt="" src="${s[0]}.webp" fetchpriority="low"></button>`,
    )
    .join("");
  all("#dots button").forEach((b, j) => (b.onclick = () => show(j)));
  clearTimeout(timer);
  if (!paused)
    timer = setTimeout(function tick() {
      if (!dialog.open && !$("#hero").matches(":hover") && !document.hidden)
        show(slide + 1);
      else timer = setTimeout(tick, 1000);
    }, 9500);
}
$("#prev").onclick = () => show(slide - 1);
$("#next").onclick = () => show(slide + 1);
let x;
$("#hero").ontouchstart = (e) => (x = e.touches[0].clientX);
$("#hero").ontouchend = (e) => {
  let d = x - e.changedTouches[0].clientX;
  if (Math.abs(d) > 60) show(slide + Math.sign(d));
};
$("#hero").onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight"].includes(e.key))
    show(slide + (e.key === "ArrowLeft" ? -1 : 1));
};
function stats() {
  $(".stats").innerHTML = [
    ["wallet", "1 mlrd söm", "Umumiy grant fondi"],
    ["award", "40 tagaça", "Ğolib loyihalar"],
    ["people", "18–30 yoş", "Iştirokçilar yoşi"],
    [
      "date",
      config.period || "Sentabr " + config.year,
      config.period ? "Ariza qabul qiliş" : "Qabul rejasi · 20 kun",
    ],
  ]
    .map(
      ([i, a, b]) =>
        `<div class="stat"><span>${icon(i)}</span><div><b>${esc(a)}</b>${b}</div></div>`,
    )
    .join("");
}
function rules() {
  modal(
    "Tanlov haqida",
    `<p>“Yangi Özbekiston” partiyasining “Özimizning Özbekiston” tanlovi amaliy muammolarga yeçim taklif qilgan yoşlarni qöllab-quvvatlaydi.</p><ul><li>Qabulning oxirgi kunida 18–30 yoşda bölgan Özbekiston fuqarolari qatnaşişi mumkin.</li><li>Har bir kişi faqat bitta loyihada, yakka yoki rahbar bilan jami 2–5 kişilik jamoada qatnaşadi.</li><li>Partiyaga aʼzolik, stipendiya kodi va talabalik talab etilmaydi.</li><li>Muammo dalili, loyiha pasporti, iş rejasi, natija körsatkiçlari va asoslangan smeta kerak.</li><li>Hududiy bosqiçda kamida 24/40, yakuniy reyting uçun jami kamida 70/100 ball zarur.</li></ul><p>${esc(config.period || "Qabul 2027-yil sentabr oyida 20 kun davom etişi rejalaştirilgan. Yakuniy nizom tasdiqlangaç eʼlon qilinadi.")}</p>${btn("start", config.open ? "Ariza topşiriş" : "Loyihani tayyorlaş")}</p>`,
  );
  $("#start").onclick = () => (config.open ? login() : wizard());
}
$('a[href="#tanlov"]').onclick = (e) => {
  e.preventDefault();
  rules();
};
if (location.hash === "#tanlov") rules();
const descriptions = [
  "Kiçik taşabbusni boşlaş va dastlabki natijani sinab köriş uçun.",
  "Mahalliy yoki hududiy loyihani rivojlantiriş uçun.",
  "Sinalgan yeçimni yangi hududlarga olib çiqiş uçun.",
];
$(".cards").innerHTML = grants
  .map(
    (g, i) =>
      `<article class="card" style="--tint:${["#def8ed", "#e1efff", "#efe6ff"][i]};--accent:${["#007553", "#115bd7", "#7037c9"][i]}"><img alt="" src="icon${i}.webp"><h3>${g}</h3><strong>${[10, 25, 50][i]} mln <small>sömgaça</small></strong><p>${descriptions[i]}</p><button>Batafsil ${icon("arrow")}</button></article>`,
  )
  .join("");
function openGrant(i) {
      modal(
        grants[i],
        `<h3>${[10, 25, 50][i]} mln sömgaça</h3><p>${descriptions[i]}</p><p>Masalan, ${["prototip uçun uskuna va sinov materiallari", "tumandagi ustaxona uçun jihozlar va öquv materiallari", "bir neçta hududdagi sinov maydonlari uçun jihozlar va xizmatlar"][i]}. Har bir xarajat uçun narx dalili kerak. ${i === 2 ? "Kengaytiriş rejasi majburiy." : ""}</p><div class="actions">${btn("start", config.open ? "Ariza topşiriş" : "Qoralama yaratiş")}${btn("compute", "Hisoblaş", "link")}</div>`,
      );
      $("#start").onclick = () => {
        selected = grants[i];
        config.open && !account ? login() : wizard(0);
      };
      $("#compute").onclick = () => calculator(i);
}
all(".card").forEach((el, i) => (el.onclick = () => openGrant(i)));
function calculator(i = 0) {
  modal(
    "Grant kalkulyatori",
    `<form>${select("grant", "Grant turi", grants, grants[i])}${input("total", "Loyiha qiymati (söm)", [10000000, 25000000, 50000000][i], "number", 'min="1" required')}${input("other", "Hamkor va şaxsiy hissa (söm)", 0, "number", 'min="0" required')}<div class="panel" id="sum" aria-live="polite"></div></form>`,
  );
  let f = $("#body form");
  (f.oninput = () => {
    let a = +f.total.value - +f.other.value,
      limit = [10, 25, 50][f.grant.selectedIndex] * 1e6,
      b = Math.round(a * 0.6);
    $("#sum").innerHTML =
      !f.checkValidity() || a <= 0
        ? "Summalarni tekşiring"
        : `<b>Grant talabi — ${money(a)} söm</b><p>${a > limit ? "Limitdan " + money(a - limit) + " söm ortiq." : "Birinçi tölov (60%) — " + money(b) + " söm<br>Ikkinçi tölov (40%) — " + money(a - b) + " söm"}</p>`;
  })();
  f.onsubmit = (e) => e.preventDefault();
}
$("#calc").onclick = () => calculator();
const stages = [
  [
    "Sentabr",
    "Ariza topşiriş",
    "Yetti qadamni töldiring. Qabul 20 kun davom etadi.",
  ],
  [
    "Sentabr – oktabr",
    "Tekşiruv",
    "Kotibiyat hujjatlarni 5 iş kunida tekşiradi. Tuzatiş uçun 2 iş kuni beriladi.",
  ],
  [
    "Oktabr",
    "Hududiy baholaş",
    "40 balldan kamida 24 ball olganlar orasidan 80 ta loyiha va çegara baliga tenglar finalga ötadi.",
  ],
  [
    "Oktabr",
    "Yakuniy himoya",
    "7 daqiqa taqdimot, 5 daqiqa savol-javob. Himoya uçun 60 ballgaça beriladi.",
  ],
];
$("#steps").innerHTML = stages
  .map(
    ([d, t, p], i) =>
      `<article><b>0${i + 1} / ${d}</b><h3>${t}</h3><p>${p}</p></article>`,
  )
  .join("");
function save(name, blob) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
$("#calendar").onclick = () =>
  save(
    "Taqvim-" + config.year + ".txt",
    new Blob([
      config.period || "Dastlabki taqvim",
      ...stages.map((s) => "\n\n" + s.join("\n")),
      "\n\nApellyatsiya — xabar olingaç 3 iş kuni.\nOraliq hisobot — 15-fevral. Yakuniy hisobot — 31-may.",
    ]),
  );
let docs = [
  ["Loyiha smetasi", "smeta.xlsx", 7063],
  ["Iş rejasi", "reja.xlsx", 6313],
  ["Loyiha pasporti", "pasport.docx", 37929],
];
function documents() {
  $(".docs").innerHTML =
    docs
      .map(([n, file, size], i) => {
        const ext = file.split(".")[1];
        return `<button data-doc="${i}">${icon("book")}<span>${n}<small>v1.0 · ${ext.toUpperCase()} · ${Math.ceil(size / 1024)} KB</small></span>${icon("download")}</button>`;
      })
      .join("") +
    [
      ["Tanlov nizomi", "nizom"],
      ["Partiya dasturi", "dastur"],
      ["Şartnoma namunasi", "shartnoma"],
    ]
      .map(([n, key]) =>
        config.docs?.[key]
          ? `<button data-link="${esc(config.docs[key])}">${icon("book")}<span>${n}<small>Hujjatni oçiş</small></span>${icon("arrow")}</button>`
          : `<div class="panel"><b>${n}</b><p>Tasdiqlangaç eʼlon qilinadi</p></div>`,
      )
      .join("");
  all("[data-doc]").forEach(
    (b, i) =>
      (b.onclick = () => {
        const a = document.createElement("a");
        a.href = docs[i][1];
        a.download = docs[i][1];
        a.click();
      }),
  );
  all("[data-link]").forEach(
    (b) => (b.onclick = () => window.open(b.dataset.link, "_blank", "noopener")),
  );
}
documents();
$("#faq").innerHTML = [
  [
    "Kimlar iştirok etişi mumkin?",
    "18–30 yoşdagi Özbekiston fuqarolari. Öqiş joyi va partiyaga aʼzolik şart emas.",
  ],
  [
    "Jamoada neçta aʼzo bölişi mumkin?",
    "Rahbar bilan jami 2–5 kişi. Har bir aʼzo öz vazifasiga rozilik bildiradi.",
  ],
  [
    "Grant mablaği qanday beriladi?",
    "Şartnoma şartlari bajarilgaç 60%, oraliq hisobot va xarajatlar tasdiqlangaç qolgan 40% ajratiladi.",
  ],
  [
    "Bahoga eʼtiroz bildiriş mumkinmi?",
    "Xabarni olgaç uç iş kuni içida şaxsiy kabinet orqali asoslangan apellyatsiya yuboriladi.",
  ],
  [
    "Yoşim qaysi kunga qarab hisoblanadi?",
    "Qabulning oxirgi kuniga qarab. Şu kuni 18–30 yoşda bölişingiz kerak.",
  ],
  [
    "Bir neçta loyiha bilan qatnaşsam böladimi?",
    "Yöq. Har bir kişi faqat bitta loyihada, rahbar yoki aʼzo sifatida qatnaşadi.",
  ],
  [
    "Ariza yuborilgandan keyin xato topilsa-çi?",
    "Kotibiyat hujjatlarni 5 iş kunida tekşiradi. Tuzatiş uçun 2 iş kuni beriladi.",
  ],
  [
    "Hisobot topşiriş kerakmi?",
    "Ha. Oraliq hisobot 15-fevralgaça, yakuniy hisobot 31-maygaça topşiriladi.",
  ],
]
  .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
  .join("");
function results() {
  $("#filters").innerHTML =
    `<select aria-label="Yil">${options([...new Set([config.year, ...config.results.map((r) => r.year)])])}</select><select aria-label="Hudud">${options(["Barça hududlar", ...regions])}</select><select aria-label="Grant">${options(["Barça grantlar", ...grants])}</select><input aria-label="Ariza kodi" placeholder="Ariza kodi">`;
  let [y, r, g, c] = all("#filters>*");
  ($("#filters").oninput = () => {
    let rows = config.results.filter(
      (a) =>
        a.year == y.value &&
        (!r.selectedIndex || r.value === a.region) &&
        (!g.selectedIndex || g.value === a.grant) &&
        a.code.includes(c.value.toUpperCase().trim()),
    );
    $("#list").innerHTML = rows.length
      ? rows
          .map(
            (a) =>
              `<article class="panel"><b>${esc(a.code)} · ${esc(a.title)}</b><p>${esc(a.region)} · ${esc(a.grant)} · ${a.score} ball · ${money(a.amount)} söm</p></article>`,
          )
          .join("")
      : `<p class="panel">${config.results.length ? "Mos natija topilmadi." : "Hozirça tasdiqlangan natijalar eʼlon qilinmagan."}</p>`;
  })();
}
$("#verify").onclick = () => {
  modal(
    "Sertifikatni tekşiriş",
    `<form>${input("code", "Tekşiruv kodi")}${submit("Tekşiriş")}</form>`,
  );
  bind(async (d) => {
    let v = await api("verify", d);
    error.textContent = v.valid
      ? `Hujjat amal qiladi · ${v.kind} · ${v.holder}`
      : "Bu kod böyiça tasdiqlangan hujjat topilmadi.";
  });
};
(($("#privacy").onclick = () =>
  modal(
    "Maxfiylik",
    `<p>${esc(config.privacy || "Röyxatdan ötmasdan yozilgan qoralama faqat şu brauzerda qoladi. Umumiy qurilmada uni öçiring.")}</p>${btn("clear", "Mahalliy qoralamani öçiriş", "link")}`,
  )),
  $("#privacy").addEventListener(
    "click",
    () =>
      ($("#clear").onclick = () => {
        localStorage.removeItem("draft");
        dialog.close();
      }),
  ));
$("#help").onclick = () => {
  if (!config.enabled)
    return modal(
      "Savol yuboriş",
      "Murojaatlar xizmati hali ulanmagan. Aloqa raqami va iş vaqti tasdiqlangaç eʼlon qilinadi.",
    );
  if (!account) return login();
  modal(
    "Savol yuboriş",
    "<form>" + input("message", "Savolingiz") + submit("Yuboriş") + "</form>",
  );
  bind(async (d) => modal("Murojaat raqami", esc((await api("help", d)).code)));
};

import { task, cost, kpi, modern } from "./rules.js";
let selected, draft;
function login() {
  if (account) return cabinet();
  if (!config.enabled) {
    modal(
      "Şaxsiy kabinet",
      `<p>Umumiy baza hozirça ulanmagan. Hozir ariza şaklini körişingiz va şu brauzerda qoralama tayyorlaşingiz mumkin.</p><p>Haqiqiy şaxsiy maʼlumot kiritmang. Qoralama taşkilotçiga yuborilmaydi.</p>${btn("local", localStorage.draft ? "Davom ettiriş" : "Qoralama yaratiş")}`,
    );
    $("#local").onclick = () => wizard();
    return;
  }
  signIn();
}
const phoneField = () =>
  input("login", "Telefon raqami", "+998", "tel", 'required autocomplete="username"');
const newPassword = (l = "Parol (kamida 8 belgi, harf va raqam)") =>
  input("password", l, "", "password", 'required minlength="8" autocomplete="new-password"');
function signIn() {
  modal(
    "Kiriş",
    `<form>${input("login", "Telefon raqami yoki login", "", "text", 'required autocomplete="username" placeholder="+998 90 123 45 67"')}${input("password", "Parol", "", "password", 'required autocomplete="current-password"')}<div class="actions">${submit("Kiriş")}${btn("signup", "Röyxatdan ötiş", "link")}</div></form><p><small>Parolni unutgan bölsangiz, taşkilotçiga murojaat qiling. U vaqtinçalik parol beradi.</small></p>`,
  );
  $("#signup").onclick = signUp;
  bind(async (d) => {
    const v = await api("login", d);
    if (v.staff) return (location.href = "/admin");
    await enter();
  });
}
function signUp() {
  modal(
    "Röyxatdan ötiş",
    `<form>${input("name", "Ism va familiya", "", "text", 'required maxlength="120" autocomplete="name"')}${phoneField()}${newPassword()}<p>${esc(config.privacy)}</p><label><input type="checkbox" required>Maʼlumotlarimga işlov berişga roziman</label><div class="actions">${submit("Röyxatdan ötiş")}${btn("signin", "Hisobim bor", "link")}</div></form>`,
  );
  $("#signin").onclick = signIn;
  bind(async (d) => {
    await api("register", { ...d, consent: true });
    await enter();
  });
}
function changePassword(forced) {
  modal(
    forced ? "Yangi parol örnating" : "Parolni almaştiriş",
    `<form>${input("old", forced ? "Vaqtinçalik parol" : "Joriy parol", "", "password", 'required autocomplete="current-password"')}${newPassword("Yangi parol (kamida 8 belgi, harf va raqam)")}${submit("Saqlaş")}</form>`,
  );
  bind(async (d) => {
    await api("password", d);
    await enter();
  });
}
async function enter() {
  await init();
  if (!account) throw Error("Kiriş saqlanmadi. Brauzerda cookie yoqilganini tekşiring.");
  // Carry a draft made before sign-in over to the shared account.
  const local = localStorage.getItem("draft");
  if (local && !account.staff && !account.must && !account.draft) {
    const copy = JSON.parse(local);
    await api("draft", { draft: copy });
    account.draft = copy;
    localStorage.removeItem("draft");
  }
  cabinet();
}
$("#login").onclick = login;
function cabinet() {
  if (account.staff) return (location.href = "/admin");
  if (account.must) return changePassword(true);
  let a = account.submission;
  modal(
    "Şaxsiy kabinet",
    `<p>${esc(account.name)} · ${esc(account.phone)}</p>${a ? `<div class="panel"><b>${esc(a.code)} · v${a.revision}</b><p>${esc(a.status)} · ${money(a.amount)} söm</p><p>${new Date(Number(a.time)).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}</p>${btn("receipt", "Kvitansiya / PDF", "link")}</div>` : ""}
${btn("edit", account.draft ? "Davom ettiriş" : "Ariza tayyorlaş")}<h3>Jamoam</h3>${(account.team || []).map((t) => `<div class="panel">${esc(t.phone)} · ${esc(t.role)}<p>${esc(t.state)}</p></div>`).join("")}${account.invites.map((t, i) => `<div class="panel">${esc(t.title)} · ${esc(t.leader)} · ${esc(t.role)}<p>${esc(t.state)}</p>${t.state === "Kutilmoqda" ? btn("accept" + i, "Tasdiqlaş") + btn("reject" + i, "Rad etiş", "link") : ""}</div>`).join("") || "<p>Sizga kelgan taklif yöq</p>"}<h3>Xabarlar</h3>${account.messages.map((m) => `<p>${esc(m)}</p>`).join("") || "Yangi xabar yöq"}<div class="actions">${btn("pass", "Parolni almaştiriş", "link")}${btn("out", "Çiqiş", "link")}</div>`,
  );
  $("#edit").onclick = () => wizard();
  if (account.award?.contract) {
    body.insertAdjacentHTML(
      "beforeend",
      "<h3>Şartnoma</h3><p>" +
        esc(account.award.contract) +
        "</p><h3>Tölovlar</h3>" +
        account.payments
          .map(
            (p) =>
              "<p>" +
              p.part +
              "-qism · " +
              money(p.amount) +
              " söm · " +
              (p.paid ? "Tasdiqlandi" : "Kutilmoqda") +
              "</p>",
          )
          .join("") +
        btn("report", "Hisobot topşiriş"),
    );
    $("#report").onclick = () => {
      modal(
        "Hisobot",
        "<form>" +
          select("kind", "Hisobot turi", ["Oylik", "Oraliq", "Yakuniy"]) +
          '<label>Natija va xarajatlar<textarea name="message" required></textarea></label>' +
          submit("Yuboriş") +
          "</form>",
      );
      bind(async (d) =>
        modal("Hisobot raqami", esc((await api("report", d)).code)),
      );
    };
  }
  if (a) {
    $("#receipt").onclick = () => {
      modal(
        "Ariza kvitansiyasi",
        document.querySelector("#body .panel").innerHTML +
          btn("print", "Çop etiş / PDF"),
      );
      $("#receipt").remove();
      $("#appeal")?.remove();
      $("#print").onclick = () => window.print();
    };
    if (["Rad etildi", "Hududiy natija", "Yakuniy natija"].includes(a.status)) {
      $("#receipt").insertAdjacentHTML(
        "afterend",
        btn("appeal", "Apellyatsiya"),
      );
      $("#appeal").onclick = () => {
        modal(
          "Apellyatsiya",
          "<form>" +
            input("message", "Eʼtiroz va dalil") +
            submit("Yuboriş") +
            "</form>",
        );
        bind(async (d) =>
          modal("Apellyatsiya raqami", esc((await api("appeal", d)).code)),
        );
      };
    }
  }
  account.invites.forEach((t, i) =>
    ["accept", "reject"].forEach((k) => {
      let b = $("#" + k + i);
      if (b)
        b.onclick = async () => {
          try {
            await api(k, { id: t.id });
            await init();
            cabinet();
          } catch (e) {
            fail(e);
          }
        };
    }),
  );
  $("#pass").onclick = () => changePassword();
  $("#out").onclick = async () => {
    await api("logout");
    location.reload();
  };
}
const steps = [
  "Profil",
  "Jamoa",
  "Loyiha pasporti",
  "Iş rejasi",
  "Smeta",
  "Ilovalar",
  "Yakuniy tekşiruv",
];
function wizard(index) {
  let d = (draft = structuredClone(
    account?.draft ||
      (!account && JSON.parse(localStorage.getItem("draft"))) || {
        members: [],
        tasks: [{}],
        costs: [{ qty: "1", funding: "Grant" }],
        grant: grants[0],
        step: 0,
      },
  ));
  // Drafts saved before the new alphabet keep matching the option lists.
  if (d.region) d.region = modern(d.region);
  for (const c of d.costs || []) if (c.funding) c.funding = modern(c.funding);
  if (selected) {
    d.grant = selected;
    selected = null;
  }
  if (index != null) d.step = index;
  function controls(obj, labels, prefix = "") {
    return Object.entries(labels)
      .map(([k, l]) => {
        let name = prefix + k;
        if (labels === fields && !["title", "district", "source"].includes(k))
          return `<label>${l}<textarea name="${name}" maxlength="1200">${esc(obj[k])}</textarea></label>`;
        return input(
          name,
          l,
          obj[k],
          ["start", "end", "date", "dob"].includes(k)
            ? "date"
            : ["qty", "price", "initial", "target"].includes(k)
              ? "number"
              : "text",
          'step="any" maxlength="180"',
        );
      })
      .join("");
  }
  function rows(key, labels) {
    return (
      d[key]
        .map((o, i) => {
          let pre = key + "." + i + ".";
          return `<div class="panel">${controls(o, labels, pre)}${
            key === "costs"
              ? select(
                  pre + "funding",
                  "Manba",
                  ["Grant", "Hamkor", "Şaxsiy"],
                  o.funding,
                ) +
                select(
                  pre + "link",
                  "Vazifa",
                  d.tasks.map((t) => t.task || ""),
                  o.link,
                )
              : ""
          }${btn("del" + key + i, "Öçiriş", "link")}</div>`;
        })
        .join("") +
      btn(
        "add" + key,
        key === "members"
          ? "Aʼzo qöşiş"
          : key === "costs"
            ? "Xarajat qöşiş"
            : "Vazifa qöşiş",
        "link",
      )
    );
  }
  function read() {
    let f = $("#draft");
    if (!f) return;
    for (let [key, v] of new FormData(f)) {
      let [n, i, k] = key.split(".");
      if (k) d[n][i][k] = v;
      else d[n] = v;
    }
    all("#draft [type=checkbox]").forEach((el) => (d[el.name] = el.checked));
    if ($("#summary")) {
      let { grant, total, over } = estimate(d);
      $("#summary").textContent =
        `Jami ${money(total)} söm · Grant ${money(grant)} söm${over > 0 ? " · Limitdan " + money(over) + " söm ortiq" : ""}`;
    }
  }
  let saving = Promise.resolve(),
    dirty = false;
  async function persist() {
    read();
    dirty = false;
    let copy = structuredClone(d);
    saving = saving
      .catch(() => {})
      .then(async () => {
        if (account) {
          await api("draft", { draft: copy });
          account.draft = copy;
        } else localStorage.setItem("draft", JSON.stringify(copy));
      });
    const status = $("#saved");
    if(status){
      status.textContent="Saqlanmoqda…";
      status.setAttribute("aria-busy","true");
    }
    try { await saving; }
    catch(e) { dirty = true; if(status) status.textContent="Saqlanmadi"; throw e; }
    finally {status?.removeAttribute("aria-busy");}
    if ($("#saved"))
      $("#saved").textContent = "Saqlandi · " + new Date().toLocaleTimeString();
  }
  function render() {
    let i = d.step;
    let content = [
      () =>
        controls(d, {
          surname: "Familiya",
          name: "Ism",
          middle: "Otasining ismi (ixtiyoriy)",
          dob: "Tuğilgan sana",
          contribution: "Şaxsiy hissa",
        }) +
        `<label><input name="citizen" type="checkbox" ${d.citizen ? "checked" : ""}>Özbekiston fuqarosiman</label>`,
      () =>
        `<p>${d.members.length ? "Jamoa · " + (d.members.length + 1) + " kişi" : "Yakka tartibda"}. Rahbar bilan jami 5 kişigaça. Taklif uçun loyiha nomini kiriting.</p>${input("title", "Loyiha nomi", d.title)}${rows("members", { phone: "Telefon (+998…) ", role: "Vazifa" })}${account && d.members.length ? btn("invite", "Taklif yuboriş") : ""}`,
      () =>
        select("grant", "Grant turi", grants, d.grant) +
        select("region", "Hudud", regions, d.region) +
        controls(d, fields) +
        input(
          "expansion",
          "Kengaytiriş rejasi (yirik grant uçun)",
          d.expansion,
        ) +
        input("previous", "Oldingi işlar (mavjud bölsa)", d.previous),
      () =>
        rows("tasks", task) + "<h3>Natija körsatkiçi</h3>" + controls(d, kpi),
      () => rows("costs", cost) + '<div id="summary" class="panel"></div>',
      () =>
        `<p>Dalil uçun tekşiriladigan manba havolasini kiriting. Yopiq fayllar ombori ulanmagunça hujjat yuklaş imkoni yöq.</p>${input("source", "Dalil (https://)", d.source)}<label><input type="checkbox" name="external" ${d.external ? "checked" : ""}>Taşqi joy yoki uskuna uçun rozilik xati kerak</label>`,
      () =>
        `<h3>${esc(d.title || "Nomsiz loyiha")}</h3><p>${esc(d.grant)} · ${esc(d.region)} · ${money(estimate(d).grant)} söm</p><details><summary>Loyiha pasporti</summary>${Object.entries(
          fields,
        )
          .map(([k, l]) => `<p><b>${l}</b> · ${esc(d[k])}</p>`)
          .join(
            "",
          )}</details>${btn("pdf", "Pasportni çop etiş / PDF", "link")}<label><input name="confirmed" type="checkbox" ${d.confirmed ? "checked" : ""}>Mualliflik va maʼlumotlar töğriligini tasdiqlayman, şaxsiy maʼlumotlarga işlov berişga roziman.</label><p>${!config.open ? "Rasmiy ariza qabuli oçilmagan." : ""}</p>`,
    ][i]();
    modal(
      `${i + 1}/7 · ${steps[i]}`,
      `<progress value="${i + 1}" max="7"></progress>${!account ? "<p>Qoralama hozir faqat şu brauzerda. Boşqa qurilmadan ham köriş uçun röyxatdan öting.</p>" : ""}<form id="draft" novalidate>${content}<div class="actions">${i ? btn("back", "Orqaga", "link") : ""}${btn("save", "Saqlaş", "link")}${submit(i < 6 ? "Davom etiş" : account && config.open ? "Yuboriş" : "Tekşiriş")}</div><small role="status" id="saved"></small></form>`,
    );
    read();
    $("#draft").oninput = () => {
      read();
      dirty = true;
      $("#saved").textContent = "Özgarişlar hali saqlanmadi";
    };
    auto = setInterval(() => dirty && persist().catch(fail), account ? 60000 : 15000);
    async function go(j) {
      d.step = j;
      try {
        await persist();
        render();
      } catch (e) {
        d.step = i;
        fail(e);
      }
    }
    $("#save").onclick = () => persist().catch(fail);
    if (i) $("#back").onclick = () => go(i - 1);
    for (let k of ["tasks", "costs", "members"]) {
      let b = $("#add" + k);
      if (b) {
        b.onclick = () => {
          if (k === "members" && d.members.length >= 4)
            return fail(Error("Jamoa töldi."));
          dirty = true;
          d[k].push({});
          render();
        };
        d[k].forEach(
          (o, j) =>
            ($("#del" + k + j).onclick = () => {
              dirty = true;
              d[k].splice(j, 1);
              render();
            }),
        );
      }
    }
    if ($("#invite"))
      $("#invite").onclick = async () => {
        try {
          await persist();
          await api("invite");
          $("#saved").textContent = "Takliflar yuborildi";
        } catch (e) {
          fail(e);
        }
      };
    if ($("#pdf"))
      $("#pdf").onclick = () => {
        $("#draft details").open = true;
        window.print();
      };
    bind(async () => {
      if (i < 6) return go(i + 1);
      await persist();
      let message = validate(d, config.end || "2027-09-20");
      if (message) throw Error(message);
      if (!account || !config.open) {
        $("#saved").textContent =
          "Asosiy maydonlar töldirilgan. Ariza yuborilmadi.";
        return;
      }
      await api("submit", { revision: account.submission?.revision || 0 });
      await init();
      cabinet();
    });
  }
  render();
  dialog.addEventListener(
    "close",
    () => {
      if ($("#draft") && dirty) persist().catch(fail);
    },
    { once: true },
  );
}
async function init() {
  try {
    let v = await api("state");
    config = { ...config, ...v };
    account = v.account;
    $("#contact").textContent = v.contact || "";
    $("#login").innerHTML =
      icon("user") + (account ? (account.staff ? "Panel" : "Kabinet") : "Kiriş");
    documents();
    refreshHome(config);
  } catch {
    $("#contact").textContent = "Server bilan boğlanib bölmadi.";
  }
  stats();
  if (config.open || config.closed || account || config.year!==2027) show(slide);
  results();
}
stats();
show(0);
results();
setupHome({
  openGrant,
  start: () => (config.open && !account ? login() : wizard(0)),
});
init();

// Reveal content immediately after the initial photo and a brief brand animation.
const intro = $("#intro");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
Promise.race([
  Promise.all([$(".cover").decode().catch(()=>{}),delay(reducedMotion?0:650)]),
  delay(1900)
]).then(()=>{
  intro.classList.add("done");
  setTimeout(()=>intro.remove(),400);
  if (!reducedMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries=>{
      for (const entry of entries) if(entry.isIntersecting){
        entry.target.classList.add("arrive");
        observer.unobserve(entry.target);
      }
    });
    all(".stat,.card,#steps article,.docs > *,#faq details,.budget,#check-form,#todo li,#aloqa,.foot > *").forEach((el,i)=>{
      el.style.setProperty("--lag",(i%3)*65+"ms");
      observer.observe(el);
    });
  }
});
