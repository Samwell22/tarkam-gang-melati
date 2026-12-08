// Konfigurasi TARKAM! Final Gang Melati vs Gang Kenanga.
// Semua angka lapangan, tim, warna, dan setelan ada di sini supaya
// file lain tinggal membaca konstanta, bukan angka ajaib.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 60;
export const MATCH_SECONDS = 90;

// Lapangan: area hijau di bawah papan skor.
export const PITCH = { x: 80, y: 120, w: 1120, h: 500 };
export const GOAL_MOUTH = 130; // tinggi mulut gawang
export const GOAL_DEPTH = 30;
export const GOAL_CY = PITCH.y + PITCH.h / 2; // 370

// Warna
export const COLORS = {
  grassA: '#3da33d',
  grassB: '#359235',
  line: '#f4f6ee',
  dirt: '#b98d5e',
  crowdSkin: ['#f2c79b', '#e8b07e', '#c98d5f', '#8a5a3b'],
  crowdShirt: ['#e74c3c', '#f1c40f', '#3498db', '#ecf0f1', '#9b59b6', '#e67e22', '#1abc9c'],
};

// Tim: 5 lawan 5. Melati menyerang ke kanan, Kenanga ke kiri.
export const TEAMS = {
  melati: {
    name: 'GANG MELATI',
    short: 'MEL',
    shirt: '#d92b2b',
    shorts: '#f5f5f5',
    sock: '#d92b2b',
    attackDir: 1, // menyerang gawang kanan
    players: [
      { name: 'Rian', role: 'Kiper', home: [0.06, 0.5] },
      { name: 'Budi', role: 'Striker', home: [0.42, 0.5] },
      { name: 'Agus', role: 'Gelandang', home: [0.32, 0.28] },
      { name: 'Slamet', role: 'Gelandang', home: [0.32, 0.72] },
      { name: 'Joko', role: 'Bek', home: [0.18, 0.5] },
    ],
  },
  kenanga: {
    name: 'GANG KENANGA',
    short: 'KEN',
    shirt: '#2456d8',
    shorts: '#f7d117',
    sock: '#2456d8',
    attackDir: -1, // menyerang gawang kiri
    players: [
      { name: 'Andi', role: 'Kiper', home: [0.94, 0.5] },
      { name: 'Eko', role: 'Striker', home: [0.58, 0.5] },
      { name: 'Dedi', role: 'Gelandang', home: [0.68, 0.28] },
      { name: 'Fajar', role: 'Gelandang', home: [0.68, 0.72] },
      { name: 'Bambang', role: 'Bek', home: [0.82, 0.5] },
    ],
  },
};

// Setelan gerak dan bola
export const TUNE = {
  playerRadius: 13,
  ballRadius: 7,
  walkSpeed: 175,
  sprintSpeed: 265,
  aiSpeed: 185,
  gkSpeed: 230,
  staminaDrain: 34, // per detik saat sprint
  staminaRegen: 22, // per detik saat tidak sprint
  passSpeed: 430,
  shootBase: 520,
  shootExtra: 380, // tambahan dari power tembakan
  tackleTime: 0.9, // detik lawan menempel sebelum merebut
  goalCelebrate: 3.0, // detik banner GOOOL tampil
};

// Tombol yang bisa diklik (koordinat kanvas 1280x720).
export const BTN_START = { x: 540, y: 500, w: 200, h: 58 };
export const BTN_RESTART = { x: 540, y: 520, w: 200, h: 58 };
export const BTN_MUTE = { x: 1178, y: 12, w: 90, h: 36 };

// RNG deterministik (mulberry32) supaya ?shot= stabil untuk seed yang sama.
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function fmtClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}
