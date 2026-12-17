/**
 * GTA 7: Warsaw - Web Audio API procedural sound synthesizer
 * Exposes window.GTA7_Sound with play(effectName) and loop controllers.
 */
(function() {
  let audioCtx = null;
  let isMuted = false;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let engineRunning = false;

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

  const soundFx = {
    horn: function(ctx) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(440, ctx.currentTime);
      osc2.frequency.setValueAtTime(554.37, ctx.currentTime); // C#5 chord

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.65);
      osc2.stop(ctx.currentTime + 0.65);
    },

    dragon_roar: function(ctx) {
      // Procedural dragon roar: low frequency modulated noise + pitch drop
      const bufferSize = ctx.sampleRate * 1.2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 1.2);
      filter.Q.setValueAtTime(4.0, ctx.currentTime);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 1.2);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.2);

      noise.connect(filter);
      filter.connect(gain);
      osc.connect(gain);
      gain.connect(ctx.destination);

      noise.start();
      osc.start();
      noise.stop(ctx.currentTime + 1.25);
      osc.stop(ctx.currentTime + 1.25);
    },

    buy_pierogi: function(ctx) {
      // Friendly arcade cash register chime + pierogi munch crunch
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0.2, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.26);
      });

      // Quick munch sound
      const bufferSize = ctx.sampleRate * 0.15;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05));
      }
      const munch = ctx.createBufferSource();
      munch.buffer = buffer;
      const munchGain = ctx.createGain();
      munchGain.gain.setValueAtTime(0.25, now + 0.3);
      munch.connect(munchGain);
      munchGain.connect(ctx.destination);
      munch.start(now + 0.3);
    },

    mount: function(ctx) {
      // Car door slam / dragon mount thud
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.2);

      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    },

    dismount: function(ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.15);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    },

    engine_rev: function(ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(75, now);
      osc.frequency.linearRampToValueAtTime(180, now + 0.3);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.7);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.7);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  };

  const GTA7_Sound = {
    init: function() {
      getAudioContext();
      return this;
    },

    toggleMute: function() {
      isMuted = !isMuted;
      if (engineGain) {
        engineGain.gain.setValueAtTime(isMuted ? 0 : 0.05, audioCtx ? audioCtx.currentTime : 0);
      }
      return isMuted;
    },

    isMuted: function() {
      return isMuted;
    },

    play: function(effectName) {
      if (isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      if (soundFx[effectName]) {
        try {
          soundFx[effectName](ctx);
        } catch (e) {
          console.warn('[GTA7_Sound] Failed to play sound effect:', effectName, e);
        }
      } else if (effectName === 'engine') {
        soundFx.engine_rev(ctx);
      }
    },

    startEngineLoop: function() {
      if (engineRunning || isMuted) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      try {
        engineOsc = ctx.createOscillator();
        engineGain = ctx.createGain();
        engineFilter = ctx.createBiquadFilter();

        engineOsc.type = 'sawtooth';
        engineOsc.frequency.setValueAtTime(55, ctx.currentTime);

        engineFilter.type = 'lowpass';
        engineFilter.frequency.setValueAtTime(220, ctx.currentTime);

        engineGain.gain.setValueAtTime(0.04, ctx.currentTime);

        engineOsc.connect(engineFilter);
        engineFilter.connect(engineGain);
        engineGain.connect(ctx.destination);

        engineOsc.start();
        engineRunning = true;
      } catch (e) {
        console.warn('[GTA7_Sound] Engine loop start failed', e);
      }
    },

    setEngineSpeed: function(speedRatio) {
      if (!engineRunning || !engineOsc || !audioCtx) return;
      const targetFreq = 50 + Math.min(speedRatio * 130, 200);
      engineOsc.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.05);
    },

    stopEngineLoop: function() {
      if (!engineRunning) return;
      try {
        if (engineOsc) {
          engineOsc.stop();
          engineOsc.disconnect();
          engineOsc = null;
        }
      } catch (e) {}
      engineRunning = false;
    }
  };

  // Expose to window
  window.GTA7_Sound = GTA7_Sound;
  if (!window.GTA7) window.GTA7 = {};
  window.GTA7.sound = GTA7_Sound;
})();
