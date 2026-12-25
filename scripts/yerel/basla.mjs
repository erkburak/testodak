// Tamamen yerel çalışma ortamı: geçici PostgreSQL + Supabase Auth/Storage taklidi + (isteğe bağlı) sahte AI ucu + next.
// Uzak veritabanına dokunmaz. Kullanım: node scripts/yerel/basla.mjs [--sadece-altyapi] [--uretim]
import { execFileSync, spawn } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path"; import postgres from "postgres";
const PG = 55432, API = 54321, APP = 3000, SECRET = "yerel-test";
const bin = process.env.PG_BIN ?? "C:/Program Files/PostgreSQL/17/bin", exe = process.platform === "win32" ? ".exe" : "";
const data = process.env.YEREL_PG ?? path.join(os.tmpdir(), "testodak-yerel-pg");
const fresh = !fs.existsSync(path.join(data, "PG_VERSION"));
if (fresh) execFileSync(`${bin}/initdb${exe}`, ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"], { stdio: "ignore" });
console.log("PostgreSQL klasörü:", data);
const alive = async () => { const s = postgres(`postgres://postgres@127.0.0.1:${PG}/postgres`, { max: 1, connect_timeout: 2, onnotice() {} }); try { await s`select 1`; return true; } catch { return false; } finally { await s.end({ timeout: 1 }); } };
if (!(await alive())) { spawn(`${bin}/postgres${exe}`, ["-D", data, "-p", String(PG), "-h", "127.0.0.1"], { stdio: "ignore", detached: true, windowsHide: true }).unref(); for (let i = 0; i < 40 && !(await alive()); i++) await new Promise((r) => setTimeout(r, 300)); }
const url = `postgres://postgres@127.0.0.1:${PG}/postgres`;
const sql = postgres(url, { max: 5, onnotice() {} });
if (!(await sql`select 1 from pg_namespace where nspname = 'auth'`).length) await sql.unsafe(fs.readFileSync("scripts/yerel/taklit.sql", "utf8"));
execFileSync(process.execPath, ["scripts/migrate.mjs"], { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });

const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const sign = (p) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(p)}`; return `${h}.${crypto.createHmac("sha256", SECRET).update(h).digest("base64url")}`; };
const verify = (t) => { const [h, p, s] = (t ?? "").split("."); if (!s || crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null; const c = JSON.parse(Buffer.from(p, "base64url")); return c.exp > Date.now() / 1000 ? c : null; };
const pub = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at, user_metadata: u.raw_user_meta_data, app_metadata: { provider: "email" }, identities: [{ id: u.id }], created_at: u.created_at });
const session = async (u) => { const r = crypto.randomUUID(); await sql`insert into auth.tokens values (${r}, ${u.id}, 'refresh')`; const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: sign({ sub: u.id, role: "authenticated", email: u.email, exp, aud: "authenticated" }), refresh_token: r, expires_in: 3600, expires_at: exp, token_type: "bearer", user: pub(u) }; };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), chunks = []; for await (const c of req) chunks.push(c); const raw = Buffer.concat(chunks);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "x-supabase-api-version", "x-supabase-api-version": "2024-01-01" };
  const send = (s, b, h = {}) => { res.writeHead(s, { ...cors, "content-type": "application/json", ...h }); res.end(Buffer.isBuffer(b) ? b : JSON.stringify(b)); };
  const json = () => { try { return JSON.parse(raw.toString() || "{}"); } catch { return {}; } };
  const p = decodeURIComponent(u.pathname), who = verify((req.headers.authorization ?? "").replace("Bearer ", ""));
  try {
    if (req.method === "OPTIONS") return send(200, {});
    if (p === "/auth/v1/settings") return send(200, { external: { google: true, email: true } });
    if (p === "/auth/v1/signup") { const b = json(); if ((await sql`select 1 from auth.users where email = ${b.email}`).length) return send(422, { code: "user_already_exists", msg: "User already registered" });
      const [n] = await sql`insert into auth.users (email, encrypted_password, raw_user_meta_data) values (${b.email}, crypt(${b.password}, gen_salt('bf', 4)), ${sql.json(b.data ?? {})}) returning *`; const t = crypto.randomUUID(); await sql`insert into auth.tokens values (${t}, ${n.id}, 'email')`;
      fs.appendFileSync("test-output/eposta.log", `${b.email} http://localhost:${APP}/auth/onay?token_hash=${t}&type=email\n`); return send(200, pub(n)); }
    if (p === "/auth/v1/recover") { const [n] = await sql`select * from auth.users where email = ${json().email}`; if (n) { const t = crypto.randomUUID(); await sql`insert into auth.tokens values (${t}, ${n.id}, 'recovery')`; const d = u.searchParams.get("redirect_to"); fs.appendFileSync("test-output/eposta.log", `${n.email} ${d && !json().code_challenge ? `http://${req.headers.host}/auth/v1/verify?token=${t}&type=recovery&redirect_to=${encodeURIComponent(d)}` : `http://localhost:${APP}/auth/onay?token_hash=${t}&type=recovery`}\n`); } return send(200, {}); }
    if (p === "/auth/v1/verify" && req.method === "GET") { const d = u.searchParams.get("redirect_to"), [t] = await sql`delete from auth.tokens where token = ${u.searchParams.get("token")} and kind = 'recovery' returning *`; if (!t) { res.writeHead(303, { location: d + "#error=access_denied&error_code=otp_expired" }); return res.end(); } const [n] = await sql`update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = ${t.user_id} returning *`, s = await session(n); res.writeHead(303, { location: `${d}#${new URLSearchParams({ access_token: s.access_token, refresh_token: s.refresh_token, expires_in: "3600", token_type: "bearer", type: "recovery" })}` }); return res.end(); }
    if (p === "/auth/v1/verify") { const b = json(); const [t] = await sql`delete from auth.tokens where token = ${b.token_hash} and kind <> 'refresh' returning *`; if (!t) return send(403, { code: "otp_expired", msg: "expired" }); const [n] = await sql`update auth.users set email_confirmed_at = now() where id = ${t.user_id} returning *`; return send(200, await session(n)); }
    if (p === "/auth/v1/token") { const b = json(); if (u.searchParams.get("grant_type") === "refresh_token") { const [t] = await sql`select u.* from auth.tokens t join auth.users u on u.id = t.user_id where token = ${b.refresh_token} and kind = 'refresh'`; return t ? send(200, await session(t)) : send(400, { code: "refresh_token_not_found", msg: "x" }); }
      const [n] = await sql`select * from auth.users where email = ${b.email} and encrypted_password = crypt(${b.password}, encrypted_password)`; if (!n) return send(400, { code: "invalid_credentials", msg: "Invalid login credentials" }); if (!n.email_confirmed_at) return send(400, { code: "email_not_confirmed", msg: "Email not confirmed" }); return send(200, await session(n)); }
    if (p === "/auth/v1/user") { if (!who) return send(401, { code: "bad_jwt", msg: "bad" }); if (req.method === "PUT") { const b = json(); if (b.password) await sql`update auth.users set encrypted_password = crypt(${b.password}, gen_salt('bf', 4)) where id = ${who.sub}`; } const [n] = await sql`select * from auth.users where id = ${who.sub}`; return n ? send(200, pub(n)) : send(401, {}); }
    if (p === "/auth/v1/logout") return send(204, {});
    const st = p.match(/^\/storage\/v1\/object\/(?:(sign|authenticated)\/)?([^/]+)(?:\/(.+))?$/);
    if (st) { const [, mode, bucket, name] = st;
      if (mode === "sign" && req.method === "GET") { const c = verify(u.searchParams.get("token")); if (c?.url !== name) return send(400, { message: "InvalidJWT" }); const [o] = await sql`select data, mime from storage.objects where bucket_id = ${bucket} and name = ${name}`; return o ? send(200, o.data, { "content-type": o.mime }) : send(404, {}); }
      if (!who) return send(400, { statusCode: "403", message: "Unauthorized" });
      const as = (fn) => sql.begin(async (tx) => { await tx`select set_config('request.jwt.claims', ${JSON.stringify(who)}, true), set_config('role', 'authenticated', true)`; return fn(tx); });
      if (mode === "sign") { const one = (x) => `/object/sign/${bucket}/${encodeURI(x)}?token=${sign({ url: x, exp: Math.floor(Date.now() / 1000) + 3600 })}`; if (name) return send(200, { signedURL: one(name) }); const { paths } = json(); const ok = new Set((await as((tx) => tx`select name from storage.objects where bucket_id = ${bucket} and name in ${tx(paths)}`)).map((r) => r.name)); return send(200, paths.map((x) => ok.has(x) ? { path: x, signedURL: one(x), error: null } : { path: x, signedURL: null, error: "yok" })); }
      if (req.method === "DELETE") { const { prefixes } = json(); await as((tx) => tx`delete from storage.objects where bucket_id = ${bucket} and name in ${tx(prefixes)}`); return send(200, []); }
      if (req.method === "GET") { const [o] = await as((tx) => tx`select data, mime from storage.objects where bucket_id = ${bucket} and name = ${name}`); return o ? send(200, o.data, { "content-type": o.mime }) : send(400, { statusCode: "404", message: "Object not found" }); }
      let body = raw, mime = req.headers["content-type"]; if (mime?.startsWith("multipart/")) { const f = await new Response(raw, { headers: { "content-type": mime } }).formData(); for (const v of f.values()) if (typeof v !== "string") { body = Buffer.from(await v.arrayBuffer()); mime = v.type; } }
      try { await as((tx) => tx`insert into storage.objects (bucket_id, name, data, mime) values (${bucket}, ${name}, ${body}, ${mime}) on conflict (bucket_id, name) do update set data = excluded.data, mime = excluded.mime`); } catch (e) { return send(400, { statusCode: "403", message: e.message }); } return send(200, { Key: `${bucket}/${name}`, Id: "1" }); }
    if (p.startsWith("/ai/")) return send(200, (await import("./sahte-ai.mjs")).answer(p, json()));
    send(404, { message: "yok: " + p });
  } catch (e) { console.error(p, e); send(500, { message: String(e) }); }
}).listen(API, "127.0.0.1", () => console.log(`Yerel Supabase taklidi: http://127.0.0.1:${API}`));
fs.mkdirSync("test-output", { recursive: true });
if (!process.argv.includes("--sadece-altyapi")) {
  const env = { ...process.env, DATABASE_URL: url, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${API}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "yerel", NEXT_PUBLIC_SITE_URL: `http://localhost:${APP}`, APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"), CRON_SECRET: "yerel", TESTODAK_AI_TEST_URL: `http://127.0.0.1:${API}/ai`, NEXT_DIST: ".next-yerel" };
  const c = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.argv.includes("--uretim") ? "start" : "dev", "-p", String(APP)], { env, stdio: "inherit" }); c.on("exit", (k) => process.exit(k ?? 0)); process.on("SIGTERM", () => c.kill());
}
