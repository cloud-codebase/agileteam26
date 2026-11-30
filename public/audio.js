/**
 * Retro Foil Fencing - Web Audio API Synthesizer (audio.js)
 * Implements procedural retro 8-bit / analog synthesized SFX:
 * - Blade clash/parry: metallic resonant clank
 * - Thrust: swift swoosh / white noise sweep
 * - Buzzer: authentic FIE apparatus tone for valid & off-target touches
 * - Whistle: dual-tone referee whistle for HALTE / ALLEZ
 * - Victory fanfare: triumphant retro 8-bit arpeggio chiptune
 */

(function () {
  'use strict';

  class FencingAudio {
    constructor() {
      this.ctx = null;
      this.isMuted = false;
      this.masterGain = null;
    }

    init() {
      if (!this.ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.ctx = new AudioContextClass();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.7, this.ctx.currentTime);
          this.masterGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.7, this.ctx.currentTime);
      }
      return this.isMuted;
    }

    setMute(mute) {
      this.isMuted = !!mute;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.7, this.ctx.currentTime);
      }
      return this.isMuted;
    }

    /**
     * Metallic foil blade clash / parry sound.
     * High metallic resonant clank with sharp attack and rapid decay.
     */
    playBladeClash() {
      if (this.isMuted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      // Resonant metallic high-pitch pulse
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const bandpass = this.ctx.createBiquadFilter();

      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(2600, now);
      bandpass.Q.setValueAtTime(8, now);

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(1480, now);
      osc1.frequency.exponentialRampToValueAtTime(740, now + 0.12);

      osc2.type = 'square';
      osc2.frequency.setValueAtTime(2240, now);
      osc2.frequency.exponentialRampToValueAtTime(1100, now + 0.12);

      gainNode.gain.setValueAtTime(0.5, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc1.connect(bandpass);
      osc2.connect(bandpass);
      bandpass.connect(gainNode);
      gainNode.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.2);
      osc2.stop(now + 0.2);
    }

    // Alias for DESIGN.md contract
    playClash() {
      this.playBladeClash();
    }

    /**
     * Fast swoosh sound on thrust / lunge attack.
     */
    playThrust() {
      if (this.isMuted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.15;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // White noise burst
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(800, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.15);
      filter.Q.setValueAtTime(3, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      noise.start(now);
      noise.stop(now + 0.16);
    }

    /**
     * Apparatus Buzzer for touches.
     * Authentic FIE apparatus produces a harsh electric buzzer (approx 440-520Hz for valid green/red,
     * slightly lower or harsher noise/pulse for non-valable white).
     */
    playBuzzer(isGreenValid = true, isRedValid = false, isWhiteOffTarget = false) {
      if (this.isMuted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const duration = isWhiteOffTarget ? 0.6 : 0.8;

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isWhiteOffTarget ? 1200 : 2500, now);

      if (isWhiteOffTarget) {
        // Flat duller industrial buzz
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.linearRampToValueAtTime(240, now + duration);
      } else {
        // High electric scoring buzzer
        osc.type = 'square';
        const baseFreq = isGreenValid ? 587.33 : 523.25; // D5 or C5
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.setValueAtTime(baseFreq * 0.98, now + 0.05);
      }

      gainNode.gain.setValueAtTime(0.4, now);
      gainNode.gain.setValueAtTime(0.4, now + duration - 0.1);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration);
    }

    // Aliases for DESIGN.md
    playValidTouch() {
      this.playBuzzer(true, false, false);
    }

    playOffTarget() {
      this.playBuzzer(false, false, true);
    }

    /**
     * Referee whistle for "HALTE!" / "EN GARDE!" / "ALLEZ!"
     * Dual modulated frequency oscillator simulating referee pea whistle.
     */
    playWhistle() {
      if (this.isMuted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const duration = 0.35;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      // Twin frequencies producing acoustic beating
      osc1.frequency.setValueAtTime(2450, now);
      osc1.frequency.linearRampToValueAtTime(2600, now + 0.1);
      osc1.frequency.linearRampToValueAtTime(2380, now + duration);

      osc2.frequency.setValueAtTime(2520, now);
      osc2.frequency.linearRampToValueAtTime(2670, now + 0.1);
      osc2.frequency.linearRampToValueAtTime(2450, now + duration);

      gainNode.gain.setValueAtTime(0.01, now);
      gainNode.gain.linearRampToValueAtTime(0.35, now + 0.04);
      gainNode.gain.setValueAtTime(0.32, now + duration - 0.08);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration);
      osc2.stop(now + duration);
    }

    /**
     * Victorious 8-bit retro arpeggio chiptune fanfare.
     */
    playVictoryFanfare() {
      if (this.isMuted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      // Retro triumphant fanfare notes: C5, E5, G5, C6, G5, C6
      const notes = [
        { freq: 523.25, time: 0.00, dur: 0.14 },
        { freq: 659.25, time: 0.14, dur: 0.14 },
        { freq: 783.99, time: 0.28, dur: 0.14 },
        { freq: 1046.50, time: 0.42, dur: 0.28 },
        { freq: 783.99, time: 0.70, dur: 0.14 },
        { freq: 1046.50, time: 0.84, dur: 0.60 }
      ];

      notes.forEach(note => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(note.freq, now + note.time);

        const startTime = now + note.time;
        const endTime = startTime + note.dur;

        gain.gain.setValueAtTime(0.28, startTime);
        gain.gain.setValueAtTime(0.25, endTime - 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, endTime);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(startTime);
        osc.stop(endTime);
      });
    }

    // Alias for DESIGN.md
    playFanfare() {
      this.playVictoryFanfare();
    }
  }

  // Expose globally
  const fencingAudioInstance = new FencingAudio();
  window.FencingAudio = fencingAudioInstance;

})();
