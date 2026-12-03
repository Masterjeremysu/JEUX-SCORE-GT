import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BIOME_META, type BiomeId } from '../config/levels';
import { CEIL_WORLD_Y } from './Coord3D';
import { VoxelTextures } from './VoxelTextures';

interface PropInstance {
  mesh: THREE.Object3D;
  speedMul: number;
  wrapWidth: number;
  baseY: number;
  rotSpeed?: number;
  swayAmp?: number;
  swayFreq?: number;
  phase?: number;
}

/**
 * MASTER 3D Multi-Layer Parallax Biome Manager:
 * - Procedural Sky Gradient Backdrop Plane (rich horizon glow, zero flat solid backgrounds!)
 * - 3 Distinct 3D Depth Layers (Near z=-9, Mid z=-18, Far z=-34) + Animated Props
 * - Textured Metallic Runway Floor + Scrolling UV + Neon Edge Rails + 1,200 Twinkling Stars
 * - Animated 3D Fireworks in Prestige Graal 25, Sweeping Searchlights in Defense,
 *   Live WMS Holographic Screens + Red CEA Badge in Follow GT, Moving Gantry Cranes in Warehouse
 */
export class Biome3DManager {
  private readonly scene: THREE.Scene;
  private readonly propsGroup = new THREE.Group();
  private props: PropInstance[] = [];

  private readonly skyBackdrop: THREE.Mesh;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly floorRailMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly chevrons: THREE.Mesh[] = [];
  private readonly starField: THREE.Points;
  private readonly weatherField: THREE.Points;
  private readonly weatherPos: Float32Array;
  private readonly weatherMat: THREE.PointsMaterial;
  private readonly fireworks: Array<{ group: THREE.Group; phase: number; x: number; y: number }> = [];
  private droneShowGroup: THREE.Group | null = null;
  private dataStreamMats: THREE.MeshBasicMaterial[] = [];
  private beatReactiveProps: THREE.Object3D[] = [];

  private currentBiome: BiomeId | null = null;
  private readonly texCache = new Map<string, THREE.CanvasTexture>();
  private readonly gltfLoader = new GLTFLoader();
  private readonly envCache = new Map<string, THREE.Group>();

  private mountModularEnv(biome: BiomeId, url: string, speedMul = 0.32): void {
    const mount = (tpl: THREE.Group) => {
      if (this.currentBiome !== biome) return;
      for (let i = 0; i < 8; i++) {
        const bay = tpl.clone(true);
        bay.position.set(-63 + i * 18, 0, 0);
        this.addProp(bay, speedMul, 144);
      }
    };
    const cached = this.envCache.get(url);
    if (cached) {
      mount(cached);
    } else {
      this.gltfLoader.load(
        url,
        (gltf) => {
          this.envCache.set(url, gltf.scene);
          mount(gltf.scene);
        },
        undefined,
        () => {},
      );
    }
  }

  private getCachedTexture(key: string, builder: () => THREE.CanvasTexture): THREE.CanvasTexture {
    const hit = this.texCache.get(key);
    if (hit) return hit;
    const tex = builder();
    this.texCache.set(key, tex);
    return tex;
  }

