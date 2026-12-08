// Semua gambar ada di sini: lapangan, detail kampung, penonton,
// pemain, bola, papan skor, banner, dan layar judul/jeda/akhir.
// Tidak ada gambar luar: semuanya digambar dengan canvas 2D.
import {
  W, H, PITCH, GOAL_CY, GOAL_MOUTH, GOAL_DEPTH, COLORS,
  BTN_START, BTN_RESTART, BTN_MUTE, createRng, fmtClock,
} from './config.js';
import { SCREEN_TITLE, SCREEN_GOAL, SCREEN_END, winnerLine } from './match.js';

export const SCREEN_PAUSED = 'paused';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed || 7);
  // Penonton dibuat sekali (posisi tetap tiap seed) supaya tidak berkedip.
  const crowd = [];
  for (let x = 100; x < 1180; x += 26) {
    crowd.push({ x: x + rng() * 10, y: 82 + rng() * 26, s: 0.8 + rng() * 0.5, ph: rng() * 6.28, shirt: COLORS.crowdShirt[Math.floor(rng() * COLORS.crowdShirt.length)], skin: COLORS.crowdSkin[Math.floor(rng() * COLORS.crowdSkin.length)] });
  }
  for (let y = 150; y < 600; y += 30) {
    crowd.push({ x: 22 + rng() * 26, y, s: 0.8 + rng() * 0.5, ph: rng() * 6.28, shirt: COLORS.crowdShirt[Math.floor(rng() * COLORS.crowdShirt.length)], skin: COLORS.crowdSkin[Math.floor(rng() * COLORS.crowdSkin.length)] });
    crowd.push({ x: 1232 + rng() * 26, y, s: 0.8 + rng() * 0.5, ph: rng() * 6.28, shirt: COLORS.crowdShirt[Math.floor(rng() * COLORS.crowdShirt.length)], skin: COLORS.crowdSkin[Math.floor(rng() * COLORS.crowdSkin.length)] });
  }
  // Jemuran: posisi baju di tali.
  const laundry = [];
  for (let i = 0; i < 7; i += 1) {
    laundry.push({ x: 470 + i * 62, w: 34 + rng() * 14, h: 26 + rng() * 10, c: COLORS.crowdShirt[Math.floor(rng() * COLORS.crowdShirt.length)] });
  }

  function drawBackground() {
    ctx.fillStyle = '#8a6b45'; // tanah kampung di luar lapangan
    ctx.fillRect(0, 0, W, H);
    // Siluet rumah kampung di strip atas, kiri-kanan papan skor.
    ctx.fillStyle = '#5d4a33';
    const houseGroups = [{ baseX: 0, count: 4 }, { baseX: 980, count: 3 }];
    for (const g of houseGroups) {
      for (let i = 0; i < g.count; i += 1) {
        const hx = g.baseX + i * 72;
        ctx.fillRect(hx, 26, 56, 40);
        ctx.beginPath();
        ctx.moveTo(hx - 4, 28);
        ctx.lineTo(hx + 28, 6);
        ctx.lineTo(hx + 60, 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(hx + 20, 40, 14, 14);
        ctx.fillStyle = '#5d4a33';
      }
    }
  }

  function drawPitch() {
    // Rumput belang (stripes hasil potong rumput).
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Garis tengah + lingkaran tengah.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, GOAL_CY, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, GOAL_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Kotak penalti + kotak gawang + titik penalti + busur sudut.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), GOAL_CY - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 60), GOAL_CY - 70, 60, 140);
      ctx.beginPath();
      ctx.arc(x0 + dir * 105, GOAL_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0, PITCH.y, 22, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0, PITCH.y + PITCH.h, 22, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    // side -1 = gawang kiri, +1 = gawang kanan.
    const x0 = side === -1 ? PITCH.x : PITCH.x + PITCH.w;
    const gx = side === -1 ? x0 - GOAL_DEPTH : x0;
    const top = GOAL_CY - GOAL_MOUTH / 2;
    // Jaring: kotak putih transparan dengan garis-garis.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(gx, top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(120,120,120,0.8)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, top + (i * GOAL_MOUTH) / 5);
      ctx.lineTo(gx + GOAL_DEPTH, top + (i * GOAL_MOUTH) / 5);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL_DEPTH) / 4, top);
      ctx.lineTo(gx + (i * GOAL_DEPTH) / 4, top + GOAL_MOUTH);
      ctx.stroke();
    }
    // Tiang + mistar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(gx, top);
    ctx.lineTo(gx, top + GOAL_MOUTH);
    ctx.lineTo(x0, top + GOAL_MOUTH);
    ctx.stroke();
    ctx.fillStyle = '#e33';
    ctx.fillRect(x0 - 3, top - 4, 6, 8);
    ctx.fillRect(x0 - 3, top + GOAL_MOUTH - 4, 6, 8);
  }

  function drawKampungProps() {
    // Warung: tenda belang + meja + tulisan, pojok kiri bawah.
    const wx = 92;
    const wy = 632;
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(wx, wy + 26, 150, 6);
    ctx.fillRect(wx + 8, wy + 32, 6, 44);
    ctx.fillRect(wx + 136, wy + 32, 6, 44);
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#e74c3c' : '#f5f5f5';
      ctx.beginPath();
      ctx.moveTo(wx + i * 25, wy + 26);
      ctx.lineTo(wx + i * 25 + 12, wy + 2);
      ctx.lineTo(wx + i * 25 + 25, wy + 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#f7d117';
    ctx.fillRect(wx + 22, wy + 32, 106, 20);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WARUNG BU SRI', wx + 75, wy + 47);
    // Kursi plastik + meja kecil.
    ctx.fillStyle = '#2e86de';
    ctx.fillRect(300, 668, 26, 26);
    ctx.fillRect(300, 660, 26, 8);
    ctx.fillStyle = '#e67e22';
    ctx.fillRect(340, 668, 26, 26);
    ctx.fillRect(340, 660, 26, 8);
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(316, 690, 40, 6);
    // Jemuran: tali + baju warna-warni.
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(460, 640);
    ctx.lineTo(900, 640);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(460, 640);
    ctx.lineTo(460, 712);
    ctx.moveTo(900, 640);
    ctx.lineTo(900, 712);
    ctx.stroke();
    for (const item of laundry) {
      ctx.fillStyle = item.c;
      ctx.fillRect(item.x, 640, item.w, item.h);
    }
    // Motor parkir di pojok kanan bawah.
    const mx = 990;
    const my = 664;
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(mx, my + 14, 14, 0, Math.PI * 2);
    ctx.arc(mx + 78, my + 14, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mx, my + 14);
    ctx.lineTo(mx + 26, my - 8);
    ctx.lineTo(mx + 62, my - 8);
    ctx.lineTo(mx + 78, my + 14);
    ctx.moveTo(mx + 26, my - 8);
    ctx.lineTo(mx + 18, my + 14);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.fillRect(mx + 40, my - 16, 26, 7);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText('MOTOR PAK RT', mx - 6, my + 44);
  }

  function drawCrowd(match) {
    for (const c of crowd) {
      const jump = match.cheer > 0 ? Math.abs(Math.sin(match.t * 9 + c.ph)) * 10 * match.cheer : 0;
      const y = c.y - jump;
      ctx.fillStyle = c.shirt;
      ctx.beginPath();
      ctx.arc(c.x, y + 8 * c.s, 7 * c.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(c.x, y, 5.5 * c.s, 0, Math.PI * 2);
      ctx.fill();
      if (match.cheer > 0.4) {
        // Tangan ke atas saat bersorak.
        ctx.strokeStyle = c.skin;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x - 6 * c.s, y + 6 * c.s);
        ctx.lineTo(c.x - 10 * c.s, y - 4 * c.s);
        ctx.moveTo(c.x + 6 * c.s, y + 6 * c.s);
        ctx.lineTo(c.x + 10 * c.s, y - 4 * c.s);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(p, isControlled, t) {
    // Bayangan.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kaki (bergerak saat berlari).
    const run = p.speed > 20 ? Math.sin(t * 14 + p.runPhase) * 5 : 0;
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y + 6);
    ctx.lineTo(p.x - 5 + run, p.y + 13);
    ctx.moveTo(p.x + 4, p.y + 6);
    ctx.lineTo(p.x + 5 - run, p.y + 13);
    ctx.stroke();
    // Badan (kaus tim) + kepala.
    ctx.fillStyle = p.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 7, 7.5, Math.PI, Math.PI * 2);
    ctx.fill();
    // Celana pendek: garis bawah badan.
    ctx.fillStyle = p.shorts;
    ctx.fillRect(p.x - 8, p.y + 8, 16, 4);
    if (p.role === 'Kiper') {
      ctx.fillStyle = '#f7d117';
      ctx.fillRect(p.x - 13, p.y - 12, 26, 4);
    }
    // Nama pemain.
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(p.name, p.x, p.y - 20);
    ctx.fillText(p.name, p.x, p.y - 20);
    if (isControlled) {
      // Cincin + panah penanda pemain yang dikontrol.
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - 46);
      ctx.lineTo(p.x + 7, p.y - 46);
      ctx.lineTo(p.x, p.y - 37);
      ctx.closePath();
      ctx.fill();
      // Bar stamina di bawah pemain.
      const bw = 36;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2, p.y + 20, bw, 5);
      ctx.fillStyle = p.stamina > 30 ? '#2ecc71' : '#e74c3c';
      ctx.fillRect(p.x - bw / 2, p.y + 20, bw * Math.max(0, p.stamina / 100), 5);
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 8 - Math.min(4, lift * 0.03), 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 4, by - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 4, by - 3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(match, muted) {
    ctx.fillStyle = 'rgba(12,20,12,0.92)';
    rr(ctx, 440, 8, 400, 58, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    rr(ctx, 440, 8, 400, 58, 10);
    ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('TARKAM CUP — FINAL', 640, 26);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ff5a5a';
    ctx.textAlign = 'right';
    ctx.fillText('MEL', 596, 54);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(match.scoreMel + ' : ' + match.scoreKen, 640, 54);
    ctx.fillStyle = '#5aa2ff';
    ctx.textAlign = 'left';
    ctx.fillText('KEN', 684, 54);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(fmtClock(match.timeLeft), 828, 52);
    // Tombol suara.
    ctx.fillStyle = muted ? 'rgba(120,30,30,0.9)' : 'rgba(12,20,12,0.9)';
    rr(ctx, BTN_MUTE.x, BTN_MUTE.y, BTN_MUTE.w, BTN_MUTE.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.5;
    rr(ctx, BTN_MUTE.x, BTN_MUTE.y, BTN_MUTE.w, BTN_MUTE.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(muted ? 'M: BISU' : 'M: SUARA', BTN_MUTE.x + BTN_MUTE.w / 2, BTN_MUTE.y + 23);
  }

  function drawGoalBanner(match) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 250, W, 170);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 8;
    ctx.strokeText('GOOOL!', 640, 330);
    ctx.fillText('GOOOL!', 640, 330);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const teamName = match.scorer.team === 'melati' ? 'Gang Melati' : 'Gang Kenanga';
    ctx.fillText(match.scorer.name + ' (' + teamName + ') membobol gawang!', 640, 378);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('MEL ' + match.scoreMel + ' : ' + match.scoreKen + ' KEN', 640, 408);
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(8,14,8,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 10;
    ctx.strokeText('TARKAM!', 640, 200);
    ctx.fillText('TARKAM!', 640, 200);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Final Gang Melati vs Gang Kenanga', 640, 248);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#e8e8e8';
    ctx.fillText('Turnamen antar kampung, 90 detik, tanpa wasit. Yang kalah traktir es teh.', 640, 282);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('WASD / panah: gerak   •   Shift: lari (stamina)   •   Spasi: oper', 640, 340);
    ctx.fillText('Tahan J / Enter lalu lepas: tembak   •   Klik rekan setim: oper ke dia', 640, 368);
    ctx.fillText('K: oper cepat   •   P: jeda   •   M: suara   •   R: main lagi', 640, 396);
    ctx.fillText('Pemain yang dikontrol otomatis yang paling dekat dengan bola.', 640, 424);
    // Tombol MULAI.
    ctx.fillStyle = '#27ae60';
    rr(ctx, BTN_START.x, BTN_START.y, BTN_START.w, BTN_START.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    rr(ctx, BTN_START.x, BTN_START.y, BTN_START.w, BTN_START.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('MULAI', 640, BTN_START.y + 39);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#cfcfcf';
    ctx.fillText('Melati (merah) vs Kenanga (biru) — 5 lawan 5, sekali main 90 detik.', 640, 600);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,14,8,0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('JEDA', 640, 340);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Tekan P atau Esc untuk lanjut main.', 640, 384);
  }

  function drawEnd(match) {
    ctx.fillStyle = 'rgba(8,14,8,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('PELUIT PANJANG!', 640, 200);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('FULL TIME — TARKAM CUP FINAL', 640, 244);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('MEL ' + match.scoreMel + ' : ' + match.scoreKen + ' KEN', 640, 330);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText(winnerLine(match), 640, 388);
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Terima kasih sudah main. Yang kalah traktir es teh.', 640, 424);
    ctx.fillStyle = '#27ae60';
    rr(ctx, BTN_RESTART.x, BTN_RESTART.y, BTN_RESTART.w, BTN_RESTART.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    rr(ctx, BTN_RESTART.x, BTN_RESTART.y, BTN_RESTART.w, BTN_RESTART.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('MAIN LAGI', 640, BTN_RESTART.y + 38);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#cfcfcf';
    ctx.fillText('Tekan R untuk main lagi.', 640, 620);
  }

  function drawShootBar(controlled, power) {
    if (!controlled || power <= 0) return;
    const bw = 60;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(controlled.x - bw / 2, controlled.y - 46, bw, 8);
    ctx.fillStyle = power > 0.7 ? '#e74c3c' : '#f1c40f';
    ctx.fillRect(controlled.x - bw / 2, controlled.y - 46, bw * power, 8);
  }

  function draw(state) {
    const { match, players, ball, controlled, screen, muted, shootPower } = state;
    drawBackground();
    drawPitch();
    drawGoal(-1);
    drawGoal(1);
    drawKampungProps();
    drawCrowd(match);
    for (const p of players) drawPlayer(p, p === controlled && screen === 'play', match.t);
    drawBall(ball);
    drawScoreboard(match, muted);
    if (shootPower > 0) drawShootBar(controlled, shootPower);
    if (match.screen === SCREEN_GOAL) drawGoalBanner(match);
    if (screen === SCREEN_TITLE) drawTitle(match);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (match.screen === SCREEN_END) drawEnd(match);
  }

  return { draw };
}
