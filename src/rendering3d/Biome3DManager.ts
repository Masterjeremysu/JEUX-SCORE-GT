import * as THREE from 'three';
import { BIOME_META, type BiomeId } from '../config/levels';
import { CEIL_WORLD_Y } from './Coord3D';
import { VoxelTextures } from './VoxelTextures';

interface PropInstance {
  mesh: THREE.Object3D;
  speedMul: number;
  wrapWidth: number;
  baseY: number;
  rotSpeed?: number;
}

/**
 * True 3D Multi-Layer Perspective Parallax Biome Manager:
 * - Reflective PBR metallic runway + glowing biome-accent edge rails + scrolling 3D chevrons
 * - Dynamic hemisphere, directional & rim lighting + exponential volumetric fog per biome
 * - Real 3D background props at z = -7 to -42 (Warehouse racks & cranes, TGV Viaduct,
 *   CEA rotating silicon wafers, Defense searchlights & Rafale jets, Aero A350, Space ISS & starfield,
 *   Follow By GT cobalt WMS screens & laser scanner, Cyber synthwave sun & grid, Prestige 25 royal pillars & fireworks)
 */
export class Biome3DManager {
  private readonly scene: THREE.Scene;
  private readonly propsGroup = new THREE.Group();
  private props: PropInstance[] = [];

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly floorRailMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly chevrons: THREE.Mesh[] = [];
  private readonly starField: THREE.Points;

