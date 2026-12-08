// Fisika bola: kecepatan + gesekan, bola melambung (z) saat ditembak,
// memantul di tiang gawang, dan keluar lapangan (lemparan ke dalam /
// tendangan gawang). Bola bisa "dimiliki" satu pemain (digiring).
import { PITCH, GOAL_CY, GOAL_MOUTH, GOAL_DEPTH, TUNE, clamp, dist } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: GOAL_CY,
    z: 0, // tinggi bola dari tanah, px
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null, // pemain yang menggiring, atau null kalau bola lepas
    receiver: null, // pemain yang dituju operan
    lastTouch: 'melati',
    spin: 0,
    cooldown: 0, // detik: pemain ini belum boleh merebut bola lagi (habis ditekel)
    cooldownPlayer: null,
  };
}

// Lepaskan bola dari pemiliknya dengan kecepatan tertentu.
export function kickBall(ball, vx, vy, vz, toucher) {
  ball.owner = null;
  ball.receiver = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz || 0;
  if (toucher) ball.lastTouch = toucher.team;
}

export function attachBall(ball, player) {
  ball.owner = player;
  ball.receiver = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.cooldown = 0;
  ball.cooldownPlayer = null;
  ball.lastTouch = player.team;
}

// Bola mengikuti pemiliknya, sedikit di depan arah hadap.
export function stickToOwner(ball) {
  if (!ball.owner) return;
  const p = ball.owner;
  ball.x = p.x + p.faceX * 20;
  ball.y = p.y + p.faceY * 20;
  ball.z = 0;
}

// Hasil update: { event: 'goal-melati' | 'goal-kenanga' | 'throwin' |
// 'goalkick' | null, team: tim yang mendapat bola saat keluar }.
export function updateBall(ball, players, dt) {
  if (ball.owner) {
    stickToOwner(ball);
    return { event: null };
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Gesekan rumput + bola melambung jatuh kembali.
  const damp = Math.exp(-1.0 * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt; // gravitasi
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.spin += Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * dt * 0.05;

  if (ball.cooldown > 0) ball.cooldown -= dt;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  const inMouth = Math.abs(ball.y - GOAL_CY) < GOAL_MOUTH / 2;

  // Tiang gawang: dua titik di tiap ujung mulut, bola memantul.
  const posts = [
    { x: PITCH.x, y: GOAL_CY - GOAL_MOUTH / 2 },
    { x: PITCH.x, y: GOAL_CY + GOAL_MOUTH / 2 },
    { x: PITCH.x + PITCH.w, y: GOAL_CY - GOAL_MOUTH / 2 },
    { x: PITCH.x + PITCH.w, y: GOAL_CY + GOAL_MOUTH / 2 },
  ];
  for (const post of posts) {
    const d = dist(ball.x, ball.y, post.x, post.y);
    if (d < TUNE.ballRadius + 4 && d > 0.01) {
      const nx = (ball.x - post.x) / d;
      const ny = (ball.y - post.y) / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.75;
        ball.vy *= 0.75;
      }
      ball.x = post.x + nx * (TUNE.ballRadius + 4);
      ball.y = post.y + ny * (TUNE.ballRadius + 4);
    }
  }

  // Gol: bola melewati garis gawang di antara tiang, cukup rendah.
  if (ball.z < 70) {
    if (ball.x < PITCH.x - 2 && inMouth) return { event: 'goal-kenanga' };
    if (ball.x > PITCH.x + PITCH.w + 2 && inMouth) return { event: 'goal-melati' };
  }

  // Keluar lapangan: sisi atas/bawah = lemparan ke dalam,
  // belakang gawang (di luar mulut) = tendangan gawang.
  if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.h + 2) {
    return { event: 'throwin', team: ball.lastTouch === 'melati' ? 'kenanga' : 'melati' };
  }
  if (ball.x < PITCH.x - GOAL_DEPTH - 2 || ball.x > PITCH.x + PITCH.w + GOAL_DEPTH + 2) {
    return { event: 'goalkick', team: ball.x < PITCH.x ? 'melati' : 'kenanga' };
  }
  // Bola masih di dalam lapangan tapi di luar garis samping gawang
  // (area jaring): pantulkan kembali ke dalam.
  if ((ball.x < PITCH.x && !inMouth) || (ball.x > PITCH.x + PITCH.w && !inMouth)) {
    if (ball.x < PITCH.x) {
      ball.x = PITCH.x;
      if (ball.vx < 0) ball.vx = -ball.vx * 0.5;
    } else {
      ball.x = PITCH.x + PITCH.w;
      if (ball.vx > 0) ball.vx = -ball.vx * 0.5;
    }
  }

  // Kiper menepis bola keras: badan kiper memantulkan tembakan.
  if (ball.z < 40 && speed > 300) {
    for (const p of players) {
      if (p.role !== 'Kiper') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < TUNE.playerRadius + TUNE.ballRadius + 6 && d > 0.01) {
        const nx = (ball.x - p.x) / d;
        const ny = (ball.y - p.y) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }
        // Tepisan ke samping + sedikit ke depan, bola melambung pelan.
        ball.vx = ball.vx * 0.45 + (p.team === 'melati' ? 60 : -60);
        ball.vy = ball.vy * 0.45 + (ball.y < GOAL_CY ? -90 : 90);
        ball.vz = 90;
        ball.lastTouch = p.team;
        ball.x = p.x + nx * (TUNE.playerRadius + TUNE.ballRadius + 6);
        ball.y = p.y + ny * (TUNE.playerRadius + TUNE.ballRadius + 6);
        return { event: 'save', player: p };
      }
    }
  }

  // Pemain merebut bola lepas: yang terdekat dan bolanya pelan.
  if (ball.z < 26 && speed < 340) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (ball.cooldown > 0 && p === ball.cooldownPlayer) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const reach = ball.receiver === p ? 30 : 24;
      if (d < reach && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      attachBall(ball, best);
      return { event: 'pickup', player: best };
    }
  }
  return { event: null };
}

