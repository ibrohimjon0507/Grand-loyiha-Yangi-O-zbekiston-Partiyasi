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
    "O‘zimizning<br>O‘zbekiston",
    "18–30 yoshdagi yoshlar uchun 1 milliard so‘mlik respublika grantlar tanlovi.",
  ],
  [
    "lab",
    "G‘oyadan<br>ilk sinovgacha",
    "Loyihangiz uchun 10, 25 yoki 50 million so‘mgacha grant turini tanlang.",
  ],
  [
    "green",
    "Bir jamoa,<br>bir maqsad",
    "Yakka tartibda yoki 2–5 kishilik jamoa bilan ishtirok eting.",
  ],
];
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
function play() {
  let b = $("#play");
  b.setAttribute(
    "aria-label",
    paused ? "Karuselni yoqish" : "Karuselni to‘xtatish",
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
    ? "Davom ettirish"
    : config.open
      ? "Ariza topshirish"
      : config.closed
        ? "Natijalar"
        : "Qoidalarni ko‘rish";
  $("#copy").innerHTML =
    `<div class="show"><span class="badge">Respublika grantlar tanlovi · ${config.year}</span><h1>${title}</h1><p>${desc}</p><div class="actions">${btn("cta", action + icon("arrow"))}${btn("types", slide === 1 ? "Hisoblash" : "Grant turlari", "glass")}</div></div>`;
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
    ["wallet", "1 mlrd so‘m", "Umumiy grant fondi"],
    ["award", "40 tagacha", "G‘olib loyihalar"],
    ["people", "18–30 yosh", "Ishtirokchilar yoshi"],
    [
      "date",
      config.period || "Sentabr " + config.year,
      config.period ? "Ariza qabul qilish" : "Qabul rejasi · 20 kun",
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
    `<p>“Yangi O‘zbekiston” partiyasining “O‘zimizning O‘zbekiston” tanlovi amaliy muammolarga yechim taklif qilgan yoshlarni qo‘llab-quvvatlaydi.</p><ul><li>Qabulning oxirgi kunida 18–30 yoshda bo‘lgan O‘zbekiston fuqarolari qatnashishi mumkin.</li><li>Har bir kishi faqat bitta loyihada, yakka yoki rahbar bilan jami 2–5 kishilik jamoada qatnashadi.</li><li>Partiyaga a’zolik, stipendiya kodi va talabalik talab etilmaydi.</li><li>Muammo dalili, loyiha pasporti, ish rejasi, natija ko‘rsatkichlari va asoslangan smeta kerak.</li><li>Hududiy bosqichda kamida 24/40, yakuniy reyting uchun jami kamida 70/100 ball zarur.</li></ul><p>${esc(config.period || "Qabul 2027-yil sentabr oyida 20 kun davom etishi rejalashtirilgan. Yakuniy nizom tasdiqlangach e’lon qilinadi.")}</p>${btn("start", config.open ? "Ariza topshirish" : "Loyihani tayyorlash")}</p>`,
  );
  $("#start").onclick = () => (config.open ? login() : wizard());
}
$('a[href="#tanlov"]').onclick = (e) => {
  e.preventDefault();
  rules();
};
if (location.hash === "#tanlov") rules();
const descriptions = [
  "Kichik tashabbusni boshlash va dastlabki natijani sinab ko‘rish uchun.",
  "Mahalliy yoki hududiy loyihani rivojlantirish uchun.",
  "Sinalgan yechimni yangi hududlarga olib chiqish uchun.",
];
$(".cards").innerHTML = grants
  .map(
    (g, i) =>
      `<article class="card" style="--tint:${["#def8ed", "#e1efff", "#efe6ff"][i]};--accent:${["#007553", "#115bd7", "#7037c9"][i]}"><img alt="" src="icon${i}.webp"><h3>${g}</h3><strong>${[10, 25, 50][i]} mln <small>so‘mgacha</small></strong><p>${descriptions[i]}</p><button>Batafsil ${icon("arrow")}</button></article>`,
  )
  .join("");
all(".card").forEach(
  (el, i) =>
    (el.onclick = () => {
      modal(
        grants[i],
        `<h3>${[10, 25, 50][i]} mln so‘mgacha</h3><p>${descriptions[i]}</p><p>Masalan, ${["prototip uchun uskuna va sinov materiallari", "tumandagi ustaxona uchun jihozlar va o‘quv materiallari", "bir nechta hududdagi sinov maydonlari uchun jihozlar va xizmatlar"][i]}. Har bir xarajat uchun narx dalili kerak. ${i === 2 ? "Kengaytirish rejasi majburiy." : ""}</p><div class="actions">${btn("start", config.open ? "Ariza topshirish" : "Qoralama yaratish")}${btn("compute", "Hisoblash", "link")}</div>`,
      );
      $("#start").onclick = () => {
        selected = grants[i];
        config.open && !account ? login() : wizard(0);
      };
      $("#compute").onclick = () => calculator(i);
    }),
);
function calculator(i = 0) {
  modal(
    "Grant kalkulyatori",
    `<form>${select("grant", "Grant turi", grants, grants[i])}${input("total", "Loyiha qiymati (so‘m)", [10000000, 25000000, 50000000][i], "number", 'min="1" required')}${input("other", "Hamkor va shaxsiy hissa (so‘m)", 0, "number", 'min="0" required')}<div class="panel" id="sum" aria-live="polite"></div></form>`,
  );
  let f = $("#body form");
  (f.oninput = () => {
    let a = +f.total.value - +f.other.value,
      limit = [10, 25, 50][f.grant.selectedIndex] * 1e6,
      b = Math.round(a * 0.6);
    $("#sum").innerHTML =
      !f.checkValidity() || a <= 0
        ? "Summalarni tekshiring"
        : `<b>Grant talabi — ${money(a)} so‘m</b><p>${a > limit ? "Limitdan " + money(a - limit) + " so‘m ortiq." : "Birinchi to‘lov (60%) — " + money(b) + " so‘m<br>Ikkinchi to‘lov (40%) — " + money(a - b) + " so‘m"}</p>`;
  })();
  f.onsubmit = (e) => e.preventDefault();
}
$("#calc").onclick = () => calculator();
const stages = [
  [
    "Sentabr",
    "Ariza topshirish",
    "Yetti qadamni to‘ldiring. Qabul 20 kun davom etadi.",
  ],
  [
    "Sentabr – oktabr",
    "Tekshiruv",
    "Kotibiyat hujjatlarni 5 ish kunida tekshiradi. Tuzatish uchun 2 ish kuni beriladi.",
  ],
  [
    "Oktabr",
    "Hududiy baholash",
    "40 balldan kamida 24 ball olganlar orasidan 80 ta loyiha va chegara baliga tenglar finalga o‘tadi.",
  ],
  [
    "Oktabr",
    "Yakuniy himoya",
    "7 daqiqa taqdimot, 5 daqiqa savol-javob. Himoya uchun 60 ballgacha beriladi.",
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
      "\n\nApellyatsiya — xabar olingach 3 ish kuni.\nOraliq hisobot — 15-fevral. Yakuniy hisobot — 31-may.",
    ]),
  );
