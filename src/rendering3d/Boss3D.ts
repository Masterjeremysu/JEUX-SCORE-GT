import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BossConfig, BossId } from '../config/levels';
import { toWorldX, toWorldY } from './Coord3D';

export interface ActiveBossState {
  cfg: BossConfig;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  fireTimer: number;
  telegraphTimer: number;
  shieldActive: boolean;
}

export class Boss3D {
  public readonly root = new THREE.Group();
  private readonly ohtGroup = new THREE.Group();
  private readonly droneGroup = new THREE.Group();
  private readonly titanGroup = new THREE.Group();
  private readonly bugGroup = new THREE.Group();
  private readonly fouettardGroup = new THREE.Group();
  private readonly bugGlitchCubes: THREE.Mesh[] = [];

  private readonly droneRotors: THREE.Mesh[] = [];
  private readonly titanShield: THREE.Mesh;
  private readonly laserTelegraph: THREE.Mesh;
  private readonly bossLight: THREE.PointLight;
  private readonly flashMats: THREE.MeshStandardMaterial[] = [];

  constructor(scene: THREE.Scene) {
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.22 });
    const matNavy = new THREE.MeshStandardMaterial({ color: 0x0c1e3a, metalness: 0.78, roughness: 0.25 });
    const matRed = new THREE.MeshStandardMaterial({
      color: 0xe30613,
      emissive: 0x991b1b,
      emissiveIntensity: 0.55,
      metalness: 0.6,
      roughness: 0.2,
    });
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.16,
    });
    const matCyan = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    const matCrimsonGlow = new THREE.MeshStandardMaterial({
      color: 0xff2244,
      emissive: 0xff2244,
      emissiveIntensity: 2.5,
      roughness: 0.1,
    });
    this.flashMats.push(matWhite, matNavy, matRed, matGold);

    // 1. BOSS 1 — BRAS-ROBOT OHT ISO-4
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.65, 11, 0.65), matWhite);
    boom.position.set(0.4, 6.2, 0);
    this.ohtGroup.add(boom);

    const ohtHead = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 2.4), matWhite);
    this.ohtGroup.add(ohtHead);

    const ohtEye = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 16), matCyan);
    ohtEye.position.set(-1.45, 0, 0);
    this.ohtGroup.add(ohtEye);

    const clawTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 1.4), matNavy);
    clawTop.position.set(-2.0, 1.15, 0);
    clawTop.rotation.z = -0.25;
    const clawBot = clawTop.clone();
    clawBot.position.y = -1.15;
    clawBot.rotation.z = 0.25;
    this.ohtGroup.add(clawTop, clawBot);

    // 2. BOSS 2 — MÉGA-DRONE PIC DE COMMANDES
    const dCore = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 1.8, 6), matNavy);
    dCore.rotation.z = Math.PI * 0.5;
    this.droneGroup.add(dCore);

    const dArmor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), matRed);
    dArmor.position.x = 0.2;
    this.droneGroup.add(dArmor);

    const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 16), matCrimsonGlow);
    dEye.position.set(-1.55, 0, 0);
    this.droneGroup.add(dEye);

    const rotorGeo = new THREE.BoxGeometry(2.2, 0.12, 0.32);
    for (const [rx, rz] of [
      [-1.4, 1.8],
      [-1.4, -1.8],
      [1.4, 1.8],
      [1.4, -1.8],
    ]) {
      const r = new THREE.Mesh(rotorGeo, matCyan);
      r.position.set(rx, 1.75, rz);
      this.droneRotors.push(r);
      this.droneGroup.add(r);
    }

    // 3. BOSS 3 — TITAN AUTOMATISÉ GT-25
    const tTorso = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.2, 3.0), matNavy);
    this.titanGroup.add(tTorso);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.6), matGold);
    pauldronL.position.set(0.2, 2.1, 1.9);
    const pauldronR = pauldronL.clone();
    pauldronR.position.z = -1.9;
    this.titanGroup.add(pauldronL, pauldronR);

    const tCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 1), matGold);
    tCore.position.set(-1.5, 0.2, 0);
    this.titanGroup.add(tCore);

    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.6, 12), matCyan);
    cannon.rotation.z = Math.PI * 0.5;
    cannon.position.set(-2.2, -1.1, 1.3);
    const cannon2 = cannon.clone();
    cannon2.position.z = -1.3;
    this.titanGroup.add(cannon, cannon2);

    this.titanShield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.5, 2),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.5,
      }),
    );
    this.titanGroup.add(this.titanShield);

    // 4. BOSS 4 — 👾 LE BUG • ERREUR STOCK 404 (Follow GT Cyber-Glitch Insect!)
    const bugShell = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 2.8), matNavy);
    const bugStripe = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.45, 2.9), matCrimsonGlow);
    const bugEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.75, 0.75), matCrimsonGlow);
    bugEyeL.position.set(-1.65, 0.45, 0.65);
    const bugEyeR = bugEyeL.clone();
    bugEyeR.position.z = -0.65;
    // Cyber antennae + glitch mandibles
    const antL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.18), matCyan);
    antL.position.set(-1.1, 1.9, 0.65);
    antL.rotation.z = 0.4;
    const antR = antL.clone();
    antR.position.z = -0.65;
    this.bugGroup.add(bugShell, bugStripe, bugEyeL, bugEyeR, antL, antR);

    // Orbiting glitch 404 voxels around LE BUG!
    const glitchGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    for (let i = 0; i < 6; i++) {
      const gc = new THREE.Mesh(glitchGeo, i % 2 === 0 ? matCrimsonGlow : matCyan);
      this.bugGlitchCubes.push(gc);
      this.bugGroup.add(gc);
    }

    // Laser targeting telegraph beam
    this.laserTelegraph = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 56, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.65 }),
    );
    this.laserTelegraph.rotation.z = Math.PI * 0.5;
    this.laserTelegraph.position.x = -30;
    this.laserTelegraph.visible = false;

    this.bossLight = new THREE.PointLight(0x38bdf8, 6, 26);
    this.bossLight.position.set(-2.5, 0, 2);

    this.root.add(this.ohtGroup, this.droneGroup, this.titanGroup, this.bugGroup, this.fouettardGroup, this.laserTelegraph, this.bossLight);

    // Load all 4 Sculpted Blender 5.3 Studio Bosses (.glb)
    const loader = new GLTFLoader();
    const attachBossGlb = (url: string, targetGroup: THREE.Group, keep?: THREE.Object3D[]) => {
      loader.load(
        url,
        (gltf) => {
          const model = gltf.scene;
          model.scale.setScalar(1.35);
          for (const ch of targetGroup.children) {
            if (!keep || !keep.includes(ch)) ch.visible = false;
          }
          targetGroup.add(model);
        },
        undefined,
        () => {},
      );
    };
    attachBossGlb('./models/boss_oht.glb', this.ohtGroup);
    attachBossGlb('./models/boss_drone.glb', this.droneGroup);
    attachBossGlb('./models/boss_bug.glb', this.bugGroup, this.bugGlitchCubes);
    attachBossGlb('./models/boss_titan.glb', this.titanGroup, [this.titanShield]);
    attachBossGlb('./models/boss_fouettard.glb', this.fouettardGroup);
    this.root.visible = false;
    scene.add(this.root);
  }

  public sync(boss: ActiveBossState | null, time: number): void {
    if (!boss) {
      this.root.visible = false;
      return;
    }

    this.root.visible = true;
    const id: BossId = boss.cfg.id;
    this.ohtGroup.visible = id === 'oht_arm';
    this.droneGroup.visible = id === 'mega_drone';
    this.titanGroup.visible = id === 'titan_25';
    this.bugGroup.visible = id === 'erp_bug';
    this.fouettardGroup.visible = id === 'fouettard';

    const recoil = boss.hitFlash > 0 ? boss.hitFlash * 6.5 : 0;
    const glitchJitter = id === 'erp_bug' && Math.sin(time * 28) > 0.85 ? (Math.random() - 0.5) * 0.7 : 0;
    this.root.position.set(toWorldX(boss.x) + recoil + glitchJitter, toWorldY(boss.y), 0);
    this.root.rotation.z = Math.sin(time * 3.2) * 0.08;
    this.root.rotation.y = Math.sin(time * 1.8) * 0.14;

    if (id === 'mega_drone') {
      for (const r of this.droneRotors) r.rotation.y += 0.65;
    } else if (id === 'titan_25') {
      this.titanShield.visible = boss.shieldActive;
      this.titanShield.rotation.y = time * 1.8;
      this.titanShield.rotation.x = time * 1.1;
    } else if (id === 'erp_bug') {
      this.bugGlitchCubes.forEach((gc, i) => {
        const a = time * 4.5 + (i * Math.PI * 2) / 6;
        gc.position.set(Math.cos(a) * 2.9, Math.sin(a * 1.3) * 2.1, Math.sin(a) * 1.6);
        gc.rotation.x = time * 5;
        gc.rotation.y = time * 6;
      });
    }

    // Laser telegraph pulse
    this.laserTelegraph.visible = boss.telegraphTimer > 0;
    if (this.laserTelegraph.visible) {
      (this.laserTelegraph.material as THREE.MeshBasicMaterial).opacity =
        0.35 + Math.abs(Math.sin(time * 36)) * 0.55;
    }

    // White hit-flash emissive punch
    const flashIntensity = boss.hitFlash > 0 ? 1.8 : 0;
    for (const m of this.flashMats) {
      if (flashIntensity > 0) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = flashIntensity;
      } else {
        m.emissiveIntensity = m === this.flashMats[3] ? 0.65 : m === this.flashMats[2] ? 0.45 : 0;
        if (m === this.flashMats[3]) m.emissive.setHex(0xd97706);
        else if (m === this.flashMats[2]) m.emissive.setHex(0x991b1b);
        else m.emissive.setHex(0x000000);
      }
    }

    this.bossLight.color.set(boss.cfg.accent);
  }
}
