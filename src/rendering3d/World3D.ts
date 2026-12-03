import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Collectible, JumpOrb, JumpPad, Obstacle, Portal } from '../engine/LevelGenerator';
import { toWorldSize, toWorldX, toWorldY } from './Coord3D';
import { VoxelTextures } from './VoxelTextures';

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
 * MASTER Zero-Allocation 3D World Renderer:
 * - Procedural PBR corrugated GT 25 shipping containers & cracked fragile platforms
 * - Hydraulic moving platforms with cyan thruster trim
 * - Rhythmic laser gates (amber telegraph -> crimson lethal beam)
 * - Giant glowing Turbo Rings, rotating Gold Tickets, Secret Coins, Portals & 3D GPU Particle Pool
 */
export class World3D {
  private readonly spikePool: THREE.Mesh[] = [];
  private readonly blockPool: THREE.Mesh[] = [];
  private readonly spikeMatRef: THREE.MeshStandardMaterial;
  private readonly blockMatRef: THREE.MeshStandardMaterial;
  private readonly fragilePool: THREE.Mesh[] = [];
  private readonly laserPool: THREE.Mesh[] = [];
  private readonly sawPool: THREE.Mesh[] = [];
  private readonly padPool: THREE.Mesh[] = [];
  private readonly orbPool: THREE.Mesh[] = [];
  private readonly portalPool: Array<{
    group: THREE.Group;
    innerRing: THREE.Mesh;
    vortex: THREE.Mesh;
    innerMat: THREE.MeshStandardMaterial;
    vortexMat: THREE.MeshBasicMaterial;
  }> = [];
  private readonly turboRingPool: THREE.Mesh[] = [];
  private readonly collectPool: Array<{
    group: THREE.Group;
    fallback: THREE.Mesh;
    variants: Partial<Record<string, THREE.Object3D>>;
  }> = [];
  private readonly gltfLoader = new GLTFLoader();
  private readonly coinGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.18, 20);
  private readonly boxCollectGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  private readonly shieldCollectGeo = new THREE.IcosahedronGeometry(0.74, 1);
  private readonly scannerCollectGeo = new THREE.BoxGeometry(0.28, 2.2, 0.28);
  private readonly projPool: THREE.Mesh[] = [];
  private readonly candyCanePool: THREE.Object3D[] = [];
  private readonly giftBoxPool: THREE.Object3D[] = [];
  private christmasMode = false;
  private readonly particles: PoolParticle[] = [];

  constructor(scene: THREE.Scene) {
    const spikeGeo = new THREE.ConeGeometry(0.95, 2.0, 4);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xe11d48,
      emissiveIntensity: 0.95,
      metalness: 0.78,
      roughness: 0.2,
    });
    this.spikeMatRef = spikeMat;
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(spikeGeo, spikeMat);
      m.visible = false;
      scene.add(m);
      this.spikePool.push(m);
    }

    // Corrugated GT 25 Container Blocks with Hazard Trim!
    const blockGeo = new THREE.BoxGeometry(1, 1, 2.3);
    const blockMat = new THREE.MeshStandardMaterial({
      map: VoxelTextures.getContainerTexture(),
      metalness: 0.55,
      roughness: 0.32,
    });
    this.blockMatRef = blockMat;
    const trimGeo = new THREE.BoxGeometry(1.02, 0.14, 2.36);
    const trimMat = new THREE.MeshStandardMaterial({
      map: VoxelTextures.getHazardTexture(),
      emissive: 0xf5ca4c,
      emissiveIntensity: 0.28,
      roughness: 0.3,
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

    // Fragile Cracked Containers
    const fragileMat = new THREE.MeshStandardMaterial({
      map: VoxelTextures.getFragileTexture(),
      emissive: 0xf97316,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(blockGeo, fragileMat);
      m.visible = false;
      scene.add(m);
      this.fragilePool.push(m);
    }

    // Rhythmic Laser Gates
    const laserGeo = new THREE.CylinderGeometry(0.32, 0.32, 1, 8);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        laserGeo,
        new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.9 }),
      );
      m.visible = false;
      scene.add(m);
      this.laserPool.push(m);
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
    const padMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.7 });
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
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.9, roughness: 0.1 }),
      );
      m.visible = false;
      scene.add(m);
      this.orbPool.push(m);
    }

    // Realistic 3D Sci-Fi Warp Gate Portals (Brushed-Steel Outer Frame + Glowing Energy Ring + Vortex Plasma Disc!)
    const outerPortalGeo = new THREE.TorusGeometry(2.75, 0.28, 12, 32);
    const innerPortalGeo = new THREE.TorusGeometry(2.25, 0.14, 10, 28);
    const vortexGeo = new THREE.CircleGeometry(2.18, 24);
    const outerPortalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.9,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const outerRing = new THREE.Mesh(outerPortalGeo, outerPortalMat);
      const innerMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.3,
        roughness: 0.1,
      });
      const innerRing = new THREE.Mesh(innerPortalGeo, innerMat);
      const vortexMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const vortex = new THREE.Mesh(vortexGeo, vortexMat);
      group.add(outerRing, innerRing, vortex);
      group.scale.set(0.45, 2.6, 0.75);
      group.visible = false;
      scene.add(group);
      this.portalPool.push({ group, innerRing, vortex, innerMat, vortexMat });
    }

    // Glowing 3D Turbo Booster Rings!
    const turboGeo = new THREE.TorusGeometry(1.5, 0.18, 10, 28);
    const turboMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.4,
    });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(turboGeo, turboMat);
      m.rotation.y = Math.PI * 0.42;
      m.visible = false;
      scene.add(m);
      this.turboRingPool.push(m);
    }

    this.coinGeo.rotateX(Math.PI * 0.5);
    for (let i = 0; i < 36; i++) {
      const group = new THREE.Group();
      const fallback = new THREE.Mesh(
        this.coinGeo,
        new THREE.MeshStandardMaterial({
          color: 0xf5ca4c,
          emissive: 0xd97706,
          emissiveIntensity: 0.65,
          metalness: 0.9,
          roughness: 0.18,
        }),
      );
      group.add(fallback);
      group.visible = false;
      scene.add(group);
      this.collectPool.push({ group, fallback, variants: {} });
    }

    // Load all 6 Studio Blender 5.3 Collectibles (.glb) into pool!
    const colModels: Array<[string, string]> = [
      ['ticket', './models/col_ticket.glb'],
      ['coin', './models/col_coin.glb'],
      ['parcel', './models/col_parcel.glb'],
      ['crate', './models/col_crate.glb'],
      ['shield', './models/col_shield.glb'],
      ['scanner', './models/col_scanner.glb'],
    ];
    for (const [kind, url] of colModels) {
      this.gltfLoader.load(
        url,
        (gltf) => {
          for (const slot of this.collectPool) {
            const clone = gltf.scene.clone(true);
            clone.visible = false;
            slot.group.add(clone);
            slot.variants[kind] = clone;
          }
        },
        undefined,
        () => {},
      );
    }

    const projGeo = new THREE.SphereGeometry(0.55, 12, 12);

    // Preload Christmas Special 3D Obstacles (Candy Canes & Giant Gift Boxes)
    const xmasLoader = new GLTFLoader();
    xmasLoader.load('./models/obs_candy_cane.glb', (gltf) => {
      for (let i = 0; i < 18; i++) {
        const clone = gltf.scene.clone(true);
        clone.visible = false;
        scene.add(clone);
        this.candyCanePool.push(clone);
      }
    }, undefined, () => {});
    xmasLoader.load('./models/obs_gift_box.glb', (gltf) => {
      for (let i = 0; i < 24; i++) {
        const clone = gltf.scene.clone(true);
        clone.visible = false;
        scene.add(clone);
        this.giftBoxPool.push(clone);
      }
    }, undefined, () => {});
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff3344, emissiveIntensity: 2.2 }),
      );
      m.visible = false;
      scene.add(m);
      this.projPool.push(m);
    }

    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xf5ca4c }));
      m.visible = false;
      scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }
  }

  public setBiomeTheme(accentHex: string, isChristmas = false): void {
    this.christmasMode = isChristmas;
    const col = new THREE.Color(accentHex);
    this.spikeMatRef.emissive.copy(col);
    this.blockMatRef.color.copy(col).lerp(new THREE.Color(0xffffff), 0.58);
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
      // Realistic bouncing 3D debris on the metallic runway floor!
      if (pt.mesh.position.y < 0.18) {
        pt.mesh.position.y = 0.18;
        pt.vy = Math.abs(pt.vy) * 0.52;
        pt.vx *= 0.82;
      }
      pt.mesh.rotation.x += dt * 9;
      pt.mesh.rotation.y += dt * 7;
      pt.mesh.scale.setScalar(Math.max(0.05, pt.life / pt.maxLife));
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
    let sIdx = 0;
    let bIdx = 0;
    let fIdx = 0;
    let lIdx = 0;
    let wIdx = 0;

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.destroyed) continue;
      const cx = toWorldX(o.x + o.w * 0.5);
      const cy = toWorldY(o.y + o.h * 0.5);

      if ((o.kind === 'block' || o.kind === 'moving_block') && bIdx < this.blockPool.length) {
        if (this.christmasMode && bIdx < this.giftBoxPool.length) {
          const g = this.giftBoxPool[bIdx++];
          g.visible = true;
          g.position.set(cx, cy, 0);
          g.scale.set(toWorldSize(o.w), toWorldSize(o.h), Math.min(2.2, toWorldSize(o.w)));
        } else {
          const m = this.blockPool[bIdx++];
          m.visible = true;
          m.position.set(cx, cy, 0);
          m.scale.set(toWorldSize(o.w), toWorldSize(o.h), 1);
        }
      } else if (o.kind === 'fragile_block' && fIdx < this.fragilePool.length) {
        const m = this.fragilePool[fIdx++];
        m.visible = true;
        const jitter = o.steppedTimer !== undefined ? Math.sin(time * 55) * 0.14 : 0;
        m.position.set(cx + jitter, cy, 0);
        m.scale.set(toWorldSize(o.w), toWorldSize(o.h), 1);
      } else if (o.kind === 'laser_gate' && lIdx < this.laserPool.length) {
        const m = this.laserPool[lIdx++];
        m.visible = true;
        m.position.set(cx, cy, 0);
        m.scale.set(o.laserActive ? 1.15 : 0.4, toWorldSize(o.h), o.laserActive ? 1.15 : 0.4);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.setHex(o.laserActive ? 0xff1e42 : 0xf59e0b);
        mat.opacity = o.laserActive ? 0.92 : 0.24;
      } else if (o.kind === 'saw' && wIdx < this.sawPool.length) {
        const m = this.sawPool[wIdx++];
        m.visible = true;
        m.position.set(cx, cy, 0);
        m.rotation.z = time * 11;
      } else if (sIdx < this.spikePool.length) {
        if (this.christmasMode && sIdx < this.candyCanePool.length) {
          const c = this.candyCanePool[sIdx++];
          c.visible = true;
          c.position.set(cx, cy - toWorldSize(o.h) * 0.45, 0);
          const sc = Math.max(0.85, toWorldSize(o.h) * 0.65);
          c.scale.set(sc, sc, sc);
          c.rotation.z = o.kind === 'ceil_spike' ? Math.PI : 0;
        } else {
          const m = this.spikePool[sIdx++];
          m.visible = true;
          m.position.set(cx, cy, 0);
          m.scale.set(toWorldSize(o.w) * 0.52, toWorldSize(o.h) * 0.5, toWorldSize(o.w) * 0.52);
          m.rotation.z = o.kind === 'ceil_spike' ? Math.PI : 0;
          m.rotation.y = Math.PI * 0.25;
        }
      }
    }
    for (let i = this.christmasMode ? 0 : sIdx; i < this.spikePool.length; i++) this.spikePool[i].visible = false;
    for (let i = this.christmasMode ? 0 : bIdx; i < this.blockPool.length; i++) this.blockPool[i].visible = false;
    for (let i = this.christmasMode ? sIdx : 0; i < this.candyCanePool.length; i++) this.candyCanePool[i].visible = false;
    for (let i = this.christmasMode ? bIdx : 0; i < this.giftBoxPool.length; i++) this.giftBoxPool[i].visible = false;
    for (let i = fIdx; i < this.fragilePool.length; i++) this.fragilePool[i].visible = false;
    for (let i = lIdx; i < this.laserPool.length; i++) this.laserPool[i].visible = false;
    for (let i = wIdx; i < this.sawPool.length; i++) this.sawPool[i].visible = false;

    let pIdx = 0;
    for (const pd of pads) {
      if (pIdx >= this.padPool.length) break;
      const m = this.padPool[pIdx++];
      m.visible = true;
      m.position.set(toWorldX(pd.x + pd.w * 0.5), toWorldY(pd.y + pd.h * 0.5), 0);
    }
    for (let i = pIdx; i < this.padPool.length; i++) this.padPool[i].visible = false;

    let oIdx = 0;
    for (const orb of orbs) {
      if (orb.used || oIdx >= this.orbPool.length) continue;
      const m = this.orbPool[oIdx++];
      m.visible = true;
      m.position.set(toWorldX(orb.x), toWorldY(orb.y), 0);
      m.rotation.y = time * 4;
      m.rotation.x = time * 2.5;
      m.scale.setScalar(0.92 + Math.sin(time * 9) * 0.14);
      const col = orb.kind === 'blue' ? 0x38bdf8 : 0xfacc15;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
    }
    for (let i = oIdx; i < this.orbPool.length; i++) this.orbPool[i].visible = false;

    let ptIdx = 0;
    for (const pt of portals) {
      if (ptIdx >= this.portalPool.length) break;
      const pObj = this.portalPool[ptIdx++];
      pObj.group.visible = true;
      pObj.group.position.set(toWorldX(pt.x), toWorldY(pt.y + pt.h * 0.5), 0);
      pObj.group.rotation.y = Math.sin(time * 2.4) * 0.28;
      pObj.innerRing.rotation.z = time * 3.8;
      pObj.vortex.scale.setScalar(0.92 + Math.sin(time * 7) * 0.08);
      const col = pt.kind.startsWith('speed_')
        ? 0xf59e0b
        : pt.kind.startsWith('mini_')
          ? 0xec4899
          : pt.kind === 'spider'
            ? 0xe879f9
            : pt.kind === 'rocket'
              ? 0xfb923c
              : 0x22d3ee;
      pObj.innerMat.color.setHex(col);
      pObj.innerMat.emissive.setHex(col);
      pObj.vortexMat.color.setHex(col);
    }
    for (let i = ptIdx; i < this.portalPool.length; i++) this.portalPool[i].group.visible = false;

    let cIdx = 0;
    let tIdx = 0;
    for (const c of collectibles) {
      if (c.collected) continue;
      if (c.kind === 'turbo_ring' && tIdx < this.turboRingPool.length) {
        const m = this.turboRingPool[tIdx++];
        m.visible = true;
        m.position.set(toWorldX(c.x), toWorldY(c.y), 0);
        m.rotation.z = time * 4.5;
        continue;
      }
      if (cIdx >= this.collectPool.length) continue;
      const slot = this.collectPool[cIdx++];
      slot.group.visible = true;
      const bob = Math.sin(time * 5 + c.bobPhase) * 0.35;
      slot.group.position.set(toWorldX(c.x), toWorldY(c.y) + bob, 0);
      slot.group.rotation.y = time * 3.2 + c.bobPhase;

      const modelKey = c.kind === 'merchant' ? 'crate' : c.kind;
      const glbModel = slot.variants[modelKey];
      slot.fallback.visible = !glbModel;
      for (const [k, obj] of Object.entries(slot.variants)) {
        if (obj) obj.visible = k === modelKey;
      }
      if (!glbModel) {
        const m = slot.fallback;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (c.kind === 'coin') {
          if (m.geometry !== this.coinGeo) m.geometry = this.coinGeo;
          m.scale.set(1.3, 1.3, 1.3);
          mat.color.setHex(0xfef08a);
        } else if (c.kind === 'shield') {
          if (m.geometry !== this.shieldCollectGeo) m.geometry = this.shieldCollectGeo;
          m.scale.setScalar(1.0);
          mat.color.setHex(0x38bdf8);
        } else {
          if (m.geometry !== this.coinGeo) m.geometry = this.coinGeo;
          m.scale.set(1.0, 1.0, 1.0);
          mat.color.setHex(0xf5ca4c);
        }
      }
    }
    for (let i = cIdx; i < this.collectPool.length; i++) this.collectPool[i].group.visible = false;
    for (let i = tIdx; i < this.turboRingPool.length; i++) this.turboRingPool[i].visible = false;

    let prIdx = 0;
    for (const pr of projectiles) {
      if (prIdx >= this.projPool.length) break;
      const m = this.projPool[prIdx++];
      m.visible = true;
      m.position.set(toWorldX(pr.x), toWorldY(pr.y), 0);
      const mat = m.material as THREE.MeshStandardMaterial;
      if (this.christmasMode && !pr.fromPlayer) {
        // Père Fouettard throws alternating Oranges & Burning Black Coal!
        const isOrange = prIdx % 2 === 1;
        mat.color.setHex(isOrange ? 0xf97316 : 0x1c1917);
        mat.emissive.setHex(isOrange ? 0xea580c : 0xff4500);
        mat.emissiveIntensity = isOrange ? 0.8 : 1.4;
      } else {
        const col = pr.fromPlayer ? (pr.superParcel ? 0xf5ca4c : 0x38bdf8) : 0xff2244;
        mat.color.setHex(col);
        mat.emissive.setHex(col);
        mat.emissiveIntensity = 1.0;
      }
    }
    for (let i = prIdx; i < this.projPool.length; i++) this.projPool[i].visible = false;
  }
}
