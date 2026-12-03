import * as THREE from 'three';

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface SkidMark {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
}

interface SpeedLine {
  mesh: THREE.Mesh;
  speed: number;
  baseY: number;
  baseZ: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

/**
 * AAA 3D Game Feel & Cinema FX ("Juice 3D"):
 * - Metallic landing/jump sparks & glowing ground skid streaks
 * - 3D radial speed lines during Flow x2 / x3 / Turbo / Fever
 * - Epic Hit-Stop (cinematic micro-slow-mo) + 3D shockwave rings on Boss kills & Secret Coins
 * - 3D GT 25 Ans Victory Confetti Cannon at the finish line
 */
export class JuiceFX3D {
  public readonly group = new THREE.Group();

  private readonly sparks: SparkParticle[] = [];
  private readonly skids: SkidMark[] = [];
  private readonly confetti: ConfettiPiece[] = [];
  private readonly speedLines: SpeedLine[] = [];
  private readonly shockwaves: ShockwaveRing[] = [];

  // Shared geometries for zero-allocation pooling
  private readonly sparkGeo = new THREE.BoxGeometry(0.16, 0.06, 0.06);
  private readonly skidGeo = new THREE.PlaneGeometry(1.4, 0.42);
  private readonly confettiGeo = new THREE.PlaneGeometry(0.28, 0.14);
  private readonly speedLineGeo = new THREE.BoxGeometry(4.2, 0.035, 0.035);
  private readonly ringGeo = new THREE.RingGeometry(0.65, 0.95, 32);

  // Hit-stop / slow-motion cinema state
  private hitStopTimer = 0;
  private hitStopDuration = 0;
  private hitStopMinScale = 0.14;
  private speedLineIntensity = 0;

  private static readonly CONFETTI_COLORS = [
    0xffd700, // Or 25 Ans
    0x38bdf8, // Cyan GT
    0x1d4ed8, // Bleu GT Logistics
    0xef4444, // Rouge GT
    0xffffff, // Blanc pur
    0x22c55e, // Émeraude
  ];

  constructor() {
    this.skidGeo.rotateX(-Math.PI / 2);
    this.initPools();
  }

