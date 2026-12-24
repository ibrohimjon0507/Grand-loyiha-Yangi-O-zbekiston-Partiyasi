// Interactive sections of the public page. All figures come from the contest rules.
import { grants, money, eligible } from "./rules.js";
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let config = { phone: "+998 90 001 20 07" };

// ---- how much money
function budget(openGrant) {
  const range = $("#need");
  const draw = () => {
    const n = +range.value,
      i = n <= 10 ? 0 : n <= 25 ? 1 : 2,
      first = Math.round(n * 1e6 * 0.6);
    range.style.setProperty("--at", ((n - 1) / 49) * 100 + "%");
    $("#need-sum").textContent = n + " mln söm";
    $("#need-grant").textContent = grants[i];
    $("#need-first").textContent = money(first) + " söm";
    $("#need-second").textContent = money(n * 1e6 - first) + " söm";
    $("#need-more").onclick = () => openGrant(i);
  };
  range.oninput = draw;
  draw();
}

// ---- can I take part
function checker(start) {
  const f = $("#check-form"),
    out = $("#check-result");
  f.onsubmit = (e) => {
    e.preventDefault();
    const end = config.end || "2027-09-20",
      size = +f.size.value,
      bad = [];
    if (!eligible(f.dob.value, end))
      bad.push(
        "Qabulning oxirgi kunida yoşingiz 18–30 oraliğida bölişi kerak.",
      );
    if (f.citizen.value !== "ha")
      bad.push("Tanlovda Özbekiston fuqarolari qatnaşadi.");
    if (f.other.value === "ha")
      bad.push("Har bir kişi faqat bitta loyihada qatnaşa oladi.");
    out.className = "verdict " + (bad.length ? "no" : "yes");
    out.innerHTML = bad.length
      ? `<h3>Hozirça şartlar töliq mos emas</h3><ul>${bad.map((b) => `<li>${b}</li>`).join("")}</ul>`
      : `<h3>Siz qatnaşa olasiz</h3><p>${size > 1 ? `${size} kişilik jamoada har bir aʼzo ham şu şartlarga mos bölişi va öz vazifasiga rozilik berişi kerak.` : "Yakka tartibda qatnaşasiz. Keyinroq 4 tagaça aʼzo qöşişingiz mumkin."}</p><button type="button" class="primary" id="check-go">Loyihani tayyorlaş</button>`;
    if (!config.end)
      out.innerHTML += `<p><small>Yoş dastlabki reja böyiça (20-sentabr 2027) hisoblandi. Aniq sana eʼlon qilingaç özgarişi mumkin.</small></p>`;
    if ($("#check-go")) $("#check-go").onclick = start;
  };
}

// ---- scoring criteria
const scoring = [
  {
    max: 40,
    note: "Keyingi bosqiçga ötiş uçun kamida 24 ball kerak. Uç ekspert bir-biridan mustaqil baholaydi.",
    rows: [
      ["Muammo dalillari", 10],
      ["Dasturga moslik", 10],
      ["Iş rejasi", 10],
      ["Narx asosi", 10],
    ],
  },
  {
    max: 60,
    note: "Ikki bosqiç jami kamida 70 ball bölişi kerak. Himoya 7 daqiqa taqdimot va 5 daqiqa savol-javobdan iborat.",
    rows: [
      ["Natija", 20],
      ["Yeçim", 15],
      ["Sinov", 10],
      ["Davomiylik", 10],
      ["Savol-javob", 5],
    ],
  },
];
let stage = 0;
function criteria(i = stage) {
  stage = i;
  all("[data-stage]").forEach((b, j) => {
    b.setAttribute("aria-selected", i === j);
    b.onclick = () => criteria(j);
  });
  const s = scoring[i];
  $("#bars").innerHTML =
    s.rows
      .map(
        ([l, n], j) =>
          `<div class="bar-row"><span>${l}</span><div class="track"><i style="--w:${n * 5}%;--lag:${j * 80}ms"></i></div><b>${n} ball</b></div>`,
      )
      .join("") + `<p>${s.note}</p>`;
}

