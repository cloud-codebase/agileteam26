/**
 * Retro Foil Fencing - Match Lifecycle Flow & UI Orchestrator (app.js)
 * Coordinates:
 * - FencingGame (physics loop, hit detection, right-of-way resolution)
 * - FencingAudio (synthesizers for clank, buzzers, whistles, victory fanfare)
 * - DOM Apparatus:
 *   - Lamps: #lamp-p1-green, #lamp-p1-white, #lamp-p2-white, #lamp-p2-red
 *   - Scoreboard: #score-p1, #score-p2 (First to 5 points wins)
 *   - Match Timer: #match-timer (02:00 countdown, pauses on touches/haltes)
 *   - Match Status: #match-status ("SALUTE", "EN GARDE", "PRÊTS? ALLEZ!", "TOUCHÉ", "HALTE", "VICTOIRE!")
 *   - Indicators: #priority-indicator, #round-indicator
 *   - Buttons: #btn-start, #btn-reset, #btn-mute, #btn-start-match
 *   - Overlay Screen: #overlay-screen, #overlay-title, #overlay-subtitle
 */

(function () {
  'use strict';

  const MATCH_DURATION_SECONDS = 120; // 2:00 minutes official bout
  const WINNING_SCORE = 5;

  class FencingApp {
    constructor() {
      // DOM Elements cache
      this.dom = {
        canvas: document.getElementById('piste-canvas'),
        scoreP1: document.getElementById('score-p1'),
        scoreP2: document.getElementById('score-p2'),
        matchTimer: document.getElementById('match-timer'),
        matchStatus: document.getElementById('match-status'),
        priorityIndicator: document.getElementById('priority-indicator'),
        roundIndicator: document.getElementById('round-indicator'),
        lampP1Green: document.getElementById('lamp-p1-green'),
        lampP1White: document.getElementById('lamp-p1-white'),
        lampP2White: document.getElementById('lamp-p2-white'),
        lampP2Red: document.getElementById('lamp-p2-red'),
        btnStart: document.getElementById('btn-start'),
        btnReset: document.getElementById('btn-reset'),
        btnMute: document.getElementById('btn-mute'),
        overlayScreen: document.getElementById('overlay-screen'),
        overlayTitle: document.getElementById('overlay-title'),
        overlaySubtitle: document.getElementById('overlay-subtitle'),
        btnStartMatch: document.getElementById('btn-start-match')
      };

      // Match State
      this.scoreP1 = 0;
      this.scoreP2 = 0;
      this.round = 1;
      this.timeRemaining = MATCH_DURATION_SECONDS;
      this.isMatchRunning = false;
      this.isHalte = false;
      this.isGameOver = false;

      // Intervals & Timers
      this.clockInterval = null;
      this.lampTimeout = null;
      this.refereeSequenceTimeout = null;

      // Audio & Game references
      this.audio = window.FencingAudio;
      this.game = window.FencingGame;
    }

    init() {
      // Bind game callbacks
      if (this.game && this.dom.canvas) {
        this.game.init(this.dom.canvas, this.handleGameEvent.bind(this));
      }

      // Bind UI event listeners
      this.bindControls();

      // Setup audio triggers for keys (swoosh / thrust sound)
      this.bindAudioThrustKeys();

      // Initial visual render
      this.updateScoreboardDisplay();
      this.updateTimerDisplay();
      this.updateStatusBanner('SALUTE', 'EN GARDE');

      // Sync priority indicator continuously via requestAnimationFrame or setInterval
      setInterval(this.syncPriorityDisplay.bind(this), 100);

      console.log('[FencingApp] Orchestrator successfully initialized.');
    }

    bindControls() {
      if (this.dom.btnStartMatch) {
        this.dom.btnStartMatch.addEventListener('click', () => {
          this.audio?.init();
          this.hideOverlay();
          this.startOrResumeMatch();
        });
      }

      if (this.dom.btnStart) {
        this.dom.btnStart.addEventListener('click', () => {
          this.audio?.init();
          if (this.isGameOver) {
            this.resetMatch();
          }
          this.startOrResumeMatch();
        });
      }

      if (this.dom.btnReset) {
        this.dom.btnReset.addEventListener('click', () => {
          this.audio?.init();
          this.resetMatch();
        });
      }

      if (this.dom.btnMute) {
        this.dom.btnMute.addEventListener('click', () => {
          this.audio?.init();
          const isMuted = this.audio?.toggleMute() ?? false;
          this.dom.btnMute.textContent = isMuted ? 'SFX: OFF' : 'SFX: ON';
          if (isMuted) {
            this.dom.btnMute.style.opacity = '0.6';
          } else {
            this.dom.btnMute.style.opacity = '1';
          }
        });
      }
    }

    bindAudioThrustKeys() {
      window.addEventListener('keydown', (e) => {
        if (!this.isMatchRunning || this.isHalte || this.isGameOver) return;
        const key = e.key.toLowerCase();
        const code = e.code;
        // P1 thrust key 'q' or lunge 'w'
        if (key === 'q' || key === 'w') {
          this.audio?.playThrust();
        }
        // P2 thrust key 'Space' or lunge 'ArrowUp'
        if (code === 'Space' || code === 'ArrowUp') {
          this.audio?.playThrust();
        }
      });
    }

    startOrResumeMatch() {
      if (this.isGameOver) return;

      this.audio?.init();

      if (this.isMatchRunning && !this.isHalte) {
        // Toggle pause
        this.pauseMatch();
        return;
      }

      this.isMatchRunning = true;
      this.isHalte = false;
      this.dom.btnStart.textContent = 'HALTE (PAUSE)';
      this.dom.btnStart.classList.add('active');

      this.runRefereeSequenceAllez();
    }

    pauseMatch() {
      this.isMatchRunning = false;
      this.stopClock();
      this.game?.setPaused(true);
      this.audio?.playWhistle();
      this.updateStatusBanner('HALTE!', 'PAUSED');
      this.dom.btnStart.textContent = 'ALLEZ (START)';
      this.dom.btnStart.classList.remove('active');
    }

    resetMatch() {
      this.stopClock();
      clearTimeout(this.lampTimeout);
      clearTimeout(this.refereeSequenceTimeout);

      this.scoreP1 = 0;
      this.scoreP2 = 0;
      this.round = 1;
      this.timeRemaining = MATCH_DURATION_SECONDS;
      this.isMatchRunning = false;
      this.isHalte = false;
      this.isGameOver = false;

      this.clearLamps();
      this.updateScoreboardDisplay();
      this.updateTimerDisplay();
      this.updateRoundDisplay();
      this.updateStatusBanner('EN GARDE', 'PRÊTS?');

      this.dom.btnStart.textContent = 'ALLEZ (START)';
      this.dom.btnStart.classList.remove('active');

      this.game?.resetMatch();
      this.game?.setPaused(false);
    }

    runRefereeSequenceAllez() {
      this.clearLamps();
      this.updateStatusBanner('EN GARDE', 'GET READY');
      this.game?.setPaused(false);

      if (this.refereeSequenceTimeout) clearTimeout(this.refereeSequenceTimeout);

      // 1. "EN GARDE" (0ms)
      this.refereeSequenceTimeout = setTimeout(() => {
        // 2. "PRÊTS?" (500ms)
        this.updateStatusBanner('PRÊTS?', 'READY?');

        this.refereeSequenceTimeout = setTimeout(() => {
          // 3. "ALLEZ!" & Whistle (1000ms)
          this.updateStatusBanner('ALLEZ!', 'FENCE!');
          this.audio?.playWhistle();
          this.game?.startRound();
          this.startClock();
        }, 600);
      }, 500);
    }

    startClock() {
      this.stopClock();
      this.clockInterval = setInterval(() => {
        if (this.timeRemaining > 0) {
          this.timeRemaining--;
          this.updateTimerDisplay();

          if (this.timeRemaining <= 0) {
            this.handleTimeExpiration();
          }
        }
      }, 1000);
    }

    stopClock() {
      if (this.clockInterval) {
        clearInterval(this.clockInterval);
        this.clockInterval = null;
      }
    }

    updateTimerDisplay() {
      const minutes = Math.floor(this.timeRemaining / 60);
      const seconds = this.timeRemaining % 60;
      const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      if (this.dom.matchTimer) {
        this.dom.matchTimer.textContent = formatted;
        if (this.timeRemaining <= 10 && this.timeRemaining > 0) {
          this.dom.matchTimer.style.color = '#ff3344';
          this.dom.matchTimer.style.textShadow = '0 0 16px #ff3344';
        } else {
          this.dom.matchTimer.style.color = '#39ff14';
          this.dom.matchTimer.style.textShadow = '0 0 12px rgba(57, 255, 20, 0.7)';
        }
      }
    }

    updateScoreboardDisplay() {
      if (this.dom.scoreP1) {
        this.dom.scoreP1.textContent = this.scoreP1;
      }
      if (this.dom.scoreP2) {
        this.dom.scoreP2.textContent = this.scoreP2;
      }
    }

    updateRoundDisplay() {
      if (this.dom.roundIndicator) {
        this.dom.roundIndicator.textContent = `R${this.round}`;
      }
    }

    updateStatusBanner(mainText, subText = '') {
      if (this.dom.matchStatus) {
        this.dom.matchStatus.textContent = mainText;
      }
    }

    syncPriorityDisplay() {
      if (!this.game || !this.dom.priorityIndicator) return;
      const data = this.game.getMatchData ? this.game.getMatchData() : null;
      if (!data) return;

      const p1Priority = data.p1?.hasPriority;
      const p2Priority = data.p2?.hasPriority;

      this.dom.priorityIndicator.classList.remove('priority-p1', 'priority-p2', 'priority-neutral');

      if (p1Priority && !p2Priority) {
        this.dom.priorityIndicator.textContent = 'P1 (CYAN)';
        this.dom.priorityIndicator.classList.add('priority-p1');
      } else if (p2Priority && !p1Priority) {
        this.dom.priorityIndicator.textContent = 'P2 (AMBER)';
        this.dom.priorityIndicator.classList.add('priority-p2');
      } else {
        this.dom.priorityIndicator.textContent = 'NONE';
        this.dom.priorityIndicator.classList.add('priority-neutral');
      }
    }

    clearLamps() {
      [this.dom.lampP1Green, this.dom.lampP1White, this.dom.lampP2White, this.dom.lampP2Red].forEach(lamp => {
        if (lamp) {
          lamp.classList.remove('lit-green', 'lit-red', 'lit-white', 'active');
        }
      });
    }

    triggerLamp(lampElement, activeClass, duration = 1800) {
      if (!lampElement) return;
      lampElement.classList.add(activeClass, 'active');
      if (this.lampTimeout) clearTimeout(this.lampTimeout);
      this.lampTimeout = setTimeout(() => {
        lampElement.classList.remove(activeClass, 'active');
      }, duration);
    }

    handleGameEvent(event) {
      if (this.isGameOver) return;

      const type = event.type;
      const detail = event.detail || {};

      if (type === 'PARRY') {
        // Metallic foil clash sound
        this.audio?.playBladeClash();
        const defender = detail.defender || 'P1';
        this.updateStatusBanner(`PARADE ${defender}!`, 'RIPOST ACTION');
        return;
      }

      if (type === 'TOUCH') {
        // Halte! Pause clock
        this.stopClock();
        this.isHalte = true;
        this.audio?.playWhistle();

        const scorer = detail.fencerId; // 'P1' or 'P2'

        if (scorer === 'P1') {
          this.scoreP1 = detail.scoreP1 !== undefined ? detail.scoreP1 : this.scoreP1 + 1;
          this.triggerLamp(this.dom.lampP1Green, 'lit-green', 2200);
          this.audio?.playBuzzer(true, false, false);
          this.updateStatusBanner('TOUCHÉ P1! (GREEN)', 'POINT PLAYER 1');
        } else if (scorer === 'P2') {
          this.scoreP2 = detail.scoreP2 !== undefined ? detail.scoreP2 : this.scoreP2 + 1;
          this.triggerLamp(this.dom.lampP2Red, 'lit-red', 2200);
          this.audio?.playBuzzer(false, true, false);
          this.updateStatusBanner('TOUCHÉ P2! (RED)', 'POINT PLAYER 2');
        }

        this.updateScoreboardDisplay();

        // Check Victory Condition
        if (this.scoreP1 >= WINNING_SCORE || this.scoreP2 >= WINNING_SCORE) {
          this.handleVictory(this.scoreP1 >= WINNING_SCORE ? 'P1' : 'P2');
          return;
        }

        // Auto restart next phrase after 2.5 seconds
        setTimeout(() => {
          if (this.isMatchRunning && !this.isGameOver) {
            this.round++;
            this.updateRoundDisplay();
            this.runRefereeSequenceAllez();
          }
        }, 2400);

      } else if (type === 'OFF_TARGET') {
        // Halte! Off target non-valable touch
        this.stopClock();
        this.isHalte = true;
        this.audio?.playWhistle();

        const fencerId = detail.fencerId;
        if (fencerId === 'P1') {
          this.triggerLamp(this.dom.lampP1White, 'lit-white', 1800);
        } else {
          this.triggerLamp(this.dom.lampP2White, 'lit-white', 1800);
        }

        this.audio?.playBuzzer(false, false, true);
        this.updateStatusBanner('NON-VALABLE (WHITE)', 'OFF-TARGET - HALTE');

        // Resume after halt
        setTimeout(() => {
          if (this.isMatchRunning && !this.isGameOver) {
            this.runRefereeSequenceAllez();
          }
        }, 2200);

      } else if (type === 'SIMULTANEOUS') {
        this.stopClock();
        this.isHalte = true;
        this.audio?.playWhistle();
        this.triggerLamp(this.dom.lampP1Green, 'lit-green', 1500);
        this.triggerLamp(this.dom.lampP2Red, 'lit-red', 1500);
        this.audio?.playBuzzer(true, true, false);
        this.updateStatusBanner('ATTAQUE SIMULTANÉE!', 'NO POINT - HALTE');

        setTimeout(() => {
          if (this.isMatchRunning && !this.isGameOver) {
            this.runRefereeSequenceAllez();
          }
        }, 2200);
      }
    }

    handleTimeExpiration() {
      this.stopClock();
      this.isHalte = true;
      this.audio?.playWhistle();

      let winner = null;
      if (this.scoreP1 > this.scoreP2) {
        winner = 'P1';
      } else if (this.scoreP2 > this.scoreP1) {
        winner = 'P2';
      } else {
        // Sudden death or draw: winner with higher priority or random coin toss if tied
        winner = this.game?.p1?.hasPriority ? 'P1' : 'P2';
      }

      this.handleVictory(winner, 'TIME EXPIRED');
    }

    handleVictory(winnerId, reason = 'FIRST TO 5 TOUCHES') {
      this.isGameOver = true;
      this.isMatchRunning = false;
      this.stopClock();

      this.updateStatusBanner(`VICTOIRE! ${winnerId} GAGNE!`, 'MATCH TERMINÉ');

      // Triumphant 8-bit retro fanfare
      this.audio?.playVictoryFanfare();

      // Modal overlay celebration
      const winnerName = winnerId === 'P1' ? 'PLAYER 1 (TIREUR GAUCHE)' : 'PLAYER 2 (TIREUR DROIT)';
      const winnerScore = winnerId === 'P1' ? `${this.scoreP1} - ${this.scoreP2}` : `${this.scoreP2} - ${this.scoreP1}`;

      setTimeout(() => {
        this.showOverlay(
          `VICTOIRE! ${winnerId} WINS!`,
          `Félicitations to ${winnerName}! Final score: ${this.scoreP1} - ${this.scoreP2} (${reason}). Click below for a rematch!`
        );
      }, 1000);
    }

    showOverlay(title, subtitle) {
      if (this.dom.overlayTitle) this.dom.overlayTitle.textContent = title;
      if (this.dom.overlaySubtitle) this.dom.overlaySubtitle.textContent = subtitle;
      if (this.dom.overlayScreen) {
        this.dom.overlayScreen.classList.add('is-visible');
      }
      if (this.dom.btnStartMatch) {
        this.dom.btnStartMatch.textContent = 'NOUVEAU MATCH (REMATCH)';
      }
    }

    hideOverlay() {
      if (this.dom.overlayScreen) {
        this.dom.overlayScreen.classList.remove('is-visible');
      }
    }
  }

  // Instantiate and mount on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', () => {
    window.FencingApp = new FencingApp();
    window.FencingApp.init();
  });

})();
