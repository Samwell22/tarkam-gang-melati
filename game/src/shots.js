// Scene screenshot di balik ?shot=start|play|goal|end.
// Tiap scene men-stage state nyata permainan (bukan mockup) supaya
// frame-nya adalah yang benar-benar dilihat pemain, dan deterministik
// untuk seed yang sama.
import { PITCH, GOAL_CY } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_END } from './match.js';
import { attachBall } from './ball.js';

export function stageShot(name, game) {
  const { match, players, ball } = game;
  // Susun pemain ke formasi, bola di tengah.
  for (const p of players) {
    p.x = PITCH.x + p.homeFx * PITCH.w;
    p.y = PITCH.y + p.homeFy * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.attackDir;
    p.faceY = 0;
    p.stamina = 100;
    p.tackleTimer = 0;
  }
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = GOAL_CY;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  match.t = 1.7;
  match.cheer = 0;
  match.scorer = null;

  if (name === 'play') {
    match.screen = SCREEN_PLAY;
    match.scoreMel = 1;
    match.scoreKen = 0;
    match.timeLeft = 72; // 01:12 di papan skor
    // Budi menggiring bola di tengah lapangan, kedua tim tersebar.
    const budi = players.find((p) => p.name === 'Budi');
    const agus = players.find((p) => p.name === 'Agus');
    const eko = players.find((p) => p.name === 'Eko');
    const dedi = players.find((p) => p.name === 'Dedi');
    const bambang = players.find((p) => p.name === 'Bambang');
    budi.x = 640;
    budi.y = 360;
    budi.faceX = 1;
    attachBall(ball, budi);
    agus.x = 560;
    agus.y = 240;
    eko.x = 700;
    eko.y = 420;
    dedi.x = 760;
    dedi.y = 250;
    bambang.x = 900;
    bambang.y = 370;
    game.controlled = budi;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    match.screen = SCREEN_GOAL;
    match.scoreMel = 2;
    match.scoreKen = 0;
    match.timeLeft = 45; // 00:45
    match.scorer = { name: 'Budi', team: 'melati' };
    match.goalTimer = 3.0;
    match.cheer = 1;
    // Bola sudah masuk gawang kanan, Budi di dekatnya merayakan.
    const budi = players.find((p) => p.name === 'Budi');
    budi.x = 1075;
    budi.y = 300;
    budi.faceX = 1;
    ball.x = 1215;
    ball.y = 360;
    ball.owner = null;
    game.controlled = budi;
    return { screen: SCREEN_GOAL };
  }
  if (name === 'end') {
    match.screen = SCREEN_END;
    match.scoreMel = 2;
    match.scoreKen = 1;
    match.timeLeft = 0; // 00:00
    game.controlled = players.find((p) => p.name === 'Budi');
    return { screen: SCREEN_END };
  }
  // Default: start — layar judul di atas lapangan.
  match.screen = SCREEN_TITLE;
  match.scoreMel = 0;
  match.scoreKen = 0;
  match.timeLeft = 90;
  const budi = players.find((p) => p.name === 'Budi');
  attachBall(ball, budi);
  game.controlled = budi;
  return { screen: SCREEN_TITLE };
}