let docs = [
  ["Loyiha smetasi", "smeta.xlsx", 7037],
  ["Ish rejasi", "reja.xlsx", 6290],
  ["Loyiha pasporti", "pasport.docx", 38129],
];
$(".docs").innerHTML =
  docs
    .map(([n, file, size], i) => {
      let ext = file.split(".")[1];
      return `<button data-doc="${i}">${icon("book")}<span>${n}<small>v1.0 · ${ext.toUpperCase()} · ${size} bayt</small></span>${icon("download")}</button>`;
    })
    .join("") +
  ["Tanlov nizomi", "Partiya dasturi", "Shartnoma namunasi"]
    .map(
      (n) =>
        `<div class="panel"><b>${n}</b><p>Tasdiqlangach e’lon qilinadi</p></div>`,
    )
    .join("");
all("[data-doc]").forEach(
  (b, i) =>
    (b.onclick = () => {
      let a = document.createElement("a");
      a.href = docs[i][1];
      a.download = docs[i][1];
      a.click();
    }),
);
$("#faq").innerHTML = [
  [
    "Kimlar ishtirok etishi mumkin?",
    "18–30 yoshdagi O‘zbekiston fuqarolari. O‘qish joyi va partiyaga a’zolik shart emas.",
  ],
  [
    "Jamoada nechta a’zo bo‘lishi mumkin?",
    "Rahbar bilan jami 2–5 kishi. Har bir a’zo o‘z vazifasiga rozilik bildiradi.",
  ],
  [
    "Grant mablag‘i qanday beriladi?",
    "Shartnoma shartlari bajarilgach 60%, oraliq hisobot va xarajatlar tasdiqlangach qolgan 40% ajratiladi.",
  ],
  [
    "Bahoga e’tiroz bildirish mumkinmi?",
    "Xabarni olgach uch ish kuni ichida shaxsiy kabinet orqali asoslangan apellyatsiya yuboriladi.",
  ],
]
  .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
  .join("");
