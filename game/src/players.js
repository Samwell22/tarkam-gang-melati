// Data pemain + AI. Satu pemain = satu objek dengan posisi, kecepatan,
// stamina, peran, dan arah hadap. AI di sini: rekan setim lari ke ruang
// kosong, lawan menekan pembawa bola, kiper menjaga garis gawang.
import { PITCH, GOAL_CY, GOAL_MOUTH, TEAMS, TUNE, clamp, dist } from './config.js';

export function createPlayers(rng) {
  const all = [];
  for (const key of ['melati', 'kenanga']) {
    const team = TEAMS[key];
    for (const def of team.players) {
      all.push({
        team: key,
        name: def.name,
        role: def.role,
        shirt: team.shirt,
        shorts: team.shorts,
        sock: team.sock,
        attackDir: team.attackDir,
        homeFx: def.home[0],
        homeFy: def.home[1],
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        faceX: team.attackDir,
        faceY: 0,
        stamina: 100,
        tackleTimer: 0,
        runPhase: rng() * Math.PI * 2, // variasi gerakan lari tiap pemain
        speed: 0,
      });
    }
  }
  return all;
}

export function teamOf(players, key) {
  return players.filter((p) => p.team === key);
}

export function goalkeeperOf(players, key) {
  return players.find((p) => p.team === key && p.role === 'Kiper');
}

// Posisi formasi: home (fx, fy 0..1 di dalam lapangan) digeser mengikuti bola.
export function formationSpot(p, ball) {
  const shiftX = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.28 * p.attackDir;
  const shiftY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.22;
  let fx = p.homeFx;
  let fy = p.homeFy;
  if (p.role !== 'Kiper') {
    // Gelandang/striker ikut maju saat timnya menyerang.
    fx += (shiftX / PITCH.w) * p.attackDir * 0.9;
    fy += shiftY / PITCH.h;
  }
  return {
    x: clamp(PITCH.x + clamp(fx, 0.03, 0.97) * PITCH.w, PITCH.x + 16, PITCH.x + PITCH.w - 16),
    y: clamp(PITCH.y + clamp(fy, 0.06, 0.94) * PITCH.h, PITCH.y + 16, PITCH.y + PITCH.h - 16),
  };
}

// Gerakkan pemain menuju target dengan kecepatan tertentu.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.speed = 0;
    return;
  }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.faceX = dx / d;
  p.faceY = dy / d;
  p.speed = s;
}

function applyMotion(p, dt) {
  p.x = clamp(p.x + p.vx * dt, 8, 1272);
  p.y = clamp(p.y + p.vy * dt, 8, 712);
  // Pemain lapangan tidak boleh masuk ke dalam gawang.
  if (p.role !== 'Kiper') {
    if (p.x < PITCH.x - 4) p.x = PITCH.x - 4;
    if (p.x > PITCH.x + PITCH.w + 4) p.x = PITCH.x + PITCH.w + 4;
  }
}

// Kiper: berdiri di garis gawang mengikuti posisi y bola, dan
// menerjang saat ada tembakan keras menuju gawangnya.
export function updateGoalkeeper(gk, ball, dt) {
  const goalX = gk.attackDir === 1
    ? PITCH.x + 14
    : PITCH.x + PITCH.w - 14;
  const ballComing = ball.vx * gk.attackDir < -120 && Math.abs(ball.x - goalX) < 320;
  if (ballComing && ball.z < 60) {
    moveToward(gk, ball.x, ball.y, TUNE.gkSpeed * 1.5, dt);
  } else {
    const guardY = clamp(ball.y, GOAL_CY - GOAL_MOUTH / 2 + 12, GOAL_CY + GOAL_MOUTH / 2 - 12);
    moveToward(gk, goalX, guardY, TUNE.gkSpeed, dt);
  }
  applyMotion(gk, dt);
}

// AI lawan (Kenanga) + rekan setim Melati yang tidak dikontrol.
// `ctx` berisi ball, controlled, hasBall (tim yang menguasai bola), dt, rng.
export function updateAI(players, ctx) {
  const { ball, controlled, dt } = ctx;
  const melati = teamOf(players, 'melati');
  const kenanga = teamOf(players, 'kenanga');
  const carrier = ball.owner;
  const ballTeam = carrier ? carrier.team : null;

  for (const p of players) {
    if (p === controlled) continue;
    if (p.role === 'Kiper') {
      updateGoalkeeper(p, ball, dt);
      continue;
    }
    if (p.team === 'kenanga') {
      updateKenanga(p, kenanga, ball, ballTeam, carrier, dt);
    } else {
      updateMelatiMate(p, melati, ball, ballTeam, carrier, dt);
    }
    applyMotion(p, dt);
  }
}