  private initPools(): void {
    // 1. Spark pool (64 reusable metallic sparks)
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sparks.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, gravity: 24 });
    }

    // 2. Ground skid / impact streaks (18 reusable)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.skidGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.skids.push({ mesh, life: 0, maxLife: 0.55 });
    }

    // 3. Speed lines pool (36 crisp streaks in 3D space around the runway)
    for (let i = 0; i < 36; i++) {
      const isGold = i % 3 === 0;
      const mat = new THREE.MeshBasicMaterial({
        color: isGold ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.speedLineGeo, mat);
      const angle = (i / 36) * Math.PI * 2;
      const radius = 6.5 + (i % 4) * 2.8;
      const baseY = 6.2 + Math.sin(angle) * radius * 0.72;
      const baseZ = Math.cos(angle) * radius * 0.85;
      mesh.position.set(-25 + Math.random() * 65, baseY, baseZ);
      mesh.visible = false;
      this.group.add(mesh);
      this.speedLines.push({
        mesh,
        speed: 48 + (i % 5) * 14,
        baseY,
        baseZ,
      });
    }

    // 4. 3D Confetti pool (120 festive pieces)
    for (let i = 0; i < 120; i++) {
      const color = JuiceFX3D.CONFETTI_COLORS[i % JuiceFX3D.CONFETTI_COLORS.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.confetti.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        maxLife: 2.6,
      });
    }

    // 5. Shockwave rings (6 reusable expanding rings)
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.shockwaves.push({ mesh, life: 0, maxLife: 0.55, maxScale: 6.5 });
    }
  }

  /** Trigger cinematic micro-slow-mo (hit-stop) for epic Boss kills or Secret Coins */
  public triggerHitStop(durationSec = 0.28, minScale = 0.14): void {
    this.hitStopDuration = Math.max(this.hitStopDuration, durationSec);
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
    this.hitStopMinScale = Math.min(this.hitStopMinScale, minScale);
  }

  /** Advance hit-stop using real unscaled dt and return current gameplay timeScale (0.14..1.0) */
  public stepTimeScale(realDt: number): number {
    if (this.hitStopTimer <= 0) {
      this.hitStopDuration = 0;
      this.hitStopMinScale = 0.14;
      return 1.0;
    }
    this.hitStopTimer = Math.max(0, this.hitStopTimer - realDt);
    const progress = 1 - this.hitStopTimer / Math.max(0.01, this.hitStopDuration);
    // Crisp ease-out back to 1.0x speed
    const eased = progress * progress;
    return this.hitStopMinScale + (1.0 - this.hitStopMinScale) * eased;
  }

  /** Spawn metallic sparks + ground skid mark on jump / double jump / landing */
  public spawnJumpOrLandSparks(
    worldX: number,
    worldY: number,
    kind: 'jump' | 'double' | 'land',
    accentHex = 0x38bdf8,
  ): void {
    const count = kind === 'land' ? 14 : kind === 'double' ? 12 : 8;
    const colorHex = kind === 'double' ? 0xfbbf24 : kind === 'land' ? 0xffd166 : accentHex;
    let spawned = 0;

    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.life > 0) continue;
      s.life = 0.28 + Math.random() * 0.24;
      s.maxLife = s.life;
      s.gravity = kind === 'double' ? 12 : 26;
      s.vx = -6 - Math.random() * 10 + (kind === 'land' ? (Math.random() - 0.5) * 8 : 0);
      s.vy = kind === 'land' ? 2.5 + Math.random() * 6.5 : 1.5 + Math.random() * 4.5;
      s.vz = (Math.random() - 0.5) * 5.2;
      s.mesh.position.set(worldX - 0.35 + (Math.random() - 0.5) * 0.6, worldY + 0.12, (Math.random() - 0.5) * 0.7);
      const mat = s.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      s.mesh.visible = true;
      spawned++;
    }

    // Ground skid streak on jump/land
    if (kind === 'land' || kind === 'jump') {
      for (let i = 0; i < this.skids.length; i++) {
        const sk = this.skids[i];
        if (sk.life > 0) continue;
        sk.life = 0.52;
        sk.maxLife = 0.52;
        sk.mesh.position.set(worldX - 0.5, Math.max(0.06, worldY + 0.05), 0);
        sk.mesh.scale.set(kind === 'land' ? 1.5 : 1.0, 1, 1);
        const mat = sk.mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(kind === 'land' ? 0xfbbf24 : accentHex);
        mat.opacity = 0.85;
        sk.mesh.visible = true;
        break;
      }
    }
  }

  /** Expanding 3D plasma shockwave ring (Boss defeat, Secret Coin, Portal) */
  public spawnShockwave(worldX: number, worldY: number, colorHex = 0xfbbf24, maxScale = 7.5): void {
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (sw.life > 0) continue;
      sw.life = 0.55;
      sw.maxLife = 0.55;
      sw.maxScale = maxScale;
      sw.mesh.position.set(worldX, worldY, 0.4);
      sw.mesh.scale.set(0.4, 0.4, 0.4);
      const mat = sw.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 0.95;
      sw.mesh.visible = true;
      break;
    }
  }

  /** Massive 3D Confetti Cannon at Finish Line or Boss Victory! */
  public spawnVictoryConfetti(worldX: number, worldY: number): void {
    for (let i = 0; i < this.confetti.length; i++) {
      const c = this.confetti[i];
      c.life = 2.4 + Math.random() * 1.4;
      c.maxLife = c.life;
      const spreadAngle = Math.random() * Math.PI * 2;
      const burstSpeed = 4 + Math.random() * 12;
      c.vx = Math.cos(spreadAngle) * burstSpeed * 0.85;
      c.vy = 7 + Math.random() * 12;
      c.vz = Math.sin(spreadAngle) * burstSpeed * 0.7;
      c.rx = (Math.random() - 0.5) * 14;
      c.ry = (Math.random() - 0.5) * 14;
      c.rz = (Math.random() - 0.5) * 14;
      c.mesh.position.set(
        worldX + (Math.random() - 0.5) * 4.5,
        worldY + 1.0 + Math.random() * 2.0,
        (Math.random() - 0.5) * 3.0,
      );
      c.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const mat = c.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1;
      c.mesh.visible = true;
    }
  }

  /** Clear active particles on level restart */
  public clear(): void {
    this.hitStopTimer = 0;
    this.speedLineIntensity = 0;
    for (const s of this.sparks) {
      s.life = 0;
      s.mesh.visible = false;
    }
    for (const sk of this.skids) {
      sk.life = 0;
      sk.mesh.visible = false;
    }
    for (const c of this.confetti) {
      c.life = 0;
      c.mesh.visible = false;
    }
    for (const sl of this.speedLines) {
      sl.mesh.visible = false;
    }
    for (const sw of this.shockwaves) {
      sw.life = 0;
      sw.mesh.visible = false;
    }
  }

  /** Update all 3D Juice FX */
  public update(dt: number, scrollWorldSpeed: number, targetSpeedLineIntensity: number): void {
    // 1. Sparks
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      s.vy -= s.gravity * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y = Math.max(0.05, s.mesh.position.y + s.vy * dt);
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.z = Math.atan2(s.vy, s.vx);
      const t = s.life / s.maxLife;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = t;
      s.mesh.scale.setScalar(0.5 + t * 0.8);
    }

    // 2. Skid marks scrolling backward with the floor
    for (let i = 0; i < this.skids.length; i++) {
      const sk = this.skids[i];
      if (sk.life <= 0) continue;
      sk.life -= dt;
      if (sk.life <= 0) {
        sk.mesh.visible = false;
        continue;
      }
      sk.mesh.position.x -= scrollWorldSpeed * dt;
      const t = sk.life / sk.maxLife;
      (sk.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.72;
      sk.mesh.scale.x += dt * 1.4;
    }

    // 3. Flow x2 / x3 / Turbo Speed Lines
    this.speedLineIntensity += (targetSpeedLineIntensity - this.speedLineIntensity) * Math.min(1, dt * 6);
    const showLines = this.speedLineIntensity > 0.04;
    for (let i = 0; i < this.speedLines.length; i++) {
      const sl = this.speedLines[i];
      if (!showLines) {
        sl.mesh.visible = false;
        continue;
      }
      sl.mesh.visible = true;
      sl.mesh.position.x -= sl.speed * (0.7 + this.speedLineIntensity * 0.9) * dt;
      if (sl.mesh.position.x < -30) {
        sl.mesh.position.x = 34 + Math.random() * 14;
      }
      sl.mesh.scale.x = 0.8 + this.speedLineIntensity * 1.6;
      (sl.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.65, this.speedLineIntensity * 0.55);
    }

    // 4. 3D Confetti Cannon
    for (let i = 0; i < this.confetti.length; i++) {
      const c = this.confetti[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 9.5 * dt; // flutter gravity
      c.vx *= 1 - Math.min(0.9, dt * 1.4); // air drag
      c.vz *= 1 - Math.min(0.9, dt * 1.4);
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;
      const t = Math.min(1, c.life / 0.6);
      (c.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }

    // 5. Shockwave Rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (sw.life <= 0) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.mesh.visible = false;
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      const scale = 0.4 + p * sw.maxScale;
      sw.mesh.scale.set(scale, scale, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }
  }
}
