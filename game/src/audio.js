// Suara sintetis via WebAudio, tanpa file audio sama sekali:
// tendangan (thump), peluit, dan sorakan penonton (noise).
// AudioContext baru dibuat saat interaksi pertama pengguna.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function unlock() {
    ensure();
  }

  function thump(freq, dur) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(45, c.currentTime + dur);
      g.gain.setValueAtTime(0.5, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch { /* suara gagal: permainan tetap jalan */ }
  }

  function kick() {
    thump(150, 0.14);
  }

  function whistle(times) {
    const c = ensure();
    if (!c || muted) return;
    try {
      for (let i = 0; i < times; i += 1) {
        const t0 = c.currentTime + i * 0.35;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(2350, t0);
        o.frequency.setValueAtTime(2600, t0 + 0.08);
        o.frequency.setValueAtTime(2350, t0 + 0.16);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
        g.gain.setValueAtTime(0.12, t0 + 0.24);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
        o.connect(g).connect(c.destination);
        o.start(t0);
        o.stop(t0 + 0.32);
      }
    } catch { /* abaikan */ }
  }

  // Sorakan: noise putih yang difilter, naik lalu reda.
  function cheer(seconds) {
    const c = ensure();
    if (!c || muted) return;
    try {
      stopCheer();
      const len = Math.floor(c.sampleRate * seconds);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        const env = Math.min(1, i / (c.sampleRate * 0.15)) * (1 - i / len);
        data[i] = (Math.random() * 2 - 1) * env * 0.5;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      const filt = c.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 900;
      filt.Q.value = 0.6;
      const g = c.createGain();
      g.gain.value = 0.5;
      src.connect(filt).connect(g).connect(c.destination);
      src.start();
      cheerNodes = { src, g };
    } catch { /* abaikan */ }
  }

  function stopCheer() {
    if (cheerNodes) {
      try { cheerNodes.src.stop(); } catch { /* sudah berhenti */ }
      cheerNodes = null;
    }
  }

  function click() {
    thump(700, 0.06);
  }

  function toggleMute() {
    muted = !muted;
    if (muted) stopCheer();
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { unlock, kick, whistle, cheer, click, toggleMute, isMuted };
}
