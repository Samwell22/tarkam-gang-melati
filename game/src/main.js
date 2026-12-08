// Boot dan loop utama: input dibaca tiap frame, dunia maju dengan
// langkah tetap 1/60 detik, renderer menggambar apa yang ada.
// Layar: judul, main, jeda, gol (banner), akhir.
// ?seed=N menetapkan pola acak. ?shot=start|play|goal|end (dengan
// &seed=N) men-stage scene itu, menggambarnya dua kali, lalu menyetel
// window.__shotReady untuk screenshot.
import { W, H, STEP, MATCH_SECONDS, BTN_START, BTN_RESTART, BTN_MUTE, createRng, dist, clamp } from './config.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART, ACTION_PASS } from './input.js';
import { createAudio } from './audio.js';
import { createPlayers, updateAI, pickControlled, teamOf, nearestTo } from './players.js';
import { createBall, updateBall, passBall, shootBall, placeForRestart, attachBall } from './ball.js';
import { createMatch, startMatch, kickoff, onGoal, tickMatch, SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_END } from './match.js';
import { createRenderer, SCREEN_PAUSED } from './render.js';
import { stageShot } from './shots.js';
import { TUNE, PITCH, GOAL_CY } from './config.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const rng = createRng(seed);

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const status = document.getElementById('status');
const players = createPlayers(rng);
const ball = createBall();
const match = createMatch();
const audio = createAudio();
const renderer = createRenderer(canvas, seed);
const game = { match, players, ball, controlled: null };
// Hook baca-saja untuk pengujian otomatis (tidak dipakai permainan).
window.__tarkam = game;

