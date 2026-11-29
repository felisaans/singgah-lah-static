#!/usr/bin/env node
/* Singgah Lah: bangun situs statis (GitHub Pages) dari proyek Laravel.
   Pakai:  node tools/build-static.mjs [--src <folder-laravel>] [--out <folder-keluaran>]
   --src  folder yang berisi resources/views dan public (default: ./laravel)
   --out  folder keluaran (default: folder induk tools/, yaitu root repo)
   Tanpa dependensi. Berhenti dengan kode non-nol (dan pesan berkas:baris) bila menemukan Blade yang tidak dikenal. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('--out', path.join(HERE, '..')));
const SRC = path.resolve(arg('--src', path.join(OUT, 'laravel')));
const VIEWS = path.join(SRC, 'resources/views');
const PUB = path.join(SRC, 'public');
const warnings = [];
const generated = [];
const copied = [];

function die(file, text, idx, msg) {
  const line = text == null ? '?' : text.slice(0, idx).split('\n').length;
  console.error(`GAGAL ${path.relative(SRC, file)}:${line}: ${msg}`);
  process.exit(1);
}
for (const d of [VIEWS, PUB]) if (!fs.existsSync(d)) { console.error('GAGAL: tidak ada ' + d + ' (pakai --src).'); process.exit(1); }

/* ---------- pemetaan halaman ---------- */
const ETAPES = ['medan', 'lawang', 'karo', 'toba', 'nias'];
const PAGES = [
  ['index.blade.php', 'index.html'], ['kredit.blade.php', 'kredit.html'], ['akun.blade.php', 'akun.html'], ['admin.blade.php', 'admin.html'],
  ...ETAPES.map(s => [`etape/${s}.blade.php`, `${s}.html`]),
  ['errors/404.blade.php', '404.html'], ['errors/403.blade.php', 'galat-403.tmp'],
];
/* galat.html dibuat dari errors/404 (ui.js memilih kode lewat ?kode=); 403/419/429 dipakai lewat galat.html?kode= */
const SL_BOOT = {
  user: null, mine: null, photos: true,
  routes: { home: 'index.html', akun: 'akun.html', admin: 'admin.html', kredit: 'kredit.html', galat403: 'galat.html?kode=403',
    etape: Object.fromEntries(ETAPES.map(s => [s, `${s}.html`])) },
};

/* ---------- penerjemah Blade (hanya yang dipakai proyek ini) ---------- */
function pullVerbatim(text) {
  const store = [];
  const out = text.replace(/@verbatim\r?\n?([\s\S]*?)@endverbatim/g, (_, body) => { store.push(body); return `\u0000V${store.length - 1}\u0000`; });
  return { out, store };
}
function parseArgs(file, text, s, idx) {
  /* argumen string literal kutip tunggal: ('a') atau ('a', 'b') */
  const m = /^\(\s*'((?:[^'\\]|\\.)*)'\s*(?:,\s*'((?:[^'\\]|\\.)*)'\s*)?\)$/.exec(s.trim());
  if (!m) die(file, text, idx, 'argumen direktif tidak dikenal: ' + s);
  return [m[1].replace(/\\'/g, "'"), m[2] == null ? null : m[2].replace(/\\'/g, "'")];
}
function parseView(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const { out: text, store } = pullVerbatim(raw);
  const res = { extends: null, sections: {}, pushes: {}, store };
  let rest = text;
  /* komentar Blade */
  rest = rest.replace(/\{\{--[\s\S]*?--\}\}/g, '');
  const ext = /^\s*@extends\('([^']+)'\)\s*/.exec(rest);
  if (ext) { res.extends = ext[1]; rest = rest.slice(ext[0].length); }
  /* @section inline / blok, @push */
  const re = /@(section|push)(\([^)]*\))(?:[ \t]*\r?\n)?|@(endsection|endpush)\b/g;
  let m, open = null, last = 0, body = '';
  const orig = rest;
  const outside = [];
  while ((m = re.exec(orig))) {
    if (!open) outside.push(orig.slice(last, m.index));
    if (m[1]) {
      const [a, b] = parseArgs(file, raw, m[2], m.index);
      if (open) die(file, orig, m.index, 'section/push bersarang tidak didukung');
      if (m[1] === 'section' && b != null) { res.sections[a] = b; last = re.lastIndex; continue; } /* inline */
      open = { kind: m[1], name: a, start: re.lastIndex };
    } else {
      if (!open) die(file, orig, m.index, m[3] + ' tanpa pembuka');
      const content = orig.slice(open.start, m.index);
      if (open.kind === 'section') res.sections[open.name] = (res.sections[open.name] || '') + content;
      else res.pushes[open.name] = (res.pushes[open.name] || '') + content;
      open = null;
    }
    last = re.lastIndex;
  }
  if (open) die(file, orig, orig.length, `@${open.kind}('${open.name}') tidak ditutup`);
  outside.push(orig.slice(last));
  const stray = outside.join('').trim();
  if (stray && !res.extends) die(file, orig, 0, 'konten di luar @section pada tampilan tanpa @extends');
  if (res.extends && stray) die(file, orig, orig.indexOf(stray), 'konten di luar @section pada tampilan turunan: ' + stray.slice(0, 60));
  return res;
}
function restoreVerbatim(s, store) { return s.replace(/\u0000V(\d+)\u0000/g, (_, i) => store[+i]); }

