// Input: keyboard + mouse. Semua tombol dibaca di sini, file lain
// tinggal menanyakan state-nya. Tidak ada logika permainan di sini.
import { W, H } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_PASS = 16;
export const ACTION_SHOOT = 32;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge: baru ditekan sejak takeActions terakhir
  const clicks = []; // {x, y} koordinat kanvas
  let shootHold = 0; // detik tombol tembak ditahan
  let shootHeld = false;

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!e.repeat) pressed.add(k);
    keys.add(k);
    if (k === 'Enter' || k === 'j') shootHeld = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys.delete(k);
    if (k === 'Enter' || k === 'j') shootHeld = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    clicks.push(toCanvas(e));
  });
  window.addEventListener('blur', () => {
    keys.clear();
    shootHeld = false;
  });

  // Arah gerak dari WASD / panah, ternormalisasi.
  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  function sprinting() {
    return keys.has('Shift');
  }

  // Aksi sekali-tekan sejak pemanggilan terakhir.
  function takeActions() {
    let a = 0;
    if (pressed.has('Enter') || pressed.has(' ') || pressed.has('j')) a |= ACTION_CONFIRM;
    if (pressed.has('p') || pressed.has('Escape')) a |= ACTION_PAUSE;
    if (pressed.has('m')) a |= ACTION_MUTE;
    if (pressed.has('r')) a |= ACTION_RESTART;
    if (pressed.has(' ')) a |= ACTION_PASS;
    if (pressed.has('k')) a |= ACTION_PASS;
    pressed.clear();
    return a;
  }

  function takeClicks() {
    return clicks.splice(0, clicks.length);
  }

  // Dipanggil tiap frame: akumulasi lama tombol tembak ditahan.
  function update(dt) {
    if (shootHeld) shootHold += dt;
  }

  // Power 0..1 dari lamanya tombol tembak ditahan, lalu reset.
  function takeShootPower() {
    const p = Math.min(1, shootHold / 0.7);
    shootHold = 0;
    return p;
  }

  function shootIsHeld() {
    return shootHeld;
  }

  function shootHoldAmount() {
    return Math.min(1, shootHold / 0.7);
  }

  return { direction, sprinting, takeActions, takeClicks, update, takeShootPower, shootIsHeld, shootHoldAmount, keys };
}