// Posisi awal untuk layar judul.
for (const p of players) {
  p.x = PITCH.x + p.homeFx * PITCH.w;
  p.y = PITCH.y + p.homeFy * PITCH.h;
  p.faceX = p.attackDir;
}
const budi = players.find((p) => p.name === 'Budi');
attachBall(ball, budi);
game.controlled = budi;

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw({ match, players, ball, controlled: game.controlled, screen: scene.screen, muted: audio.isMuted(), shootPower: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    audio.unlock();
    audio.click();
    startMatch(match, players, ball);
    game.controlled = pickControlled(players, ball);
    screen = SCREEN_PLAY;
    audio.whistle(1);
    announce('Pertandingan dimulai. Gang Melati melawan Gang Kenanga.');
  }

  function restartGame() {
    startGame();
  }

  // Tembakan: lepas tombol J/Enter saat bola dikuasai pemain yang dikontrol.
  function tryShoot() {
    const c = game.controlled;
    if (!c || ball.owner !== c) return;
    const power = input.takeShootPower();
    shootBall(ball, c, power);
    audio.kick();
  }

  // Operan ke rekan setim yang paling searah dengan arah hadap.
  function tryPass() {
    const c = game.controlled;
    if (!c || ball.owner !== c) return;
    const mates = teamOf(players, 'melati').filter((p) => p !== c && p.role !== 'Kiper');
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - c.x;
      const dy = m.y - c.y;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const align = (dx * c.faceX + dy * c.faceY) / d; // 1 = tepat searah hadap
      const score = align * 2 - d / 600;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (best) {
      passBall(ball, c, best);
      audio.kick();
    }
  }

  // Klik pada rekan setim = oper ke dia.
  function passToClicked(x, y) {
    const c = game.controlled;
    if (!c || ball.owner !== c) return false;
    const mates = teamOf(players, 'melati').filter((p) => p !== c);
    const hit = nearestTo(mates, x, y);
    if (hit && dist(hit.x, hit.y, x, y) < 34) {
      passBall(ball, c, hit);
      audio.kick();
      return true;
    }
    return false;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (inRect(click.x, click.y, BTN_MUTE)) {
        const muted = audio.toggleMute();
        announce(muted ? 'Suara mati.' : 'Suara hidup.');
        continue;
      }
      if (screen === SCREEN_TITLE && inRect(click.x, click.y, BTN_START)) {
        startGame();
        continue;
      }
      if (match.screen === SCREEN_END && inRect(click.x, click.y, BTN_RESTART)) {
        restartGame();
        continue;
      }
      if (screen === SCREEN_PLAY) passToClicked(click.x, click.y);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) {
      startGame();
      return;
    }
    if (match.screen === SCREEN_END && (actions & (ACTION_RESTART | ACTION_CONFIRM))) {
      restartGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Lanjut main.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PASS) tryPass();
  }

  // Gerakkan pemain yang dikontrol + stamina + tekel lawan.
  function stepControlled(dt) {
    const c = game.controlled;
    if (!c) return;
    const dir = input.direction();
    const wantSprint = input.sprinting() && (dir.x !== 0 || dir.y !== 0);
    const sprinting = wantSprint && c.stamina > 1;
    const speed = sprinting ? TUNE.sprintSpeed : TUNE.walkSpeed;
    if (sprinting) c.stamina = Math.max(0, c.stamina - TUNE.staminaDrain * dt);
    else c.stamina = Math.min(100, c.stamina + TUNE.staminaRegen * dt);
    c.vx = dir.x * speed;
    c.vy = dir.y * speed;
    if (dir.x !== 0 || dir.y !== 0) {
      c.faceX = dir.x;
      c.faceY = dir.y;
    }
    c.speed = Math.sqrt(c.vx * c.vx + c.vy * c.vy);
    c.x = clamp(c.x + c.vx * dt, 8, 1272);
    c.y = clamp(c.y + c.vy * dt, 8, 712);
    if (c.x < PITCH.x - 4) c.x = PITCH.x - 4;
    if (c.x > PITCH.x + PITCH.w + 4) c.x = PITCH.x + PITCH.w + 4;
  }

  // Lawan menempel pembawa bola cukup lama = tekel, bola lepas.
  function stepTackles(dt) {
    if (!ball.owner) return;
    const carrier = ball.owner;
    const foes = teamOf(players, carrier.team === 'melati' ? 'kenanga' : 'melati')
      .filter((p) => p.role !== 'Kiper');
    for (const foe of foes) {
      if (dist(foe.x, foe.y, carrier.x, carrier.y) < 26) {
        foe.tackleTimer += dt;
        if (foe.tackleTimer >= TUNE.tackleTime) {
          foe.tackleTimer = 0;
          // Bola terlepas ke arah samping; yang ditekel tidak boleh
          // langsung merebut lagi selama 0,5 detik.
          const a = Math.atan2(foe.y - carrier.y, foe.x - carrier.x) + (rng() - 0.5);
          ball.owner = null;
          ball.vx = Math.cos(a) * 240;
          ball.vy = Math.sin(a) * 240;
          ball.cooldown = 0.5;
          ball.cooldownPlayer = carrier;
          ball.lastTouch = foe.team;
          audio.kick();
          return;
        }
      } else {
        foe.tackleTimer = 0;
      }
    }
  }

  // Kenanga yang membawa bola menembak saat dekat gawang.
  function stepKenangaShoot() {
    for (const p of teamOf(players, 'kenanga')) {
      if (p.wantShoot && ball.owner === p) {
        p.wantShoot = false;
        shootBall(ball, p, 0.4 + rng() * 0.5);
        audio.kick();
      }
    }
  }

  function step(dt) {
    match.t += dt;
    if (screen === SCREEN_TITLE) {
      // Latar judul hidup: bola digiring pelan di tengah (tanpa jam).
      return;
    }
    if (match.screen === SCREEN_GOAL) {
      const res = tickMatch(match, dt);
      if (res === 'kickoff') {
        if (match.timeLeft <= 0) {
          // Waktu habis saat selebrasi gol: langsung peluit panjang.
          match.screen = SCREEN_END;
          audio.whistle(3);
          announce('Pertandingan selesai. Skor akhir Melati ' + match.scoreMel + ', Kenanga ' + match.scoreKen + '.');
        } else {
          kickoff(match, players, ball);
          game.controlled = pickControlled(players, ball);
          screen = SCREEN_PLAY;
          audio.whistle(1);
        }
      }
      return;
    }
    if (match.screen !== SCREEN_PLAY) return;

    const clockRes = tickMatch(match, dt);
    if (clockRes === 'fulltime') {
      audio.whistle(3);
      announce('Pertandingan selesai. Skor akhir Melati ' + match.scoreMel + ', Kenanga ' + match.scoreKen + '.');
      return;
    }

    stepControlled(dt);
    updateAI(players, { ball, controlled: game.controlled, dt, rng });
    stepTackles(dt);
    stepKenangaShoot();

    const res = updateBall(ball, players, dt);
    if (res.event === 'goal-melati' || res.event === 'goal-kenanga') {
      const team = res.event === 'goal-melati' ? 'melati' : 'kenanga';
      const scorer = ball.lastTouch === team
        ? (team === 'melati' ? game.controlled : nearestTo(teamOf(players, team), ball.x, ball.y))
        : nearestTo(teamOf(players, team), ball.x, ball.y);
      onGoal(match, team, scorer ? scorer.name : 'Tanpa nama');
      audio.cheer(3);
      audio.whistle(1);
      announce('Gol! ' + (scorer ? scorer.name : '') + ' mencetak gol untuk ' + (team === 'melati' ? 'Melati' : 'Kenanga') + '.');
      return;
    }
    if (res.event === 'pickup' && res.player) {
      // Ganti kontrol otomatis ke pemain Melati terdekat bola.
      if (res.player.team === 'melati') game.controlled = res.player;
      else game.controlled = pickControlled(players, ball);
    }
    if (res.event === 'throwin' || res.event === 'goalkick') {
      placeForRestart(ball, res.event, res.team, players);
      if (res.team === 'melati') game.controlled = pickControlled(players, ball);
      announce(res.event === 'throwin' ? 'Lemparan ke dalam.' : 'Tendangan gawang.');
      return;
    }
    // Bola lepas tanpa pemilik: kontrol ikut pemain terdekat bola.
    if (!ball.owner && ball.lastTouch === 'melati') {
      const near = pickControlled(players, ball);
      if (near && dist(near.x, near.y, ball.x, ball.y) < 120) game.controlled = near;
    }
    // Tembakan pemain: cek pelepasan tombol tiap frame.
    if (input._shootWasHeld && !input.shootIsHeld()) {
      tryShoot();
    }
    input._shootWasHeld = input.shootIsHeld();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    input.update((Math.min(now - last, 250)) / 1000);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(STEP);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PAUSED) {
      accumulator = 0;
    } else {
      // Layar gol/akhir tetap dianimasikan lewat step.
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
    }
    renderer.draw({
      match,
      players,
      ball,
      controlled: game.controlled,
      screen: screen === SCREEN_PAUSED ? SCREEN_PAUSED : match.screen,
      muted: audio.isMuted(),
      shootPower: screen === SCREEN_PLAY ? input.shootHoldAmount() : 0,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('TARKAM! Final Gang Melati melawan Gang Kenanga. Tekan Enter atau klik MULAI.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
