import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SKINS, type PlayMode, type SkinDef, type SkinId } from '../config/constants';
import type { PlayerPhysicsState } from '../engine/PhysicsController';
import { toWorldSize, toWorldX, toWorldY } from './Coord3D';
import { VoxelTextures } from './VoxelTextures';

export function getSkinDef(id: SkinId): SkinDef {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

/**
 * MASTER Voxel 3D Articulated Player Vehicle Renderer:
 * - Sculpted multi-voxel Fenwick GT 25 Ans with rotating orange roof beacon (gyrophare),
 *   counterweight, hazard bumper, helmeted driver, articulated steel mast & tilting forks, 4 chunky alloy wheels
 * - Unique 3D Geometry Attachments per Skin (Cyber Neon Fins, Tactical Red Laser Sight,
 *   Gold/Chrome Aero Spoiler, Diamond Prismatic Crystal Shell)
 * - EMP / Dash 3D Shockwave Ring, Shield Dome, 100% Platinum Orbiting Stars, Spider Lightning Beam, Wave Ribbon
 */
export class Vehicle3D {
  public readonly root = new THREE.Group();

  private readonly fenwickGroup = new THREE.Group();
  private readonly santaGroup = new THREE.Group();
  private readonly rocketGroup = new THREE.Group();
  private readonly ballGroup = new THREE.Group();
  private readonly waveGroup = new THREE.Group();
  private readonly spiderGroup = new THREE.Group();

  // Skin-specific 3D geometry kits (attached to root so ALL 5 vehicles show them!)
  private readonly skinCyberFins = new THREE.Group();
  private readonly skinTacticalLaser = new THREE.Group();
  private readonly skinAeroSpoiler = new THREE.Group();
  private readonly skinDiamondPrism = new THREE.Group();
  private readonly skinMagmaPipes = new THREE.Group();
  private readonly skinFollowAntenna = new THREE.Group();
  private readonly skinEmeraldRings = new THREE.Group();
  private readonly skinObsidianCrown = new THREE.Group();

  private readonly wheels: THREE.Mesh[] = [];
  private readonly glbWheels: THREE.Object3D[] = [];
  private readonly glbForks: Array<{ obj: THREE.Object3D; baseY: number }> = [];
  private glbDriverHead: THREE.Object3D | null = null;
  private glbBeacon: THREE.Object3D | null = null;
  private readonly forksGroup = new THREE.Group();
  private readonly roofBeacon: THREE.Mesh;
  private readonly rocketFlame: THREE.Mesh;
  private readonly ballRings: THREE.Mesh[] = [];
  private readonly spiderLegs: THREE.Group[] = [];

  private readonly shieldMesh: THREE.Mesh;
  private readonly empWaveMesh: THREE.Mesh;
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
  private empTimer = 0;

  constructor(scene: THREE.Scene, isP2 = false) {
    this.isP2 = isP2;

    this.matBody1 = new THREE.MeshStandardMaterial({
      color: isP2 ? 0x0f172a : 0x0c1e3a,
      metalness: 0.42,
      roughness: 0.38,
    });
    this.matBody2 = new THREE.MeshStandardMaterial({
      color: isP2 ? 0x06b6d4 : 0xdc143c,
      metalness: 0.36,
      roughness: 0.34,
    });
    this.matStripe = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: isP2 ? 0x22d3ee : 0xf5ca4c,
      emissiveIntensity: 0.3,
      metalness: 0.35,
      roughness: 0.32,
    });
    this.matGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });

    const matDark = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.18, roughness: 0.86 });
    const matSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.28 });
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xd4a017,
      emissiveIntensity: 0.5,
      metalness: 0.88,
      roughness: 0.18,
    });
    const matHazard = new THREE.MeshStandardMaterial({
      map: VoxelTextures.getHazardTexture(),
      roughness: 0.35,
      metalness: 0.3,
    });

    // =========================================================================
    // 1. SCULPTED VOXEL 3D FENWICK GT 25 ANS
    // =========================================================================
    // Lower heavy chassis + rear counterweight voxel step
    const baseChassis = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.72, 1.52), this.matBody1);
    baseChassis.position.set(-0.2, -0.25, 0);
    this.fenwickGroup.add(baseChassis);

    const counterweight = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.98, 1.46), this.matBody2);
    counterweight.position.set(-1.12, -0.05, 0);
    this.fenwickGroup.add(counterweight);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 1.54), matHazard);
    rearBumper.position.set(-1.46, -0.35, 0);
    this.fenwickGroup.add(rearBumper);

    // Sculpted upper hood + racing stripe
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.44, 1.46), this.matBody2);
    hood.position.set(-0.22, 0.25, 0);
    this.fenwickGroup.add(hood);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.56), this.matStripe);
    stripe.position.set(-0.35, 0.08, 0);
    this.fenwickGroup.add(stripe);

    // Roll-cage & Roof + Rotating Orange Gyrophare Beacon!
    const pillarGeo = new THREE.BoxGeometry(0.13, 1.08, 0.13);
    for (const [px, pz] of [
      [-0.98, 0.6],
      [-0.98, -0.6],
      [0.28, 0.6],
      [0.28, -0.6],
    ]) {
      const p = new THREE.Mesh(pillarGeo, matDark);
      p.position.set(px, 0.85, pz);
      this.fenwickGroup.add(p);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.15, 1.38), this.matBody1);
    roof.position.set(-0.35, 1.42, 0);
    this.fenwickGroup.add(roof);

    // Rotating Gyrophare (orange warning beacon)
    this.roofBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.26, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
      }),
    );
    this.roofBeacon.position.set(-0.78, 1.62, 0);
    this.fenwickGroup.add(this.roofBeacon);

    // Driver seat + voxel helmet + glowing visor
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.68), matDark);
    seat.position.set(-0.68, 0.68, 0);
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.48), matGold);
    helmet.position.set(-0.38, 0.92, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.42), this.matGlow);
    visor.position.set(-0.14, 0.94, 0);
    this.fenwickGroup.add(seat, helmet, visor);

    // Dual front LED headlights + volumetric 3D headlight cone + rear LED brake strip
    const lampGeo = new THREE.BoxGeometry(0.16, 0.24, 0.34);
    const lampL = new THREE.Mesh(lampGeo, this.matGlow);
    lampL.position.set(0.92, 0.16, 0.48);
    const lampR = lampL.clone();
    lampR.position.z = -0.48;
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 5.2, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamCone.rotation.z = Math.PI * 0.5;
    beamCone.position.set(3.55, 0.12, 0);
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    const brakeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 1.38), brakeMat);
    brakeStrip.position.set(-1.52, 0.16, 0);
    this.fenwickGroup.add(lampL, lampR, beamCone, brakeStrip);

    // Front Steel Mast + Crossbar + Articulated Tilting Forks
    const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.18), matSteel);
    mastL.position.set(1.06, 0.38, 0.44);
    const mastR = mastL.clone();
    mastR.position.z = -0.44;
    const mastTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.06), matSteel);
    mastTop.position.set(1.06, 1.48, 0);
    this.fenwickGroup.add(mastL, mastR, mastTop);

    const forkBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 1.08), matDark);
    forkBack.position.set(1.18, -0.52, 0);
    const forkL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.13, 0.2), matGold);
    forkL.position.set(1.62, -0.68, 0.36);
    const forkR = forkL.clone();
    forkR.position.z = -0.36;
    this.forksGroup.add(forkBack, forkL, forkR);
    this.fenwickGroup.add(this.forksGroup);

    // Load ALL 5 Studio Blender 5.3 GLB Vehicles (replaces procedural fallbacks & binds all 10 Garage Skins!)
    const loader = new GLTFLoader();
    const attachGlb = (url: string, targetGroup: THREE.Group, keepObj?: THREE.Object3D) => {
      loader.load(
        url,
        (gltf) => {
          const model = gltf.scene;
          model.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh && mesh.material) {
              const mName = (mesh.material as THREE.Material).name || '';
              if (mName === 'GT_Body_Navy') mesh.material = this.matBody1;
              else if (mName === 'GT_Body_Red') mesh.material = this.matBody2;
              else if (mName === 'GT_Gold_Accent') mesh.material = this.matStripe;
              else if (mName === 'GT_Glow') mesh.material = this.matGlow;
            }
            if (targetGroup === this.fenwickGroup) {
              if (obj.name.startsWith('Wheel_')) this.glbWheels.push(obj);
              else if (obj.name.startsWith('Fork_')) this.glbForks.push({ obj, baseY: obj.position.y });
              else if (obj.name === 'Driver_Helmet') this.glbDriverHead = obj;
              else if (obj.name === 'Beacon_Dome') this.glbBeacon = obj;
            }
          });
          for (const ch of targetGroup.children) {
            if (ch !== keepObj) ch.visible = false;
          }
          targetGroup.add(model);
        },
        undefined,
        () => {
          // Procedural fallback remains visible if offline/missing
        },
      );
    };
    attachGlb('./models/fenwick_gt.glb', this.fenwickGroup, beamCone);
    attachGlb('./models/rocket_gt.glb', this.rocketGroup);
    attachGlb('./models/ball_gt.glb', this.ballGroup);
    attachGlb('./models/wave_gt.glb', this.waveGroup);
    attachGlb('./models/spider_gt.glb', this.spiderGroup);
    attachGlb('./models/santa_sleigh_gt.glb', this.santaGroup);
    this.santaGroup.position.set(0, -0.7, 0);
    this.santaGroup.scale.setScalar(0.88);
    this.santaGroup.visible = false;
    this.root.add(this.santaGroup);

    // 4 Chunky Voxel Alloy Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 12);
    wheelGeo.rotateX(Math.PI * 0.5);
    const rimGeo = new THREE.BoxGeometry(0.36, 0.36, 0.34);
    for (const [wx, wz] of [
      [-0.86, 0.76],
      [-0.86, -0.76],
      [0.64, 0.76],
      [0.64, -0.76],
    ]) {
      const w = new THREE.Mesh(wheelGeo, matDark);
      const rim = new THREE.Mesh(rimGeo, this.matStripe);
      w.add(rim);
      w.position.set(wx, -0.74, wz);
      this.wheels.push(w);
      this.fenwickGroup.add(w);
    }

    // ---- UNIQUE 3D SKIN GEOMETRY ATTACHMENTS (Visible across ALL 5 Vehicles!) ----
    // 1. Cyber Neon Dorsal Fins
    const finMat = new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xe879f9, emissiveIntensity: 2.2 });
    const finL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.52, 0.08), finMat);
    finL.position.set(-0.9, 1.48, 0.58);
    finL.rotation.z = 0.25;
    const finR = finL.clone();
    finR.position.z = -0.58;
    this.skinCyberFins.add(finL, finR);

    // 2. Tactical Defense Armor + Red Laser Sight Beam!
    const laserMat = new THREE.MeshBasicMaterial({ color: 0xff1133, transparent: true, opacity: 0.72 });
    const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 14, 6), laserMat);
    laserBeam.rotation.z = Math.PI * 0.5;
    laserBeam.position.set(8.2, 0.25, 0);
    const radarPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), matDark);
    radarPod.position.set(0.15, 1.56, 0);
    this.skinTacticalLaser.add(laserBeam, radarPod);

    // 3. Gold / Chrome Aero Spoiler
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.95), matGold);
    wing.position.set(-1.35, 1.45, 0);
    wing.rotation.z = 0.18;
    this.skinAeroSpoiler.add(wing);

    // 4. Diamond 25 Ans Faceted Crystal Aura Shell
    const prism = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.65, 0),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc, wireframe: true, transparent: true, opacity: 0.52 }),
    );
    this.skinDiamondPrism.add(prism);

    // 5. Magma Dual Volcanic Exhaust Pipes + Flame Cores
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x292524, metalness: 0.85, roughness: 0.3 });
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    for (const pz of [0.55, -0.55]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 8), pipeMat);
      pipe.position.set(-1.35, 0.95, pz);
      pipe.rotation.z = 0.35;
      const lava = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8), lavaMat);
      lava.position.set(-1.62, 1.45, pz);
      lava.rotation.z = 0.35;
      this.skinMagmaPipes.add(pipe, lava);
    }

    // 6. Follow GT • CEA RFID Antenna + Cobalt Beacon + Red Barcode Laser
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), matSteel);
    ant.position.set(-0.7, 1.85, 0);
    const ceaOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xe30613, emissive: 0xe30613, emissiveIntensity: 2.5 }),
    );
    ceaOrb.position.set(-0.7, 2.4, 0);
    const scanBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 10, 6), laserMat);
    scanBeam.rotation.z = Math.PI * 0.5;
    scanBeam.position.set(6.2, -0.2, 0);
    this.skinFollowAntenna.add(ant, ceaOrb, scanBeam);

    // 7. Emerald ISO 14001 Orbiting Bio-Energy Rings
    const emMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72 });
    const emRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 8, 32), emMat);
    const emRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 8, 32), emMat);
    emRing2.rotation.x = Math.PI * 0.5;
    this.skinEmeraldRings.add(emRing1, emRing2);

    // 8. Obsidian Royal Floating Golden Halo Crown
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.1, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xf5ca4c, emissive: 0xf5ca4c, emissiveIntensity: 2.2, metalness: 0.9 }),
    );
    halo.rotation.x = Math.PI * 0.5;
    halo.position.set(-0.2, 2.05, 0);
    this.skinObsidianCrown.add(halo);

    this.root.add(
      this.skinCyberFins,
      this.skinTacticalLaser,
      this.skinAeroSpoiler,
      this.skinDiamondPrism,
      this.skinMagmaPipes,
      this.skinFollowAntenna,
      this.skinEmeraldRings,
      this.skinObsidianCrown,
    );

    // =========================================================================
    // 2. ROCKET GT 25 (Voxel Aerospace Fighter)
    // =========================================================================
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.95), this.matBody1);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.15, 4), this.matBody2);
    nose.rotation.z = -Math.PI * 0.5;
    nose.rotation.x = Math.PI * 0.25;
    nose.position.x = 1.62;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.68), this.matGlow);
    canopy.position.set(0.35, 0.52, 0);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 2.75), this.matBody2);
    wings.position.set(-0.35, -0.05, 0);
    this.rocketFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 2.1, 8),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.92 }),
    );
    this.rocketFlame.rotation.z = Math.PI * 0.5;
    this.rocketFlame.position.x = -2.0;
    this.rocketGroup.add(fuselage, nose, canopy, wings, this.rocketFlame);

    // =========================================================================
    // 3. FLIP-GRAVITY BALL (Gyroscopic Core)
    // =========================================================================
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 1), this.matBody1);
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.11, 8, 24), this.matGlow);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.11, 8, 24), this.matBody2);
    r2.rotation.x = Math.PI * 0.5;
    this.ballRings.push(r1, r2);
    this.ballGroup.add(core, r1, r2);

    // =========================================================================
    // 4. ONDE LASER (Stealth Dart)
    // =========================================================================
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.4, 4), this.matBody2);
    dart.rotation.z = -Math.PI * 0.5;
    const dartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), this.matGlow);
    dartCore.position.x = 0.25;
    this.waveGroup.add(dart, dartCore);

    // =========================================================================
    // 5. SPIDER MECH (6-Legged Voxel Hexapod)
    // =========================================================================
    const spBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.92, 1.35), this.matBody1);
    const spVisor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.92), this.matGlow);
    spVisor.position.set(0.72, 0.1, 0);
    this.spiderGroup.add(spBody, spVisor);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.85,
      metalness: 0.7,
    });
    for (const [lx, lz] of [
      [-0.65, 0.72],
      [0, 0.78],
      [0.65, 0.72],
      [-0.65, -0.72],
      [0, -0.78],
      [0.65, -0.72],
    ]) {
      const leg = new THREE.Group();
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), legMat);
      seg.position.y = -0.5;
      seg.rotation.z = lx > 0 ? 0.35 : lx < 0 ? -0.35 : 0;
      leg.add(seg);
      leg.position.set(lx, -0.1, lz);
      this.spiderLegs.push(leg);
      this.spiderGroup.add(leg);
    }

    // =========================================================================
    // SHARED FX
    // =========================================================================
    this.shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.78, 2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.55 }),
    );
    this.shieldMesh.visible = false;

    this.empWaveMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.18, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 }),
    );
    this.empWaveMesh.visible = false;

    for (let i = 0; i < 3; i++) {
      this.platinumGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.26), matGold));
    }
    this.platinumGroup.visible = false;

    this.headlight = new THREE.PointLight(isP2 ? 0x22d3ee : 0xfef08a, 5.2, 18);
    this.headlight.position.set(2.0, 0.5, 0.6);

    this.root.add(
      this.fenwickGroup,
      this.rocketGroup,
      this.ballGroup,
      this.waveGroup,
      this.spiderGroup,
      this.shieldMesh,
      this.empWaveMesh,
      this.platinumGroup,
      this.headlight,
    );
    scene.add(this.root);

    this.spiderBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 1, 8),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.9 }),
    );
    this.spiderBeam.visible = false;
    scene.add(this.spiderBeam);

    this.waveGeo = new THREE.BufferGeometry();
    this.waveGeo.setAttribute('position', new THREE.BufferAttribute(this.wavePos, 3));
    this.waveLine = new THREE.Line(this.waveGeo, new THREE.LineBasicMaterial({ color: 0x22d3ee }));
    this.waveLine.visible = false;
    scene.add(this.waveLine);
  }

  public triggerEmpRing(): void {
    this.empTimer = 0.42;
  }

  public applySkin(skinId: SkinId, time: number, fever: boolean): void {
    this.skinCyberFins.visible = !this.isP2 && skinId === 'cyber';
    this.skinTacticalLaser.visible = !this.isP2 && skinId === 'tactical';
    this.skinAeroSpoiler.visible = !this.isP2 && (skinId === 'gold' || skinId === 'chrome');
    this.skinDiamondPrism.visible = !this.isP2 && skinId === 'diamond';
    this.skinMagmaPipes.visible = !this.isP2 && skinId === 'magma';
    this.skinFollowAntenna.visible = !this.isP2 && skinId === 'follow_erp';
    this.skinEmeraldRings.visible = !this.isP2 && skinId === 'emerald';
    this.skinObsidianCrown.visible = !this.isP2 && skinId === 'obsidian';

    if (this.skinDiamondPrism.visible) {
      this.skinDiamondPrism.rotation.y = time * 2.4;
      this.skinDiamondPrism.rotation.x = time * 1.3;
    }
    if (this.skinEmeraldRings.visible) {
      this.skinEmeraldRings.rotation.y = time * 2.8;
      this.skinEmeraldRings.rotation.z = time * 1.6;
    }
    if (this.skinObsidianCrown.visible) {
      this.skinObsidianCrown.position.y = Math.sin(time * 4) * 0.15;
    }

    if (this.isP2) return;
    if (fever) {
      this.matBody2.color.setHex(0xf5ca4c);
      this.matGlow.color.setHex(0xfef08a);
      this.matGlow.emissive.setHex(0xf5ca4c);
      this.matGlow.emissiveIntensity = 2.8;
      return;
    }
    if (skinId === 'diamond') {
      const hue = (time * 0.28) % 1;
      this.matBody1.color.setHSL(hue, 0.85, 0.72);
      this.matBody2.color.setHSL((hue + 0.35) % 1, 0.9, 0.62);
      this.matBody1.metalness = 0.95;
      this.matBody1.roughness = 0.08;
      this.matGlow.emissive.setHSL(hue, 0.9, 0.65);
      this.matGlow.emissiveIntensity = 2.4;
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
      this.matGlow.emissiveIntensity = 1.9;
      this.matBody1.metalness = skinId === 'gold' || skinId === 'chrome' ? 0.92 : 0.68;
      this.matBody1.roughness = skinId === 'gold' || skinId === 'chrome' ? 0.12 : 0.24;
    }
  }

  public sync(
    p: PlayerPhysicsState,
    skinId: SkinId,
    time: number,
    dt: number,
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
    this.root.position.set(cx, cy, this.isP2 ? 1.25 : 0);

    const baseScale = p.mini ? 0.68 : 1.0;
    const flipY = p.gravityDir === -1 && p.mode !== 'ball' ? -1 : 1;
    this.root.scale.set(baseScale * p.scaleX, baseScale * p.scaleY * flipY, baseScale);
    this.root.rotation.z = -p.rotation;

    const mode: PlayMode = p.mode;
    const isSanta = skinId === 'santa_sleigh';
    this.santaGroup.visible = isSanta && (mode === 'cube' || mode === 'inverted');
    this.fenwickGroup.visible = !isSanta && (mode === 'cube' || mode === 'inverted');
    // Realistic Blender vehicle animations:
    // 1. Fenwick: true axle wheel spin (local Y) & hydraulic fork lift on jump
    for (const gw of this.glbWheels) gw.rotation.y += dt * 12;
    const forkLift = p.onGround ? Math.sin(time * 5) * 0.03 : Math.min(0.42, Math.abs(p.vy) * 0.00055);
    for (const gf of this.glbForks) gf.obj.position.y = gf.baseY + forkLift;
    // 2. Subtle chassis suspension & aerodynamic banking for Rocket / Wave
    if (mode === 'rocket' || mode === 'wave') {
      this.rocketGroup.rotation.x = Math.max(-0.35, Math.min(0.35, -p.vy * 0.0006));
      this.waveGroup.rotation.x = Math.max(-0.4, Math.min(0.4, -p.vy * 0.0007));
    }
    this.rocketGroup.visible = mode === 'rocket';
    this.ballGroup.visible = mode === 'ball';
    this.waveGroup.visible = mode === 'wave';
    this.spiderGroup.visible = mode === 'spider';

    if (this.fenwickGroup.visible) {
      for (const w of this.wheels) w.rotation.z -= 0.36;
      const targetForkY = p.onGround ? 0 : 0.34;
      this.forksGroup.position.y += (targetForkY - this.forksGroup.position.y) * 0.25;
      this.roofBeacon.rotation.y = time * 14;
      (this.roofBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4 + Math.abs(Math.sin(time * 12)) * 1.8;
    } else if (this.rocketGroup.visible) {
      this.rocketFlame.scale.set(1, 0.85 + Math.sin(time * 55) * 0.35, 1);
    } else if (this.ballGroup.visible) {
      this.ballRings[0].rotation.y = time * 5.5;
      this.ballRings[1].rotation.z = -time * 6.2;
    } else if (this.spiderGroup.visible) {
      for (let i = 0; i < this.spiderLegs.length; i++) {
        this.spiderLegs[i].rotation.z = Math.sin(time * 24 + i * 1.2) * 0.38;
      }
    }

    // EMP / Dash expanding shockwave ring
    if (this.empTimer > 0) {
      this.empTimer = Math.max(0, this.empTimer - dt);
      const t = 1 - this.empTimer / 0.42;
      this.empWaveMesh.visible = true;
      this.empWaveMesh.scale.setScalar(1 + t * 5.5);
      (this.empWaveMesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    } else {
      this.empWaveMesh.visible = false;
    }

    this.shieldMesh.visible = p.hasShield || bulldozer;
    if (this.shieldMesh.visible) {
      const mat = this.shieldMesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(bulldozer ? 0xe879f9 : 0x38bdf8);
      this.shieldMesh.rotation.y = time * 2.5;
    }

    this.platinumGroup.visible = isPlatinum && !this.isP2;
    if (this.platinumGroup.visible) {
      this.platinumGroup.children.forEach((star, i) => {
        const a = time * 3.2 + (i * Math.PI * 2) / 3;
        star.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.25 + 0.3, Math.sin(a * 1.3) * 1.1);
        star.rotation.y = time * 4;
      });
    }

    if (p.spiderFlashTimer > 0) {
      const y1 = toWorldY(p.spiderFromY);
      const y2 = toWorldY(p.spiderToY);
      this.spiderBeam.visible = true;
      this.spiderBeam.position.set(cx, (y1 + y2) * 0.5, 0);
      this.spiderBeam.scale.set(1, Math.max(0.5, Math.abs(y2 - y1)), 1);
      (this.spiderBeam.material as THREE.MeshBasicMaterial).opacity = p.spiderFlashTimer / 0.24;
    } else {
      this.spiderBeam.visible = false;
    }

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
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.45 }),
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