  private createSectorSignTexture(key: string, title: string, sub: string, accent: string): THREE.CanvasTexture {
    return this.getCachedTexture(key, () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#091428';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 16, 128);
      ctx.fillRect(0, 118, 512, 10);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText(title, 30, 56);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(sub, 30, 92);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }

  private createSkyscraperTexture(): THREE.CanvasTexture {
    return this.getCachedTexture('skyscraper', () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 512;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#091428';
      ctx.fillRect(0, 0, 256, 512);
      // Glass curtain wall mullions
      ctx.fillStyle = '#142645';
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 4, 512);
      for (let y = 0; y < 512; y += 24) ctx.fillRect(0, y, 256, 3);
      // Lit modern office windows (deterministic pattern)
      for (let row = 1; row < 20; row++) {
        for (let col = 0; col < 8; col++) {
          const h = (row * 31 + col * 17) % 11;
          if (h < 5) {
            ctx.fillStyle = h === 0 ? '#fef08a' : h < 3 ? '#38bdf8' : '#93c5fd';
            ctx.globalAlpha = h === 0 ? 0.85 : 0.48;
            ctx.fillRect(col * 32 + 6, row * 24 + 5, 22, 14);
          }
        }
      }
      ctx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }


  private createWaferTexture(): THREE.CanvasTexture {
    return this.getCachedTexture('wafer', () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#0c4a6e');
      g.addColorStop(0.35, '#38bdf8');
      g.addColorStop(0.65, '#818cf8');
      g.addColorStop(1, '#0284c7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      // Micro-die silicon grid
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 256; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(128, 128, 120, 0, Math.PI * 2);
      ctx.stroke();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }


  private createWarehouseSignTexture(): THREE.CanvasTexture {
    return this.getCachedTexture('warehouse_sign', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0b1936';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#e30613';
      ctx.fillRect(0, 0, 18, 128);
      ctx.fillStyle = '#f5ca4c';
      ctx.fillRect(0, 114, 512, 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText('GT LOGISTICS • HUB 25 ANS', 34, 58);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText('QUAI AUTOMATISÉ • FLUX TENDU 24/7', 34, 94);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }


  private createEarthTexture(): THREE.CanvasTexture {
    return this.getCachedTexture('earth', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#075985');
      g.addColorStop(0.5, '#0369a1');
      g.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      // Stylized continents
      ctx.fillStyle = '#15803d';
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(140, 110, 68, 38, 0.2, 0, Math.PI * 2);
      ctx.ellipse(310, 95, 85, 45, -0.15, 0, Math.PI * 2);
      ctx.ellipse(380, 165, 52, 28, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Cloud bands
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 47) % 512, 36 + ((i * 29) % 180), 48 + (i % 3) * 18, 8, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }


  private createPrestigeBannerTexture(): THREE.CanvasTexture {
    return this.getCachedTexture('prestige_banner', () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 512, 160);
      g.addColorStop(0, '#450a0a');
      g.addColorStop(0.5, '#991b1b');
      g.addColorStop(1, '#450a0a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = '#f5ca4c';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 500, 148);
      ctx.fillStyle = '#f5ca4c';
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GT LOGISTICS • 25 ANS', 256, 76);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText('2001 — 2026 • GALA D’EXCELLENCE', 256, 120);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }


  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 3-Point Dramatic Lighting (Hemisphere + Key Directional + Rim Backlight)
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0c1e3a, 1.25);
    scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.9);
    this.dirLight.position.set(18, 28, 24);
    scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    this.rimLight.position.set(-22, 16, -18);
    scene.add(this.rimLight);

    // Rich Sky Gradient Backdrop Plane at z = -54
    this.skyBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 110),
      new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: false }),
    );
    this.skyBackdrop.position.set(0, 14, -54);
    scene.add(this.skyBackdrop);

    // Satin Industrial Concrete/Epoxy Runway Floor (Y = 0) — zero blinding mirror glare!
    const floorTex = VoxelTextures.getFloorTexture();
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      metalness: 0.36,
      roughness: 0.58,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(130, 2.6, 13), this.floorMat);
    floor.position.set(0, -1.3, -1);
    scene.add(floor);

    // Ceiling Industrial Deck (Y = CEIL_WORLD_Y)
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x091326, metalness: 0.8, roughness: 0.3 });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(130, 2.2, 9), ceilMat);
    ceil.position.set(0, CEIL_WORLD_Y + 1.1, -1);
    scene.add(ceil);

    // Subtle Eye-Friendly Industrial LED Edge Rails (no eye-straining glare!)
    this.floorRailMat = new THREE.MeshStandardMaterial({
      color: 0xf5ca4c,
      emissive: 0xf5ca4c,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const railFront = new THREE.Mesh(new THREE.BoxGeometry(130, 0.22, 0.26), this.floorRailMat);
    railFront.position.set(0, 0.04, 1.9);
    const railBack = railFront.clone();
    railBack.position.set(0, 0.04, -2.3);
    const railCeil = railFront.clone();
    railCeil.position.set(0, CEIL_WORLD_Y - 0.04, 1.4);
    scene.add(railFront, railBack, railCeil);

    // Scrolling High-Speed Runway Light Chevrons
    const chevGeo = new THREE.BoxGeometry(1.1, 0.06, 2.8);
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 });
    for (let i = 0; i < 28; i++) {
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.position.set(-56 + i * 4.2, 0.05, 0);
      this.chevrons.push(ch);
      scene.add(ch);
    }

    // 1,200 3D Stars
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 160;
      starPos[i * 3 + 1] = 2 + Math.random() * 48;
      starPos[i * 3 + 2] = -14 - Math.random() * 38;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.88 }),
    );
    scene.add(this.starField);

    // 1-Draw-Call GPU Weather & Ambient Particles (sparks, rain, cleanroom motes, gold confetti)
    const wCount = 260;
    this.weatherPos = new Float32Array(wCount * 3);
    for (let i = 0; i < wCount; i++) {
      this.weatherPos[i * 3] = (Math.random() - 0.5) * 68;
      this.weatherPos[i * 3 + 1] = 0.5 + Math.random() * 20;
      this.weatherPos[i * 3 + 2] = -10 + Math.random() * 14;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPos, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: 0xf5ca4c, size: 0.22, transparent: true, opacity: 0.6 });
    this.weatherField = new THREE.Points(wGeo, this.weatherMat);
    scene.add(this.weatherField);

    scene.add(this.propsGroup);
  }

  private createSkyGradient(top: string, mid: string, bot: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createFollowWmsTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 300;
    const ctx = c.getContext('2d')!;
    // Modern ERP Glass Dashboard
    ctx.fillStyle = '#06122e';
    ctx.fillRect(0, 0, 512, 300);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 294);

    // Header bar
    ctx.fillStyle = '#2c4da6';
    ctx.fillRect(6, 6, 500, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('FOLLOW BY GT • ERP STOCK', 20, 38);

    // Official red "cea" badge
    ctx.fillStyle = '#e30613';
    ctx.fillRect(422, 12, 72, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('cea', 437, 38);

    // Live Stock KPI Cards
    const kpis = [
      { label: 'STOCK TEMPS RÉEL', val: '99.98 %', col: '#4ade80' },
      { label: 'PALETTES / JOUR', val: '12 450', col: '#f5ca4c' },
      { label: 'TRAÇABILITÉ RFID', val: 'SYNC OK', col: '#38bdf8' },
    ];
    kpis.forEach((k, i) => {
      const kx = 18 + i * 160;
      ctx.fillStyle = 'rgba(30, 58, 138, 0.55)';
      ctx.fillRect(kx, 68, 148, 66);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(k.label, kx + 10, 88);
      ctx.fillStyle = k.col;
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(k.val, kx + 10, 120);
    });

    // Inventory Bar Chart
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f5ca4c';
      const h = 34 + ((i * 37) % 92);
      ctx.fillRect(22 + i * 32, 266 - h, 20, h);
    }

    // Barcode + Red Scanner Laser
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(306, 152, 182, 86);
    ctx.fillStyle = '#0f172a';
    for (let k = 0; k < 22; k++) {
      ctx.fillRect(318 + k * 7.5, 160, k % 3 === 0 ? 5 : 2.5, 70);
    }
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(298, 192, 198, 5);

    // Humorous SSO Login Banner!
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(18, 250, 476, 32);
    ctx.fillStyle = '#050d1c';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('🔐 CONNEXION SSO : SESSION EXPIRÉE — RECONNECTEZ-VOUS !', 28, 271);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public setBiome(biome: BiomeId): void {
    if (this.currentBiome === biome) return;
    this.currentBiome = biome;

    while (this.propsGroup.children.length > 0) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this.props = [];
    this.fireworks.length = 0;
    this.droneShowGroup = null;
    this.dataStreamMats = [];
    this.beatReactiveProps = [];

    const meta = BIOME_META[biome];
    const accent = new THREE.Color(meta.accent);
    this.floorRailMat.color.copy(accent);
    this.floorRailMat.emissive.copy(accent);
    this.rimLight.color.copy(accent);

    // Rich Sky Gradients + Volumetric Fog per Biome
    const skies: Record<BiomeId, [string, string, string, number]> = {
      warehouse: ['#050d1c', '#0e2242', '#1c3b63', 0x0a1830],
      transport: ['#140a2e', '#6b1d5c', '#ea580c', 0x3b183d],
      cea_wafer: ['#031224', '#0a3254', '#164e63', 0x06243d],
      defense: ['#050d08', '#11291a', '#1e3f27', 0x0a1a12],
      aero: ['#061326', '#10315c', '#1e4e85', 0x0b213d],
      space: ['#02030a', '#0c0829', '#1e114a', 0x040614],
      night_indus: ['#020612', '#0b1936', '#1b3159', 0x061024],
      follow_gt: ['#0e1f54', '#2c4da6', '#1d3c8c', 0x1a3580],
      geometry: ['#080118', '#2e065c', '#701a75', 0x1a0436],
      prestige: ['#070414', '#260d3d', '#5c1033', 0x1c0b29],
    };
    const [top, mid, bot, fogHex] = skies[biome];
    const skyMat = this.skyBackdrop.material as THREE.MeshBasicMaterial;
    if (skyMat.map) skyMat.map.dispose();
    skyMat.map = this.createSkyGradient(top, mid, bot);
    skyMat.needsUpdate = true;

    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.FogExp2(fogHex, biome === 'space' ? 0.006 : 0.011);
    this.hemiLight.color.set(meta.accent);
    this.floorMat.color.setHex(biome === 'prestige' ? 0x991b1b : biome === 'follow_gt' ? 0x60a5fa : 0xffffff);
    this.starField.visible =
      biome === 'space' || biome === 'geometry' || biome === 'prestige' || biome === 'night_indus' || biome === 'defense';

    // Adapt GPU Weather & Ambient Particles per Biome (1 draw call!)
    const weatherColor: Record<BiomeId, number> = {
      warehouse: 0xf5ca4c,
      transport: 0xfb923c,
      cea_wafer: 0x7dd3fc,
      defense: 0xa3e635,
      aero: 0xe2e8f0,
      space: 0xffffff,
      night_indus: 0x93c5fd,
      follow_gt: 0x60a5fa,
      geometry: 0x22d3ee,
      prestige: 0xfef08a,
    };
    this.weatherMat.color.setHex(weatherColor[biome]);
    this.weatherMat.size = biome === 'prestige' ? 0.32 : biome === 'night_indus' ? 0.18 : 0.22;

    // Build Multi-Depth 3D Parallax Scenery (Shared Geometries + Cached HD Textures = 60-120 FPS!)
    if (biome === 'warehouse') {
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x1b365d, metalness: 0.78, roughness: 0.28 });
      const palletMats = [0xea580c, 0xd97706, 0x0284c7, 0xe11d48].map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.15 }),
      );
      const craneMat = new THREE.MeshStandardMaterial({ color: 0xf5b800, emissive: 0xd97706, emissiveIntensity: 0.35, metalness: 0.7 });
      const signMat = new THREE.MeshStandardMaterial({
        map: this.createWarehouseSignTexture(),
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const signGeo = new THREE.BoxGeometry(11.5, 2.8, 0.25);

      // 100% Blender 5.3 Modular Architectural Warehouse Bays (8 seamless 18-unit bays = 144u loop!)
      this.mountModularEnv('warehouse', './models/env_warehouse_bay.glb', 0.32);

      // Illuminated GT Logistics Hub Bay Signs
      for (let s = 0; s < 3; s++) {
        const sign = new THREE.Mesh(signGeo, signMat);
        sign.position.set(-45 + s * 46, 15.8, -14.2);
        this.addProp(sign, 0.32, 144);
      }

      // Moving Overhead Yellow Gantry Cranes
      const girderGeo = new THREE.BoxGeometry(10, 0.9, 1.6);
      const cabGeo = new THREE.BoxGeometry(2.4, 1.6, 1.8);
      const cabMat = new THREE.MeshStandardMaterial({ color: 0xe30613, metalness: 0.6 });
      for (let c = 0; c < 3; c++) {
        const crane = new THREE.Group();
        crane.add(new THREE.Mesh(girderGeo, craneMat));
        const cab = new THREE.Mesh(cabGeo, cabMat);
        cab.position.set(0, -1.1, 0);
        crane.add(cab);
        crane.position.set(-40 + c * 42, 17.8, -14);
        this.addProp(crane, 0.52, 130);
      }

      // Living Background: Automated 3D Parcel Conveyor Belt + Autonomous AGV Robots!
      const belt = new THREE.Mesh(new THREE.BoxGeometry(136, 0.45, 1.4), rackMat);
      belt.position.set(0, 2.2, -7.5);
      this.propsGroup.add(belt);
      const parcelGeo = new THREE.BoxGeometry(1.3, 1.0, 1.0);
      for (let p = 0; p < 10; p++) {
        const box = new THREE.Mesh(parcelGeo, palletMats[p % palletMats.length]);
        box.position.set(-55 + p * 12, 2.95, -7.5);
        this.addProp(box, 0.72, 120);
      }
      const agvBodyGeo = new THREE.BoxGeometry(2.2, 0.7, 1.2);
      const agvBeaconGeo = new THREE.SphereGeometry(0.24, 8, 8);
      const agvBeaconMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      for (let a = 0; a < 3; a++) {
        const agv = new THREE.Group();
        agv.add(new THREE.Mesh(agvBodyGeo, cabMat));
        const bcn = new THREE.Mesh(agvBeaconGeo, agvBeaconMat);
        bcn.position.set(0, 0.55, 0);
        agv.add(bcn);
        agv.position.set(-36 + a * 38, 0.4, -6.2);
        this.addProp(agv, 0.95, 120);
      }
    } else if (biome === 'transport') {
      // Glowing Sunset Sun + Distant Mountain Peaks + Modern Glass Skyline + Viaduct + Speeding 3D TGV!
      const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfb923c }));
      sun.position.set(16, 15, -42);
      this.propsGroup.add(sun);

      const mtMat = new THREE.MeshStandardMaterial({ color: 0x241342, roughness: 0.85 });
      const mtGeo = new THREE.ConeGeometry(14, 20, 4);
      for (let i = 0; i < 8; i++) {
        const mt = new THREE.Mesh(mtGeo, mtMat);
        mt.position.set(-64 + i * 20, 7, -36);
        mt.rotation.y = Math.PI * 0.25;
        this.addProp(mt, 0.08, 160);
      }

      // Distant Illuminated Glass Skyline
      const bMat = new THREE.MeshStandardMaterial({ map: this.createSkyscraperTexture(), emissive: 0x1e3a8a, emissiveIntensity: 0.3, roughness: 0.35 });
      const bGeo = new THREE.BoxGeometry(5.5, 13, 4.5);
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Mesh(bGeo, bMat);
        b.scale.y = 0.7 + (i % 3) * 0.35;
        b.position.set(-56 + i * 18, 6.5 * b.scale.y, -26);
        this.addProp(b, 0.14, 144);
      }

      const pierMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
      const pierGeo = new THREE.BoxGeometry(1.9, 12, 2.2);
      for (let i = 0; i < 12; i++) {
        const pier = new THREE.Mesh(pierGeo, pierMat);
        pier.position.set(-64 + i * 12, 5, -14);
        this.addProp(pier, 0.36, 144);
      }
      // Speeding 3D TGV Duplex Bullet Train with Tapered Nose + Windows + Headlight Cone!
      const tgv = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(24, 2.1, 1.7), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.78, roughness: 0.18 }));
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.8, roughness: 0.16 }));
      nose.rotation.z = Math.PI * 0.5;
      nose.position.set(-14, -0.1, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(24.1, 0.42, 1.78), new THREE.MeshStandardMaterial({ color: 0xe30613, emissive: 0xe30613, emissiveIntensity: 0.8 }));
      const win = new THREE.Mesh(new THREE.BoxGeometry(22, 0.48, 1.76), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      win.position.y = 0.45;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 12, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.28 }));
      cone.rotation.z = -Math.PI * 0.5;
      cone.position.set(-20, -0.1, 0);
      tgv.add(body, nose, stripe, win, cone);
      tgv.position.set(30, 11.8, -12);
      this.addProp(tgv, 1.75, 145);
    } else if (biome === 'cea_wafer') {
      this.mountModularEnv('cea_wafer', './models/env_cea_bay.glb', 0.28);
      const waferMat = new THREE.MeshStandardMaterial({
        map: this.createWaferTexture(),
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        metalness: 0.92,
        roughness: 0.12,
      });
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f2d4a, metalness: 0.75, roughness: 0.22 });
      const waferGeo = new THREE.CylinderGeometry(4.8, 4.8, 0.32, 32);
      const ringGeo = new THREE.TorusGeometry(5.5, 0.22, 8, 32);
      for (let i = 0; i < 8; i++) {
        const g = new THREE.Group();
        const w = new THREE.Mesh(waferGeo, waferMat);
        w.rotation.x = Math.PI * 0.5;
        const ring = new THREE.Mesh(ringGeo, frameMat);
        g.add(w, ring);
        g.position.set(-60 + i * 18, 9.8, -12 - (i % 2) * 10);
        this.addProp(g, i % 2 === 0 ? 0.3 : 0.18, 144, 0.85);
      }
      // Overhead OHT Cleanroom Pods + CEA Bio / Semi-Conducteurs Signage
      const podMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfacc15, emissiveIntensity: 0.35, metalness: 0.65 });
      const podGeo = new THREE.BoxGeometry(3.2, 1.4, 1.6);
      for (let p = 0; p < 4; p++) {
        const pod = new THREE.Mesh(podGeo, podMat);
        pod.position.set(-45 + p * 34, 17.2, -10);
        this.addProp(pod, 0.7, 136);
      }
      const ceaSignMat = new THREE.MeshStandardMaterial({
        map: this.createSectorSignTexture('sign_cea', 'CEA • BIOLOGIE & MICRO-ÉLEC', 'SALLE BLANCHE ISO-4 • FLUX STÉRILE', '#38bdf8'),
        roughness: 0.3,
      });
      const ceaSignGeo = new THREE.BoxGeometry(11, 2.7, 0.25);
      for (let s = 0; s < 3; s++) {
        const sign = new THREE.Mesh(ceaSignGeo, ceaSignMat);
        sign.position.set(-40 + s * 46, 15.2, -18);
        this.addProp(sign, 0.22, 138);
      }
    } else if (biome === 'defense') {
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.16 });
      for (let i = 0; i < 7; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 28, 16, 1, true), coneMat);
        cone.position.set(-54 + i * 19, 13, -16);
        this.addProp(cone, 0.24, 133, undefined, 0.45, 1.2, i * 1.3);
      }
      const jetMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.82, roughness: 0.22 });
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
      for (let i = 0; i < 4; i++) {
        const jet = new THREE.Group();
        const wing = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5.2, 3), jetMat);
        wing.rotation.z = Math.PI * 0.5;
        const ab = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 8), flameMat);
        ab.rotation.z = -Math.PI * 0.5;
        ab.position.x = 3.2;
        jet.add(wing, ab);
        jet.position.set(-40 + i * 36, 13 + (i % 3) * 1.8, -14 - (i % 2) * 8);
        this.addProp(jet, 1.55, 144);
      }
    } else if (biome === 'aero') {
      this.mountModularEnv('aero', './models/env_aero_bay.glb', 0.28);
      const archMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.78, roughness: 0.28 });
      const fuseMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.82, roughness: 0.18 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0284c7, emissiveIntensity: 0.35 });
      const archGeo = new THREE.TorusGeometry(16, 0.55, 8, 28, Math.PI);
      for (let i = 0; i < 7; i++) {
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(-55 + i * 21, 0, -14);
        this.addProp(arch, 0.3, 147);
      }
      const a350 = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 26, 20), fuseMat);
      body.rotation.z = Math.PI * 0.5;
      const nose = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 16), fuseMat);
      nose.position.set(-13, 0, 0);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.45, 22), fuseMat);
      wing.position.set(-1, -0.6, 0);
      const engGeo = new THREE.CylinderGeometry(0.95, 0.85, 3.8, 14);
      const engL = new THREE.Mesh(engGeo, archMat);
      engL.rotation.z = Math.PI * 0.5;
      engL.position.set(-2.5, -1.6, 5.2);
      const engR = engL.clone();
      engR.position.z = -5.2;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 0.4), tailMat);
      tail.position.set(11, 3.8, 0);
      // Twin condensation contrails behind engines
      const trailMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.25 });
      const trailGeo = new THREE.BoxGeometry(18, 0.28, 0.28);
      const trL = new THREE.Mesh(trailGeo, trailMat);
      trL.position.set(9, -1.6, 5.2);
      const trR = trL.clone();
      trR.position.z = -5.2;
      a350.add(body, nose, wing, engL, engR, tail, trL, trR);
      a350.rotation.z = -0.14; // Diagonal takeoff climb!
      a350.position.set(10, 11.5, -20);
      this.addProp(a350, 0.28, 135);

      // SAFRAN / Aéronautique Hangar Signage + 3D Rotating LEAP Jet Turbine
      const safranSignMat = new THREE.MeshStandardMaterial({
        map: this.createSectorSignTexture('sign_safran', 'AÉROSPATIAL • SAFRAN & AIRBUS', 'LOGISTIQUE MOTEURS LEAP • KITTING', '#fbbf24'),
        roughness: 0.3,
      });
      const safranGeo = new THREE.BoxGeometry(11.5, 2.8, 0.25);
      for (let s = 0; s < 3; s++) {
        const sign = new THREE.Mesh(safranGeo, safranSignMat);
        sign.position.set(-42 + s * 46, 15.6, -18);
        this.addProp(sign, 0.24, 138);
      }
      const turbGeo = new THREE.TorusGeometry(2.4, 0.35, 10, 24);
      const turbHubGeo = new THREE.CylinderGeometry(0.7, 0.7, 1.2, 12);
      for (let t = 0; t < 3; t++) {
        const turb = new THREE.Group();
        turb.add(new THREE.Mesh(turbGeo, archMat));
        const hub = new THREE.Mesh(turbHubGeo, fuseMat);
        hub.rotation.x = Math.PI * 0.5;
        turb.add(hub);
        turb.position.set(-34 + t * 44, 4.2, -11);
        this.addProp(turb, 0.34, 132, 1.4);
      }
    } else if (biome === 'space') {
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(32, 32, 32),
        new THREE.MeshStandardMaterial({
          map: this.createEarthTexture(),
          emissive: 0x0369a1,
          emissiveIntensity: 0.35,
          roughness: 0.42,
        }),
      );
      earth.position.set(0, -26, -28);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(32.8, 0.65, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }),
      );
      halo.position.copy(earth.position);
      this.propsGroup.add(earth, halo);

      const iss = new THREE.Group();
      const truss = new THREE.Mesh(new THREE.BoxGeometry(18, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88 }));
      const panelMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.92 });
      const panelGeo = new THREE.BoxGeometry(1.6, 8.2, 0.14);
      for (const ox of [-6.5, -3.5, 3.5, 6.5]) {
        const p = new THREE.Mesh(panelGeo, panelMat);
        p.position.x = ox;
        iss.add(p);
      }
      iss.add(truss);
      iss.position.set(14, 14, -18);
      this.addProp(iss, 0.18, 130, 0.25);
    } else if (biome === 'follow_gt') {
      this.mountModularEnv('follow_gt', './models/env_follow_bay.glb', 0.28);
      const wmsTex = this.createFollowWmsTexture();
      const scrMat = new THREE.MeshStandardMaterial({ map: wmsTex, emissive: 0x2c4da6, emissiveIntensity: 0.4, roughness: 0.2 });
      const rfidMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, wireframe: true, transparent: true, opacity: 0.35 });
      const streamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
      this.dataStreamMats.push(streamMat);
      const scrGeo = new THREE.BoxGeometry(7.8, 4.8, 0.28);
      const rfidGeo = new THREE.TorusGeometry(3.2, 0.08, 8, 24);
      const streamGeo = new THREE.BoxGeometry(12, 0.14, 0.14);
      for (let i = 0; i < 8; i++) {
        const g = new THREE.Group();
        const screen = new THREE.Mesh(scrGeo, scrMat);
        const rfid = new THREE.Mesh(rfidGeo, rfidMat);
        rfid.position.set(0, 0, -1.5);
        g.add(screen, rfid);
        g.position.set(-58 + i * 17, 10.5 + (i % 2) * 2.4, -11 - (i % 2) * 7);
        this.addProp(g, i % 2 === 0 ? 0.34 : 0.2, 136);
        this.beatReactiveProps.push(g);
      }
      // Tron-style Flowing ERP Data Streams (turn Crimson Alert 404 when Boss LE BUG appears!)
      for (let s = 0; s < 10; s++) {
        const beam = new THREE.Mesh(streamGeo, streamMat);
        beam.position.set(-60 + s * 14, 4.5 + (s % 4) * 3.8, -14 - (s % 2) * 5);
        this.addProp(beam, 1.35, 140);
      }
    } else if (biome === 'geometry') {
      const sun = new THREE.Mesh(new THREE.SphereGeometry(9.5, 28, 28), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      sun.position.set(0, 12.5, -40);
      this.propsGroup.add(sun);

      const gridHelper = new THREE.GridHelper(140, 42, 0x22d3ee, 0xa855f7);
      gridHelper.position.set(0, 0.06, -24);
      this.propsGroup.add(gridHelper);

      const prismMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true });
      for (let i = 0; i < 12; i++) {
        const p = new THREE.Mesh(new THREE.OctahedronGeometry(2.4), prismMat);
        p.position.set(-60 + i * 12, 6 + (i % 3) * 4.5, -10 - (i % 2) * 10);
        this.addProp(p, 0.42, 144, 1.2);
      }
    } else if (biome === 'prestige') {
      const colMat = new THREE.MeshStandardMaterial({ color: 0xf5ca4c, emissive: 0xd97706, emissiveIntensity: 0.7, metalness: 0.92, roughness: 0.14 });
      const spotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.15 });
      const colGeo = new THREE.CylinderGeometry(0.65, 0.9, 19.5, 12);
      const beamGeo = new THREE.ConeGeometry(4.0, 26, 16, 1, true);
      for (let i = 0; i < 10; i++) {
        const g = new THREE.Group();
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.y = 9.75;
        const beam = new THREE.Mesh(beamGeo, spotMat);
        beam.position.set(1.5, 12, -3);
        g.add(col, beam);
        g.position.set(-55 + i * 12, 0, -10 - (i % 2) * 6);
        this.addProp(g, 0.34, 120, undefined, 0.25, 1.1, i);
      }

      // Luxury GT Logistics 25 Ans Gala Banners
      const bannerMat = new THREE.MeshStandardMaterial({
        map: this.createPrestigeBannerTexture(),
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const bannerGeo = new THREE.BoxGeometry(12, 3.8, 0.25);
      for (let b = 0; b < 3; b++) {
        const banner = new THREE.Mesh(bannerGeo, bannerMat);
        banner.position.set(-42 + b * 44, 14.5, -18);
        this.addProp(banner, 0.22, 132);
      }

      // Celebratory 3D Bursting Fireworks in the Night Dome!
      const sparkGeo = new THREE.OctahedronGeometry(0.26);
      for (let f = 0; f < 4; f++) {
        const fg = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: f % 2 === 0 ? 0xf5ca4c : 0x38bdf8 });
        for (let s = 0; s < 12; s++) {
          const sp = new THREE.Mesh(sparkGeo, mat);
          const a = (s / 12) * Math.PI * 2;
          sp.userData = { dx: Math.cos(a), dy: Math.sin(a) };
          fg.add(sp);
        }
        const fx = -24 + f * 16;
        const fy = 13 + (f % 2) * 3.5;
        fg.position.set(fx, fy, -24);
        this.propsGroup.add(fg);
        this.fireworks.push({ group: fg, phase: f * 0.25, x: fx, y: fy });
      }

      // 3D Luminous Drone Show forming a giant "25" in the night sky!
      const droneGroup = new THREE.Group();
      const droneGeo = new THREE.OctahedronGeometry(0.32);
      const droneMatGold = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const droneMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const pattern25 = [
        '1111001111',
        '0001001000',
        '1111001111',
        '1000000001',
        '1111001111',
      ];
      for (let r = 0; r < pattern25.length; r++) {
        for (let c = 0; c < pattern25[r].length; c++) {
          if (pattern25[r][c] === '1') {
            const d = new THREE.Mesh(droneGeo, c < 5 ? droneMatGold : droneMatCyan);
            d.position.set((c - 4.5) * 1.35, (2 - r) * 1.35, 0);
            droneGroup.add(d);
          }
        }
      }
      droneGroup.position.set(4, 15.5, -34);
      this.propsGroup.add(droneGroup);
      this.droneShowGroup = droneGroup;
    } else {
      const bMat = new THREE.MeshStandardMaterial({
        map: this.createSkyscraperTexture(),
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.45,
      });
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const bGeo = new THREE.BoxGeometry(6.0, 12, 5.0);
      const lightGeo = new THREE.SphereGeometry(0.35, 8, 8);
      for (let i = 0; i < 14; i++) {
        const g = new THREE.Group();
        const scaleY = 0.7 + (i % 4) * 0.34;
        const b = new THREE.Mesh(bGeo, bMat);
        b.scale.y = scaleY;
        b.position.y = 6 * scaleY;
        const light = new THREE.Mesh(lightGeo, beaconMat);
        light.position.y = 12 * scaleY + 0.5;
        g.add(b, light);
        g.position.set(-64 + i * 11, 0, -14 - (i % 2) * 10);
        this.addProp(g, i % 2 === 0 ? 0.3 : 0.16, 154);
      }
      // ISOVER / Industrie In-Situ Signage + Signature Yellow Insulation Rolls!
      const isoSignMat = new THREE.MeshStandardMaterial({
        map: this.createSectorSignTexture('sign_isover', 'INDUSTRIE • ISOVER & LOGISTIQUE', 'GESTION DE FLUX IN-SITU • 24/7', '#facc15'),
        roughness: 0.3,
      });
      const isoGeo = new THREE.BoxGeometry(11.5, 2.8, 0.25);
      for (let s = 0; s < 3; s++) {
        const sign = new THREE.Mesh(isoGeo, isoSignMat);
        sign.position.set(-44 + s * 46, 15.2, -16);
        this.addProp(sign, 0.24, 138);
      }
      const rollGeo = new THREE.CylinderGeometry(0.95, 0.95, 2.4, 14);
      const rollMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65, metalness: 0.1 });
      for (let r = 0; r < 6; r++) {
        const roll = new THREE.Mesh(rollGeo, rollMat);
        roll.rotation.z = Math.PI * 0.5;
        roll.position.set(-52 + r * 22, 1.1, -8.5);
        this.addProp(roll, 0.42, 132);
      }
    }
  }

  private addProp(
    mesh: THREE.Object3D,
    speedMul: number,
    wrapWidth: number,
    rotSpeed?: number,
    swayAmp?: number,
    swayFreq?: number,
    phase?: number,
  ): void {
    this.propsGroup.add(mesh);
    this.props.push({ mesh, speedMul, wrapWidth, baseY: mesh.position.y, rotSpeed, swayAmp, swayFreq, phase });
  }

  public update(scrollDeltaWorld: number, time: number, beatPulse = 0, bossAlert = false): void {
    // Subtle, eye-friendly industrial LED rails & rim backlight (no blinding glare!)
    this.floorRailMat.emissiveIntensity = 0.55 + beatPulse * 0.25;
    this.rimLight.intensity = (bossAlert ? 1.35 : 0.95) + beatPulse * 0.45;

    // Follow GT Data Streams turn Crimson ALERTE 404 during Boss LE BUG!
    for (let i = 0; i < this.dataStreamMats.length; i++) {
      this.dataStreamMats[i].color.setHex(bossAlert ? 0xef4444 : 0x38bdf8);
      this.dataStreamMats[i].opacity = 0.55 + beatPulse * 0.4;
    }

    // Audio-reactive 3D props (ERP screens / skyline pulse on the beat!)
    for (let i = 0; i < this.beatReactiveProps.length; i++) {
      const s = 1 + beatPulse * 0.055;
      this.beatReactiveProps[i].scale.setScalar(s);
    }

    // 3D Luminous Drone Show "25" breathing & shimmering on the beat!
    if (this.droneShowGroup) {
      this.droneShowGroup.position.y = 15.5 + Math.sin(time * 1.4) * 0.7;
      this.droneShowGroup.rotation.y = Math.sin(time * 0.6) * 0.18;
      this.droneShowGroup.scale.setScalar(1 + beatPulse * 0.12);
    }

    if (this.floorMat.map) {
      this.floorMat.map.offset.x += scrollDeltaWorld * 0.25;
    }

    for (let i = 0; i < this.chevrons.length; i++) {
      const ch = this.chevrons[i];
      ch.position.x -= scrollDeltaWorld;
      if (ch.position.x < -58) ch.position.x += 28 * 4.2;
    }

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      p.mesh.position.x -= scrollDeltaWorld * p.speedMul;
      if (p.mesh.position.x < -p.wrapWidth * 0.5) {
        p.mesh.position.x += p.wrapWidth;
      }
      if (p.rotSpeed) {
        p.mesh.rotation.y = time * p.rotSpeed;
      }
      if (p.swayAmp && p.swayFreq) {
        p.mesh.rotation.z = Math.sin(time * p.swayFreq + (p.phase || 0)) * p.swayAmp;
      }
    }

    // Animate 3D Fireworks in Prestige Graal 25!
    for (let i = 0; i < this.fireworks.length; i++) {
      const fw = this.fireworks[i];
      const t = (time * 0.65 + fw.phase) % 1;
      const rad = t * 5.2;
      const scale = Math.max(0.05, 1 - t);
      fw.group.children.forEach((sp) => {
        const { dx, dy } = sp.userData as { dx: number; dy: number };
        sp.position.set(dx * rad, dy * rad - t * t * 1.8, 0);
        sp.scale.setScalar(scale);
      });
    }

    if (this.starField.visible) {
      this.starField.rotation.y = time * 0.015;
    }

    // Animate 1-Draw-Call GPU Weather Particles
    const fallSpeed = this.currentBiome === 'night_indus' ? 14 : this.currentBiome === 'prestige' ? 3.5 : 2.2;
    const posArr = this.weatherPos;
    for (let i = 0; i < posArr.length; i += 3) {
      posArr[i] -= scrollDeltaWorld * 0.55;
      posArr[i + 1] -= fallSpeed * 0.016;
      if (posArr[i] < -34) posArr[i] += 68;
      if (posArr[i + 1] < 0.2) posArr[i + 1] = 20;
    }
    this.weatherField.geometry.attributes.position.needsUpdate = true;
  }
}