  private currentBiome: BiomeId | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0c1e3a, 1.15);
    scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.85);
    this.dirLight.position.set(16, 28, 22);
    scene.add(this.dirLight);

    // Reflective Textured Metallic Runway Floor (Y = 0)
    const floorTex = VoxelTextures.getFloorTexture();
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      metalness: 0.72,
      roughness: 0.26,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(110, 2.6, 12), this.floorMat);
    floor.position.set(0, -1.3, -1);
    scene.add(floor);

    // Ceiling Industrial Deck (Y = CEIL_WORLD_Y)
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(110, 2.2, 8), this.floorMat);
    ceil.position.set(0, CEIL_WORLD_Y + 1.1, -1);
    scene.add(ceil);

    // Glowing Neon Edge Rails (Floor + Ceiling)
    this.floorRailMat = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xf5ca4c,
      emissiveIntensity: 1.9,
      roughness: 0.1,
    });
    const railFront = new THREE.Mesh(new THREE.BoxGeometry(110, 0.22, 0.24), this.floorRailMat);
    railFront.position.set(0, 0.04, 1.8);
    const railBack = railFront.clone();
    railBack.position.set(0, 0.04, -2.2);
    const railCeil = railFront.clone();
    railCeil.position.set(0, CEIL_WORLD_Y - 0.04, 1.4);
    scene.add(railFront, railBack, railCeil);

    // Scrolling High-Speed Runway Light Chevrons
    const chevGeo = new THREE.BoxGeometry(1.1, 0.06, 2.6);
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 });
    for (let i = 0; i < 24; i++) {
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.position.set(-48 + i * 4.2, 0.05, 0);
      this.chevrons.push(ch);
      scene.add(ch);
    }

    // 3D Starfield (visible in Space / Cyber / Prestige / Night)
    const starCount = 700;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 140;
      starPos[i * 3 + 1] = 2 + Math.random() * 44;
      starPos[i * 3 + 2] = -14 - Math.random() * 45;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.26, transparent: true, opacity: 0.85 }),
    );
    scene.add(this.starField);

    scene.add(this.propsGroup);
  }

  public setBiome(biome: BiomeId): void {
    if (this.currentBiome === biome) return;
    this.currentBiome = biome;

    // Clear previous 3D background props
    while (this.propsGroup.children.length > 0) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this.props = [];

    const meta = BIOME_META[biome];
    const accent = new THREE.Color(meta.accent);
    this.floorRailMat.color.copy(accent);
    this.floorRailMat.emissive.copy(accent);

    // Biome-specific Sky, Volumetric Fog & Lighting
    const fogMap: Record<BiomeId, number> = {
      warehouse: 0x09162b,
      transport: 0x2c1438,
      cea_wafer: 0x062038,
      defense: 0x0a1a12,
      aero: 0x0b213d,
      space: 0x030512,
      night_indus: 0x040b18,
      follow_gt: 0x1a3580,
      geometry: 0x16032e,
      prestige: 0x1b0b28,
    };
    const bgHex = fogMap[biome];
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, biome === 'space' ? 0.008 : 0.015);
    this.hemiLight.color.set(meta.accent);
    this.floorMat.color.setHex(biome === 'prestige' ? 0x5c0c1b : biome === 'follow_gt' ? 0x132863 : 0x0b1629);
    this.starField.visible =
      biome === 'space' || biome === 'geometry' || biome === 'prestige' || biome === 'night_indus' || biome === 'defense';

    // Build Rich 3D Multi-Depth Parallax Scenery!
    if (biome === 'warehouse') {
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.78, roughness: 0.28 });
      const boxMat = new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.25, roughness: 0.45 });
      const stripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });
      for (let i = 0; i < 10; i++) {
        const g = new THREE.Group();
        const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 17, 1.4), rackMat);
        pillarL.position.set(-2.4, 8.5, 0);
        const pillarR = pillarL.clone();
        pillarR.position.x = 2.4;
        g.add(pillarL, pillarR);
        for (let sy = 3.5; sy <= 14; sy += 3.5) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 1.5), rackMat);
          shelf.position.set(0, sy, 0);
          const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 1.3), boxMat);
          cargo.position.set((i % 2 === 0 ? -1 : 1) * 0.85, sy + 0.95, 0);
          g.add(shelf, cargo);
        }
        // Subtle vertical cyan LED aisle strip
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 16, 0.12), stripMat);
        led.position.set(-2.4, 8.5, 0.8);
        g.add(led);
        g.position.set(-55 + i * 12, 0, -10 - (i % 2) * 8);
        this.addProp(g, 0.32, 120);
      }
    } else if (biome === 'transport') {
      // Glowing 3D Sunset Sun
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(7, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfb923c }),
      );
      sun.position.set(16, 14, -36);
      this.propsGroup.add(sun);

      // 3D Arched Viaduct + Speeding 3D TGV Bullet Train!
      const pierMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
      for (let i = 0; i < 10; i++) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12, 2.2), pierMat);
        pier.position.set(-55 + i * 12, 5, -14);
        this.addProp(pier, 0.38, 120);
      }
      const tgv = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(22, 1.8, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.75, roughness: 0.2 }),
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(22.1, 0.4, 1.68),
        new THREE.MeshStandardMaterial({ color: 0xe30613, emissive: 0xe30613, emissiveIntensity: 0.6 }),
      );
      tgv.add(body, stripe);
      tgv.position.set(30, 11.5, -12);
      this.addProp(tgv, 1.65, 130);
    } else if (biome === 'cea_wafer') {
      // Giant Rotating 3D Iridescent Silicon Wafers in ISO-4 Cleanroom
      const waferMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
        metalness: 0.95,
        roughness: 0.08,
      });
      for (let i = 0; i < 7; i++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.28, 32), waferMat);
        w.rotation.x = Math.PI * 0.5;
        w.position.set(-52 + i * 18, 9.5, -13 - (i % 2) * 7);
        this.addProp(w, 0.28, 126, 0.75);
      }
    } else if (biome === 'defense') {
      // Volumetric 3D Searchlights & Sweeping Delta-Wing Rafale Jets
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.14 });
      for (let i = 0; i < 6; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 26, 16, 1, true), coneMat);
        cone.position.set(-48 + i * 20, 12, -16);
        cone.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
        this.addProp(cone, 0.25, 120);
      }
      const jetMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });
      for (let i = 0; i < 3; i++) {
        const jet = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.8, 3), jetMat);
        jet.rotation.z = Math.PI * 0.5;
        jet.position.set(-30 + i * 40, 14 + i * 1.4, -14);
        this.addProp(jet, 1.4, 130);
      }
    } else if (biome === 'aero') {
      // Monumental 3D Airbus A350 Fuselage & Hangar Arches
      const archMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.75, roughness: 0.3 });
      const fuseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
      for (let i = 0; i < 6; i++) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(14, 0.45, 8, 24, Math.PI), archMat);
        arch.position.set(-50 + i * 22, 0, -14);
        this.addProp(arch, 0.3, 132);
      }
      const a350 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 24, 18), fuseMat);
      a350.rotation.z = Math.PI * 0.5;
      a350.position.set(10, 9.5, -18);
      this.addProp(a350, 0.22, 120);
    } else if (biome === 'space') {
      // Glowing 3D Earth Horizon + 3D ISS with Golden Solar Arrays
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(28, 32, 32),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.5,
          roughness: 0.45,
        }),
      );
      earth.position.set(0, -24, -26);
      this.propsGroup.add(earth);

      const iss = new THREE.Group();
      const truss = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.45, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85 }),
      );
      const panelMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.4,
        metalness: 0.9,
      });
      for (const ox of [-5.5, -3, 3, 5.5]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.5, 0.12), panelMat);
        p.position.x = ox;
        iss.add(p);
      }
      iss.add(truss);
      iss.position.set(15, 13.5, -18);
      this.addProp(iss, 0.18, 120, 0.25);
    } else if (biome === 'follow_gt') {
      // Signature Follow By GT • CEA Leti Cobalt Floating 3D WMS Screens + Red CEA Beacon + Laser!
      const scrMat = new THREE.MeshStandardMaterial({
        color: 0x0f2563,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.75,
        metalness: 0.5,
        roughness: 0.15,
      });
      const ceaMat = new THREE.MeshStandardMaterial({
        color: 0xe30613,
        emissive: 0xe30613,
        emissiveIntensity: 1.6,
      });
      for (let i = 0; i < 8; i++) {
        const g = new THREE.Group();
        const screen = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.2, 0.25), scrMat);
        const ceaBadge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.35), ceaMat);
        ceaBadge.position.set(2.2, 1.3, 0.1);
        const laser = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.4), ceaMat);
        laser.position.set(0, -0.4, 0.2);
        g.add(screen, ceaBadge, laser);
        g.position.set(-55 + i * 16, 10 + (i % 2) * 2.5, -11 - (i % 2) * 5);
        this.addProp(g, 0.34, 128);
      }
    } else if (biome === 'geometry') {
      // Synthwave 3D Neon Sun + Floating Rotating Holographic Octahedrons
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(8.5, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
      );
      sun.position.set(0, 12, -38);
      this.propsGroup.add(sun);

      const prismMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true });
      for (let i = 0; i < 10; i++) {
        const p = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), prismMat);
        p.position.set(-55 + i * 12, 6 + (i % 3) * 4.5, -10 - (i % 2) * 8);
        this.addProp(p, 0.42, 120, 1.1);
      }
    } else if (biome === 'prestige') {
      // Niveau 25 LE GRAAL — Golden Triumphal Colonnades + Sweeping Spotlights + 3D Fireworks
      const colMat = new THREE.MeshStandardMaterial({
        color: 0xf5ca4c,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        metalness: 0.92,
        roughness: 0.15,
      });
      const spotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.15 });
      for (let i = 0; i < 10; i++) {
        const g = new THREE.Group();
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 19, 12), colMat);
        col.position.y = 9.5;
        const beam = new THREE.Mesh(new THREE.ConeGeometry(3.6, 24, 16, 1, true), spotMat);
        beam.position.set(1.5, 11, -3);
        beam.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.28;
        g.add(col, beam);
        g.position.set(-55 + i * 12, 0, -10);
        this.addProp(g, 0.35, 120);
      }
    } else {
      // Night Industrial Skyline
      const bMat = new THREE.MeshStandardMaterial({
        color: 0x0f1d38,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      });
      for (let i = 0; i < 12; i++) {
        const h = 8 + (i % 4) * 3.5;
        const b = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 4.5), bMat);
        b.position.set(-58 + i * 11, h * 0.5, -14 - (i % 2) * 8);
        this.addProp(b, 0.28, 132);
      }
    }
  }

  private addProp(mesh: THREE.Object3D, speedMul: number, wrapWidth: number, rotSpeed?: number): void {
    this.propsGroup.add(mesh);
    this.props.push({ mesh, speedMul, wrapWidth, baseY: mesh.position.y, rotSpeed });
  }

  public update(scrollDeltaWorld: number, time: number): void {
    // Scroll textured metallic floor UV
    if (this.floorMat.map) {
      this.floorMat.map.offset.x += scrollDeltaWorld * 0.25;
    }

    // Scroll runway speed chevrons
    for (let i = 0; i < this.chevrons.length; i++) {
      const ch = this.chevrons[i];
      ch.position.x -= scrollDeltaWorld;
      if (ch.position.x < -50) ch.position.x += 24 * 4.2;
    }

    // Parallax scroll all 3D background props
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      p.mesh.position.x -= scrollDeltaWorld * p.speedMul;
      if (p.mesh.position.x < -p.wrapWidth * 0.5) {
        p.mesh.position.x += p.wrapWidth;
      }
      if (p.rotSpeed) {
        p.mesh.rotation.y = time * p.rotSpeed;
      }
    }

    if (this.starField.visible) {
      this.starField.rotation.y = time * 0.015;
    }
  }
}
