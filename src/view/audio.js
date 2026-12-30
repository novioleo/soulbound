/* ============================================================
   SOULBOUND · AUDIO
   Web Audio synthesised sound effects. This is a presentation
   concern, so the engine only emits sfx events and the app
   forwards them to Sound below.
   ============================================================ */
(function (Soulbound) {
'use strict';

/* ------------------------------------------------------------
   Tiny synthesised audio. No external files.
   ------------------------------------------------------------ */

let audioMuted = false;
let audioCtx = null;
let audioMaster = null;

function unlockAudio() {
  if (audioMuted) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      audioMaster = audioCtx.createGain();
      audioMaster.gain.value = 0.6;
      audioMaster.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch (_) {
    /* Audio is nice-to-have; silence is acceptable. */
  }
}

function audioTone(freq, options = {}) {
  const {
    to = freq, dur = 0.1, type = 'triangle', vol = 0.03, delay = 0
  } = options;
  if (audioMuted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(audioMaster);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  } catch (_) {
    /* Ignore audio failures. */
  }
}

const Sound = {
  unlock: unlockAudio,
  click() {
    audioTone(330, { to: 392, dur: 0.055, type: 'triangle', vol: 0.024 });
  },
  start() {
    audioTone(392, { to: 523, dur: 0.14, type: 'triangle', vol: 0.032 });
  },
  switchOut() {
    audioTone(300, { to: 680, dur: 0.17, type: 'triangle', vol: 0.042 });
    audioTone(900, { to: 1260, dur: 0.14, type: 'sine', vol: 0.018, delay: 0.06 });
  },
  switchIn() {
    audioTone(720, { to: 330, dur: 0.19, type: 'triangle', vol: 0.04 });
    audioTone(1120, { to: 640, dur: 0.11, type: 'sine', vol: 0.014, delay: 0.02 });
  },
  lever(on) {
    audioTone(on ? 210 : 170, { to: on ? 330 : 140, dur: 0.14, type: 'square', vol: 0.026 });
    audioTone(86, { dur: 0.05, type: 'sine', vol: 0.045 });
  },
  rune(on) {
    audioTone(on ? 520 : 420, { to: on ? 980 : 640, dur: 0.19, type: 'triangle', vol: 0.042 });
    audioTone(1320, { to: 1760, dur: 0.14, type: 'sine', vol: 0.016, delay: 0.075 });
  },
  gate() {
    audioTone(170, { to: 280, dur: 0.2, type: 'square', vol: 0.022 });
  },
  lift(duration, up) {
    const base = up ? 180 : 240;
    [0, 0.25, 0.5, 0.76].forEach((at, index) => {
      audioTone(
        base * (up ? 1 + index * 0.11 : 1 - index * 0.08),
        { dur: Math.min(0.32, duration * 0.28), type: 'triangle', vol: 0.02, delay: at * duration }
      );
    });
  },
  liftStop() {
    audioTone(130, { to: 82, dur: 0.14, type: 'square', vol: 0.036 });
  },
  portal() {
    audioTone(500, { to: 900, dur: 0.18, type: 'sine', vol: 0.032 });
    audioTone(760, { to: 1180, dur: 0.2, type: 'triangle', vol: 0.022, delay: 0.06 });
  },
  fall() {
    audioTone(420, { to: 80, dur: 0.34, type: 'sawtooth', vol: 0.03 });
  },
  fail() {
    audioTone(196, { to: 72, dur: 0.42, type: 'sawtooth', vol: 0.038 });
    audioTone(148, { to: 58, dur: 0.52, type: 'square', vol: 0.022, delay: 0.08 });
    audioTone(392, { to: 110, dur: 0.24, type: 'triangle', vol: 0.024, delay: 0.03 });
  },
  deny() {
    audioTone(150, { to: 120, dur: 0.09, type: 'square', vol: 0.022 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      audioTone(f, { dur: 0.26, type: 'triangle', vol: 0.032, delay: i * 0.1 });
    });
  },
  coin() {
    audioTone(880, { dur: 0.07, type: 'triangle', vol: 0.03 });
    audioTone(1320, { dur: 0.11, type: 'triangle', vol: 0.022, delay: 0.055 });
  }
};

function setAudioMuted(value) {
  audioMuted = !!value;
}

function isAudioMuted() {
  return audioMuted;
}

Soulbound.audio = { unlockAudio, Sound, setAudioMuted, isAudioMuted };
})(window.Soulbound = window.Soulbound || {});
