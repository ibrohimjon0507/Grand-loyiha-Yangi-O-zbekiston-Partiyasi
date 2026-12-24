// One shared store for every visitor and device.
//  - DATABASE_URL / POSTGRES_URL: regular PostgreSQL (recommended for the open intake).
//  - BLOB_READ_WRITE_TOKEN: the same SQL runs in an embedded PostgreSQL (PGlite) and
//    each committed change is saved to a private Vercel Blob. Conditional writes
//    (ETag) stop two servers from overwriting each other.
//  - LOCAL_STORE: a local file, for development and tests.
import fs from "node:fs/promises";
import { digest } from "./auth.js";
import { schema, tables } from "./schema.js";
import { initialAdmin } from "./seed.js";

const env = process.env;
const url = () => env.DATABASE_URL || env.POSTGRES_URL;
export const connected = () =>
  !!(url() || env.BLOB_READ_WRITE_TOKEN || env.LOCAL_STORE);
class Conflict extends Error {}

const path = () => (env.VERCEL_ENV || "development") + "/grant.json";
const cleanTag = (t) => t?.replace(/^W\//, "");
const blobStore = {
  async read(etag) {
    const { get } = await import("@vercel/blob");
    const r = await get(path(), {
      access: "private",
      useCache: false,
      token: env.BLOB_READ_WRITE_TOKEN,
      ...(etag ? { ifNoneMatch: etag } : {}),
    });
    if (!r) return null;
    if (r.statusCode === 304) return { etag };
    return {
      etag: cleanTag(r.blob.etag),
      body: await new Response(r.stream).text(),
    };
  },
  async write(body, etag) {
    const { put } = await import("@vercel/blob");
    try {
      const r = await put(path(), body, {
        access: "private",
        contentType: "application/json",
        token: env.BLOB_READ_WRITE_TOKEN,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
      });
      return cleanTag(r.etag);
    } catch (e) {
      if (
        e.name === "BlobPreconditionFailedError" ||
        /precondition|already exists/i.test(e.message)
      )
        throw new Conflict(e.message);
      throw e;
    }
  },
};
const fileStore = {
  async read(etag) {
    const body = await fs.readFile(env.LOCAL_STORE, "utf8").catch(() => null);
    if (body === null) return null;
    const tag = digest(body);
    return tag === etag ? { etag } : { etag: tag, body };
  },
  async write(body, etag) {
    const old = await fs.readFile(env.LOCAL_STORE, "utf8").catch(() => null);
    if ((old === null ? null : digest(old)) !== (etag || null))
      throw new Conflict("changed");
    await fs.writeFile(env.LOCAL_STORE, body);
    return digest(body);
  },
};
const store = () => (env.BLOB_READ_WRITE_TOKEN ? blobStore : fileStore);

const seed = (q) =>
  q`insert into accounts(login,name,role,hash,must_change,created) select ${initialAdmin.login},'Administrator','admin',${initialAdmin.hash},true,0 where not exists(select 1 from accounts)`;
async function restore(q, body) {
  const saved = JSON.parse(body).tables;
  for (const t of tables)
    if (saved[t])
      await q.unsafe(
        `insert into ${t} select * from json_populate_recordset(null::${t},$1::text::json)`,
        [saved[t]],
      );
}
async function dump(q) {
  const out = {};
  for (const t of tables) {
    const [r] = await q.unsafe(
      `select coalesce(json_agg(x),'[]')::text as v from ${t} x`,
    );
    out[t] = r.v;
  }
  return JSON.stringify({ version: 1, tables: out });
}

// ---- embedded database
let pg,
  etag,
  current,
  checked = 0,
  loaded = false,
  chain = Promise.resolve();
function wrap(tx) {
  const q = async (s, ...v) => (await tx.sql(s, ...v)).rows;
  q.json = (v) => v;
  q.unsafe = async (s, v) => (await tx.query(s, v)).rows;
  return q;
}
async function sync() {
  const remote = await store().read(loaded ? etag : undefined);
  checked = Date.now();
  if (loaded && (remote ? remote.etag === etag : !etag)) return;
  loaded = false;
  await pg.transaction(async (tx) => {
    const q = wrap(tx);
    await q.unsafe("truncate " + tables.join(","));
    if (remote) await restore(q, remote.body);
    await seed(q);
    current = remote ? remote.body : await dump(q);
  });
  etag = remote?.etag;
  loaded = true;
}
async function embedded(fn, { write, fresh }) {
  const work = async () => {
    if (!pg) {
      const { PGlite } = await import("@electric-sql/pglite");
      const next = await PGlite.create();
      await next.exec(schema);
      pg = next;
    }
    for (let attempt = 0; ; attempt++) {
      if (!loaded || fresh || Date.now() - checked > 30000) await sync();
      let saved;
      try {
        const result = await pg.transaction(async (tx) => {
          const q = wrap(tx);
          const value = await fn(q);
          if (write) {
            const body = await dump(q);
            if (body !== current)
              saved = { etag: await store().write(body, etag), body };
          }
          return value;
        });
        if (saved) ({ etag, body: current } = saved);
        return result;
      } catch (e) {
        // After a conflict or a failed commit the memory copy may be stale.
        if (saved || e instanceof Conflict || !e.status) loaded = false;
        if (e instanceof Conflict && attempt < 5) {
          await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
          continue;
        }
        throw e;
      }
    }
  };
  const run = chain.then(work, work);
  chain = run.catch(() => {});
  return run;
}

// ---- external PostgreSQL
let sql, ready;
async function prepare() {
  const { default: postgres } = await import("postgres");
  sql ??= postgres(url(), {
    max: 3,
    prepare: false,
    idle_timeout: 15,
    onnotice() {},
  });
  await sql.begin(async (q) => {
    await q`select pg_advisory_xact_lock(20272028)`;
    await q.unsafe(schema);
    const [{ n }] = await q`select count(*) as n from accounts`;
    if (+n === 0 && env.BLOB_READ_WRITE_TOKEN) {
      // First start after moving from Blob to PostgreSQL: carry everything over.
      const old = await blobStore.read();
      if (old) await restore(q, old.body);
    }
    await seed(q);
  });
}
export async function database(fn, options = {}) {
  const o = { write: true, fresh: true, ...options };
  if (!url()) return embedded(fn, o);
  ready ??= prepare().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return sql.begin(fn);
}
