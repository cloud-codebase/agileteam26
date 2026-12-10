/**
 * AoE4 Strategic Matchup Trainer - Web Audio Synthesizer Sound Engine
 * Provides rich procedural medieval acoustic effects without external audio assets.
 * Handles horns, clashing swords, march drums, select clicks, victory fanfare,
 * defeat chords, siege impacts, crumbling masonry, resource chime bursts,
 * construction hammer strikes, unit command voice affirmations, hotkey chimes, and cannon blasts.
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
     * Royal war horn / clarion call for match start, rally, or age advancement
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
     * Procedural Hammer Strike for Building Construction
     * Simulates crisp wooden/metallic mallet strike on timber/stone with reverberant ring.
     */
    playHammerBuild: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Double-tap mallet strike (classic RTS construction cadence: tap.. TAP)
      [0, 0.12].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = idx === 0 ? 'triangle' : 'square';
        const baseFreq = idx === 0 ? 540 : 420;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(850, t);
        filter.Q.setValueAtTime(4.0, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.3, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.16);
      });
    },

    /**
     * Procedural Unit Command Acknowledgment Voice
     * Simulates medieval unit vocalization ("Ready", "Understood", "Marching")
     * using formant-filtered dual oscillators (simulates human vowel resonance).
     */
    playUnitAcknowledge: function (unitType = 'unit') {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const isScout = unitType === 'scout';
      const isVillager = unitType === 'villager';
      const isMilitary = !isScout && !isVillager;

      // Formants for vowel tones ('Ah'-'Oh'-'Ei')
      const basePitch = isVillager ? 220 : (isScout ? 260 : 180);
      const syllables = isMilitary ? [0, 0.11] : [0, 0.09];

      syllables.forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const filter1 = ctx.createBiquadFilter();
        const filter2 = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        const pitch = idx === 0 ? basePitch : basePitch * 1.15;
        osc.frequency.setValueAtTime(pitch, t);
        osc.frequency.exponentialRampToValueAtTime(pitch * 0.95, t + 0.1);

        // Vocal tract formant simulation (around 700Hz and 1800Hz)
        filter1.type = 'bandpass';
        filter1.frequency.setValueAtTime(idx === 0 ? 750 : 600, t);
        filter1.Q.setValueAtTime(3.0, t);

        filter2.type = 'bandpass';
        filter2.frequency.setValueAtTime(idx === 0 ? 1650 : 2100, t);
        filter2.Q.setValueAtTime(3.5, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

        osc.connect(filter1);
        osc.connect(filter2);
        filter1.connect(gain);
        filter2.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.16);
      });
    },

    /**
     * Procedural Hotkey Trigger Chime
     * Crisp, futuristic yet acoustic 2-tone feedback when a valid key combo executes
     */
    playHotkeyTrigger: function (code = 'qq') {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // High bright major sixth chime: C6 (1046.5Hz) -> A6 (1760Hz)
      const pitches = [1046.5, 1760.0];
      pitches.forEach((freq, idx) => {
        const t = now + idx * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.2);
      });
    },

    /**
     * Procedural Gunpowder Cannon Shot / Bombard Blast
     * Deep heavy muzzle blast with seismic punch and burning sulfur tail.
     */
    playCannonShot: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // 1. Heavy bass concussive punch (descends 220Hz -> 20Hz)
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(220, now);
      bassOsc.frequency.exponentialRampToValueAtTime(22, now + 0.38);

      bassGain.gain.setValueAtTime(0.45, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);

      bassOsc.start(now);
      bassOsc.stop(now + 0.5);

      // 2. Gunpowder explosion burst (filtered noise explosion)
      try {
        const bufferSize = Math.floor(ctx.sampleRate * 0.45);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = Math.exp(-i / (bufferSize * 0.25));
          data[i] = (Math.random() * 2 - 1) * env;
        }

        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.45);

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.4, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        source.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);

        source.start(now);
        source.stop(now + 0.48);
      } catch (e) {
        // Fallback oscillator
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(25, now + 0.3);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    },

    /**
     * Procedural Siege Impact / Ram Smash / Cannon Blast
     * Combines deep low-frequency seismic thud, resonant metal strike, and filtered noise burst.
     */
    playCrushImpact: function (intensity = 1.0) {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // 1. Heavy bass boom / seismic impact oscillator (ram thud)
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(160, now);
      bassOsc.frequency.exponentialRampToValueAtTime(30, now + 0.35);

      bassGain.gain.setValueAtTime(0.4 * intensity, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);

      bassOsc.start(now);
      bassOsc.stop(now + 0.45);

      // 2. High crunch / wood splinters & stone crack noise burst
      try {
        const bufferSize = Math.floor(ctx.sampleRate * 0.25);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);
        filter.frequency.exponentialRampToValueAtTime(200, now + 0.25);
        filter.Q.setValueAtTime(2.5, now);

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.35 * intensity, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        whiteNoise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);

        whiteNoise.start(now);
        whiteNoise.stop(now + 0.28);
      } catch (e) {
        const altOsc = ctx.createOscillator();
        const altGain = ctx.createGain();
        altOsc.type = 'square';
        altOsc.frequency.setValueAtTime(350, now);
        altOsc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
        altGain.gain.setValueAtTime(0.2, now);
        altGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        altOsc.connect(altGain);
        altGain.connect(ctx.destination);
        altOsc.start(now);
        altOsc.stop(now + 0.22);
      }
    },

    /**
     * Procedural Building Collapse / Masonry Rubble Crumble
     * Simulates cascading stones, collapsing wooden timber and earth tumbling down.
     */
    playBuildingCollapse: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // 1. Seismic low-end rumble (multiple staggered sub-bass waves)
      [0, 0.12, 0.28, 0.48].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        const startFreq = 110 - (idx * 15);
        osc.frequency.setValueAtTime(startFreq, t);
        osc.frequency.exponentialRampToValueAtTime(25, t + 0.45);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, t);
        filter.frequency.exponentialRampToValueAtTime(70, t + 0.45);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.35 / (idx * 0.3 + 1), t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.55);
      });

      // 2. Cascading stone clatter noise bursts (crumbling masonry)
      try {
        const totalDuration = 0.9;
        const bufferSize = Math.floor(ctx.sampleRate * totalDuration);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const tRel = i / bufferSize;
          const modulation = Math.sin(tRel * 30) * 0.4 + 0.6;
          data[i] = (Math.random() * 2 - 1) * modulation * Math.exp(-tRel * 2.2);
        }

        const rubbleSource = ctx.createBufferSource();
        rubbleSource.buffer = noiseBuffer;

        const rubbleFilter = ctx.createBiquadFilter();
        rubbleFilter.type = 'lowpass';
        rubbleFilter.frequency.setValueAtTime(1200, now);
        rubbleFilter.frequency.exponentialRampToValueAtTime(300, now + totalDuration);

        const rubbleGain = ctx.createGain();
        rubbleGain.gain.setValueAtTime(0.4, now);
        rubbleGain.gain.exponentialRampToValueAtTime(0.001, now + totalDuration);

        rubbleSource.connect(rubbleFilter);
        rubbleFilter.connect(rubbleGain);
        rubbleGain.connect(ctx.destination);

        rubbleSource.start(now);
        rubbleSource.stop(now + totalDuration + 0.05);
      } catch (e) {
        console.warn('Collapse noise synthesis error:', e);
      }
    },

    /**
     * Procedural Resource Collect Chime
     * Bright dual bell chime arpeggio triggered when plundering rubble (+Food/+Wood/+Gold/+Stone)
     */
    playResourceCollect: function () {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // Bright major ascending chime: E5 -> G#5 -> B5 -> E6
      const pitches = [659.25, 830.61, 987.77, 1318.51];
      pitches.forEach((freq, idx) => {
        const t = now + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.3);
      });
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