function expressions(file, text, s) {
  /* {{ ... }} yang dikenal */
  return s.replace(/\{\{\s*([\s\S]*?)\s*\}\}/g, (all, expr, off) => {
    if (/^route\('home',\s*\[\],\s*false\)$/.test(expr)) return 'index.html';
    let m = /^asset\('([^']+)'\)$/.exec(expr); if (m) return m[1];
    if (/^csrf_token\(\)$/.test(expr)) return '__CSRF__';
    return die(file, text, text.indexOf(all), 'ekspresi {{ }} tidak dikenal: ' + all);
  });
}

function render(viewName, ctx = {}) {
  const file = path.join(VIEWS, viewName.replace(/\./g, '/') + '.blade.php');
  const v = parseView(file);
  if (!v.extends) return { v, file, html: null };
  const lay = path.join(VIEWS, v.extends.replace(/\./g, '/') + '.blade.php');
  const raw = fs.readFileSync(lay, 'utf8');
  const { out: ltext, store: lstore } = pullVerbatim(raw);
  let html = ltext;
  /* @yield('x') */
  html = html.replace(/@yield\('([^']+)'\)/g, (_, n) => (v.sections[n] != null ? restoreVerbatim(v.sections[n], v.store).trim() === '' ? '' : restoreVerbatim(v.sections[n], v.store) : ''));
  /* @stack('x') */
  html = html.replace(/@stack\('([^']+)'\)/g, (_, n) => (v.pushes[n] != null ? restoreVerbatim(v.pushes[n], v.store) : ''));
  /* SL_BOOT */
  html = html.replace(/window\.SL_BOOT = @json\(\\App\\Support\\SlBoot::build\(\$etape \?\? null\)\);/, () => 'window.SL_BOOT = ' + JSON.stringify(SL_BOOT) + ';');
  /* meta csrf dibuang seluruhnya */
  html = html.replace(/<meta name="csrf-token" content="\{\{ csrf_token\(\) \}\}">\r?\n?/, '');
  html = expressions(lay, raw, html);
  html = restoreVerbatim(html, lstore);
  return { v, file, html };
}

