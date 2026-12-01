export interface PlayerInputState {
  held: boolean;
  justPressed: boolean;
}

export interface InputSnapshot {
  p1: PlayerInputState;
  p2: PlayerInputState;
  pauseJustPressed: boolean;
  checkpointJustPressed: boolean;
  retryJustPressed: boolean;
  abilityJustPressed: boolean;
  cameraJustPressed: boolean;
}

export class InputManager {
  private p1KeyHeld = false;
  private p2KeyHeld = false;
  private p1TouchHeld = false;
  private p2TouchHeld = false;
  private p1PadHeld = false;
  private p2PadHeld = false;
  private p1AbilityPadPrev = false;

  private p1Queued = false;
  private p2Queued = false;
  private pauseQueued = false;
  private checkpointQueued = false;
  private retryQueued = false;
  private abilityQueued = false;
  private cameraQueued = false;

  private prevP1Held = false;
  private prevP2Held = false;

  private duelMode = false;
  private targetEl: HTMLElement | null = null;
  private activeTouches = new Map<number, 'p1' | 'p2'>();

  private boundKeyDown = (e: KeyboardEvent) => this.onKeyDown(e);
  private boundKeyUp = (e: KeyboardEvent) => this.onKeyUp(e);
  private boundMouseDown = (e: MouseEvent) => this.onMouseDown(e);
  private boundMouseUp = () => this.onMouseUp();
  private boundTouchStart = (e: TouchEvent) => this.onTouchStart(e);
  private boundTouchEnd = (e: TouchEvent) => this.onTouchEnd(e);

  public attach(el: HTMLElement): void {
    this.detach();
    this.targetEl = el;
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    el.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    el.addEventListener('touchstart', this.boundTouchStart, { passive: false });
    window.addEventListener('touchend', this.boundTouchEnd);
    window.addEventListener('touchcancel', this.boundTouchEnd);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    if (this.targetEl) {
      this.targetEl.removeEventListener('mousedown', this.boundMouseDown);
      this.targetEl.removeEventListener('touchstart', this.boundTouchStart);
    }
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('touchend', this.boundTouchEnd);
    window.removeEventListener('touchcancel', this.boundTouchEnd);
    this.targetEl = null;
  }

  public setDuelMode(duel: boolean): void {
    this.duelMode = duel;
  }

  public triggerAbility(): void {
    this.abilityQueued = true;
  }

  public triggerCameraSwitch(): void {
    this.cameraQueued = true;
  }

  public reset(): void {
    this.p1KeyHeld = false;
    this.p2KeyHeld = false;
    this.p1TouchHeld = false;
    this.p2TouchHeld = false;
    this.p1Queued = false;
    this.p2Queued = false;
    this.pauseQueued = false;
    this.checkpointQueued = false;
    this.retryQueued = false;
    this.abilityQueued = false;
    this.cameraQueued = false;
    this.activeTouches.clear();
  }

  public poll(): InputSnapshot {
    this.pollGamepads();

    const p1Held = this.p1KeyHeld || this.p1TouchHeld || this.p1PadHeld;
    const p2Held = this.p2KeyHeld || this.p2TouchHeld || this.p2PadHeld;

    const p1Just = this.p1Queued || (p1Held && !this.prevP1Held);
    const p2Just = this.p2Queued || (p2Held && !this.prevP2Held);

    const snap: InputSnapshot = {
      p1: { held: p1Held, justPressed: p1Just },
      p2: { held: p2Held, justPressed: p2Just },
      pauseJustPressed: this.pauseQueued,
      checkpointJustPressed: this.checkpointQueued,
      retryJustPressed: this.retryQueued,
      abilityJustPressed: this.abilityQueued,
      cameraJustPressed: this.cameraQueued,
    };

    this.prevP1Held = p1Held;
    this.prevP2Held = p2Held;
    this.p1Queued = false;
    this.p2Queued = false;
    this.pauseQueued = false;
    this.checkpointQueued = false;
    this.retryQueued = false;
    this.abilityQueued = false;
    this.cameraQueued = false;

    return snap;
  }

