import * as THREE from 'three';
import type { Collectible, JumpOrb, JumpPad, Obstacle, Portal } from '../engine/LevelGenerator';
import { toWorldSize, toWorldX, toWorldY } from './Coord3D';

export interface Projectile3DState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fromPlayer: boolean;
  superParcel?: boolean;
}

interface PoolParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/**
 * Zero-Allocation 3D World Entity Renderer:
 * Pre-allocates pooled Three.js PBR/Emissive meshes for obstacles, portals, orbs, pads,
 * collectibles, projectiles, and 3D glowing GPU particles so every frame runs at locked 60 FPS!
 */
export class World3D {
  private readonly spikePool: THREE.Mesh[] = [];
  private readonly blockPool: THREE.Mesh[] = [];
  private readonly sawPool: THREE.Mesh[] = [];
  private readonly padPool: THREE.Mesh[] = [];
  private readonly orbPool: THREE.Mesh[] = [];
  private readonly portalPool: THREE.Mesh[] = [];
  private readonly collectPool: THREE.Mesh[] = [];
  private readonly projPool: THREE.Mesh[] = [];
  private readonly particles: PoolParticle[] = [];

  constructor(scene: THREE.Scene) {
    // Shared Geometries & PBR Materials
    const spikeGeo = new THREE.ConeGeometry(0.95, 2.0, 4);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xe11d48,
      emissiveIntensity: 0.95,
      metalness: 0.78,
      roughness: 0.2,
    });
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(spikeGeo, spikeMat);
      m.visible = false;
      scene.add(m);
      this.spikePool.push(m);
    }

    const blockGeo = new THREE.BoxGeometry(1, 1, 2.2);
    const blockMat = new THREE.MeshStandardMaterial({
      color: 0x163056,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      metalness: 0.65,
      roughness: 0.3,
    });
    const trimGeo = new THREE.BoxGeometry(1.02, 0.14, 2.26);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xf5ca4c,
      emissiveIntensity: 0.55,
      metalness: 0.7,
      roughness: 0.2,
    });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(blockGeo, blockMat);
      const topTrim = new THREE.Mesh(trimGeo, trimMat);
      topTrim.position.y = 0.45;
      m.add(topTrim);
      m.visible = false;
      scene.add(m);
      this.blockPool.push(m);
    }

    const sawGeo = new THREE.TorusGeometry(0.9, 0.28, 6, 12);
    const sawMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xef4444,
      emissiveIntensity: 1.1,
      metalness: 0.9,
      roughness: 0.15,
    });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(sawGeo, sawMat);
      m.visible = false;
      scene.add(m);
      this.sawPool.push(m);
    }

    const padGeo = new THREE.BoxGeometry(2.4, 0.45, 2.0);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 1.6,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(padGeo, padMat);
      m.visible = false;
      scene.add(m);
      this.padPool.push(m);
    }

    const orbGeo = new THREE.OctahedronGeometry(0.95, 1);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xfacc15,
          emissiveIntensity: 1.9,
          roughness: 0.1,
        }),
      );
      m.visible = false;
      scene.add(m);
      this.orbPool.push(m);
    }

    const portalGeo = new THREE.TorusGeometry(2.6, 0.22, 12, 32);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        portalGeo,
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x22d3ee,
          emissiveIntensity: 2.1,
          roughness: 0.1,
        }),
      );
      m.scale.set(0.45, 2.6, 0.75);
      m.visible = false;
      scene.add(m);
      this.portalPool.push(m);
    }

    const collectGeo = new THREE.OctahedronGeometry(0.72, 0);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        collectGeo,
        new THREE.MeshStandardMaterial({
          color: 0xf5ca4c,
          emissive: 0xf5ca4c,
          emissiveIntensity: 1.35,
          metalness: 0.85,
          roughness: 0.15,
        }),
      );
      m.visible = false;
      scene.add(m);
      this.collectPool.push(m);
    }

    const projGeo = new THREE.SphereGeometry(0.55, 12, 12);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshStandardMaterial({
          color: 0xff3344,
          emissive: 0xff3344,
          emissiveIntensity: 2.2,
        }),
      );
      m.visible = false;
      scene.add(m);
      this.projPool.push(m);
    }

    // 3D Particle Pool (160 glowing sparks)
    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xf5ca4c }));
      m.visible = false;
      scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }
  }

  public spawnBurst(physX: number, physY: number, count: number, colorHex: number): void {
    const wx = toWorldX(physX);
    const wy = toWorldY(physY);
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.life > 0) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = 5 + Math.random() * 14;
      pt.mesh.position.set(wx, wy, (Math.random() - 0.5) * 1.4);
      pt.mesh.scale.setScalar(0.8 + Math.random() * 1.1);
      (pt.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      pt.mesh.visible = true;
      pt.vx = Math.cos(a) * sp;
      pt.vy = Math.sin(a) * sp + 4;
      pt.vz = (Math.random() - 0.5) * 8;
      pt.maxLife = 0.32 + Math.random() * 0.32;
      pt.life = pt.maxLife;
      spawned++;
    }
  }

  public updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (pt.life <= 0) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= 26 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += dt * 9;
      pt.mesh.rotation.y += dt * 7;
      const s = Math.max(0.05, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(s);
    }
  }

  public sync(
    obstacles: Obstacle[],
    pads: JumpPad[],
    orbs: JumpOrb[],
    portals: Portal[],
    collectibles: Collectible[],
    projectiles: Projectile3DState[],
    time: number,
  ): void {
    // 1. Obstacles
    let sIdx = 0;
    let bIdx = 0;
    let wIdx = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.destroyed) continue;
      const cx = toWorldX(o.x + o.w * 0.5);
      const cy = toWorldY(o.y + o.h * 0.5);

      if (o.kind === 'block' && bIdx < this.blockPool.length) {
        const m = this.blockPool[bIdx++];
        m.visible = true;
        m.position.set(cx, cy, 0);
        m.scale.set(toWorldSize(o.w), toWorldSize(o.h), 1);
      } else if (o.kind === 'saw' && wIdx < this.sawPool.length) {
        const m = this.sawPool[wIdx++];
        m.visible = true;
        m.position.set(cx, cy, 0);
        m.rotation.z = time * 11;
      } else if (sIdx < this.spikePool.length) {
        const m = this.spikePool[sIdx++];
        m.visible = true;
        m.position.set(cx, cy, 0);
        m.scale.set(toWorldSize(o.w) * 0.52, toWorldSize(o.h) * 0.5, toWorldSize(o.w) * 0.52);
        m.rotation.z = o.kind === 'ceil_spike' ? Math.PI : 0;
        m.rotation.y = Math.PI * 0.25;
      }
    }
    for (let i = sIdx; i < this.spikePool.length; i++) this.spikePool[i].visible = false;
    for (let i = bIdx; i < this.blockPool.length; i++) this.blockPool[i].visible = false;
    for (let i = wIdx; i < this.sawPool.length; i++) this.sawPool[i].visible = false;

    // 2. Jump Pads
    let pIdx = 0;
    for (const pd of pads) {
      if (pIdx >= this.padPool.length) break;
      const m = this.padPool[pIdx++];
      m.visible = true;
      m.position.set(toWorldX(pd.x + pd.w * 0.5), toWorldY(pd.y + pd.h * 0.5), 0);
    }
    for (let i = pIdx; i < this.padPool.length; i++) this.padPool[i].visible = false;

    // 3. Jump Orbs
    let oIdx = 0;
    for (const orb of orbs) {
      if (orb.used || oIdx >= this.orbPool.length) continue;
      const m = this.orbPool[oIdx++];
      m.visible = true;
      m.position.set(toWorldX(orb.x), toWorldY(orb.y), 0);
      m.rotation.y = time * 4;
      m.rotation.x = time * 2.5;
      const pulse = 0.92 + Math.sin(time * 9) * 0.14;
      m.scale.setScalar(pulse);
      const col = orb.kind === 'blue' ? 0x38bdf8 : 0xfacc15;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
    }
    for (let i = oIdx; i < this.orbPool.length; i++) this.orbPool[i].visible = false;

    // 4. Portals
    let ptIdx = 0;
    for (const pt of portals) {
      if (ptIdx >= this.portalPool.length) break;
      const m = this.portalPool[ptIdx++];
      m.visible = true;
      m.position.set(toWorldX(pt.x), toWorldY(pt.y + pt.h * 0.5), 0);
      m.rotation.y = Math.sin(time * 3) * 0.35;
      const col = pt.kind.startsWith('speed_')
        ? 0xf59e0b
        : pt.kind.startsWith('mini_')
          ? 0xec4899
          : pt.kind === 'spider'
            ? 0xe879f9
            : pt.kind === 'rocket'
              ? 0xfb923c
              : 0x22d3ee;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
    }
    for (let i = ptIdx; i < this.portalPool.length; i++) this.portalPool[i].visible = false;

    // 5. Collectibles
    let cIdx = 0;
    for (const c of collectibles) {
      if (c.collected || cIdx >= this.collectPool.length) continue;
      const m = this.collectPool[cIdx++];
      m.visible = true;
      const bob = Math.sin(time * 5 + c.bobPhase) * 0.35;
      m.position.set(toWorldX(c.x), toWorldY(c.y) + bob, 0);
      m.rotation.y = time * 3.8 + c.bobPhase;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (c.kind === 'coin') {
        m.scale.set(1.35, 1.35, 0.35);
        mat.color.setHex(0xfef08a);
        mat.emissive.setHex(0xf59e0b);
      } else if (c.kind === 'crate') {
        m.scale.setScalar(1.25);
        mat.color.setHex(0xa855f7);
        mat.emissive.setHex(0xc084fc);
      } else if (c.kind === 'merchant') {
        m.scale.setScalar(1.3);
        mat.color.setHex(0x0ea5e9);
        mat.emissive.setHex(0x38bdf8);
      } else if (c.kind === 'shield') {
        m.scale.setScalar(1.1);
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x22d3ee);
      } else if (c.kind === 'scanner') {
        m.scale.set(0.6, 2.4, 0.6);
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xef4444);
      } else if (c.kind === 'parcel') {
        m.scale.setScalar(1.15);
        mat.color.setHex(0xd97706);
        mat.emissive.setHex(0xf5ca4c);
      } else {
        m.scale.set(0.95, 0.95, 0.4);
        mat.color.setHex(0xf5ca4c);
        mat.emissive.setHex(0xf5ca4c);
      }
    }
    for (let i = cIdx; i < this.collectPool.length; i++) this.collectPool[i].visible = false;

    // 6. Projectiles
    let prIdx = 0;
    for (const pr of projectiles) {
      if (prIdx >= this.projPool.length) break;
      const m = this.projPool[prIdx++];
      m.visible = true;
      m.position.set(toWorldX(pr.x), toWorldY(pr.y), 0);
      const col = pr.fromPlayer ? (pr.superParcel ? 0xf5ca4c : 0x38bdf8) : 0xff2244;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
    }
    for (let i = prIdx; i < this.projPool.length; i++) this.projPool[i].visible = false;
  }
}
