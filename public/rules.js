export const grants = ["Mikrogrant", "Rivojlanish granti", "Yirik grant"];
export const regions = [
  "Qoraqalpog‘iston Respublikasi",
  "Andijon",
  "Buxoro",
  "Jizzax",
  "Qashqadaryo",
  "Navoiy",
  "Namangan",
  "Samarqand",
  "Surxondaryo",
  "Sirdaryo",
  "Toshkent viloyati",
  "Farg‘ona",
  "Xorazm",
  "Toshkent shahri",
];
export const fields = {
  title: "Loyiha nomi",
  district: "Tuman yoki shahar",
  reason: "Grant turini tanlash sababi",
  problem: "Muammo",
  scale: "Muammo ko‘lami",
  source: "Dalil manbasi (https://)",
  gap: "Mavjud usul kamchiligi",
  purpose: "Dasturdagi maqsad",
  impact: "Loyiha hissasi",
  solution: "Yechim",
  users: "Foydalanuvchilar",
  novelty: "Yangilik",
  site: "Sinov joyi",
  risk: "Xavf",
  backup: "Muqobil reja",
  future: "Grantdan keyingi reja",
};
export const money = (n) => Number(n).toLocaleString("ru-RU");
export function estimate(d) {
  let grant = 0,
    total = 0;
  for (let row of d.costs) {
    let n = Math.round((+row.price * Math.round(+row.qty * 1000)) / 1000);
    total += n;
    if (row.funding === "Grant") grant += n;
  }
  return {
    grant,
    total,
    over: grant - [10, 25, 50][grants.indexOf(d.grant)] * 1e6,
  };
}
export function eligible(dob, end) {
  let age =
    +end.slice(0, 4) - +dob.slice(0, 4) - (end.slice(5) < dob.slice(5) ? 1 : 0);
  return (
    age >= 18 &&
    age <= 30 &&
    /^\d{4}-\d\d-\d\d$/.test(dob) &&
    Number.isFinite(Date.parse(dob)) &&
    new Date(dob).toISOString().startsWith(dob)
  );
}
export const task = {
  task: "Vazifa",
  start: "Boshlanish",
  end: "Tugash",
  owner: "Mas’ul",
  result: "Natija",
  criterion: "Qabul mezoni",
};
export const cost = {
  item: "Xarajat",
  category: "Toifa",
  unit: "Birlik",
  qty: "Miqdor",
  price: "Birlik narxi (so‘m)",
  proof: "Narx dalili",
  need: "Zarurat",
};
export const kpi = {
  metric: "Ko‘rsatkich",
  unit: "O‘lchov birligi",
  initial: "Boshlang‘ich qiymat",
  target: "Maqsad",
  method: "O‘lchash usuli",
  reference: "Manba",
  date: "O‘lchov sanasi",
  responsible: "Mas’ul",
};
const filled = (d, k) =>
  Object.keys(k).every((n) => typeof d[n] === "string" && d[n].trim());
export function validate(d, end) {
  if (
    !filled(d, { name: 1, surname: 1, contribution: 1 }) ||
    !d.citizen ||
    !d.dob ||
    !eligible(d.dob, end)
  )
    return "Profilni tekshiring. Yosh 18–30 oralig‘ida bo‘lishi kerak.";
  if (
    !Array.isArray(d.members) ||
    d.members.length > 4 ||
    d.members.some((m) => !m.role?.trim() || !/^\+998\d{9}$/.test(m.phone)) ||
    new Set(d.members.map((m) => m.phone)).size !== d.members.length
  )
    return "Jamoa a’zolarini tekshiring.";
  if (
    !grants.includes(d.grant) ||
    !regions.includes(d.region) ||
    !filled(d, fields) ||
    d.title.trim().length < 10 ||
    d.title.length > 180 ||
    /\d{7}|@/.test(d.title) ||
    !/^https:\/\/[^\s.]+\.\S+/.test(d.source)
  )
    return "Pasport maydonlarini, loyiha nomini (10–180 belgi) va dalil havolasini tekshiring.";
  if (d.grant === grants[2] && !d.expansion?.trim())
    return "Kengaytirish rejasini kiriting.";
  if (
    !d.tasks.length ||
    d.tasks.some(
      (t) =>
        !filled(t, task) ||
        t.end < t.start ||
        t.end > String(+end.slice(0, 4) + 1) + "-05-31" ||
        t.start < end,
    ) ||
    !filled(d, kpi)
  )
    return "Ish rejasi, sanalar va ko‘rsatkichlarni tekshiring.";
  if (
    !d.costs.length ||
    d.costs.some(
      (c) =>
        !filled(c, cost) ||
        !d.tasks.some((t) => t.task === c.link) ||
        !["Grant", "Hamkor", "Shaxsiy"].includes(c.funding) ||
        !(
          /^\d+(\.\d{1,3})?$/.test(c.qty) &&
          +c.qty > 0 &&
          Number.isSafeInteger(+c.price) &&
          +c.price > 0 &&
          +c.qty * c.price >= 0.5 &&
          +c.price * +c.qty < 9e12
        ),
    )
  )
    return "Smetadagi qiymatlar, vazifa va narx dalilini tekshiring.";
  let { grant, over } = estimate(d);
  if (!grant || over > 0)
    return over > 0
      ? "Limitdan " + money(over) + " so‘m ortiq."
      : "Grant summasi musbat bo‘lishi kerak.";
  if (!d.confirmed) return "Yakuniy tasdiq kerak.";
  return "";
}