/* sisa direktif Blade setelah semua penggantian: harus nol */
function assertClean(file, html) {
  const noStyle = html;
  const checks = [[/\{\{/, '{{'], [/\{!!/, '{!!'], [/@(extends|section|endsection|yield|push|endpush|stack|verbatim|endverbatim|json|if|endif|else|foreach|auth|include)\b/, 'direktif Blade'], [/csrf/i, 'csrf'], [/__CSRF__/, 'csrf']];
  for (const [re, name] of checks) { const m = re.exec(noStyle); if (m) die(file, noStyle, m.index, 'sisa ' + name + ' di keluaran: ' + noStyle.slice(m.index, m.index + 50)); }
}

/* ---------- jalur absolut -> relatif ---------- */
function relPaths(s) { return s.replace(/(["'(=\s])\/img\//g, '$1img/'); }


/* 404.html dapat disajikan dari kedalaman URL mana pun. Skrip kecil ini memasang <base> ke akar situs:
   di GitHub Pages proyek (user.github.io/<repo>/...) akarnya /<repo>/, selain itu /. Tautan #anchor ikut dibuat aman. */
const BASE_SNIPPET = '<script>(function(){var p=location.pathname.split("/"),b="/";if(/\\.github\\.io$/.test(location.hostname)&&p[1])b="/"+p[1]+"/";document.write(\'<base href="\'+b+\'">\');document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest(\'a[href^="#"]\');if(!a)return;var t=document.getElementById(a.getAttribute("href").slice(1));if(t){e.preventDefault();t.scrollIntoView();if(t.tabIndex<0)t.tabIndex=-1;t.focus({preventScroll:true});}});})()</script>';

/* ---------- tulis ---------- */
const write = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };

for (const [src, dst] of PAGES) {
  const r = render(src.replace(/\.blade\.php$/, '').replace(/\//g, '.'));
  if (r.html == null) die(r.file, null, 0, 'tampilan tanpa @extends');
  let html = relPaths(r.html);
  if (dst === 'galat-403.tmp') continue; /* 403/419/429 ditangani ui.js lewat galat.html?kode= */
  assertClean(r.file, html);
  if (dst === '404.html') {
    /* 404.html bisa disajikan dari kedalaman URL mana pun: semua tautan relatif dibuat aman lewat <base> yang dihitung dari lokasi halaman */
    html = html.replace(/(<meta name="viewport"[^>]*>\r?\n?)/, (m) => m + BASE_SNIPPET); if (!html.includes(BASE_SNIPPET)) die(r.file, null, 0, 'meta viewport tidak ditemukan untuk 404.html');
    write('galat.html', html.replace(BASE_SNIPPET, '')); generated.push('galat.html');
  }
  write(dst, html); generated.push(dst);
}

/* ---------- salin public/ ---------- */
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)).map(x => path.join(e.name, x)) : [e.name]); }
const SKIP = new Set(['index.php', '.htaccess', 'api.js']);
for (const rel of walk(PUB)) {
  const top = rel.split(path.sep)[0];
  if (top === 'uploads' || top === 'storage' || SKIP.has(rel) || rel.startsWith('.')) continue;
  const f = path.join(PUB, rel);
  if (rel.endsWith('.js') || rel.endsWith('.css')) {
    let t = fs.readFileSync(f, 'utf8');
    const u = rel.split(path.sep).join('/');
    if (u === 'js/ui.js') t = patchUi(f, t);
    t = relPaths(t);
    write(u, t);
  } else { fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true }); fs.copyFileSync(f, path.join(OUT, rel)); }
  copied.push(rel);
}
/* api.js statis menggantikan klien fetch milik Laravel */
fs.copyFileSync(path.join(HERE, 'static-api.js'), path.join(OUT, 'js/api.js')); copied.push('js/api.js (statis)');

/* ---------- tambalan minimal pada ui.js ---------- */
function patchUi(file, t) {
  const rep = (a, b) => { if (!t.includes(a)) die(file, t, 0, 'tambalan ui.js gagal, teks tidak ditemukan: ' + a.slice(0, 70)); t = t.replace(a, () => b); };
  /* nama berkas halaman tanpa .html */
  rep(".split('/').pop() || 'index'; return p; }", ".split('/').pop().replace(/\\.html$/, '') || 'index'; return p; }");
  /* satu kalimat pemberitahuan di dialog daftar/masuk (hapus konstanta STATIC_NOTE dan sisipannya untuk membuangnya) */
  rep("function renderAuth() {", "var STATIC_NOTE = ['Di situs statis ini, akun dan ulasan hanya tersimpan di peramban kamu.', 'On this static site, accounts and reviews are only stored in your browser.'];\n  function renderAuth() {");
  rep("'<form id=\"authForm\" class=\"auth-card\" novalidate>'", "'<p class=\"hint\" id=\"staticNote\">' + T(STATIC_NOTE[0], STATIC_NOTE[1]) + '</p>' +\n      '<form id=\"authForm\" class=\"auth-card\" novalidate>'");
  return t;
}

/* ---------- berkas tambahan ---------- */
write('.nojekyll', '');
if (fs.existsSync(path.join(SRC, 'docs/daftar-foto.md'))) { write('docs/daftar-foto.md', fs.readFileSync(path.join(SRC, 'docs/daftar-foto.md'))); copied.push('docs/daftar-foto.md'); }
else warnings.push('docs/daftar-foto.md tidak ada di sumber');

/* ---------- pindai keluaran ---------- */
const bad = [];
for (const rel of walk(OUT)) {
  if (/^(laravel|tools|node_modules)[\\/]/.test(rel) || !/\.(html|js|css)$/.test(rel)) continue;
  const t = fs.readFileSync(path.join(OUT, rel), 'utf8');
  const pats = [[/(?:href|src|action)="\/(?!\/)/g, 'URL absolut-root'], [/url\(\s*['"]?\/(?!\/)/g, 'url(/'], [/fetch\(\s*['"]\//g, "fetch('/"], [/["']\/(img|etape|css|js|kredit|akun|admin|galat)\b/g, 'jalur absolut-root'], [/\{\{|\{!!|@extends|@section|csrf/gi, 'sisa Blade/CSRF'], [new RegExp('proto' + 'ti?p', 'gi'), 'kata prototipe'], [new RegExp('Contoh' + '\\s*·', 'g'), 'ulasan contoh']];
  for (const [re, name] of pats) { re.lastIndex = 0; let m; while ((m = re.exec(t))) { bad.push(`${rel}:${t.slice(0, m.index).split('\n').length}: ${name}: ${t.slice(m.index, m.index + 50).replace(/\n/g, ' ')}`); if (bad.length > 60) break; } }
}
console.log(`Halaman dibuat (${generated.length}): ${generated.join(', ')}`);
console.log(`Aset disalin: ${copied.length} berkas`);
if (warnings.length) console.log('Peringatan:\n - ' + warnings.join('\n - '));
if (bad.length) { console.error('GAGAL pemindaian keluaran:\n' + bad.join('\n')); process.exit(1); }
console.log('Pemindaian keluaran bersih.');