function results() {
  $("#filters").innerHTML =
    `<select aria-label="Yil">${options([...new Set([config.year, ...config.results.map((r) => r.year)])])}</select><select aria-label="Hudud">${options(["Barcha hududlar", ...regions])}</select><select aria-label="Grant">${options(["Barcha grantlar", ...grants])}</select><input aria-label="Ariza kodi" placeholder="Ariza kodi">`;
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
              `<article class="panel"><b>${esc(a.code)} · ${esc(a.title)}</b><p>${esc(a.region)} · ${esc(a.grant)} · ${a.score} ball · ${money(a.amount)} so‘m</p></article>`,
          )
          .join("")
      : `<p class="panel">${config.results.length ? "Mos natija topilmadi." : "Hozircha tasdiqlangan natijalar e’lon qilinmagan."}</p>`;
  })();
}
$("#verify").onclick = () => {
  modal(
    "Sertifikatni tekshirish",
    `<form>${input("code", "Tekshiruv kodi")}${submit("Tekshirish")}</form>`,
  );
  bind(async (d) => {
    let v = await api("verify", d);
    error.textContent = v.valid
      ? "Hujjat amal qiladi."
      : "Bu kod bo‘yicha tasdiqlangan hujjat topilmadi.";
  });
};
(($("#privacy").onclick = () =>
  modal(
    "Maxfiylik",
    `<p>${esc(config.privacy || "Qabul ochilmagan. Sinov qoralamasi shu brauzerda qoladi. Haqiqiy shaxsiy ma’lumot kiritmang. Umumiy qurilmada qoralamani o‘chiring.")}</p>${btn("clear", "Mahalliy qoralamani o‘chirish", "link")}`,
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
      "Savol yuborish",
      "Murojaatlar xizmati hali ulanmagan. Aloqa raqami va ish vaqti tasdiqlangach e’lon qilinadi.",
    );
  if (!account) return login();
  modal(
    "Savol yuborish",
    "<form>" + input("message", "Savolingiz") + submit("Yuborish") + "</form>",
  );
  bind(async (d) => modal("Murojaat raqami", esc((await api("help", d)).code)));
};

import { task, cost, kpi } from "./rules.js";
let selected, draft;
function login() {
  if (account) return cabinet();
  if (!config.enabled) {
    modal(
      "Shaxsiy kabinet",
      `<p>SMS orqali kirish hali ochilmagan. Hozir ariza shaklini ko‘rishingiz va shu brauzerda qoralama tayyorlashingiz mumkin.</p><p>Haqiqiy shaxsiy ma’lumot kiritmang. Qoralama tashkilotchiga yuborilmaydi.</p>${btn("local", localStorage.draft ? "Davom ettirish" : "Qoralama yaratish")}`,
    );
    $("#local").onclick = () => wizard();
    return;
  }
  modal(
    "Telefon orqali kirish",
    `<form>${input("phone", "Telefon", "+998", "tel", 'required pattern="[+]998[0-9]{9}"')}<p>${esc(config.privacy)}</p><label><input type="checkbox" required>Ma’lumotlarimga ishlov berishga roziman</label>${submit("SMS kod olish")}</form>`,
  );
  bind(async ({ phone }) => {
    await api("otp", { phone });
    modal(
      "SMS tasdiqlash",
      `<form>${input("otp", "6 xonali kod", "", "text", 'required inputmode="numeric" pattern="[0-9]{6}"')}<p>Kod 3 daqiqa amal qiladi.</p>${submit("Kirish")} ${btn("again", "Yangi kod", "link")}</form>`,
    );
    $("#again").onclick = login;
    bind(async ({ otp }) => {
      await api("login", { phone, otp });
      await init();
      cabinet();
    });
  });
}
$("#login").onclick = login;
function cabinet() {
  let a = account.submission;
  modal(
    "Shaxsiy kabinet",
    `<p>${esc(account.phone)}</p>${a ? `<div class="panel"><b>${esc(a.code)} · v${a.revision}</b><p>${esc(a.status)} · ${money(a.amount)} so‘m</p><p>${new Date(Number(a.time)).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}</p>${btn("receipt", "Kvitansiya / PDF", "link")}</div>` : ""}
${btn("edit", account.draft ? "Davom ettirish" : "Ariza tayyorlash")}<h3>Jamoam</h3>${account.invites.map((t, i) => `<div class="panel">${esc(t.title)} · ${esc(t.leader)} · ${esc(t.role)}<p>${esc(t.state)}</p>${t.state === "Kutilmoqda" ? btn("accept" + i, "Tasdiqlash") + btn("reject" + i, "Rad etish", "link") : ""}</div>`).join("") || "Takliflar yo‘q"}<h3>Xabarlar</h3>${account.messages.map((m) => `<p>${esc(m)}</p>`).join("") || "Yangi xabar yo‘q"}<div class="actions">${account.staff ? btn("staff", "Xodimlar paneli") : ""}${btn("out", "Chiqish", "link")}</div>`,
  );
  $("#edit").onclick = () => wizard();
  if (account.award?.contract) {
    body.insertAdjacentHTML(
      "beforeend",
      "<h3>Shartnoma</h3><p>" +
        esc(account.award.contract) +
        "</p><h3>To‘lovlar</h3>" +
        account.payments
          .map(
            (p) =>
              "<p>" +
              p.part +
              "-qism · " +
              money(p.amount) +
              " so‘m · " +
              (p.paid ? "Tasdiqlandi" : "Kutilmoqda") +
              "</p>",
          )
          .join("") +
        btn("report", "Hisobot topshirish"),
    );
    $("#report").onclick = () => {
      modal(
        "Hisobot",
        "<form>" +
          select("kind", "Hisobot turi", ["Oylik", "Oraliq", "Yakuniy"]) +
          '<label>Natija va xarajatlar<textarea name="message" required></textarea></label>' +
          submit("Yuborish") +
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
          btn("print", "Chop etish / PDF"),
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
            input("message", "E’tiroz va dalil") +
            submit("Yuborish") +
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
  if (account.staff) $("#staff").onclick = staff;
  $("#out").onclick = async () => {
    await api("logout");
    location.reload();
  };
}
const steps = [
  "Profil",
  "Jamoa",
  "Loyiha pasporti",
  "Ish rejasi",
  "Smeta",
  "Ilovalar",
  "Yakuniy tekshiruv",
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
                  ["Grant", "Hamkor", "Shaxsiy"],
                  o.funding,
                ) +
                select(
                  pre + "link",
                  "Vazifa",
                  d.tasks.map((t) => t.task || ""),
                  o.link,
                )
              : ""
          }${btn("del" + key + i, "O‘chirish", "link")}</div>`;
        })
        .join("") +
      btn(
        "add" + key,
        key === "members"
          ? "A’zo qo‘shish"
          : key === "costs"
            ? "Xarajat qo‘shish"
            : "Vazifa qo‘shish",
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
        `Jami ${money(total)} so‘m · Grant ${money(grant)} so‘m${over > 0 ? " · Limitdan " + money(over) + " so‘m ortiq" : ""}`;
    }
  }
  let saving = Promise.resolve();
  async function persist() {
    read();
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
    catch(e) { if(status) status.textContent="Saqlanmadi"; throw e; }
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
          dob: "Tug‘ilgan sana",
          contribution: "Shaxsiy hissa",
        }) +
        `<label><input name="citizen" type="checkbox" ${d.citizen ? "checked" : ""}>O‘zbekiston fuqarosiman</label>`,
      () =>
        `<p>${d.members.length ? "Jamoa · " + (d.members.length + 1) + " kishi" : "Yakka tartibda"}. Rahbar bilan jami 5 kishigacha. Taklif uchun loyiha nomini kiriting.</p>${input("title", "Loyiha nomi", d.title)}${rows("members", { phone: "Telefon (+998…) ", role: "Vazifa" })}${account && d.members.length ? btn("invite", "Taklif yuborish") : ""}`,
      () =>
        select("grant", "Grant turi", grants, d.grant) +
        select("region", "Hudud", regions, d.region) +
        controls(d, fields) +
        input(
          "expansion",
          "Kengaytirish rejasi (yirik grant uchun)",
          d.expansion,
        ) +
        input("previous", "Oldingi ishlar (mavjud bo‘lsa)", d.previous),
      () =>
        rows("tasks", task) + "<h3>Natija ko‘rsatkichi</h3>" + controls(d, kpi),
      () => rows("costs", cost) + '<div id="summary" class="panel"></div>',
      () =>
        `<p>Dalil uchun tekshiriladigan manba havolasini kiriting. Yopiq fayllar ombori ulanmaguncha hujjat yuklash imkoni yo‘q.</p>${input("source", "Dalil (https://)", d.source)}<label><input type="checkbox" name="external" ${d.external ? "checked" : ""}>Tashqi joy yoki uskuna uchun rozilik xati kerak</label>`,
      () =>
        `<h3>${esc(d.title || "Nomsiz loyiha")}</h3><p>${esc(d.grant)} · ${esc(d.region)} · ${money(estimate(d).grant)} so‘m</p><details><summary>Loyiha pasporti</summary>${Object.entries(
          fields,
        )
          .map(([k, l]) => `<p><b>${l}</b> · ${esc(d[k])}</p>`)
          .join(
            "",
          )}</details>${btn("pdf", "Pasportni chop etish / PDF", "link")}<label><input name="confirmed" type="checkbox" ${d.confirmed ? "checked" : ""}>Mualliflik va ma’lumotlar to‘g‘riligini tasdiqlayman, shaxsiy ma’lumotlarga ishlov berishga roziman.</label><p>${!config.open ? "Rasmiy ariza qabuli ochilmagan." : ""}</p>`,
    ][i]();
    modal(
      `${i + 1}/7 · ${steps[i]}`,
      `<progress value="${i + 1}" max="7"></progress>${!account ? "<p>Mahalliy qoralama. Haqiqiy shaxsiy ma’lumot kiritmang.</p>" : ""}<form id="draft" novalidate>${content}<div class="actions">${i ? btn("back", "Orqaga", "link") : ""}${btn("save", "Saqlash", "link")}${submit(i < 6 ? "Davom etish" : account && config.open ? "Yuborish" : "Tekshirish")}</div><small role="status" id="saved"></small></form>`,
    );
    read();
    $("#draft").oninput = () => {
      read();
      $("#saved").textContent = "O‘zgarishlar hali saqlanmadi";
    };
    auto = setInterval(() => persist().catch(fail), 15000);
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
            return fail(Error("Jamoa to‘ldi."));
          d[k].push({});
          render();
        };
        d[k].forEach(
          (o, j) =>
            ($("#del" + k + j).onclick = () => {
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
          "Asosiy maydonlar to‘ldirilgan. Ariza yuborilmadi.";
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
      if ($("#draft")) persist().catch(fail);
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
    if (account) $("#login").textContent = "Kabinet";
  } catch {
    $("#contact").textContent = "Server bilan bog‘lanib bo‘lmadi.";
  }
  stats();
  if (config.open || config.closed || account || config.year!==2027) show(slide);
  results();
}
stats();
show(0);
results();
init();

async function staff() {
  modal(
    "Xodimni tasdiqlash",
    "<form>" +
      input("factor", "Ikkinchi omil", "", "password") +
      submit("Tasdiqlash") +
      "</form>",
  );
  bind(async ({ factor }) => {
    let { rows, tickets = [] } = await api("queue", { factor });
    modal(
      "Xodimlar paneli",
      `<p>Arizalar · ${rows.length}</p><input id="search" placeholder="Ariza kodi" aria-label="Ariza kodi">${rows.map((a, i) => `<div class="panel" data-code="${esc(a.code)}"><b>${esc(a.code)}</b><p>${esc(a.title || a.anonymous)}</p><p>${esc(a.status || a.stage)} · ${esc(a.regional)} ${esc(a.final)}</p>${account.staff !== "auditor" ? btn("view" + i, "Ochish") : ""}</div>`).join("")}${tickets.map((a, i) => `<div class="panel">${esc(a.body)} ${btn("ticket" + i, "Javob yozish", "link")}</div>`).join("")}`,
    );
    $("#search").oninput = (e) =>
      all("[data-code]").forEach(
        (el) =>
          (el.hidden = !el.dataset.code.includes(
            e.target.value.trim().toUpperCase(),
          )),
      );
    tickets.forEach(
      ({ id }, i) =>
        ($("#ticket" + i).onclick = () => {
          modal(
            "Javob",
            "<form>" +
              input("reason", "Javob") +
              submit("Yuborish") +
              "</form>",
          );
          bind(async (d) => {
            await api("answer", { ...d, code: id, factor });
            dialog.close();
          });
        }),
    );
    rows.forEach(({ code, stage, anonymous }, i) => {
      let el = $("#view" + i);
      if (!el) return;
      el.onclick = async () => {
        try {
          if (!["office", "expert"].includes(account.staff)) {
            return manage(rows[i], factor);
          }
          if (stage) {
            let criteria =
              stage === "R"
                ? [
                    "Muammo dalillari",
                    "Dasturga moslik",
                    "Ish rejasi",
                    "Narx asosi",
                  ]
                : ["Natija", "Yechim", "Sinov", "Davomiylik", "Savol-javob"];
            modal(
              code,
              `<p>${esc(anonymous)}</p><form>${criteria.map((l, j) => select("level" + j, l, [0, 1, 2, 3, 4])).join("")}${input("reason", "Asos")}<label><input type="checkbox" required>Manfaatlar to‘qnashuvi yo‘q</label>${submit("Bahoni tasdiqlash")}</form>`,
            );
            bind(async (d) => {
              await api("score", {
                code,
                factor,
                stage,
                levels: criteria.map((_, j) => +d["level" + j]),
                checked: true,
                reason: d.reason,
              });
              dialog.close();
            });
          } else {
            let v = await api("inspect", { code, factor });
            modal(
              code,
              `<pre style="white-space:pre-wrap">${esc(JSON.stringify(v.data, null, 2))}</pre><form>${select("operation", "Amal", ["Ekspertga yuborish", "Rad etish"])}${input("experts", "Ekspert raqamlari (vergul orqali)", "", "text", "")}<label>Anonim nusxa yoki rad etish asosi<textarea name="reason" required></textarea></label><label><input type="checkbox" required>Shaxs, hujjatlar va maxfiylik tekshirildi</label>${submit("Tasdiqlash")}</form>`,
            );
            bind(async (d) => {
              await api(d.operation === "Rad etish" ? "rejectApp" : "assign", {
                factor,
                code,
                checked: true,
                anonymous: d.reason,
                reason: d.reason,
                experts: d.experts.split(",").map((x) => x.trim()),
              });
              dialog.close();
            });
          }
        } catch (e) {
          fail(e);
        }
      };
    });
  });
}
function manage(row, factor) {
  const { code, id, payments = [] } = row;
  let choices = {
    chair: {
      award: "Bayonnoma asosida grantni tasdiqlash",
      contract: "Imzolangan shartnomani qayd etish",
      publish: "Ochiq natijani e’lon qilish",
    },
    finance: { payment: "To‘lov qaydi", approve: "To‘lovni tasdiqlash" },
    coordinator: { review: "Hisobotni tasdiqlash" },
    appeals: { opinion: "Xulosa berish" },
  }[account.staff];
  let keys = Object.keys(choices);
  modal(
    code,
    `<p>${esc(row.title)}</p>${row.amount ? money(row.amount) + " so‘m" : ""}${payments.map((p) => `<div class="panel">${esc(p.bank)} · ${p.part}-qism · ${money(p.amount)} so‘m · ${esc(p.proof)} · ${p.paid ? "Tasdiqlandi" : "Kutilmoqda"}</div>`).join("")}<form>${select("operation", "Amal", Object.values(choices))}<div id="params"></div><label><input type="checkbox" required>Hujjatlar, roziliklar va xarajatlar tekshirildi</label>${submit("Tasdiqlash")}</form>`,
  );
  let choice = $("[name=operation]");
  (choice.onchange = () => {
    let k = keys[choice.selectedIndex];
    $("#params").innerHTML =
      ({
        award:
          input("total", "Hay’at soni", "", "number") +
          input("participants", "Qatnashganlar", "", "number"),
        publish: input("title", "Ochiq nom", row.title),
        payment:
          input("bank", "Bank operatsiyasi raqami") +
          select("part", "Qism", [1, 2]) +
          input("amount", "Summa", "", "number"),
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
  bind(async (d) => {
    for (let n of ["participants", "total", "amount", "part"])
      if (d[n]) d[n] = Number(d[n]);
    await api(keys[choice.selectedIndex], {
      ...d,
      factor,
      code,
      id,
      checked: true,
    });
    modal("Saqlandi", esc(code));
  });
}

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
    all(".stat,.card,#steps article,.docs > *,#faq details").forEach((el,i)=>{
      el.style.setProperty("--lag",(i%3)*65+"ms");
      observer.observe(el);
    });
  }
});
