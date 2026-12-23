import { tranches } from "./scoring.js";
export async function workflow({
  q,
  role,
  user,
  action,
  a,
  year,
  now,
  requireThat: check,
  notify,
  text,
  b,
  key,
}) {
  const code = a.code;
  const [award] = await q`select * from awards where code=${code}`;
  const update = async (status) => {
    await q`update applications set status=${status} where code=${code}`;
    await notify(a.phone, status);
  };
  if (role === "appeals" && action === "opinion") {
    check(text(b.reason));
    const [objection] =
      await q`select * from appeals where id=${b.id} and code=${code} and decision is null for update`;
    check(objection);
    check(
      !(
        await q`select 1 from assignments where code=${code} and expert=${user}`
      ).length,
    );
    await q`insert into opinions values(${b.id},${user},${b.reason})`;
    let votes = await q`select decision from opinions where appeal=${b.id}`;
    if (votes.length === 3) {
      let decision = votes.map((x) => x.decision).join(" / ");
      await q`update appeals set decision=${decision} where id=${b.id}`;
      await notify(a.phone, "Apellyatsiya xulosalari · " + decision);
    }
    return;
  }
  if (role === "chair" && action === "award") {
    check(
      !award &&
        a.final != null &&
        +a.regional >= 24 &&
        +a.regional + +a.final >= 70 &&
        text(b.reason) &&
        b.checked,
      "Bayonnoma, ball va tasdiqlarni tekshiring",
    );
    check(
      Number.isInteger(b.participants) &&
        Number.isInteger(b.total) &&
        b.total >= 3 &&
        b.participants <= b.total &&
        b.participants * 3 >= b.total * 2,
      "Kvorum yetarli emas",
    );
    await q`select pg_advisory_xact_lock(${year}::bigint)`;
    check(
      !(
        await q`select 1 from appeals join applications using(code) where year=${year} and decision is null`
      ).length,
      "Ochiq apellyatsiya bor",
    );
    let [balance] =
      await q`select count(*) as n,coalesce(sum(amount),0) as used from awards where year=${year}`;
    check(
      +balance.n < 40 && +balance.used + +a.amount <= 1e9,
      "Fond yoki g‘oliblar chegarasi",
    );
    check(
      !(
        await q`select 1 from applications x where x.year=${year} and x.regional+x.final>${+a.regional + +a.final} and not exists(select 1 from awards w where w.code=x.code)`
      ).length,
      "Yuqori o‘rindagi loyiha bo‘yicha qaror kerak",
    );
    await q`insert into awards(code,year,amount,protocol) values(${code},${year},${a.amount},${b.reason})`;
    await update("Grant tasdiqlandi");
    return;
  }
  check(award, "Avval grantni tasdiqlang");
  if (role === "chair" && action === "contract") {
    check(text(b.reason) && !award.contract && b.checked);
    await q`update awards set contract=${b.reason} where code=${code}`;
    await update("Shartnoma qayd etildi");
    return;
  }
  if (role === "chair" && action === "publish") {
    check(
      b.checked &&
        text(b.title) &&
        b.title.length <= 180 &&
        !/\d{7}|@/.test(b.title),
    );
    await q`insert into publications values(${year},${code},${b.title},${a.data.region},${a.data.grant},${Math.round((+a.regional + +a.final) * 100) / 100},${award.amount})`;
    await notify(a.phone, "Natija e’lon qilindi");
    return;
  }
  check(award.contract, "Shartnoma hali qayd etilmagan");
  if (role === "coordinator" && action === "review") {
    check(text(b.reason) && b.checked);
    let [report] =
      await q`update reports set review=${b.reason} where id=${b.id} and code=${code} and review is null returning kind`;
    check(report);
    await notify(a.phone, report.kind + " hisobot tasdiqlandi");
    return;
  }
  if (role === "finance" && action === "payment") {
    check(
      text(b.bank) &&
        text(b.reason) &&
        [1, 2].includes(b.part) &&
        Number.isSafeInteger(b.amount) &&
        b.amount > 0,
    );
    let [spent] =
      await q`select coalesce(sum(amount),0) as n from payments where code=${code} and part=${b.part}`;
    let limits = tranches(+award.amount);
    check(+spent.n + b.amount <= limits[b.part - 1], "To‘lov limiti oshdi");
    if (b.part === 2) {
      let [first] =
        await q`select coalesce(sum(amount),0) as n from payments where code=${code} and part=1 and approved_by is not null`;
      check(
        +first.n === limits[0] &&
          (
            await q`select 1 from reports where code=${code} and kind='Oraliq' and review is not null`
          ).length &&
          b.checked,
        "Birinchi qism, oraliq hisobot va xarajatlar tasdig‘i kerak",
      );
    }
    await q`insert into payments values(${b.bank},${code},${b.part},${b.amount},${user},null,${b.reason})`;
    return;
  }
  if (role === "finance" && action === "approve") {
    let [p] =
      await q`update payments set approved_by=${user} where bank_id=${b.bank} and creator<>${user} and code=${code} and approved_by is null returning amount`;
    check(p, "Boshqa moliya xodimi tasdiqlashi kerak");
    await notify(a.phone, "To‘lov tasdiqlandi · " + p.amount + " so‘m");
    return;
  }
  check(false);
}
