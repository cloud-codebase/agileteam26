/**
 * AoE4 Strategic Matchup Trainer - Web Audio Synthesizer Sound Engine
 * Provides rich procedural medieval acoustic effects without external audio assets.
 * Handles horns, clashing swords, march drums, select clicks, victory fanfare, and defeat chords.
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

  const AoEAudio = {
    init: function () {
      getAudioContext();
    },

    toggleMute: function () {
      isMuted = !isMuted;
      return isMuted;
    },

    isMuted: function () {
      return isMuted;
    },

    /**
     * Royal war horn / clarion call for match start or age advancement
     */
    playWarHorn: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // Synthesize brass trumpet timbre with dual detuned saw oscillators
      const freqs = [220, 277.18, 329.63, 440]; // A3, C#4, E4, A4 fanfare arpeggio
      freqs.forEach((freq, idx) => {
        const startTime = now + idx * 0.12;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, startTime);
        osc2.frequency.setValueAtTime(freq * 1.005, startTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, startTime);
        filter.frequency.exponentialRampToValueAtTime(600, startTime + 0.4);

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(startTime);
        osc2.start(startTime);
        osc1.stop(startTime + 0.55);
        osc2.stop(startTime + 0.55);
      });
    },

    /**
     * War drums / rhythmic military march cadence
     */
    playMarch: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      [0, 0.22, 0.44, 0.66].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        const startPitch = idx === 3 ? 120 : 90;
        osc.frequency.setValueAtTime(startPitch, t);
        osc.frequency.exponentialRampToValueAtTime(35, t + 0.18);

        gain.gain.setValueAtTime(0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.22);
      });
    },

    /**
     * Clashing steel swords / metallic strike
     */
    playClash: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // High frequency metallic resonator with noise burst
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(1800, now);
      osc1.frequency.exponentialRampToValueAtTime(600, now + 0.15);
      osc2.frequency.setValueAtTime(2450, now);
      osc2.frequency.exponentialRampToValueAtTime(900, now + 0.25);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.3);
      osc2.stop(now + 0.3);
    },

    /**
     * Soft medieval parchment / choice card selection click
     */
    playSelect: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.09);
    },

    /**
     * Score evaluation tone - triumphant for high scores, tense for low scores
     */
    playEvaluate: function (scorePercent) {
      if (isMuted) return;
      if (scorePercent >= 70) {
        this.playVictory();
      } else if (scorePercent >= 45) {
        this.playWarHorn();
      } else {
        this.playDefeat();
      }
    },

    /**
     * Imperial Victory Fanfare (Major Triad Chords & Trumpets)
     */
    playVictory: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // D major triumphant triad: D4, F#4, A4, D5
      const notes = [
        { freq: 293.66, delay: 0.0, dur: 0.25 },
        { freq: 369.99, delay: 0.15, dur: 0.25 },
        { freq: 440.00, delay: 0.3, dur: 0.3 },
        { freq: 587.33, delay: 0.5, dur: 0.7 }
      ];

      notes.forEach(n => {
        const t = now + n.delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + n.dur + 0.05);
      });
    },

    /**
     * Somber defeat drone / minor cadence
     */
    playDefeat: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // D minor descent: D4 -> C4 -> Bb3 -> A3
      const notes = [
        { freq: 293.66, delay: 0.0 },
        { freq: 261.63, delay: 0.25 },
        { freq: 233.08, delay: 0.5 },
        { freq: 220.00, delay: 0.8 }
      ];

      notes.forEach((n, idx) => {
        const t = now + n.delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, t);

        const dur = idx === 3 ? 0.9 : 0.3;
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + dur + 0.05);
      });
    },

    /**
     * Stepper click for villager micro adjustment
     */
    playVillagerStep: function (direction) {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      const freq = direction === 'up' ? 680 : 440;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.8, now + 0.04);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.05);
    },

    /**
     * Parchment card flip swoosh for flashcards
     */
    playCardFlip: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.linearRampToValueAtTime(540, now + 0.08);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(800, now);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.13);
    }
  };

  window.AoEAudio = AoEAudio;
})();
