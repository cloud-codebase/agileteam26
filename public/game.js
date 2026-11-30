/**
 * Retro Foil Fencing - Physics & Controls Engine (game.js)
 * Implements dual-player keyboard controls, 2D piste bounds, dynamic foil blade kinematics,
 * tip hitbox vs valid target (torso/lamé) detection, parry blade-deflection,
 * and official FIE foil Right-of-Way (Priority) resolution.
 */

(function () {
  'use strict';

  // Constants
  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 420;
  const GROUND_Y = 340; // Ground level for fencer feet
  const PISTE_LEFT = 80;
  const PISTE_RIGHT = 880;
  const PISTE_CENTER = 480;
  const WARNING_ZONE_WIDTH = 120; // 2m warning zone at piste ends
  const EN_GARDE_OFFSET = 180; // Distance from center for initial placement

  // Fencer Dimensions
  const FENCER_WIDTH = 48;
  const FENCER_HEIGHT = 90;
  const HEAD_RADIUS = 13;
  const TORSO_WIDTH = 26;
  const TORSO_HEIGHT = 42;
  const BLADE_REST_LENGTH = 70;
  const BLADE_THRUST_LENGTH = 115;
  const BLADE_LUNGE_LENGTH = 135;

  // Animation & Action States
  const STATE = {
    EN_GARDE: 'EN_GARDE',
    ADVANCE: 'ADVANCE',
    RETREAT: 'RETREAT',
    LUNGE: 'LUNGE',
    RECOVER: 'RECOVER',
    THRUST: 'THRUST',
    PARRY: 'PARRY',
    HIT_STUN: 'HIT_STUN',
    VICTORY: 'VICTORY'
  };

  class Fencer {
    constructor(id, side, initialX) {
      this.id = id; // 'P1' or 'P2'
      this.side = side; // 1 for right-facing (P1), -1 for left-facing (P2)
      this.initialX = initialX;
      this.x = initialX;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.isGrounded = true;

      // State machine
      this.state = STATE.EN_GARDE;
      this.stateTimer = 0;
      this.cooldownTimer = 0;

      // Fencing Rules Attributes
      this.hasPriority = false;
      this.priorityTimer = 0;
      this.isAttacking = false;
      this.isParrying = false;
      this.canRiposte = false;
      this.riposteTimer = 0;

      // Blade Tip coordinates (updated each frame)
      this.bladeTip = { x: 0, y: 0 };
      this.bladeBase = { x: 0, y: 0 };
      this.bladeAngle = 0; // relative angle in radians

      // Visual flash / effects
      this.hitStunTimer = 0;
      this.lastAction = 'En Garde';

      // Colors
      this.suitColor = this.side === 1 ? '#e2e8f0' : '#f1f5f9';
      this.lameColor = this.side === 1 ? '#38bdf8' : '#f87171'; // Torso metallic vest (electric foil target)
      this.accentColor = this.side === 1 ? '#0284c7' : '#dc2626';
    }

    reset(x) {
      this.x = x || this.initialX;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.isGrounded = true;
      this.state = STATE.EN_GARDE;
      this.stateTimer = 0;
      this.cooldownTimer = 0;
      this.hasPriority = false;
      this.priorityTimer = 0;
      this.isAttacking = false;
      this.isParrying = false;
      this.canRiposte = false;
      this.riposteTimer = 0;
      this.hitStunTimer = 0;
      this.lastAction = 'En Garde';
    }

    // Returns valid target area (Foil valid target: torso / lamé)
    getTargetBox() {
      // Centered on chest / torso
      const centerX = this.x;
      const centerY = this.y - 52;
      return {
        x: centerX - TORSO_WIDTH / 2,
        y: centerY - TORSO_HEIGHT / 2,
        width: TORSO_WIDTH,
        height: TORSO_HEIGHT,
        centerX: centerX,
        centerY: centerY
      };
    }

    // Returns full body bounding box for off-target touches (arms, legs, head, mask)
    getBodyBox() {
      const centerX = this.x;
      return {
        x: centerX - FENCER_WIDTH / 2,
        y: this.y - FENCER_HEIGHT,
        width: FENCER_WIDTH,
        height: FENCER_HEIGHT
      };
    }

    // Returns parry deflection line segment
    getParryGuard() {
      if (!this.isParrying) return null;
      const handX = this.x + this.side * 18;
      const handY = this.y - 50;
      return {
        x1: handX,
        y1: handY + 15,
        x2: handX + this.side * 10,
        y2: handY - 45
      };
    }

    // Input actions
    actionAdvance() {
      if (this.state === STATE.HIT_STUN || this.state === STATE.LUNGE) return;
      this.state = STATE.ADVANCE;
      this.vx = this.side * 180; // Advances toward opponent
      this.lastAction = 'Advance';
    }

    actionRetreat() {
      if (this.state === STATE.HIT_STUN || this.state === STATE.LUNGE) return;
      this.state = STATE.RETREAT;
      this.vx = -this.side * 200; // Retreats away from opponent
      // Retreating loses priority in foil!
      if (this.hasPriority) {
        this.hasPriority = false;
      }
      this.lastAction = 'Retreat';
    }

    actionLunge() {
      if (this.state === STATE.HIT_STUN || this.state === STATE.LUNGE || this.cooldownTimer > 0) return;
      this.state = STATE.LUNGE;
      this.stateTimer = 0.42; // Lunge duration
      this.cooldownTimer = 0.55;
      this.vx = this.side * 360; // Explosive burst forward
      this.isAttacking = true;
      this.hasPriority = true; // Initiating aggressive forward attack gains priority!
      this.priorityTimer = 0.7;
      this.lastAction = 'Lunge!';
    }

    actionThrust() {
      if (this.state === STATE.HIT_STUN || this.state === STATE.LUNGE || this.state === STATE.THRUST || this.cooldownTimer > 0) return;
      this.state = STATE.THRUST;
      this.stateTimer = 0.28; // Rapid straight thrust
      this.cooldownTimer = 0.35;
      this.vx = this.side * 90;
      this.isAttacking = true;
      // Thrust grants priority if opponent is not already attacking or if riposting
      if (this.canRiposte || !this.hasPriority) {
        this.hasPriority = true;
        this.priorityTimer = 0.6;
      }
      this.lastAction = this.canRiposte ? 'Riposte!' : 'Thrust!';
      this.canRiposte = false;
    }

    actionParry() {
      if (this.state === STATE.HIT_STUN || this.state === STATE.LUNGE || this.state === STATE.PARRY || this.cooldownTimer > 0) return;
      this.state = STATE.PARRY;
      this.stateTimer = 0.32; // Parry window
      this.cooldownTimer = 0.4;
      this.vx = -this.side * 40; // Slight tactical step back
      this.isParrying = true;
      this.isAttacking = false;
      this.lastAction = 'Parry (Sixte/Quarte)';
    }

    actionRecover() {
      if (this.state === STATE.LUNGE) {
        this.state = STATE.RECOVER;
        this.stateTimer = 0.2;
        this.vx = -this.side * 120;
        this.lastAction = 'Recover';
      } else if (this.state !== STATE.HIT_STUN) {
        this.state = STATE.EN_GARDE;
        this.vx = 0;
      }
    }

    stopMovement() {
      if (this.state === STATE.ADVANCE || this.state === STATE.RETREAT) {
        this.state = STATE.EN_GARDE;
        this.vx = 0;
      }
    }

    update(dt, opponent) {
      // Cooldown timers
      if (this.cooldownTimer > 0) this.cooldownTimer -= dt;
      if (this.priorityTimer > 0) {
        this.priorityTimer -= dt;
        if (this.priorityTimer <= 0 && !this.isAttacking) {
          this.hasPriority = false;
        }
      }
      if (this.riposteTimer > 0) {
        this.riposteTimer -= dt;
        if (this.riposteTimer <= 0) {
          this.canRiposte = false;
        }
      }
      if (this.hitStunTimer > 0) {
        this.hitStunTimer -= dt;
        if (this.hitStunTimer <= 0) {
          this.state = STATE.EN_GARDE;
        }
      }

      // Action state timers
      if (this.stateTimer > 0) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (this.state === STATE.LUNGE || this.state === STATE.THRUST) {
            this.isAttacking = false;
            this.state = STATE.EN_GARDE;
          } else if (this.state === STATE.PARRY) {
            this.isParrying = false;
            this.state = STATE.EN_GARDE;
          } else if (this.state === STATE.RECOVER) {
            this.state = STATE.EN_GARDE;
          }
        }
      }

      // Movement physics
      this.x += this.vx * dt;

      // Friction & damping when not actively moving
      if (this.state === STATE.EN_GARDE) {
        this.vx *= 0.82;
        if (Math.abs(this.vx) < 5) this.vx = 0;
      }

      // Piste boundary clamping
      if (this.x < PISTE_LEFT + 20) {
        this.x = PISTE_LEFT + 20;
        this.vx = 0;
      } else if (this.x > PISTE_RIGHT - 20) {
        this.x = PISTE_RIGHT - 20;
        this.vx = 0;
      }

      // Fencers cannot pass through each other (Corps-à-corps prevention)
      if (this.side === 1 && opponent) {
        const minDistance = 38;
        if (this.x > opponent.x - minDistance) {
          this.x = opponent.x - minDistance;
          this.vx = 0;
        }
      } else if (this.side === -1 && opponent) {
        const minDistance = 38;
        if (this.x < opponent.x + minDistance) {
          this.x = opponent.x + minDistance;
          this.vx = 0;
        }
      }

      // Compute Blade Kinematics
      this.updateBladeKinematics();
    }

    updateBladeKinematics() {
      // Shoulder / Hand position
      let handX = this.x + this.side * 14;
      let handY = this.y - 48;
      let bladeLen = BLADE_REST_LENGTH;
      let angle = -0.12 * this.side; // Slightly elevated point

      if (this.state === STATE.THRUST) {
        handX += this.side * 24;
        handY = this.y - 52;
        bladeLen = BLADE_THRUST_LENGTH;
        angle = 0.02 * this.side; // Level horizontal thrust
      } else if (this.state === STATE.LUNGE) {
        handX += this.side * 36;
        handY = this.y - 46;
        bladeLen = BLADE_LUNGE_LENGTH;
        angle = 0.05 * this.side; // Powerful extended line
      } else if (this.state === STATE.PARRY) {
        handX += this.side * 8;
        handY = this.y - 52;
        bladeLen = BLADE_REST_LENGTH * 0.9;
        angle = -0.9 * this.side; // High angled parry guard
      }

      this.bladeBase = { x: handX, y: handY };
      this.bladeAngle = angle;
      this.bladeTip = {
        x: handX + Math.cos(angle) * bladeLen * this.side,
        y: handY + Math.sin(angle) * bladeLen
      };
    }
  }

  // Check point in oriented/axis-aligned rectangle
  function pointInRect(px, py, rx, ry, rw, rh) {
    return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
  }

  // Line segment intersection for blade parry clash detection
  function linesIntersect(p1, p2, p3, p4) {
    function ccw(A, B, C) {
      return (C.y - A.y) * (B.x - A.x) > (B.y - A.y) * (C.x - A.x);
    }
    return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
  }

  class FencingGame {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.onEventCallback = null;
      this.isPaused = false;
      this.isRoundActive = false;

      // Fencers
      this.p1 = new Fencer('P1', 1, PISTE_CENTER - EN_GARDE_OFFSET);
      this.p2 = new Fencer('P2', -1, PISTE_CENTER + EN_GARDE_OFFSET);

      // Input tracking
      this.keysPressed = {};

      // Match scoring state
      this.scoreP1 = 0;
      this.scoreP2 = 0;
      this.targetScore = 5;

      // Visual touch spark effects
      this.sparks = [];

      // Referee & Priority banner display
      this.refereeCall = 'EN GARDE';
      this.refereeCallTimer = 1.5;

      // Animation loop
      this.lastTime = 0;
      this.animationFrameId = null;

      // Bind input handlers
      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleKeyUp = this.handleKeyUp.bind(this);
      this.loop = this.loop.bind(this);
    }

    init(canvas, onEventCallback) {
      if (!canvas) {
        console.error('[FencingGame] Canvas element required!');
        return;
      }
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onEventCallback = onEventCallback || function () {};

      // Setup window listeners
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);

      // Start position reset
      this.resetMatch();

      // Start render/physics loop
      if (!this.animationFrameId) {
        this.lastTime = performance.now();
        this.animationFrameId = requestAnimationFrame(this.loop);
      }

      console.log('[FencingGame] Initialized physics & controls engine successfully.');
    }

    destroy() {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
    }

    handleKeyDown(e) {
      if (this.isPaused) return;

      const code = e.code;
      const key = e.key;

      // Prevent default page scroll on arrow keys / space
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }

      this.keysPressed[code] = true;
      this.keysPressed[key.toLowerCase()] = true;

      if (!this.isRoundActive) return;

      // Player 1 Controls:
      // 'a'/'A': retreat left
      // 'd'/'D': advance right
      // 'w'/'W': lunge forward
      // 's'/'S': recover/step back
      // 'q'/'Q': thrust/push attack
      // 'e'/'E': parry/blade block
      if (key === 'w' || key === 'W') {
        this.p1.actionLunge();
      } else if (key === 's' || key === 'S') {
        this.p1.actionRecover();
      } else if (key === 'q' || key === 'Q') {
        this.p1.actionThrust();
      } else if (key === 'e' || key === 'E') {
        this.p1.actionParry();
      }

      // Player 2 Controls:
      // 'ArrowLeft': advance left (towards P1)
      // 'ArrowRight': retreat right (away from P1)
      // 'ArrowUp': lunge forward
      // 'ArrowDown': recover
      // ' ' (Space): thrust/push attack
      // '/' : parry/blade block
      if (code === 'ArrowUp') {
        this.p2.actionLunge();
      } else if (code === 'ArrowDown') {
        this.p2.actionRecover();
      } else if (code === 'Space') {
        this.p2.actionThrust();
      } else if (key === '/' || code === 'Slash') {
        this.p2.actionParry();
      }
    }

    handleKeyUp(e) {
      const code = e.code;
      const key = e.key;
      delete this.keysPressed[code];
      delete this.keysPressed[key.toLowerCase()];

      if (!this.isRoundActive) return;

      if (key === 'a' || key === 'A' || key === 'd' || key === 'D') {
        this.p1.stopMovement();
      }
      if (code === 'ArrowLeft' || code === 'ArrowRight') {
        this.p2.stopMovement();
      }
    }

    processContinuousInputs() {
      if (!this.isRoundActive) return;

      // P1 Continuous movement
      if (this.p1.state !== STATE.LUNGE && this.p1.state !== STATE.THRUST && this.p1.state !== STATE.HIT_STUN) {
        if (this.keysPressed['d']) {
          this.p1.actionAdvance();
        } else if (this.keysPressed['a']) {
          this.p1.actionRetreat();
        }
      }

      // P2 Continuous movement
      // P2 faces left: ArrowLeft moves left (advance towards P1), ArrowRight moves right (retreat)
      if (this.p2.state !== STATE.LUNGE && this.p2.state !== STATE.THRUST && this.p2.state !== STATE.HIT_STUN) {
        if (this.keysPressed['ArrowLeft']) {
          this.p2.actionAdvance();
        } else if (this.keysPressed['ArrowRight']) {
          this.p2.actionRetreat();
        }
      }
    }

    startRound() {
      this.p1.reset(PISTE_CENTER - EN_GARDE_OFFSET);
      this.p2.reset(PISTE_CENTER + EN_GARDE_OFFSET);
      this.isRoundActive = true;
      this.refereeCall = 'ALLEZ!';
      this.refereeCallTimer = 1.0;
      this.sparks = [];
    }

    resetMatch() {
      this.scoreP1 = 0;
      this.scoreP2 = 0;
      this.isRoundActive = false;
      this.refereeCall = 'EN GARDE';
      this.refereeCallTimer = 2.0;
      this.p1.reset(PISTE_CENTER - EN_GARDE_OFFSET);
      this.p2.reset(PISTE_CENTER + EN_GARDE_OFFSET);
      this.sparks = [];
    }

    setPaused(paused) {
      this.isPaused = !!paused;
    }

    setRefereeCall(text, duration = 1.2) {
      this.refereeCall = text;
      this.refereeCallTimer = duration;
    }

    addSpark(x, y, color = '#fef08a') {
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 120;
        this.sparks.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: color,
          life: 0.35,
          maxLife: 0.35,
          size: 2 + Math.random() * 3
        });
      }
    }

    // Check hitboxes, parries, and right-of-way resolution
    resolveFencingInteractions() {
      if (!this.isRoundActive) return;

      const p1 = this.p1;
      const p2 = this.p2;

      // 1. Blade-on-Blade Contact / Parry Deflection Check
      const p1ParryGuard = p1.getParryGuard();
      const p2ParryGuard = p2.getParryGuard();

      // Check if P1 parries P2's attack
      if (p1.isParrying && p2.isAttacking) {
        const p2BladeBase = p2.bladeBase;
        const p2BladeTip = p2.bladeTip;
        if (linesIntersect(p1ParryGuard, { x: p1ParryGuard.x2, y: p1ParryGuard.y2 }, p2BladeBase, p2BladeTip)) {
          // P1 successfully parries P2!
          p2.isAttacking = false;
          p2.hasPriority = false;
          p2.hitStunTimer = 0.25;
          p1.hasPriority = true; // Priority transfers to P1 (Riposte!)
          p1.canRiposte = true;
          p1.riposteTimer = 0.9;
          this.addSpark((p1.bladeTip.x + p2.bladeTip.x) / 2, (p1.bladeTip.y + p2.bladeTip.y) / 2, '#38bdf8');
          this.setRefereeCall('PARADE P1!');
          this.onEventCallback({ type: 'PARRY', detail: { defender: 'P1', attacker: 'P2' } });
          return;
        }
      }

      // Check if P2 parries P1's attack
      if (p2.isParrying && p1.isAttacking) {
        const p1BladeBase = p1.bladeBase;
        const p1BladeTip = p1.bladeTip;
        if (linesIntersect(p2ParryGuard, { x: p2ParryGuard.x2, y: p2ParryGuard.y2 }, p1BladeBase, p1BladeTip)) {
          // P2 successfully parries P1!
          p1.isAttacking = false;
          p1.hasPriority = false;
          p1.hitStunTimer = 0.25;
          p2.hasPriority = true; // Priority transfers to P2 (Riposte!)
          p2.canRiposte = true;
          p2.riposteTimer = 0.9;
          this.addSpark((p1.bladeTip.x + p2.bladeTip.x) / 2, (p1.bladeTip.y + p2.bladeTip.y) / 2, '#f87171');
          this.setRefereeCall('PARADE P2!');
          this.onEventCallback({ type: 'PARRY', detail: { defender: 'P2', attacker: 'P1' } });
          return;
        }
      }

      // 2. Touch Detection: Tip Hitbox vs Target
      const p1Target = p1.getTargetBox();
      const p2Target = p2.getTargetBox();
      const p1Body = p1.getBodyBox();
      const p2Body = p2.getBodyBox();

      let p1HitValid = false;
      let p1HitOffTarget = false;
      let p2HitValid = false;
      let p2HitOffTarget = false;

      // P1 touches P2?
      if (p1.isAttacking) {
        if (pointInRect(p1.bladeTip.x, p1.bladeTip.y, p2Target.x, p2Target.y, p2Target.width, p2Target.height)) {
          p1HitValid = true;
        } else if (pointInRect(p1.bladeTip.x, p1.bladeTip.y, p2Body.x, p2Body.y, p2Body.width, p2Body.height)) {
          p1HitOffTarget = true;
        }
      }

      // P2 touches P1?
      if (p2.isAttacking) {
        if (pointInRect(p2.bladeTip.x, p2.bladeTip.y, p1Target.x, p1Target.y, p1Target.width, p1Target.height)) {
          p2HitValid = true;
        } else if (pointInRect(p2.bladeTip.x, p2.bladeTip.y, p1Body.x, p1Body.y, p1Body.width, p1Body.height)) {
          p2HitOffTarget = true;
        }
      }

      if (!p1HitValid && !p1HitOffTarget && !p2HitValid && !p2HitOffTarget) {
        return; // No contact made this frame
      }

      // 3. Right-of-Way (Priority) & Double Touch Resolution
      this.isRoundActive = false; // Freeze fencing action on touch call

      // Double Touch (Coup Double) in Foil:
      if ((p1HitValid || p1HitOffTarget) && (p2HitValid || p2HitOffTarget)) {
        if (p1.hasPriority && !p2.hasPriority) {
          // P1 had right-of-way!
          if (p1HitValid) {
            this.scoreP1++;
            this.setRefereeCall('TOUCHÉ P1 (PRIORITY)');
            this.addSpark(p1.bladeTip.x, p1.bladeTip.y, '#22c55e');
            this.onEventCallback({
              type: 'TOUCH',
              detail: { fencerId: 'P1', isValidTarget: true, hasPriority: true, scoreP1: this.scoreP1, scoreP2: this.scoreP2 }
            });
          } else {
            // Off-target stops the phrase without score
            this.setRefereeCall('NON-VALABLE P1');
            this.onEventCallback({
              type: 'OFF_TARGET',
              detail: { fencerId: 'P1', isValidTarget: false, hasPriority: true }
            });
          }
        } else if (p2.hasPriority && !p1.hasPriority) {
          // P2 had right-of-way!
          if (p2HitValid) {
            this.scoreP2++;
            this.setRefereeCall('TOUCHÉ P2 (PRIORITY)');
            this.addSpark(p2.bladeTip.x, p2.bladeTip.y, '#ef4444');
            this.onEventCallback({
              type: 'TOUCH',
              detail: { fencerId: 'P2', isValidTarget: true, hasPriority: true, scoreP1: this.scoreP1, scoreP2: this.scoreP2 }
            });
          } else {
            this.setRefereeCall('NON-VALABLE P2');
            this.onEventCallback({
              type: 'OFF_TARGET',
              detail: { fencerId: 'P2', isValidTarget: false, hasPriority: true }
            });
          }
        } else {
          // Simultaneous Attack (Attaque Simultanée): No point awarded!
          this.setRefereeCall('ATTAQUE SIMULTANÉE!');
          this.onEventCallback({
            type: 'SIMULTANEOUS',
            detail: { scoreP1: this.scoreP1, scoreP2: this.scoreP2 }
          });
        }
        return;
      }

      // Single Touch Resolution
      if (p1HitValid) {
        this.scoreP1++;
        this.setRefereeCall('TOUCHÉ P1!');
        this.addSpark(p1.bladeTip.x, p1.bladeTip.y, '#22c55e');
        this.onEventCallback({
          type: 'TOUCH',
          detail: { fencerId: 'P1', isValidTarget: true, hasPriority: p1.hasPriority, scoreP1: this.scoreP1, scoreP2: this.scoreP2 }
        });
      } else if (p1HitOffTarget) {
        this.setRefereeCall('NON-VALABLE (WHITE)');
        this.onEventCallback({
          type: 'OFF_TARGET',
          detail: { fencerId: 'P1', isValidTarget: false, hasPriority: p1.hasPriority }
        });
      } else if (p2HitValid) {
        this.scoreP2++;
        this.setRefereeCall('TOUCHÉ P2!');
        this.addSpark(p2.bladeTip.x, p2.bladeTip.y, '#ef4444');
        this.onEventCallback({
          type: 'TOUCH',
          detail: { fencerId: 'P2', isValidTarget: true, hasPriority: p2.hasPriority, scoreP1: this.scoreP1, scoreP2: this.scoreP2 }
        });
      } else if (p2HitOffTarget) {
        this.setRefereeCall('NON-VALABLE (WHITE)');
        this.onEventCallback({
          type: 'OFF_TARGET',
          detail: { fencerId: 'P2', isValidTarget: false, hasPriority: p2.hasPriority }
        });
      }
    }

    update(dt) {
      if (this.isPaused) return;

      this.processContinuousInputs();

      this.p1.update(dt, this.p2);
      this.p2.update(dt, this.p1);

      this.resolveFencingInteractions();

      // Update particle sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }

      // Referee banner countdown
      if (this.refereeCallTimer > 0) {
        this.refereeCallTimer -= dt;
      }
    }

    render() {
      const ctx = this.ctx;
      if (!ctx) return;

      // Clear Canvas
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // 1. Draw Piste Strip (Authentic metallic conductive strip)
      this.renderPiste(ctx);

      // 2. Draw Priority (Right-of-Way) Indicators
      this.renderPriorityHUD(ctx);

      // 3. Draw Fencers
      this.renderFencer(ctx, this.p1);
      this.renderFencer(ctx, this.p2);

      // 4. Draw Blade Collision Sparks
      for (const s of this.sparks) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }

      // 5. Draw Referee Callout Banner
      if (this.refereeCall && this.refereeCallTimer > 0) {
        this.renderRefereeCall(ctx);
      }
    }

    renderPiste(ctx) {
      const pisteY = GROUND_Y;
      const pisteHeight = 28;

      // Piste base background (textured metallic grid)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(PISTE_LEFT, pisteY, PISTE_RIGHT - PISTE_LEFT, pisteHeight);

      // Warning Zones (Outer 2 meters at each end)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)'; // Red warning zone
      ctx.fillRect(PISTE_LEFT, pisteY, WARNING_ZONE_WIDTH, pisteHeight);
      ctx.fillRect(PISTE_RIGHT - WARNING_ZONE_WIDTH, pisteY, WARNING_ZONE_WIDTH, pisteHeight);

      // Center strip metallic plate
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(PISTE_LEFT, pisteY, PISTE_RIGHT - PISTE_LEFT, pisteHeight);

      // Strip Hatching (arcade style)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = PISTE_LEFT + 20; x < PISTE_RIGHT; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, pisteY);
        ctx.lineTo(x - 10, pisteY + pisteHeight);
        ctx.stroke();
      }

      // Center Line (Ligne médiane)
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(PISTE_CENTER, pisteY - 14);
      ctx.lineTo(PISTE_CENTER, pisteY + pisteHeight);
      ctx.stroke();

      // En-Garde Lines (Lignes de mise en garde - 2 meters from center)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      // P1 En Garde line
      ctx.beginPath();
      ctx.moveTo(PISTE_CENTER - EN_GARDE_OFFSET, pisteY - 8);
      ctx.lineTo(PISTE_CENTER - EN_GARDE_OFFSET, pisteY + pisteHeight);
      ctx.stroke();

      // P2 En Garde line
      ctx.strokeStyle = '#f87171';
      ctx.beginPath();
      ctx.moveTo(PISTE_CENTER + EN_GARDE_OFFSET, pisteY - 8);
      ctx.lineTo(PISTE_CENTER + EN_GARDE_OFFSET, pisteY + pisteHeight);
      ctx.stroke();

      // Warning Line markers (Lignes d'avertissement)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PISTE_LEFT + WARNING_ZONE_WIDTH, pisteY);
      ctx.lineTo(PISTE_LEFT + WARNING_ZONE_WIDTH, pisteY + pisteHeight);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(PISTE_RIGHT - WARNING_ZONE_WIDTH, pisteY);
      ctx.lineTo(PISTE_RIGHT - WARNING_ZONE_WIDTH, pisteY + pisteHeight);
      ctx.stroke();

      // Piste labels
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText('AVERTISSEMENT', PISTE_LEFT + WARNING_ZONE_WIDTH / 2, pisteY + 18);
      ctx.fillText('AVERTISSEMENT', PISTE_RIGHT - WARNING_ZONE_WIDTH / 2, pisteY + 18);
      ctx.fillText('CENTRE', PISTE_CENTER, pisteY + 44);
    }

    renderPriorityHUD(ctx) {
      // Right-of-Way / Priority Badge over fencers
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';

      if (this.p1.hasPriority) {
        ctx.fillStyle = '#22c55e';
        ctx.fillText('★ PRIORITY ★', this.p1.x, this.p1.y - FENCER_HEIGHT - 18);
      }
      if (this.p2.hasPriority) {
        ctx.fillStyle = '#ef4444';
        ctx.fillText('★ PRIORITY ★', this.p2.x, this.p2.y - FENCER_HEIGHT - 18);
      }
    }

    renderFencer(ctx, fencer) {
      const x = fencer.x;
      const y = fencer.y;
      const side = fencer.side;
      const state = fencer.state;

      ctx.save();

      // Shadow on piste
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      const shadowW = state === STATE.LUNGE ? 60 : 36;
      ctx.ellipse(x, y + 2, shadowW, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. Legs & Stance
      ctx.strokeStyle = fencer.suitColor;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (state === STATE.LUNGE) {
        // Front leg deep bend forward
        ctx.beginPath();
        ctx.moveTo(x, y - 36);
        ctx.lineTo(x + side * 28, y - 24);
        ctx.lineTo(x + side * 34, y);
        ctx.stroke();

        // Back leg straight extension backward
        ctx.beginPath();
        ctx.moveTo(x, y - 36);
        ctx.lineTo(x - side * 22, y - 14);
        ctx.lineTo(x - side * 44, y);
        ctx.stroke();
      } else {
        // En garde stance (bent knees)
        ctx.beginPath();
        ctx.moveTo(x, y - 34);
        ctx.lineTo(x + side * 12, y - 18);
        ctx.lineTo(x + side * 16, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x, y - 34);
        ctx.lineTo(x - side * 12, y - 18);
        ctx.lineTo(x - side * 16, y);
        ctx.stroke();
      }

      // 2. Torso (Lamé conductive metallic jacket - target zone!)
      const target = fencer.getTargetBox();
      ctx.fillStyle = fencer.lameColor;
      ctx.fillRect(target.x, target.y, target.width, target.height);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(target.x, target.y, target.width, target.height);

      // Lamé metallic weave retro scanline
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(target.x + 2, target.y + 4, target.width - 4, 3);
      ctx.fillRect(target.x + 2, target.y + 12, target.width - 4, 3);

      // 3. Fencing Mask / Head
      const headCenterY = y - 66;
      ctx.fillStyle = '#334155'; // Black mesh mask
      ctx.beginPath();
      ctx.arc(x + side * 4, headCenterY, HEAD_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Mask mesh highlight
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x + side * 6, headCenterY - 6, 4, 12);

      // 4. Non-weapon arm (Rear balance arm arched up)
      ctx.strokeStyle = fencer.suitColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - side * 6, y - 56);
      if (state === STATE.LUNGE) {
        // Thrown back for balance in lunge
        ctx.lineTo(x - side * 28, y - 48);
        ctx.lineTo(x - side * 42, y - 36);
      } else {
        // High arch en-garde
        ctx.lineTo(x - side * 16, y - 68);
        ctx.lineTo(x - side * 12, y - 76);
      }
      ctx.stroke();

      // 5. Weapon Arm & Foil Blade
      const hX = fencer.bladeBase.x;
      const hY = fencer.bladeBase.y;

      // Arm leading to hand
      ctx.strokeStyle = fencer.suitColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + side * 6, y - 54);
      ctx.lineTo(hX, hY);
      ctx.stroke();

      // Foil Guard (Coquille bell guard)
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(hX, hY, 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Flexible Steel Blade
      const tX = fencer.bladeTip.x;
      const tY = fencer.bladeTip.y;

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hX, hY);
      // Slight authentic blade bend curve when lunging or thrusting
      if (state === STATE.LUNGE || state === STATE.THRUST) {
        const midX = (hX + tX) / 2;
        const midY = (hY + tY) / 2 - 4;
        ctx.quadraticCurveTo(midX, midY, tX, tY);
      } else {
        ctx.lineTo(tX, tY);
      }
      ctx.stroke();

      // Foil Tip / Push Button (Mouche)
      ctx.fillStyle = fencer.isAttacking ? '#fbbf24' : '#ef4444';
      ctx.beginPath();
      ctx.arc(tX, tY, 3, 0, Math.PI * 2);
      ctx.fill();

      // Parry Guard Indicator
      if (fencer.isParrying) {
        const guard = fencer.getParryGuard();
        if (guard) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(guard.x1, guard.y1);
          ctx.lineTo(guard.x2, guard.y2);
          ctx.stroke();
        }
      }

      // Label below fencer
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText(fencer.id, x, y + 16);

      ctx.restore();
    }

    renderRefereeCall(ctx) {
      ctx.save();
      ctx.font = 'bold 22px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(CANVAS_WIDTH / 2 - 190, 24, 380, 42);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(CANVAS_WIDTH / 2 - 190, 24, 380, 42);

      ctx.fillStyle = '#fef08a';
      ctx.fillText(this.refereeCall, CANVAS_WIDTH / 2, 53);
      ctx.restore();
    }

    loop(currentTime) {
      const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1);
      this.lastTime = currentTime;

      this.update(dt);
      this.render();

      this.animationFrameId = requestAnimationFrame(this.loop);
    }

    getMatchData() {
      return {
        scoreP1: this.scoreP1,
        scoreP2: this.scoreP2,
        isRoundActive: this.isRoundActive,
        isPaused: this.isPaused,
        p1: {
          x: this.p1.x,
          state: this.p1.state,
          hasPriority: this.p1.hasPriority,
          isAttacking: this.p1.isAttacking
        },
        p2: {
          x: this.p2.x,
          state: this.p2.state,
          hasPriority: this.p2.hasPriority,
          isAttacking: this.p2.isAttacking
        }
      };
    }
  }

  // Global exposure per DESIGN.md
  window.FencingGame = new FencingGame();

})();
