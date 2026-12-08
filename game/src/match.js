// Pertandingan: skor, jam, kickoff, gol, dan akhir pertandingan.
// State machine layar: 'title' | 'play' | 'goal' | 'end'.
// Jeda ('paused') disimpan terpisah di main.js supaya jam tidak jalan.
import { PITCH, GOAL_CY, MATCH_SECONDS, TUNE } from './config.js';
import { attachBall } from './ball.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_END = 'end';

export function createMatch() {
  return {
    screen: SCREEN_TITLE,
    scoreMel: 0,
    scoreKen: 0,
    timeLeft: MATCH_SECONDS,
    goalTimer: 0,
    scorer: null, // { name, team }
    lastGoalTeam: null,
    kickoffTeam: 'melati',
    t: 0, // waktu animasi global (detik)
    cheer: 0, // 0..1 intensitas sorakan penonton
    message: '',
  };
}

// Susun ulang semua pemain ke formasi awal, bola di tengah.
export function kickoff(match, players, ball) {
  for (const p of players) {
    p.x = PITCH.x + p.homeFx * PITCH.w;
    p.y = PITCH.y + p.homeFy * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.attackDir;
    p.faceY = 0;
    p.stamina = 100;
    p.tackleTimer = 0;
    p.wantShoot = false;
  }
  const striker = players.find((p) => p.team === match.kickoffTeam && p.role === 'Striker');
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = GOAL_CY;
  ball.z = 0;
  ball.vz = 0;
  attachBall(ball, striker);
  match.screen = SCREEN_PLAY;
}

export function startMatch(match, players, ball) {
  match.scoreMel = 0;
  match.scoreKen = 0;
  match.timeLeft = MATCH_SECONDS;
  match.scorer = null;
  match.lastGoalTeam = null;
  match.kickoffTeam = 'melati';
  match.cheer = 0;
  kickoff(match, players, ball);
}

export function onGoal(match, team, scorerName) {
  if (team === 'melati') match.scoreMel += 1;
  else match.scoreKen += 1;
  match.scorer = { name: scorerName, team };
  match.lastGoalTeam = team;
  match.goalTimer = TUNE.goalCelebrate;
  match.cheer = 1;
  match.screen = SCREEN_GOAL;
  // Tim yang kebobolan melakukan kickoff berikutnya.
  match.kickoffTeam = team === 'melati' ? 'kenanga' : 'melati';
}

// Dipanggil tiap frame saat layar 'play' atau 'goal'.
export function tickMatch(match, dt) {
  match.t += dt;
  if (match.cheer > 0) match.cheer = Math.max(0, match.cheer - dt * 0.25);
  if (match.screen === SCREEN_PLAY) {
    match.timeLeft -= dt;
    if (match.timeLeft <= 0) {
      match.timeLeft = 0;
      match.screen = SCREEN_END;
      return 'fulltime';
    }
  } else if (match.screen === SCREEN_GOAL) {
    match.goalTimer -= dt;
    if (match.goalTimer <= 0) return 'kickoff';
  }
  return null;
}

export function winnerLine(match) {
  if (match.scoreMel > match.scoreKen) return 'JUARA TARKAM! Gang Melati menang!';
  if (match.scoreKen > match.scoreMel) return 'Gang Kenanga juara. Melati, balas dendam lain kali!';
  return 'SERI! Adu penalti lain kali!';
}
