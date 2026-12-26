// Cloudflare R2 (S3-compatible) for what should not live in git:
//   committee-media (public): images, video, stills and data the artist kept, served from R2_PUBLIC_URL
//   committee-private: the critic's and artist's reading (PDFs, text, search index), fetched at run time
// Configured by environment: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL.
import fs from "node:fs";
import path from "node:path";
import { AwsClient } from "aws4fetch";

export const BUCKETS = { media: process.env.R2_MEDIA_BUCKET || "committee-media", private: process.env.R2_PRIVATE_BUCKET || "committee-private" };
export const r2Ready = () => !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY);
let client;
const aws = () => client ||= new AwsClient({ accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const endpoint = (bucket, key) => `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml", ".webm": "video/webm", ".ogv": "video/ogg", ".mp4": "video/mp4", ".csv": "text/csv", ".json": "application/json", ".txt": "text/plain", ".tsv": "text/tab-separated-values", ".xml": "application/xml", ".pdf": "application/pdf" };

export async function put(bucket, key, file) {
  const r = await aws().fetch(endpoint(bucket, key), { method: "PUT", body: fs.readFileSync(file), headers: { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" } });
  if (!r.ok) throw new Error(`R2 put ${bucket}/${key}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return key;
}
export async function get(bucket, key, file) {
  const r = await aws().fetch(endpoint(bucket, key));
  if (r.status === 404) return false;
  if (!r.ok) throw new Error(`R2 get ${bucket}/${key}: ${r.status}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return true;
}
export async function list(bucket, prefix = "") {
  const keys = []; let token = "";
  do {
    const u = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${bucket}?list-type=2&prefix=${encodeURIComponent(prefix)}${token ? "&continuation-token=" + encodeURIComponent(token) : ""}`;
    const r = await aws().fetch(u);
    if (!r.ok) throw new Error(`R2 list ${bucket}/${prefix}: ${r.status}`);
    const x = await r.text();
    for (const m of x.matchAll(/<Key>([^<]+)<\/Key>/g)) keys.push(m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'"));
    token = (x.match(/<NextContinuationToken>([^<]+)</) || [])[1] || "";
  } while (token);
  return keys;
}
export const publicUrl = key => `${(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "")}/${key}`;

// Upload a season's kept media to the public bucket, and point the work's pages and data at R2 instead of the repo.
export async function publishMedia(workDir, seasonId, log = console.log) {
  const dir = path.join(workDir, "media");
  if (!r2Ready() || !process.env.R2_PUBLIC_URL || !fs.existsSync(dir)) return 0;
  const files = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isFile());
  for (const f of files) await put(BUCKETS.media, `${seasonId}/media/${f}`, path.join(dir, f));
  const base = publicUrl(`${seasonId}/media/`);
  for (const f of fs.readdirSync(workDir).filter(f => /\.(html|js)$/.test(f))) {
    const p = path.join(workDir, f), s = fs.readFileSync(p, "utf8");
    // Bug fix (proof run 7): only pictures and video move to R2. Data files stay beside the page (same origin), because a
    // work that fetch()es its data from R2 is refused by the browser without CORS, and the work silently fell back to partial rows.
    const t = s.replace(/(["'(])(?:\.\/)?media\/([^"')\s]+\.(?:jpe?g|png|gif|webp|svg|webm|ogv|mp4))/gi, `$1${base}$2`);
    if (t !== s) fs.writeFileSync(p, t);
  }
  log(`  media: ${files.length} files on R2`);
  return files.length;
}

// node src/lib/r2.js put-private <local file> <key>   |   get-private <key> <local file>   |   check
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, a, b] = process.argv.slice(2);
  if (!r2Ready()) { console.error("Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY."); process.exit(1); }
  if (cmd === "put-private") console.log("uploaded", await put(BUCKETS.private, b, a));
  else if (cmd === "get-private") console.log(await get(BUCKETS.private, a, b) ? "downloaded" : "not found");
  else if (cmd === "pull-dir") { const keys = (await list(BUCKETS.private, a)).filter(k => !k.endsWith("/")); for (const k of keys) await get(BUCKETS.private, k, path.join(b, path.relative(a, k))); console.log(`downloaded ${keys.length} files from ${a}`); }
  else if (cmd === "pull-texts") { const keys = (await list(BUCKETS.private, a)).filter(k => /\.(pdf|txt|md)$/i.test(k) && !/\/private\//.test(k)); for (const k of keys) await get(BUCKETS.private, k, path.join(b, path.basename(k))); console.log(`downloaded ${keys.length} texts from ${a}`); }
  else if (cmd === "push-dir") { let n = 0; const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]); for (const f of walk(a)) { await put(BUCKETS.private, path.posix.join(b, path.relative(a, f).split(path.sep).join("/")), f); n++; } console.log(`uploaded ${n} files to ${b}`); }
  else if (cmd === "inventory") {
    const r = await aws().fetch(`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${BUCKETS.private}?list-type=2&prefix=${encodeURIComponent(a || "")}`);
    const x = await r.text(); let token, rows = [];
    let page = x;
    for (;;) {
      for (const m of page.matchAll(/<Contents>[\s\S]*?<Key>([^<]+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g)) rows.push([m[1], +m[2]]);
      token = (page.match(/<NextContinuationToken>([^<]+)</) || [])[1];
      if (!token) break;
      page = await (await aws().fetch(`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${BUCKETS.private}?list-type=2&prefix=${encodeURIComponent(a || "")}&continuation-token=${encodeURIComponent(token)}`)).text();
    }
    const dirs = rows.reduce((o, [k, n]) => { const d = k.includes("/") ? k.split("/").slice(0, -1).join("/") + "/" : "(top level)"; (o[d] ||= { files: 0, bytes: 0 }); o[d].files++; o[d].bytes += n; return o; }, {});
    console.log("FOLDERS:"); for (const [d, v] of Object.entries(dirs)) console.log(`  ${d}  ${v.files} files, ${(v.bytes / 1e6).toFixed(1)} MB`);
    console.log("FILES:"); for (const [k, n] of rows) console.log(`  ${(n / 1e6).toFixed(2).padStart(8)} MB  ${k}`);
  }
  else if (cmd === "cors") {
    // Let pages on any site read the public media (works that fetch() a data file). Read-only: GET and HEAD.
    const xml = `<?xml version="1.0" encoding="UTF-8"?><CORSConfiguration><CORSRule><AllowedOrigin>*</AllowedOrigin><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><MaxAgeSeconds>86400</MaxAgeSeconds></CORSRule></CORSConfiguration>`;
    const r = await aws().fetch(`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${BUCKETS.media}?cors`, { method: "PUT", body: xml, headers: { "Content-Type": "application/xml" } });
    console.log(r.ok ? `CORS set on ${BUCKETS.media}: GET and HEAD from any origin` : `CORS not set (${r.status}): ${(await r.text()).slice(0, 300)}`);
    if (!r.ok) process.exit(1);
  }
  else if (cmd === "check") { const k = `check/${Date.now()}.txt`, f = "/tmp/r2check.txt"; fs.writeFileSync(f, "ok"); await put(BUCKETS.private, k, f); await put(BUCKETS.media, k, f); console.log("R2 read & write ok on both buckets"); }
  else console.log("usage: put-private <file> <key> | get-private <key> <file> | check");
}