// Operan: arahkan bola ke rekan setim.
export function passBall(ball, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const speed = Math.min(TUNE.passSpeed, 300 + d * 0.55);
  kickBall(ball, (dx / d) * speed, (dy / d) * speed, 0, from);
  ball.receiver = to;
}

// Tembakan: arahkan ke gawang lawan, power 0..1 menentukan kecepatan
// dan ketinggian bola.
export function shootBall(ball, from, power) {
  const goalX = from.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const aimY = GOAL_CY + (from.y < GOAL_CY ? -GOAL_MOUTH * 0.22 : GOAL_MOUTH * 0.22);
  const dx = goalX - from.x;
  const dy = aimY - from.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const speed = TUNE.shootBase + power * TUNE.shootExtra;
  kickBall(ball, (dx / d) * speed, (dy / d) * speed, 60 + power * 170, from);
  // Bola mulai sedikit di depan penendang supaya tidak langsung menempel lagi.
  ball.x = from.x + (dx / d) * 22;
  ball.y = from.y + (dy / d) * 22;
}

// Bola keluar: tempatkan kembali untuk lemparan / tendangan gawang.
export function placeForRestart(ball, kind, team, players) {
  const mates = players.filter((p) => p.team === team && p.role !== 'Kiper');
  if (kind === 'throwin') {
    ball.y = clamp(ball.y, PITCH.y + 24, PITCH.y + PITCH.h - 24);
    ball.x = clamp(ball.x, PITCH.x + 24, PITCH.x + PITCH.w - 24);
    const near = mates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
    near.x = clamp(ball.x + (team === 'melati' ? -30 : 30), PITCH.x + 20, PITCH.x + PITCH.w - 20);
    near.y = ball.y;
    attachBall(ball, near);
    return near;
  }
  // Tendangan gawang: kiper memegang bola di kotak penalti sendiri.
  const gk = players.find((p) => p.team === team && p.role === 'Kiper');
  const gx = team === 'melati' ? PITCH.x + 60 : PITCH.x + PITCH.w - 60;
  gk.x = gx;
  gk.y = GOAL_CY;
  ball.x = gx + (team === 'melati' ? 26 : -26);
  ball.y = GOAL_CY;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouch = team;
  return gk;
}
