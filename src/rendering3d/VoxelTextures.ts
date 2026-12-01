import * as THREE from 'three';

/**
 * Procedural GPU CanvasTexture Generator (Zero external texture downloads, razor-sharp on 4K TV):
 * - Corrugated shipping container steel + GT 25 insignia
 * - Yellow & black industrial hazard chevrons
 * - Metallic diamond-plate / neon grid runway floor
 * - Cracked fragile container warning pattern
 */
export class VoxelTextures {
  private static containerTex: THREE.CanvasTexture | null = null;
  private static hazardTex: THREE.CanvasTexture | null = null;
  private static floorTex: THREE.CanvasTexture | null = null;
  private static fragileTex: THREE.CanvasTexture | null = null;

  public static getContainerTexture(): THREE.CanvasTexture {
    if (this.containerTex) return this.containerTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#132a4f';
    ctx.fillRect(0, 0, 256, 256);

    // Corrugated steel vertical ribs
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = '#1e3f73';
      ctx.fillRect(x, 0, 10, 256);
      ctx.fillStyle = '#0a1830';
      ctx.fillRect(x + 10, 0, 4, 256);
    }

    // Steel frame border
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);

    // GT 25 stencil
    ctx.fillStyle = 'rgba(245, 202, 76, 0.85)';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GT 25', 128, 142);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.containerTex = tex;
    return tex;
  }

  public static getHazardTexture(): THREE.CanvasTexture {
    if (this.hazardTex) return this.hazardTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#f5b800';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#111827';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 48, 64);
      ctx.lineTo(x + 24, 64);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.hazardTex = tex;
    return tex;
  }

  public static getFloorTexture(): THREE.CanvasTexture {
    if (this.floorTex) return this.floorTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#0a1528';
    ctx.fillRect(0, 0, 256, 256);

    // Industrial grid tiles
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.strokeRect(130, 2, 124, 124);
    ctx.strokeRect(2, 130, 124, 124);
    ctx.strokeRect(130, 130, 124, 124);

    // Subtle rivets
    ctx.fillStyle = 'rgba(245, 202, 76, 0.28)';
    for (const [rx, ry] of [
      [16, 16],
      [112, 16],
      [144, 16],
      [240, 16],
      [16, 144],
      [112, 144],
      [144, 144],
      [240, 144],
    ]) {
      ctx.fillRect(rx, ry, 5, 5);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.floorTex = tex;
    return tex;
  }

  public static getFragileTexture(): THREE.CanvasTexture {
    if (this.fragileTex) return this.fragileTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);

    // Diagonal cracks
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(35, 35);
    ctx.lineTo(118, 125);
    ctx.lineTo(92, 165);
    ctx.lineTo(185, 225);
    ctx.moveTo(210, 45);
    ctx.lineTo(132, 125);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.fragileTex = tex;
    return tex;
  }
}
