// One-off check of the real Blob store, in its own folder.
process.env.VERCEL_ENV = "selftest";
const { database } = await import("../lib/db.js");
const { put, del, get } = await import("@vercel/blob");
const o = { access: "private", token: process.env.BLOB_READ_WRITE_TOKEN };
await del("selftest/grant.json", { token: o.token }).catch(() => {});
await database((q) => q`insert into settings values('a','1')`);
console.log("CHECK create ok");
await database((q) => q`insert into settings values('b','2')`);
console.log("CHECK update ok");
let raced = false;
await database(async (q) => {
  await q`insert into settings values('c','3')`;
  if (!raced) {
    raced = true;
    const r = await get("selftest/grant.json", { ...o, useCache: false });
    const v = JSON.parse(await new Response(r.stream).text());
    v.tables.settings = JSON.stringify([...JSON.parse(v.tables.settings), { key: "other", value: 1 }]);
    await put("selftest/grant.json", JSON.stringify(v), { ...o, allowOverwrite: true });
  }
});
const keys = await database((q) => q`select key from settings order by key`, { write: false });
console.log("CHECK conflict", keys.map((k) => k.key).join(","));
await del("selftest/grant.json", { token: o.token });
process.exit(keys.length === 4 ? 0 : 1);
