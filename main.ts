// TARKAM! Final Gang Melati vs Gang Kenanga — program penyerahan entry untuk bounty
// make.fun "best soccer game" (Node 22, hanya pustaka standar). Game-nya adalah folder
// game/ di sebelah file ini: sepak bola jalanan 5 lawan 5 di canvas 2D, file statis polos
// yang dibuka browser desktop secara offline, tanpa build step dan tanpa request jaringan.
// Program ini menyalin game/ dan screenshots/ ke /output, menulis /output/dossier.json
// memakai library make.fun yang ter-vendor, lalu MEMERIKSA hasil kerjanya sendiri:
//   - pra-cek di awal: game/index.html harus ada, dan nama screenshot di screenshots/
//     harus sama persis dengan daftar di shots.json (file yang dipakai skrip pengambil
//     gambar), supaya yang diserahkan adalah gambar yang benar-benar dari game ini;
//   - setiap file salinan dibandingkan dengan sumbernya (ukuran + sha256), dan file
//     asing di /output dianggap kegagalan, bukan didiamkan;
//   - manifest.json ditulis di sebelah dossier.json berisi daftar semua file serahan
//     dengan ukuran dan hash-nya. Manifest tidak memuat cap waktu, jadi dua kali jalan
//     menghasilkan byte yang sama persis.
// dossier.json sendiri dibiarkan persis seperti yang ditulis buildDossier: gerbang
// penilaian membangunnya ulang dan membandingkan byte per byte.
//
// Jalankan lokal: `node serve.ts` lalu buka http://localhost:8080.
// Di luar kontainer grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- pemeriksaan milik entry ini: pra-cek, verifikasi salinan, manifest ----

/** Berhenti dengan pesan yang jelas di stderr dan exit code bukan nol. */
function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

/** Satu file serahan, dengan ukuran dan sha256 yang harus sama di salinannya. */
interface SerahanFile {
  path: string;
  bytes: number;
  sha256: string;
}

/** Hash sha256 hex dari seluruh byte sebuah file. */
function sha256Of(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * Semua file polos di bawah `root`, sebagai path relatif terhadapnya, terurut nama.
 * Direktori ditelusuri; apa pun yang bukan file polos atau direktori (symlink, socket)
 * menghentikan program, karena gerbang hanya menerima file dan direktori polos.
 */
function listFiles(root: string, rel = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(root, path));
    else if (entry.isFile()) found.push(path);
    else fail(`${root}/${path} bukan file polos atau direktori (entry hanya berisi file dan direktori polos)`);
  }
  return found.sort();
}

const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// Pra-cek: gagal di awal dengan kata-kata yang jelas, bukan di tengah penyalinan
// dengan error mentah dari file system.
if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
  fail('game/ tidak ada atau bukan direktori (isinya game yang bisa dimainkan, index.html di akarnya)');
}
if (!existsSync(join(gameDir, 'index.html')) || !lstatSync(join(gameDir, 'index.html')).isFile()) {
  fail('game/index.html tidak ada atau bukan file biasa (halaman yang dibuka browser)');
}
if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
  fail('screenshots/ tidak ada atau bukan direktori (isinya 3 atau 4 render PNG atau JPEG dari game)');
}

