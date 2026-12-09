/**
 * Web Audio API Procedural Sound Synthesizer
 * The 13 Years' War (1454–1466) — North & South Retro Style
 * Fully procedural audio synthesis: cannon booms, cavalry charge bugles,
 * clashing steel, fanfare, battle marches & fortress capture. Zero external audio dependencies.
 */

(function () {
  'use strict';

  let audioCtx = null;
  let isMuted = false;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  const AudioEngine = {
    isMuted: false,

    // Safe user-gesture resume helper
    resume: function () {
      try {
        const ctx = getAudioContext();
        if (ctx && ctx.state === 'suspended') {
          return ctx.resume();
        }
        return Promise.resolve();
      } catch (e) {
        return Promise.resolve();
      }
    },

    toggleMute: function () {
      this.isMuted = !this.isMuted;
      isMuted = this.isMuted;
      return this.isMuted;
    },

    playSfx: function (name) {
      if (this.isMuted || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      try {
        switch (name) {
          case 'cannon':
          case 'bombard':
          case 'explosion':
            this.synthCannon(ctx);
            break;
          case 'charge':
          case 'bugle':
            this.synthCharge(ctx);
            break;
          case 'sword':
          case 'clash':
          case 'melee':
            this.synthSwordClash(ctx);
            break;
          case 'march':
          case 'drum':
            this.synthMarch(ctx);
            break;
          case 'capture':
          case 'cheer':
            this.synthCapture(ctx);
            break;
          case 'fanfare':
          case 'victory':
            this.synthFanfare(ctx);
            break;
          case 'arrow':
          case 'shoot':
            this.synthArrow(ctx);
            break;
          case 'breach':
            this.synthBreach(ctx);
            break;
          default:
            this.synthSwordClash(ctx);
            break;
        }
      } catch (err) {
        console.warn('[AudioEngine] Sfx playback error:', err);
      }
    },

    // Low-frequency burst with filtered white noise for heavy gunpowder bombard
    synthCannon: function (ctx) {
      const now = ctx.currentTime;

      // 1. Sine wave punch
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);

      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.65);

      // 2. White noise rumble with lowpass filter
      const bufferSize = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.linearRampToValueAtTime(120, now + 0.45);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.8, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      noise.start(now);
      noise.stop(now + 0.6);
    },

    // Bugle fanfare / cavalry charge motif (North & South style)
    synthCharge: function (ctx) {
      const now = ctx.currentTime;
      const notes = [
        { f: 293.66, dur: 0.1, delay: 0.0 },   // D4
        { f: 369.99, dur: 0.1, delay: 0.12 },  // F#4
        { f: 440.00, dur: 0.15, delay: 0.24 }, // A4
        { f: 587.33, dur: 0.3, delay: 0.42 }   // D5
      ];

      notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.f, now + n.delay);

        gain.gain.setValueAtTime(0, now + n.delay);
        gain.gain.linearRampToValueAtTime(0.25, now + n.delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.02);
      });
    },

    // High metal clash with FM shimmer
    synthSwordClash: function (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1800, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.12);

      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      // Noise sizzle
      const bufferSize = ctx.sampleRate * 0.12;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.02));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(2400, now);
      bandpass.Q.setValueAtTime(4.0, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.16);
      noise.start(now);
      noise.stop(now + 0.16);
    },

    // Military war drum thump
    synthMarch: function (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.18);

      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    },

    // Whoosh + high zip of crossbow bolt or bow arrow
    synthArrow: function (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.15);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    },

    // Triumphant chord for capture or victory
    synthCapture: function (ctx) {
      const now = ctx.currentTime;
      const triad = [440, 554.37, 659.25, 880]; // A major
      triad.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0, now + idx * 0.05);
        gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.05 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.5);
      });
    },

    // Grand 16-bit victory fanfare
    synthFanfare: function (ctx) {
      const now = ctx.currentTime;
      const melody = [
        { f: 392.00, dur: 0.15, delay: 0.0 },   // G4
        { f: 392.00, dur: 0.15, delay: 0.18 },  // G4
        { f: 392.00, dur: 0.15, delay: 0.36 },  // G4
        { f: 523.25, dur: 0.5, delay: 0.54 },   // C5
        { f: 659.25, dur: 0.4, delay: 1.08 },   // E5
        { f: 783.99, dur: 0.8, delay: 1.50 }    // G5
      ];

      melody.forEach(m => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(m.f, now + m.delay);

        gain.gain.setValueAtTime(0, now + m.delay);
        gain.gain.linearRampToValueAtTime(0.35, now + m.delay + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + m.delay + m.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + m.delay);
        osc.stop(now + m.delay + m.dur + 0.05);
      });
    },

    // Masonry wall crumble and explosion sound for castle breaches
    synthBreach: function (ctx) {
      this.synthCannon(ctx);
      setTimeout(() => {
        if (!this.isMuted) this.synthSwordClash(ctx);
      }, 150);
    }
  };

  // Expose globally on window adhering to DESIGN.md Section 3.D
  window.AudioEngine = AudioEngine;
})();
