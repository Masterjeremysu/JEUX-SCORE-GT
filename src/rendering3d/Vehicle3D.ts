import * as THREE from 'three';
import { SKINS, type PlayMode, type SkinDef, type SkinId } from '../config/constants';
import type { PlayerPhysicsState } from '../engine/PhysicsController';
import { toWorldSize, toWorldX, toWorldY } from './Coord3D';

export function getSkinDef(id: SkinId): SkinDef {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

/**
 * Real 3D PBR Articulated Player Vehicle Renderer:
 * - 5 distinct 3D assemblies (Fenwick GT 25, Rocket GT 25, Flip-Ball Gyro, Wave Laser Dart, Spider Hexapod)
 * - Real spinning 3D alloy wheels, articulated tilting forks, pulsing plasma thruster, glowing LED headlight
 * - PBR Metallic/Emissive Skin system (including animated prismatic Diamant 25 Ans)
 * - 3D Shield Dome, 100% Platinum Orbiting Stars & Golden Crown, Spider vertical lightning beam
 */
export class Vehicle3D {
  public readonly root = new THREE.Group();

  private readonly fenwickGroup = new THREE.Group();
  private readonly rocketGroup = new THREE.Group();
  private readonly ballGroup = new THREE.Group();
  private readonly waveGroup = new THREE.Group();
  private readonly spiderGroup = new THREE.Group();

  private readonly wheels: THREE.Mesh[] = [];
  private readonly forksGroup = new THREE.Group();
  private readonly rocketFlame: THREE.Mesh;
  private readonly ballRings: THREE.Mesh[] = [];
  private readonly spiderLegs: THREE.Group[] = [];

  private readonly shieldMesh: THREE.Mesh;
  private readonly platinumGroup = new THREE.Group();
  private readonly headlight: THREE.PointLight;
  private readonly spiderBeam: THREE.Mesh;
  private readonly waveLine: THREE.Line;
  private readonly waveGeo: THREE.BufferGeometry;
  private readonly wavePos = new Float32Array(54 * 3);

  private readonly matBody1: THREE.MeshStandardMaterial;
  private readonly matBody2: THREE.MeshStandardMaterial;
  private readonly matStripe: THREE.MeshStandardMaterial;
  private readonly matGlow: THREE.MeshStandardMaterial;

  private currentSkin: SkinId = 'classic';
  private isP2: boolean;

  constructor(scene: THREE.Scene, isP2 = false) {
    this.isP2 = isP2;

    this.matBody1 = new THREE.MeshStandardMaterial({
      color: isP2 ? 0x0f172a : 0x0c1e3a,
      metalness: 0.65,
      roughness: 0.25,
    });
    this.matBody2 = new THREE.MeshStandardMaterial({
      color: isP2 ? 0x06b6d4 : 0xe11d48,
      metalness: 0.55,
      roughness: 0.22,
    });
    this.matStripe = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: isP2 ? 0x22d3ee : 0xf5ca4c,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.2,
    });
    this.matGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });

    const matDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.45 });
    const matSteel = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xd4a017,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });

    // =========================================================================
    // 1. FENWICK GT 25 ANS (3D Sport Forklift)
    // =========================================================================
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.45), this.matBody1);
    chassis.position.set(-0.2, -0.15, 0);
    chassis.castShadow = true;
    this.fenwickGroup.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 1.5), this.matBody2);
    hood.position.set(-0.35, 0.25, 0);
    this.fenwickGroup.add(hood);

    const racingStripe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 1.54), this.matStripe);
    racingStripe.position.set(-0.35, 0.08, 0);
    this.fenwickGroup.add(racingStripe);

    // Roll-cage pillars
    const pillarGeo = new THREE.BoxGeometry(0.12, 1.05, 0.12);
    for (const [px, pz] of [
      [-1.0, 0.58],
      [-1.0, -0.58],
      [0.25, 0.58],
      [0.25, -0.58],
    ]) {
      const p = new THREE.Mesh(pillarGeo, matDark);
      p.position.set(px, 0.82, pz);
      this.fenwickGroup.add(p);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 1.32), this.matBody1);
    roof.position.set(-0.38, 1.35, 0);
    this.fenwickGroup.add(roof);

    // Driver helmet
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), matGold);
    helmet.position.set(-0.42, 0.84, 0);
    this.fenwickGroup.add(helmet);

    // Front glowing LED headlight bar
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 1.15), this.matGlow);
    lamp.position.set(0.92, 0.15, 0);
    this.fenwickGroup.add(lamp);

    // Articulated Front Mast & Steel Forks
    const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), matSteel);
    mastL.position.set(1.05, 0.35, 0.42);
    const mastR = mastL.clone();
    mastR.position.z = -0.42;
    this.fenwickGroup.add(mastL, mastR);

    const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.18), matGold);
    forkL.position.set(1.48, -0.68, 0.36);
    const forkR = forkL.clone();
    forkR.position.z = -0.36;
    this.forksGroup.add(forkL, forkR);
    this.fenwickGroup.add(this.forksGroup);

    // 4 Spinning 3D Alloy Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16);
    wheelGeo.rotateX(Math.PI * 0.5);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8);
    rimGeo.rotateX(Math.PI * 0.5);

    for (const [wx, wz] of [
      [-0.82, 0.72],
      [-0.82, -0.72],
      [0.62, 0.72],
      [0.62, -0.72],
    ]) {
      const w = new THREE.Mesh(wheelGeo, matDark);
      const rim = new THREE.Mesh(rimGeo, this.matStripe);
      w.add(rim);
      w.position.set(wx, -0.74, wz);
      this.wheels.push(w);
      this.fenwickGroup.add(w);
    }

    // =========================================================================
    // 2. ROCKET GT 25 (3D Aerospace Ship)
    // =========================================================================
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.2, 16), this.matBody1);
    fuselage.rotation.z = -Math.PI * 0.5;
    this.rocketGroup.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 16), this.matBody2);
    nose.rotation.z = -Math.PI * 0.5;
    nose.position.x = 1.65;
    this.rocketGroup.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), this.matGlow);
    canopy.scale.set(1.4, 0.7, 0.85);
    canopy.position.set(0.45, 0.42, 0);
    this.rocketGroup.add(canopy);

    const wingGeo = new THREE.BoxGeometry(1.1, 0.1, 2.5);
    const wings = new THREE.Mesh(wingGeo, this.matBody2);
    wings.position.set(-0.35, -0.1, 0);
    this.rocketGroup.add(wings);

    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9 });
    this.rocketFlame = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.9, 12), flameMat);
    this.rocketFlame.rotation.z = Math.PI * 0.5;
    this.rocketFlame.position.x = -1.95;
    this.rocketGroup.add(this.rocketFlame);

    // =========================================================================
    // 3. FLIP-GRAVITY BALL (3D Gyroscopic Core)
    // =========================================================================
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 1), this.matBody1);
    this.ballGroup.add(core);
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 10, 28), this.matGlow);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 10, 28), this.matBody2);
    r2.rotation.x = Math.PI * 0.5;
    this.ballRings.push(r1, r2);
    this.ballGroup.add(r1, r2);

    // =========================================================================
    // 4. ONDE LASER (3D Stealth Dart)
    // =========================================================================
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.78, 2.3, 4), this.matBody2);
    dart.rotation.z = -Math.PI * 0.5;
    this.waveGroup.add(dart);
    const dartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), this.matGlow);
    dartCore.position.x = 0.25;
    this.waveGroup.add(dartCore);

    // =========================================================================
    // 5. SPIDER MECH (3D Articulated Hexapod)
    // =========================================================================
    const spBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 1), this.matBody1);
    spBody.scale.set(1.25, 0.72, 1.0);
    this.spiderGroup.add(spBody);
    const spVisor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.8), this.matGlow);
    spVisor.position.set(0.68, 0.08, 0);
    this.spiderGroup.add(spVisor);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.7,
      metalness: 0.7,
      roughness: 0.2,
    });
    for (const [lx, lz] of [
      [-0.55, 0.6],
      [-0.55, -0.6],
      [0.55, 0.6],
      [0.55, -0.6],
    ]) {
      const leg = new THREE.Group();
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), legMat);
      seg.position.set(0, -0.5, 0);
      seg.rotation.z = lx > 0 ? 0.35 : -0.35;
      leg.add(seg);
      leg.position.set(lx, -0.1, lz);
      this.spiderLegs.push(leg);
      this.spiderGroup.add(leg);
    }

    // =========================================================================
    // SHARED FX: Shield Dome, Platinum Orbiting Stars, Headlight, Spider Beam, Wave Ribbon
    // =========================================================================
    this.shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.72, 2),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
      }),
    );
    this.shieldMesh.visible = false;

    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), matGold);
      this.platinumGroup.add(star);
    }
    this.platinumGroup.visible = false;

    this.headlight = new THREE.PointLight(isP2 ? 0x22d3ee : 0xfef08a, 4.5, 16);
    this.headlight.position.set(1.8, 0.4, 0.5);

    this.root.add(
      this.fenwickGroup,
      this.rocketGroup,
      this.ballGroup,
      this.waveGroup,
      this.spiderGroup,
      this.shieldMesh,
      this.platinumGroup,
      this.headlight,
    );
    scene.add(this.root);

    // Spider vertical lightning beam (world-space)
    this.spiderBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1, 8),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.9 }),
    );
    this.spiderBeam.visible = false;
    scene.add(this.spiderBeam);

    // Wave 3D neon trail line
    this.waveGeo = new THREE.BufferGeometry();
    this.waveGeo.setAttribute('position', new THREE.BufferAttribute(this.wavePos, 3));
    this.waveLine = new THREE.Line(
      this.waveGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, linewidth: 2 }),
    );
    this.waveLine.visible = false;
    scene.add(this.waveLine);
  }

  public applySkin(skinId: SkinId, time: number, fever: boolean): void {
    if (this.isP2) return;
    if (fever) {
      this.matBody2.color.setHex(0xf5ca4c);
      this.matGlow.color.setHex(0xfef08a);
      this.matGlow.emissive.setHex(0xf5ca4c);
      this.matGlow.emissiveIntensity = 2.6;
      return;
    }
    if (skinId === 'diamond') {
      const hue = (time * 0.25) % 1;
      this.matBody1.color.setHSL(hue, 0.85, 0.72);
      this.matBody2.color.setHSL((hue + 0.35) % 1, 0.9, 0.62);
      this.matBody1.metalness = 0.95;
      this.matBody1.roughness = 0.08;
      this.matGlow.emissive.setHSL(hue, 0.9, 0.65);
      this.matGlow.emissiveIntensity = 2.2;
      return;
    }
    if (this.currentSkin !== skinId) {
      this.currentSkin = skinId;
      const sk = getSkinDef(skinId);
      this.matBody1.color.set(sk.body1);
      this.matBody2.color.set(sk.body2);
      this.matStripe.color.set(sk.stripe);
      this.matGlow.color.set(sk.wave);
      this.matGlow.emissive.set(sk.wave);
      this.matGlow.emissiveIntensity = 1.7;
      this.matBody1.metalness = skinId === 'gold' || skinId === 'chrome' ? 0.92 : 0.65;
      this.matBody1.roughness = skinId === 'gold' || skinId === 'chrome' ? 0.14 : 0.25;
    }
  }

  public sync(
    p: PlayerPhysicsState,
    skinId: SkinId,
    time: number,
    fever: boolean,
    bulldozer: boolean,
    isPlatinum: boolean,
  ): void {
    if (!p.alive) {
      this.root.visible = false;
      this.spiderBeam.visible = false;
      this.waveLine.visible = false;
      return;
    }

    this.root.visible = true;
    this.applySkin(skinId, time, fever);

    const cx = toWorldX(p.x + p.w * 0.5);
    const cy = toWorldY(p.y + p.h * 0.5);
    this.root.position.set(cx, cy, this.isP2 ? 1.15 : 0);

    // Squash & Stretch + mini scaling + gravity flip
    const baseScale = p.mini ? 0.68 : 1.0;
    const flipY = p.gravityDir === -1 && p.mode !== 'ball' ? -1 : 1;
    this.root.scale.set(baseScale * p.scaleX, baseScale * p.scaleY * flipY, baseScale);
    this.root.rotation.z = -p.rotation;

    // Show active mode assembly
    const mode: PlayMode = p.mode;
    this.fenwickGroup.visible = mode === 'cube' || mode === 'inverted';
    this.rocketGroup.visible = mode === 'rocket';
    this.ballGroup.visible = mode === 'ball';
    this.waveGroup.visible = mode === 'wave';
    this.spiderGroup.visible = mode === 'spider';

    // Animate vehicle parts
    if (this.fenwickGroup.visible) {
      for (const w of this.wheels) w.rotation.z -= 0.34;
      const targetForkY = p.onGround ? 0 : 0.32;
      this.forksGroup.position.y += (targetForkY - this.forksGroup.position.y) * 0.25;
    } else if (this.rocketGroup.visible) {
      const f = 0.85 + Math.sin(time * 55) * 0.35;
      this.rocketFlame.scale.set(1, f, 1);
    } else if (this.ballGroup.visible) {
      this.ballRings[0].rotation.y = time * 5.5;
      this.ballRings[1].rotation.z = -time * 6.2;
    } else if (this.spiderGroup.visible) {
      for (let i = 0; i < this.spiderLegs.length; i++) {
        this.spiderLegs[i].rotation.z = Math.sin(time * 22 + i * 1.6) * 0.35;
      }
    }

    // Shield / Bulldozer wireframe dome
    this.shieldMesh.visible = p.hasShield || bulldozer;
    if (this.shieldMesh.visible) {
      const mat = this.shieldMesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(bulldozer ? 0xe879f9 : 0x38bdf8);
      this.shieldMesh.rotation.y = time * 2.5;
      this.shieldMesh.rotation.x = time * 1.4;
    }

    // 100% Platinum Orbiting Golden Stars
    this.platinumGroup.visible = isPlatinum && !this.isP2;
    if (this.platinumGroup.visible) {
      this.platinumGroup.children.forEach((star, i) => {
        const a = time * 3.2 + (i * Math.PI * 2) / 3;
        star.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.25 + 0.3, Math.sin(a * 1.3) * 1.1);
        star.rotation.y = time * 4;
      });
    }

    // Spider vertical teleport lightning beam
    if (p.spiderFlashTimer > 0) {
      const y1 = toWorldY(p.spiderFromY);
      const y2 = toWorldY(p.spiderToY);
      const len = Math.max(0.5, Math.abs(y2 - y1));
      this.spiderBeam.visible = true;
      this.spiderBeam.position.set(cx, (y1 + y2) * 0.5, 0);
      this.spiderBeam.scale.set(1, len, 1);
      (this.spiderBeam.material as THREE.MeshBasicMaterial).opacity = p.spiderFlashTimer / 0.24;
    } else {
      this.spiderBeam.visible = false;
    }

    // Wave 3D laser ribbon
    if (mode === 'wave' && p.waveTrail.length > 1) {
      this.waveLine.visible = true;
      const count = Math.min(54, p.waveTrail.length);
      for (let i = 0; i < count; i++) {
        const pt = p.waveTrail[p.waveTrail.length - count + i];
        this.wavePos[i * 3] = toWorldX(pt.x);
        this.wavePos[i * 3 + 1] = toWorldY(pt.y);
        this.wavePos[i * 3 + 2] = 0;
      }
      this.waveGeo.setDrawRange(0, count);
      this.waveGeo.attributes.position.needsUpdate = true;
    } else {
      this.waveLine.visible = false;
    }

    // Invulnerability blink
    if (p.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0) {
      this.root.visible = false;
    }
  }
}

export class Ghost3D {
  public readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(
      new THREE.BoxGeometry(toWorldSize(52), toWorldSize(46), 1.4),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      }),
    );
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  public sync(visible: boolean, physX: number, physY: number, time: number): void {
    this.mesh.visible = visible;
    if (!visible) return;
    this.mesh.position.set(toWorldX(physX), toWorldY(physY), -0.6);
    this.mesh.rotation.y = Math.sin(time * 3) * 0.25;
  }
}