  public rumble(playerIdx: 0 | 1, durationMs = 90, strong = 0.4, weak = 0.25): void {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[playerIdx];
      const actuator = (pad as unknown as { vibrationActuator?: { playEffect?: (type: string, opts: object) => void } })?.vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        actuator.playEffect('dual-rumble', { startDelay: 0, duration: durationMs, weakMagnitude: weak, strongMagnitude: strong });
      } else if (navigator.vibrate) {
        navigator.vibrate(Math.min(80, durationMs));
      }
    } catch {
      // ignore
    }
  }

  private pollGamepads(): void {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const g1 = pads[0];
      const g2 = pads[1];
      this.p1PadHeld = Boolean(g1 && (g1.buttons[0]?.pressed || g1.buttons[1]?.pressed || g1.buttons[7]?.pressed || g1.buttons[12]?.pressed));
      this.p2PadHeld = Boolean(g2 && (g2.buttons[0]?.pressed || g2.buttons[1]?.pressed || g2.buttons[7]?.pressed || g2.buttons[12]?.pressed));
      const abNow = Boolean(g1 && (g1.buttons[2]?.pressed || g1.buttons[6]?.pressed));
      if (abNow && !this.p1AbilityPadPrev) this.abilityQueued = true;
      this.p1AbilityPadPrev = abNow;
    } catch {
      this.p1PadHeld = false;
      this.p2PadHeld = false;
    }
  }

  private isTypingInInput(e: KeyboardEvent): boolean {
    const tag = (e.target as HTMLElement | null)?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.isTypingInInput(e)) return;
    const code = e.code;

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) this.pauseQueued = true;
      return;
    }
    if (code === 'KeyC') {
      if (!e.repeat) this.checkpointQueued = true;
      return;
    }
    if (code === 'KeyR') {
      if (!e.repeat) this.retryQueued = true;
      return;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
      if (!e.repeat) this.abilityQueued = true;
      return;
    }
    if (code === 'KeyV') {
      if (!e.repeat) this.cameraQueued = true;
      return;
    }

    if (this.duelMode) {
      if (code === 'Space' || code === 'KeyW') {
        e.preventDefault();
        if (!this.p1KeyHeld) this.p1Queued = true;
        this.p1KeyHeld = true;
      } else if (code === 'ArrowUp' || code === 'Enter') {
        e.preventDefault();
        if (!this.p2KeyHeld) this.p2Queued = true;
        this.p2KeyHeld = true;
      }
    } else {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        e.preventDefault();
        if (!this.p1KeyHeld) this.p1Queued = true;
        this.p1KeyHeld = true;
      }
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    if (this.duelMode) {
      if (code === 'Space' || code === 'KeyW') this.p1KeyHeld = false;
      if (code === 'ArrowUp' || code === 'Enter') this.p2KeyHeld = false;
    } else {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') this.p1KeyHeld = false;
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return;
    this.p1Queued = true;
    this.p1TouchHeld = true;
  }

  private onMouseUp(): void {
    this.p1TouchHeld = false;
  }

  private onTouchStart(e: TouchEvent): void {
    if (!this.targetEl) return;
    const rect = this.targetEl.getBoundingClientRect();
    const midX = rect.left + rect.width * 0.5;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (this.duelMode) {
        const side: 'p1' | 'p2' = t.clientX >= midX ? 'p1' : 'p2';
        this.activeTouches.set(t.identifier, side);
        if (side === 'p1') {
          this.p1Queued = true;
          this.p1TouchHeld = true;
        } else {
          this.p2Queued = true;
          this.p2TouchHeld = true;
        }
      } else {
        this.activeTouches.set(t.identifier, 'p1');
        this.p1Queued = true;
        this.p1TouchHeld = true;
      }
    }
  }

  private onTouchEnd(e: TouchEvent): void {
    for (let i = 0; i < e.changedTouches.length; i++) {
      this.activeTouches.delete(e.changedTouches[i].identifier);
    }
    let hasP1 = false;
    let hasP2 = false;
    this.activeTouches.forEach((side) => {
      if (side === 'p1') hasP1 = true;
      if (side === 'p2') hasP2 = true;
    });
    this.p1TouchHeld = hasP1;
    this.p2TouchHeld = hasP2;
  }
}