// ---- preparation checklist, remembered in this browser
const todo = [
  ["Muammoga dalil topiş", "Statistika, sörov yoki maqola havolasi (https://)"],
  ["Yeçimni bir gapda yoziş", "Kim uçun, nima özgaradi va nimasi yangi"],
  ["Jamoa vazifalarini böliş", "Rahbar bilan jami 5 kişigaça"],
  ["Iş rejasini tuziş", "Har bir vazifa uçun muddat, masʼul va natija"],
  ["Smetani hisoblaş", "Har bir xarajatga narx dalili kerak"],
  ["Natija körsatkiçini belgilaş", "Boşlanğiç qiymat, maqsad va ölçaş usuli"],
  [
    "Xavf va muqobil rejani yoziş",
    "Biror narsa kutilganidek ketmasa, nima qilasiz",
  ],
];
function checklist() {
  let done = [];
  try {
    done = JSON.parse(localStorage.getItem("ready")) || [];
  } catch {}
  $("#todo").innerHTML = todo
    .map(
      ([t, d], i) =>
        `<li><label><input type="checkbox" ${done.includes(i) ? "checked" : ""}><span><b>${t}</b>${d}</span></label></li>`,
    )
    .join("");
  const draw = () => {
    done = all("#todo input").flatMap((el, i) => (el.checked ? [i] : []));
    try {
      localStorage.setItem("ready", JSON.stringify(done));
    } catch {}
    $("#ready").style.setProperty("--done", done.length / todo.length);
    $("#ready b").textContent = `${done.length}/${todo.length}`;
    $("#ready-text").textContent =
      done.length === todo.length
        ? "Hammasi tayyor. Endi ariza şaklini töldiring."
        : done.length
          ? `Yana ${todo.length - done.length} ta iş qoldi.`
          : "Bajarganlaringizni belgilang. Belgilar şu brauzerda saqlanadi.";
  };
  $("#todo").onchange = draw;
  draw();
}

// ---- countdown, shown only when official dates are set
let clock;
function countdown() {
  clearInterval(clock);
  const box = $("#countdown");
  const target = config.open ? config.endsAt : config.startsAt;
  const tick = () => {
    const left = target - Date.now();
    box.hidden = !(left > 0);
    if (box.hidden) return clearInterval(clock);
    const s = Math.floor(left / 1000);
    $("#left").innerHTML = [
      [Math.floor(s / 86400), "kun"],
      [Math.floor(s / 3600) % 24, "soat"],
      [Math.floor(s / 60) % 60, "daqiqa"],
      [s % 60, "soniya"],
    ]
      .map(([n, l]) => `<span><b>${String(n).padStart(2, "0")}</b>${l}</span>`)
      .join("");
  };
  $("#left-title").textContent = config.open
    ? "Qabul yakunlanişiga qoldi"
    : "Qabul boşlanişiga qoldi";
  if (target) {
    clock = setInterval(tick, 1000);
    tick();
  } else box.hidden = true;
}

// ---- contacts and social networks
const networks = [
  ["telegram", "Telegram"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["youtube", "YouTube"],
];
function contacts() {
  const phone = config.phone || "";
  all("[data-phone]").forEach((a) => {
    a.hidden = !phone;
    a.href = "tel:" + phone.replace(/[^+\d]/g, "");
    a.querySelector("b").textContent = phone;
  });
  all("[data-social]").forEach((box) => {
    box.innerHTML = networks
      .map(([k, l]) => {
        const url = config.socials?.[k];
        const inner = `<img src="/${k}.svg" alt="" width="20" height="20"><span>${l}${url ? "" : "<small>Tez orada</small>"}</span>`;
        return url
          ? `<a class="social ${k}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
          : `<span class="social off">${inner}</span>`;
      })
      .join("");
  });
}
function sharing() {
  const url = location.origin + "/",
    text = "Özimizning Özbekiston — 18–30 yoşdagi yoşlar uçun grantlar tanlovi";
  $("#share-tg").href =
    "https://t.me/share/url?url=" +
    encodeURIComponent(url) +
    "&text=" +
    encodeURIComponent(text);
  $("#share-copy").onclick = async (e) => {
    const b = e.currentTarget;
    try {
      await navigator.clipboard.writeText(url);
      b.textContent = "Nusxa olindi";
    } catch {
      b.textContent = url;
    }
    setTimeout(() => (b.textContent = "Havolani nusxalaş"), 2500);
  };
}

// ---- motion
function motion() {
  const line = $("#progress"),
    top = $("#top"),
    steps = $("#steps");
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    line.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    // Hidden at the very bottom, where it would cover the footer line.
    top.classList.toggle("on", scrollY > 900 && scrollY < max - 160);
    const r = steps.getBoundingClientRect();
    const p = (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.25);
    steps.style.setProperty("--walk", Math.max(0, Math.min(1, p)));
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) requestAnimationFrame(onScroll);
      queued = true;
    },
    { passive: true },
  );
  onScroll();
  top.onclick = () => scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  if (!("IntersectionObserver" in window)) return;
  const links = all("nav a");
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting)
          links.forEach((a) =>
            a.classList.toggle("here", a.hash === "#" + e.target.id),
          );
    },
    { rootMargin: "-35% 0px -60%" },
  );
  all("main section[id]").forEach((s) => spy.observe(s));
  const bars = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      criteria();
      bars.disconnect();
    },
    { threshold: 0.3 },
  );
  bars.observe($("#bars"));
}
export function setupHome({ openGrant, start }) {
  budget(openGrant);
  checker(start);
  criteria();
  checklist();
  sharing();
  contacts();
  $("#now").textContent = new Date().getFullYear();
  motion();
}
export function refreshHome(next) {
  config = { ...config, ...next };
  countdown();
  contacts();
}
