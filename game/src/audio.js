// Harbor Cup Soccer — synthesized sound, Web Audio API only.
// No audio files, no network: kick thump, whistle, crowd swell.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  return {
    // Short low thump when the ball is kicked or passed.
    kick(power = 1) {
      tone(140, 0.09, 'sine', 0.35 * power, 55);
      noise(0.05, 0.12 * power, 900);
    },
    // Post clang on a woodwork hit.
    post() {
      tone(620, 0.22, 'triangle', 0.22, 420);
    },
    // Two-blast referee whistle.
    whistle(long = false) {
      tone(2350, 0.22, 'square', 0.06);
      setTimeout(() => tone(2350, long ? 0.7 : 0.22, 'square', 0.06), 260);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.06), 1100);
    },
    // Crowd swell on a goal: rising filtered noise plus a cheer tone.
    cheer() {
      noise(1.6, 0.28, 700);
      tone(520, 0.9, 'sine', 0.05, 780);
      tone(660, 0.9, 'sine', 0.04, 880);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    unlock() {
      ensure();
    },
  };
}
