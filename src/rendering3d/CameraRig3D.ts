import * as THREE from 'three';
import { toWorldY } from './Coord3D';

export type CameraPreset = '2.5D' | 'ISO' | 'CHASE' | 'TOP';
export const CAMERA_PRESETS: CameraPreset[] = ['2.5D', 'ISO', 'CHASE', 'TOP'];

export interface CameraTargetState {
  playerY: number;
  playerVy: number;
  fever: boolean;
  turbo: boolean;
  bossActive: boolean;
  shakeEnabled: boolean;
}

/**
 * Dedicated AAA 3D Camera Rig:
 * - Responsive aspect-ratio auto-framing (works on 55" 16:9 TV, ultrawide, 4:3 tablet, mobile landscape)
 * - Smooth vertical altitude tracking with gentle dead-zone (never loses ceiling/floor in Rocket/Wave/Spider)
 * - Dynamic FOV speed-kick during FEVER / Turbo / Dash EMP
 * - Subtle banking roll in CHASE mode + directional impact shake
 */
export class CameraRig3D {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly lookCurrent = new THREE.Vector3(-3, 8.5, 0);
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();

  private preset: CameraPreset = '2.5D';
  private smoothFollowY = 4.0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private garageZoom = 1.0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public getPreset(): CameraPreset {
    return this.preset;
  }

  public cyclePreset(): CameraPreset {
    const next = (CAMERA_PRESETS.indexOf(this.preset) + 1) % CAMERA_PRESETS.length;
    this.preset = CAMERA_PRESETS[next];
    return this.preset;
  }

  public adjustGarageZoom(delta: number): void {
    this.garageZoom = Math.max(0.72, Math.min(1.45, this.garageZoom + delta));
  }

  public triggerShake(intensity: number, durSec: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, durSec);
  }

  public updateTitleCamera(dt: number, timeSec: number): void {
    this.desiredPos.set(
      -2.2 + Math.sin(timeSec * 0.42) * 2.4,
      5.4 + Math.cos(timeSec * 0.35) * 0.6,
      15.5,
    );
    this.desiredLook.set(-1.0, 2.8, 0);
    this.camera.position.lerp(this.desiredPos, Math.min(1, dt * 3.5));
    this.lookCurrent.lerp(this.desiredLook, Math.min(1, dt * 3.5));
    this.lerpFov(42, dt);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.lookCurrent);
  }

  public updateGarageCamera(dt: number): void {
    const isMobileLandscape = window.innerHeight <= 540 || (window.innerWidth <= 920 && window.innerWidth > window.innerHeight);
    if (isMobileLandscape) {
      // Shift 3D vehicle cleanly into the unobstructed left half on mobile landscape!
      this.desiredPos.set(-3.2 * this.garageZoom, 4.3 * this.garageZoom, 11.4 * this.garageZoom);
      this.desiredLook.set(3.2, 2.0, 0);
    } else {
      this.desiredPos.set(-4.0 * this.garageZoom, 4.1 * this.garageZoom, 9.4 * this.garageZoom);
      this.desiredLook.set(1.8, 2.1, 0);
    }
    this.camera.position.lerp(this.desiredPos, Math.min(1, dt * 5.5));
    this.lookCurrent.lerp(this.desiredLook, Math.min(1, dt * 5.5));
    this.lerpFov(40, dt);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.lookCurrent);
  }

  public updateGameplayCamera(dt: number, state: CameraTargetState): void {
    // Aspect compensation so narrower viewports zoom out slightly to preserve sightline
    const aspectFix = Math.max(1.0, Math.min(1.38, 1.62 / Math.max(0.8, this.camera.aspect)));

    // Smooth vertical player tracking clamped comfortably inside runway [2.5 .. 14.5]
    const rawWorldY = toWorldY(state.playerY);
    const targetFollowY = Math.max(3.0, Math.min(14.0, rawWorldY));
    this.smoothFollowY += (targetFollowY - this.smoothFollowY) * Math.min(1, dt * 4.5);

    // Directional camera shake
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0 && state.shakeEnabled) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }

    const bossZoom = state.bossActive ? 3.0 : 0;
    const fy = this.smoothFollowY;

    if (this.preset === 'ISO') {
      // Elevated 3/4 Isometric View — hero framed cleanly in lower-left third!
      this.desiredPos.set(-22.5 + sx, 13.5 + fy * 0.45 + sy, (29.5 + bossZoom) * aspectFix);
      this.desiredLook.set(-4.5, 4.2 + fy * 0.4, -2.0);
      this.camera.up.set(0, 1, 0);
    } else if (this.preset === 'CHASE') {
      // Dynamic Over-The-Shoulder Pursuit View — visceral speed down the neon runway!
      this.desiredPos.set(-27.5 + sx, 4.6 + fy * 0.65 + sy, (10.5 + bossZoom * 0.4) * aspectFix);
      this.desiredLook.set(14.0, 3.8 + fy * 0.55, 0);
      // Subtle banking roll with vertical velocity
      const roll = Math.max(-0.08, Math.min(0.08, -state.playerVy * 0.00009));
      this.camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    } else if (this.preset === 'TOP') {
      // High Tactical Angled Top-Down View — full obstacle visibility!
      this.desiredPos.set(-4.5 + sx, (32.5 + bossZoom) * aspectFix + sy, 16.5);
      this.desiredLook.set(-2.5, 5.2, -1.0);
      this.camera.up.set(0, 1, 0);
    } else {
      // 2.5D Arcade Pro — razor-sharp platforming framing with gentle vertical tracking
      this.desiredPos.set(-4.5 + sx, 7.6 + fy * 0.32 + sy, (33.5 + bossZoom) * aspectFix);
      this.desiredLook.set(-2.5, 6.8 + fy * 0.3, 0);
      this.camera.up.set(0, 1, 0);
    }

    // Smooth critically-damped tracking
    const lerpRate = Math.min(1, dt * 6.5);
    this.camera.position.lerp(this.desiredPos, lerpRate);
    this.lookCurrent.lerp(this.desiredLook, lerpRate);
    this.camera.lookAt(this.lookCurrent);

    // Dynamic FOV Speed Kick during FEVER / Turbo / Chase
    const targetFov =
      this.preset === 'CHASE'
        ? state.turbo || state.fever
          ? 56
          : 50
        : state.turbo || state.fever
          ? 47
          : 42;
    this.lerpFov(targetFov, dt);
  }

  private lerpFov(target: number, dt: number): void {
    if (Math.abs(this.camera.fov - target) > 0.05) {
      this.camera.fov += (target - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
  }
}