// Silang-cek shots.json: daftar nama di sana adalah gambar yang diambil skrip
// shots.py dari game yang sedang berjalan. screenshots/ harus berisi tepat
// nama-nama itu; kurang satu berarti ada gambar yang belum diambil, lebih satu
// berarti ada file asing yang tidak boleh ikut diserahkan.
const shotsJsonPath = join(here, 'shots.json');
if (!existsSync(shotsJsonPath)) {
  fail('shots.json tidak ada di sebelah main.ts (daftar screenshot yang diambil dari game)');
}
let expectedShots: string[] = [];
try {
  const parsed = JSON.parse(readFileSync(shotsJsonPath, 'utf8')) as { name?: unknown }[];
  expectedShots = parsed.map((s) => {
    if (typeof s.name !== 'string') fail('shots.json memuat entri tanpa nama string');
    return s.name;
  }).sort();
} catch (err) {
  if (err instanceof SyntaxError) fail(`shots.json tidak bisa dibaca sebagai JSON: ${err.message}`);
  throw err;
}
const actualShots = readdirSync(shotsDir, { withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => e.name)
  .sort();
if (JSON.stringify(actualShots) !== JSON.stringify(expectedShots)) {
  fail(`screenshots/ berisi [${actualShots.join(', ')}] tapi shots.json mendaftar [${expectedShots.join(', ')}] (jalankan shots.py untuk mengambil ulang)`);
}

// Salin, lalu buktikan salinannya: setiap file sumber harus ada di /output dengan
// ukuran dan byte yang sama, dan tidak boleh ada file lebihan di sana; file sisa
// dari jalan sebelumnya di direktori output yang sama adalah ketidakcocokan.
if (existsSync(out) && !lstatSync(out).isDirectory()) {
  fail(`${out} ada tapi bukan direktori (MAKEFUN_OUTPUT_DIR harus menunjuk direktori)`);
}
mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

function verifyCopy(sourceDir: string, destDir: string, label: string): SerahanFile[] {
  const sourceFiles = listFiles(sourceDir);
  const destFiles = listFiles(destDir);
  const missing = sourceFiles.filter((f) => !destFiles.includes(f));
  if (missing.length > 0) {
    fail(`${label}/ tidak tersalin utuh: hilang ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` dan ${missing.length - 5} lagi` : ''}`);
  }
  const extra = destFiles.filter((f) => !sourceFiles.includes(f));
  if (extra.length > 0) {
    fail(`${label}/ di ${out} berisi file yang bukan milik entry: ${extra.slice(0, 5).join(', ')}${extra.length > 5 ? ` dan ${extra.length - 5} lagi` : ''}`);
  }
  const copied: SerahanFile[] = [];
  for (const path of sourceFiles) {
    const sourcePath = join(sourceDir, path);
    const destPath = join(destDir, path);
    const sourceBytes = lstatSync(sourcePath).size;
    const destBytes = lstatSync(destPath).size;
    if (sourceBytes !== destBytes) {
      fail(`${label}/${path} tersalin ${destBytes} byte, padahal sumbernya ${sourceBytes} byte`);
    }
    const sourceHash = sha256Of(sourcePath);
    if (sourceHash !== sha256Of(destPath)) {
      fail(`${label}/${path} tersalin dengan byte berbeda dari sumbernya (sha256 tidak cocok)`);
    }
    copied.push({ path: `${label}/${path}`, bytes: sourceBytes, sha256: sourceHash });
  }
  return copied;
}

const handedFiles = [
  ...verifyCopy(gameDir, join(out, 'game'), 'game'),
  ...verifyCopy(shotsDir, join(out, 'screenshots'), 'screenshots'),
];

// Cap milik scorer sendiri (reference/gate.json): hanya text_max_bytes yang membentuk
// byte dossier; sisanya menolak entry yang akan ditolak scorer (screenshot lebih dari 4
// atau satu di atas 256 KiB; game/ lebih dari 993 file atau 48 MiB total, atau path di
// bawah game/ di atas 1000 byte).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier berhenti di penolakan pertamanya; cetak semuanya, lalu keluar dengan 1.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// Manifest: semua file serahan dengan ukuran dan sha256-nya, JSON polos di sebelah
// dossier.json. Tanpa cap waktu atau apa pun yang berubah antar jalan, jadi dua kali
// jalan menulis byte yang sama. dossier.json tidak ikut pemeriksaan salinan di atas,
// jadi ia masuk manifest di sini, setelah buildDossier menulisnya.
const dossierPath = join(out, 'dossier.json');
if (process.exitCode !== 1) {
  if (!existsSync(dossierPath) || !lstatSync(dossierPath).isFile() || lstatSync(dossierPath).size === 0) {
    fail('dossier.json tidak tertulis');
  }
  const manifestFiles = [
    ...handedFiles,
    { path: 'dossier.json', bytes: lstatSync(dossierPath).size, sha256: sha256Of(dossierPath) },
  ];
  const manifest = {
    format: 'tarkam-manifest/v1',
    game: 'TARKAM! Final Gang Melati vs Gang Kenanga',
    files: manifestFiles,
    total_files: manifestFiles.length,
    total_bytes: manifestFiles.reduce((sum, f) => sum + f.bytes, 0),
  };
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `main.ts: menyerahkan ${manifest.total_files} file (${manifest.total_bytes.toLocaleString('en-US')} byte) ke ${out}`,
  );
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