function updateKenanga(p, mates, ball, ballTeam, carrier, dt) {
  const myGoalX = PITCH.x + PITCH.w; // gawang yang diserang Kenanga = kiri
  void myGoalX;
  const targetGoalX = PITCH.x; // Kenanga menyerang ke kiri
  const targetGoalY = GOAL_CY;

  if (carrier === p) {
    // Membawa bola: giring ke gawang Melati, tembak kalau sudah dekat.
    // Pembawa bola sedikit lebih lambat supaya bek bisa mengejar.
    const dGoal = dist(p.x, p.y, targetGoalX, targetGoalY);
    if (dGoal < 300) {
      moveToward(p, targetGoalX, targetGoalY, TUNE.aiSpeed * 0.88, dt);
      p.wantShoot = true;
    } else {
      // Giring menyerong ke ruang kosong, hindari bek terdekat.
      const tx = p.x - 120;
      const ty = clamp(p.y + (p.y < GOAL_CY ? 40 : -40), PITCH.y + 30, PITCH.y + PITCH.h - 30);
      moveToward(p, tx, ty, TUNE.aiSpeed * 0.88, dt);
    }
    return;
  }
  if (ballTeam === 'kenanga') {
    // Rekan membawa bola: lari ke ruang kosong di depan.
    const spot = formationSpot(p, ball);
    const ahead = p.attackDir === -1 ? -90 : 90;
    moveToward(p, spot.x + ahead * 0.6, clamp(spot.y + (p.homeFy < 0.5 ? -50 : 50), PITCH.y + 20, PITCH.y + PITCH.h - 20), TUNE.aiSpeed * 0.9, dt);
    return;
  }
  if (!ball.owner) {
    // Bola lepas: yang terdekat mengejar, sisanya kembali ke formasi.
    const nearest = nearestTo(mates.filter((m) => m.role !== 'Kiper'), ball.x, ball.y);
    if (nearest === p) {
      moveToward(p, ball.x, ball.y, TUNE.aiSpeed * 1.08, dt);
    } else {
      const spot = formationSpot(p, ball);
      moveToward(p, spot.x, spot.y, TUNE.aiSpeed * 0.8, dt);
    }
    return;
  }
  // Melati membawa bola: yang terdekat menekan, sisanya menjaga.
  const nearest = nearestTo(mates.filter((m) => m.role !== 'Kiper'), ball.owner.x, ball.owner.y);
  if (nearest === p) {
    moveToward(p, ball.owner.x, ball.owner.y, TUNE.aiSpeed * 1.08, dt);
  } else {
    const spot = formationSpot(p, ball);
    moveToward(p, spot.x, spot.y, TUNE.aiSpeed * 0.85, dt);
  }
}

function updateMelatiMate(p, mates, ball, ballTeam, carrier, dt) {
  if (carrier === p) {
    // Seharusnya tidak terjadi (pemain Melati yang membawa bola adalah
    // yang dikontrol), tapi jaga-jaga: giring ke depan.
    moveToward(p, p.x + 100, p.y, TUNE.aiSpeed, dt);
    return;
  }
  if (ballTeam === 'melati') {
    // Rekan membawa bola: lari ke ruang kosong, minta bola.
    const spot = formationSpot(p, ball);
    const ahead = 110;
    const lane = p.homeFy < 0.5 ? -46 : p.homeFy > 0.5 ? 46 : 0;
    moveToward(p, clamp(spot.x + ahead, PITCH.x + 20, PITCH.x + PITCH.w - 20),
      clamp(spot.y + lane, PITCH.y + 20, PITCH.y + PITCH.h - 20), TUNE.aiSpeed * 0.95, dt);
    return;
  }
  if (!ball.owner) {
    const nearest = nearestTo(mates.filter((m) => m.role !== 'Kiper'), ball.x, ball.y);
    if (nearest === p) {
      moveToward(p, ball.x, ball.y, TUNE.aiSpeed, dt);
    } else {
      const spot = formationSpot(p, ball);
      moveToward(p, spot.x, spot.y, TUNE.aiSpeed * 0.8, dt);
    }
    return;
  }
  // Kenanga membawa bola: yang terdekat menekan, sisanya menutup ruang.
  const nearest = nearestTo(mates.filter((m) => m.role !== 'Kiper'), ball.owner.x, ball.owner.y);
  if (nearest === p) {
    moveToward(p, ball.owner.x, ball.owner.y, TUNE.aiSpeed * 1.05, dt);
  } else {
    const spot = formationSpot(p, ball);
    moveToward(p, spot.x, spot.y, TUNE.aiSpeed * 0.85, dt);
  }
}

export function nearestTo(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of list) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Pemain Melati lapangan terdekat bola = yang dikontrol pemain.
export function pickControlled(players, ball) {
  const outfield = teamOf(players, 'melati').filter((p) => p.role !== 'Kiper');
  return nearestTo(outfield, ball.x, ball.y);
}
