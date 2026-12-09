/**
 * Master Game Orchestrator
 * The 13 Years' War (1454–1466) — North & South Retro Strategy
 * Binds:
 * - Server REST state sync via relative fetch ('api/game-state', 'api/action', 'api/reset')
 * - Strategic campaign map (map.js -> window.CampaignMap)
 * - Real-time arcade battles & sieges (battle.js -> window.ArcadeBattle)
 * - Procedural Web Audio triggers (audio.js -> window.AudioEngine)
 * - Defensive Modal Codex dismissal & initialization
 * - End-game victory condition checks & treaty screens
 */

(function () {
  'use strict';

  const GameMaster = {
    syncInterval: null,
    isOnline: false,

    init: function () {
      console.log('[GameMaster] Initializing Thirteen Years\' War Orchestrator...');
      this.bindModalDismissal();
      this.bindGlobalEvents();
      this.syncWithBackend();

      // Hook campaign map action delegates to synchronize with server REST
      this.hookCampaignMap();

      window.GameMaster = this;
    },

    /**
     * Robust, defensive modal dismissal handlers:
     * - Close button: #btn-close-codex or any .btn-close
     * - Secondary action button: #btn-codex-dismiss ("TO ARMS! ENTER CAMPAIGN")
     * - Backdrop click: e.target === modalEl
     * - Global Escape key press
     * - First user gesture WebAudio resumption & fanfare/sfx
     */
    bindModalDismissal: function () {
      const modal = document.getElementById('modal-codex');
      const btnClose = document.getElementById('btn-close-codex');
      const btnDismiss = document.getElementById('btn-codex-dismiss');
      const btnRulesToggle = document.getElementById('btn-rules-toggle');

      const dismissModal = (triggerSfx) => {
        if (modal) {
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
        }
        // Unlock / resume WebAudio on first gesture
        if (window.AudioEngine && typeof window.AudioEngine.resume === 'function') {
          window.AudioEngine.resume();
        }
        if (triggerSfx && window.AudioEngine && typeof window.AudioEngine.playSfx === 'function') {
          window.AudioEngine.playSfx('march');
        }
      };

      const openModal = () => {
        if (modal) {
          modal.classList.remove('hidden');
          modal.setAttribute('aria-hidden', 'false');
        }
        if (window.AudioEngine && typeof window.AudioEngine.resume === 'function') {
          window.AudioEngine.resume();
        }
      };

      // 1. Primary 'X' close button
      if (btnClose) {
        btnClose.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          dismissModal(false);
        });
      }

      // Also support any element with .btn-close defensively
      document.querySelectorAll('.btn-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          dismissModal(false);
        });
      });

      // 2. Secondary prominent "TO ARMS!" button
      if (btnDismiss) {
        btnDismiss.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          dismissModal(true);
        });
      }

      // 3. Direct click on backdrop overlay (e.target === modal)
      if (modal) {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            dismissModal(false);
          }
        });
      }

      // 4. Global Escape key dismiss
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'Esc') {
          if (modal && !modal.classList.contains('hidden')) {
            dismissModal(false);
          }
        }
      });

      // 5. Header CODEX toggle button to re-open modal
      if (btnRulesToggle) {
        btnRulesToggle.addEventListener('click', (e) => {
          e.preventDefault();
          openModal();
        });
      }

      // Expose dismissCodex helper globally
      window.dismissCodex = () => dismissModal(false);
      window.openCodex = openModal;
    },

    bindGlobalEvents: function () {
      // Hotseat button
      const btnHotseat = document.getElementById('btn-mode-hotseat');
      if (btnHotseat) {
        btnHotseat.addEventListener('click', () => {
          this.setCampaignMode('HOTSEAT');
          if (window.AudioEngine) {
            window.AudioEngine.resume();
            window.AudioEngine.playSfx('fanfare');
          }
        });
      }

      // AI button
      const btnAI = document.getElementById('btn-mode-ai');
      if (btnAI) {
        btnAI.addEventListener('click', () => {
          this.setCampaignMode('AI');
          if (window.AudioEngine) {
            window.AudioEngine.resume();
            window.AudioEngine.playSfx('fanfare');
          }
        });
      }

      // Restart / New Campaign button
      const btnRestart = document.getElementById('btn-restart');
      if (btnRestart) {
        btnRestart.addEventListener('click', () => {
          this.restartCampaign();
        });
      }
    },

    hookCampaignMap: function () {
      if (!window.CampaignMap) {
        setTimeout(() => this.hookCampaignMap(), 100);
        return;
      }

      const map = window.CampaignMap;

      // Wrap map.executeMoveOrder to push actions to backend
      const originalExecuteMove = map.executeMoveOrder.bind(map);
      map.executeMoveOrder = (army, destNode) => {
        originalExecuteMove(army, destNode);
        this.postAction('MOVE', {
          armyId: army.id,
          targetProvinceId: destNode.id
        });
      };

      // Wrap map.endTurn to push actions to backend
      const originalEndTurn = map.endTurn.bind(map);
      map.endTurn = () => {
        originalEndTurn();
        this.postAction('END_TURN', {});
      };

      // Wrap map.resolveArcadeBattle to inform server
      const originalResolveBattle = map.resolveArcadeBattle.bind(map);
      map.resolveArcadeBattle = (attacker, defender, winnerFaction, location) => {
        originalResolveBattle(attacker, defender, winnerFaction, location);
        this.postAction('RESOLVE_BATTLE', {
          winnerFaction: winnerFaction,
          provinceId: location.id
        });
      };

      // Connect ArcadeBattle resolution directly to CampaignMap
      if (window.ArcadeBattle) {
        console.log('[GameMaster] ArcadeBattle engine bound successfully.');
      }
    },

    // Subpath-safe relative fetch to backend ('api/game-state')
    syncWithBackend: function () {
      fetch('api/game-state')
        .then(res => {
          if (!res.ok) throw new Error('Network response not ok: ' + res.status);
          return res.json();
        })
        .then(serverState => {
          this.isOnline = true;
          console.log('[GameMaster] Synced state with server:', serverState);

          if (window.CampaignMap && serverState.provinces) {
            // Reconcile treasury if defined
            if (serverState.factions && serverState.factions.POLAND) {
              window.CampaignMap.state.factions.POLAND.treasury = serverState.factions.POLAND.treasury;
              window.CampaignMap.state.factions.TEUTONIC.treasury = serverState.factions.TEUTONIC.treasury;
              window.CampaignMap.updateHUD();
            }
          }
        })
        .catch(err => {
          console.log('[GameMaster] Standalone frontend mode or backend offline:', err.message);
          this.isOnline = false;
        });
    },

    postAction: function (actionType, payload) {
      if (!this.isOnline) return;

      fetch('api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: actionType, payload: payload })
      })
        .then(res => res.json())
        .then(updatedState => {
          if (updatedState && updatedState.logs && updatedState.logs.length > 0) {
            const latestLog = updatedState.logs[updatedState.logs.length - 1];
            if (window.CampaignMap && typeof window.CampaignMap.logChronicle === 'function') {
              window.CampaignMap.logChronicle(`🌐 ${latestLog}`);
            }
          }
        })
        .catch(err => {
          console.warn('[GameMaster] Action dispatch error:', err);
        });
    },

    setCampaignMode: function (mode) {
      if (window.CampaignMap) {
        window.CampaignMap.state.mode = mode;
      }
      this.postAction('SET_MODE', { mode: mode });
    },

    restartCampaign: function () {
      fetch('api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'HOTSEAT' })
      })
        .then(() => {
          window.location.reload();
        })
        .catch(() => {
          window.location.reload();
        });
    }
  };

  // Safe DOMContentLoaded initialization
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => GameMaster.init());
  } else {
    GameMaster.init();
  }

})();
