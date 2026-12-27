import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, anisotropy);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  roofRed: THREE.CanvasTexture;
  roofBlue: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  containerRed: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  containerYellow: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  gloo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Lush tropical grass terrain detail texture
  const [gCanvas, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#628b42';
  gCtx.fillRect(0, 0, 512, 512);
  // Subtle blotches
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 6 + Math.random() * 24;
    const shade = Math.random();
    gCtx.fillStyle =
      shade < 0.35
        ? 'rgba(78, 118, 48, 0.25)'
        : shade < 0.7
        ? 'rgba(116, 152, 68, 0.22)'
        : 'rgba(142, 134, 78, 0.16)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  // Fine blades
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    gCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(60, 96, 36, 0.35)' : 'rgba(155, 185, 92, 0.28)';
    gCtx.lineWidth = 1;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 5);
    gCtx.stroke();
  }
  const grass = finalizeTexture(gCanvas, maxAnisotropy, 28, 28);

  // 2. Warm coastal sand
  const [sCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#d9c293';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    sCtx.fillStyle = Math.random() > 0.5 ? 'rgba(244,230,192,0.35)' : 'rgba(168,142,96,0.28)';
    sCtx.fillRect(x, y, 2, 2);
  }
  const sand = finalizeTexture(sCanvas, maxAnisotropy, 16, 16);

  // 3. Weathered concrete/stucco wall (Bermuda house style)
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#d9cfbc';
  wCtx.fillRect(0, 0, 256, 256);
  // Subtle grime gradient near bottom
  const wg = wCtx.createLinearGradient(0, 0, 0, 256);
  wg.addColorStop(0, 'rgba(255,250,240,0.08)');
  wg.addColorStop(0.75, 'rgba(130,115,95,0.06)');
  wg.addColorStop(1, 'rgba(85,78,66,0.32)');
  wCtx.fillStyle = wg;
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(95,84,70,0.12)';
    wCtx.fillRect(x, y, 3, 2);
  }
  // Faint panel seams
  wCtx.strokeStyle = 'rgba(110,98,82,0.18)';
  wCtx.lineWidth = 2;
  wCtx.strokeRect(1, 1, 254, 126);
  wCtx.strokeRect(1, 128, 254, 127);
  const stuccoWall = finalizeTexture(wCanvas, maxAnisotropy, 2, 1);

  // 4. Terracotta/brick industrial wall
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#8b5e4a';
  bCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const x = col * 32 + offset;
      const shade = Math.floor((Math.random() - 0.5) * 28);
      bCtx.fillStyle = `rgb(${164 + shade}, ${92 + shade * 0.5}, ${66 + shade * 0.4})`;
      bCtx.fillRect(x + 1, y + 1, 30, 14);
    }
  }
  const brickWall = finalizeTexture(bCanvas, maxAnisotropy, 2, 1);

  // Helper for corrugated metal roofs
  const makeRoof = (baseHex: string, darkHex: string, lightHex: string) => {
    const [rc, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, darkHex);
      g.addColorStop(0.5, lightHex);
      g.addColorStop(1, darkHex);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, 256);
    }
    // Horizontal seams
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 126, 256, 3);
    ctx.fillRect(0, 253, 256, 3);
    return finalizeTexture(rc, maxAnisotropy, 2, 2);
  };

  const roofRed = makeRoof('#b44332', 'rgba(80,18,12,0.45)', 'rgba(240,120,90,0.35)');
  const roofBlue = makeRoof('#2e5f87', 'rgba(18,36,60,0.45)', 'rgba(120,175,220,0.32)');

  // 5. Wooden tactical crate
  const [cCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#9c6e3f';
  cCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    cCtx.fillStyle = y % 64 === 0 ? 'rgba(65,38,14,0.14)' : 'rgba(215,172,112,0.12)';
    cCtx.fillRect(0, y, 256, 30);
    cCtx.fillStyle = '#5c3c1e';
    cCtx.fillRect(0, y + 30, 256, 2);
  }
  // Frame & cross brace
  cCtx.strokeStyle = '#6f4824';
  cCtx.lineWidth = 22;
  cCtx.strokeRect(11, 11, 234, 234);
  cCtx.beginPath();
  cCtx.moveTo(22, 22);
  cCtx.lineTo(234, 234);
  cCtx.stroke();
  cCtx.strokeStyle = '#472c14';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(22, 22, 212, 212);
  // Corner nails
  cCtx.fillStyle = '#292929';
  for (const [nx, ny] of [
    [12, 12],
    [244, 12],
    [12, 244],
    [244, 244],
  ]) {
    cCtx.beginPath();
    cCtx.arc(nx, ny, 4, 0, Math.PI * 2);
    cCtx.fill();
  }
  const crateWood = finalizeTexture(cCanvas, maxAnisotropy, 1, 1);

  // 6. Shipping containers
  const makeContainer = (base: string, ribDark: string, ribLight: string) => {
    const [cc, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = ribDark;
      ctx.fillRect(x, 18, 8, 220);
      ctx.fillStyle = ribLight;
      ctx.fillRect(x + 8, 18, 8, 220);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillRect(0, 238, 256, 18);
    // Small stripe marking
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(24, 34, 48, 10);
    ctx.fillRect(24, 50, 28, 6);
    return finalizeTexture(cc, maxAnisotropy, 2, 1);
  };

  const containerRed = makeContainer('#b8382c', 'rgba(0,0,0,0.22)', 'rgba(255,255,255,0.1)');
  const containerBlue = makeContainer('#265480', 'rgba(0,0,0,0.22)', 'rgba(255,255,255,0.1)');
  const containerYellow = makeContainer('#c98e26', 'rgba(0,0,0,0.18)', 'rgba(255,255,255,0.12)');

  // 7. Asphalt road texture
  const [aCanvas, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#3c4045';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    aCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    aCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Dashed yellow center line
  aCtx.fillStyle = '#d9b148';
  aCtx.fillRect(122, 18, 12, 82);
  aCtx.fillRect(122, 148, 12, 82);
  // Edge lines
  aCtx.fillStyle = 'rgba(220,224,228,0.55)';
  aCtx.fillRect(10, 0, 6, 256);
  aCtx.fillRect(240, 0, 6, 256);
  const asphalt = finalizeTexture(aCanvas, maxAnisotropy, 1, 18);

  // 8. Gloo Wall crystalline hex shield
  const [glCanvas, glCtx] = makeCanvas(256, 256);
  const glg = glCtx.createLinearGradient(0, 0, 0, 256);
  glg.addColorStop(0, '#c8f5ff');
  glg.addColorStop(0.5, '#5ad8f7');
  glg.addColorStop(1, '#1a9ec9');
  glCtx.fillStyle = glg;
  glCtx.fillRect(0, 0, 256, 256);
  glCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  glCtx.lineWidth = 3;
  const r = 24;
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const cx = col * r * 1.73 + (row % 2 ? r * 0.86 : 0);
      const cy = row * r * 1.5;
      glCtx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3 + Math.PI / 6;
        const px = cx + Math.cos(ang) * (r - 2);
        const py = cy + Math.sin(ang) * (r - 2);
        if (k === 0) glCtx.moveTo(px, py);
        else glCtx.lineTo(px, py);
      }
      glCtx.closePath();
      glCtx.stroke();
    }
  }
  const gloo = finalizeTexture(glCanvas, maxAnisotropy, 2, 1);

  // 9. Soft radial contact shadow
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csg = csCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  csg.addColorStop(0, 'rgba(10,16,10,0.58)');
  csg.addColorStop(0.55, 'rgba(10,16,10,0.22)');
  csg.addColorStop(1, 'rgba(10,16,10,0)');
  csCtx.fillStyle = csg;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(csCanvas, 1, 1, 1);

  // 10. Turquoise tropical ocean ripples
  const [waCanvas, waCtx] = makeCanvas(256, 256);
  waCtx.fillStyle = '#1897b8';
  waCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 36 + Math.random() * 64;
    waCtx.strokeStyle = 'rgba(205, 246, 255, 0.25)';
    waCtx.lineWidth = 3;
    waCtx.beginPath();
    waCtx.moveTo(x, y);
    waCtx.quadraticCurveTo(x + w / 2, y - 8, x + w, y);
    waCtx.stroke();
  }
  const water = finalizeTexture(waCanvas, maxAnisotropy, 24, 24);

  const all = [
    grass,
    sand,
    stuccoWall,
    brickWall,
    roofRed,
    roofBlue,
    crateWood,
    containerRed,
    containerBlue,
    containerYellow,
    asphalt,
    gloo,
    contactShadow,
    water,
  ];

  return {
    grass,
    sand,
    stuccoWall,
    brickWall,
    roofRed,
    roofBlue,
    crateWood,
    containerRed,
    containerBlue,
    containerYellow,
    asphalt,
    gloo,
    contactShadow,
    water,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
