import * as THREE from 'three';

export type FaceVariant =
  | 'arif'
  | 'zara'
  | 'ronny'
  | 'tania'
  | 'bot_beard'
  | 'bot_mask'
  | 'bot_scar'
  | 'bot_aviator';

const faceCache = new Map<string, THREE.CanvasTexture>();
const faceDataUrlCache = new Map<string, string>();

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function getCharacterFaceTexture(variant: FaceVariant, skinHex: number): THREE.CanvasTexture {
  const key = `${variant}_${skinHex}`;
  const cached = faceCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const base = hexToCss(skinHex);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle face shading (cheek contour & forehead depth)
  const shade = ctx.createRadialGradient(128, 118, 20, 128, 128, 150);
  shade.addColorStop(0, 'rgba(255,245,230,0.16)');
  shade.addColorStop(0.75, 'rgba(0,0,0,0.03)');
  shade.addColorStop(1, 'rgba(40,20,10,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 256);

  const drawEyes = (
    eyeColor: string,
    shape: 'sharp' | 'almond' | 'narrow' = 'sharp',
    liner = false,
    linerColor = '#111827'
  ) => {
    const ys = 114;
    for (const side of [-1, 1]) {
      const cx = 128 + side * 46;
      const eh = shape === 'narrow' ? 14 : shape === 'almond' ? 20 : 17;
      // Sclera
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(cx, ys, 20, eh, side * -0.05, 0, Math.PI * 2);
      ctx.fill();
      // Iris
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(cx, ys + 1, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Pupil
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(cx, ys + 1, 4.8, 0, Math.PI * 2);
      ctx.fill();
      // Specular glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 3.5, ys - 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Eyeliner
      if (liner) {
        ctx.strokeStyle = linerColor;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(cx, ys - 2, 22, eh + 1, side * -0.08, Math.PI, 0);
        ctx.stroke();
      }
    }
  };

  const drawBrows = (color: string, thickness: number, tilt: number, scar = false) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    // Left brow
    ctx.beginPath();
    ctx.moveTo(58, 90 - tilt);
    ctx.lineTo(104, 92 + tilt * 0.6);
    ctx.stroke();
    // Right brow
    ctx.beginPath();
    ctx.moveTo(152, 92 + tilt * 0.6);
    ctx.lineTo(198, 90 - tilt);
    ctx.stroke();

    if (scar) {
      ctx.strokeStyle = 'rgba(255,215,190,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(176, 76);
      ctx.lineTo(166, 104);
      ctx.stroke();
    }
  };

  const drawNose = () => {
    ctx.strokeStyle = 'rgba(55, 32, 18, 0.38)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 122);
    ctx.lineTo(124, 152);
    ctx.lineTo(136, 156);
    ctx.stroke();
  };

  const drawMouth = (style: 'smirk' | 'soft' | 'stern' | 'smile', lipColor = '#8c453a') => {
    ctx.strokeStyle = lipColor;
    ctx.lineWidth = style === 'soft' ? 6 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (style === 'smirk') {
      ctx.moveTo(100, 186);
      ctx.quadraticCurveTo(130, 194, 160, 178);
    } else if (style === 'soft') {
      ctx.fillStyle = '#c45e5b';
      ctx.beginPath();
      ctx.ellipse(128, 188, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c2d2d';
      ctx.lineWidth = 2.5;
      ctx.moveTo(104, 188);
      ctx.lineTo(152, 188);
    } else if (style === 'stern') {
      ctx.moveTo(98, 190);
      ctx.quadraticCurveTo(128, 182, 158, 190);
    } else {
      ctx.moveTo(100, 184);
      ctx.quadraticCurveTo(128, 200, 156, 184);
    }
    ctx.stroke();
  };

  if (variant === 'arif') {
    // Confident assault hero: sharp dark eyes, stubble, amber war-paint stripe, smirk
    drawEyes('#3b2416', 'sharp', true, '#1c1917');
    drawBrows('#1a1512', 9, 7, false);
    drawNose();
    // Stubble jaw
    ctx.fillStyle = 'rgba(26, 20, 16, 0.24)';
    ctx.beginPath();
    ctx.moveTo(32, 196);
    ctx.quadraticCurveTo(128, 250, 224, 196);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    drawMouth('smirk', '#6b3326');
    // Subtle tactical war paint stripe under eye
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(58, 140, 32, 7);
    ctx.fillRect(166, 140, 32, 7);
  } else if (variant === 'zara') {
    // Tactical medic hero: expressive bright almond eyes, sleek brows, soft blush & lips
    // Cheek blush
    for (const cx of [70, 186]) {
      const bg = ctx.createRadialGradient(cx, 152, 4, cx, 152, 26);
      bg.addColorStop(0, 'rgba(235, 110, 100, 0.32)');
      bg.addColorStop(1, 'rgba(235, 110, 100, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(cx - 28, 124, 56, 56);
    }
    drawEyes('#166534', 'almond', true, '#111827');
    drawBrows('#2b1b14', 6, 3, false);
    drawNose();
    drawMouth('soft', '#9f3f4a');
    // Tiny beauty mark
    ctx.fillStyle = '#2b1b14';
    ctx.beginPath();
    ctx.arc(178, 164, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'ronny') {
    // Heavy defender: rugged full beard, mustache, stern brow with scar!
    drawEyes('#27272a', 'narrow', true, '#09090b');
    drawBrows('#111114', 12, 9, true);
    drawNose();
    // Full thick beard & mustache
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(20, 158);
    ctx.quadraticCurveTo(42, 248, 128, 254);
    ctx.quadraticCurveTo(214, 248, 236, 158);
    ctx.lineTo(256, 158);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    // Upper beard cutout cheek curve
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.ellipse(128, 178, 56, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Mustache
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(128, 172, 38, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMouth('stern', '#52251d');
  } else if (variant === 'tania') {
    // Gloo specialist: fierce cyan-accented eyes, sleek eyeliner, confident smile
    drawEyes('#0891b2', 'almond', true, '#0e7490');
    drawBrows('#3b2314', 7, 5, false);
    drawNose();
    drawMouth('smile', '#a63a50');
    // Subtle cyan cheek diamond mark
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(76, 146);
    ctx.lineTo(84, 154);
    ctx.lineTo(76, 162);
    ctx.lineTo(68, 154);
    ctx.closePath();
    ctx.fill();
  } else if (variant === 'bot_mask') {
    // Tactical bandit face mask covering lower face!
    drawEyes('#451a03', 'narrow', true, '#09090b');
    drawBrows('#111827', 10, 8, false);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 146, 256, 110);
    // Red skull/chevron stripe on mask
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(86, 184);
    ctx.lineTo(128, 214);
    ctx.lineTo(170, 184);
    ctx.stroke();
  } else if (variant === 'bot_scar') {
    drawEyes('#1c1917', 'narrow', true, '#09090b');
    drawBrows('#18181b', 10, 10, true);
    drawNose();
    drawMouth('stern', '#5c2b22');
    // Long battle scar across cheek
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(88, 132);
    ctx.lineTo(62, 186);
    ctx.stroke();
  } else if (variant === 'bot_aviator') {
    drawEyes('#1e3a8a', 'sharp', false);
    drawBrows('#292524', 8, 4, false);
    drawNose();
    // Handlebar stubble & grin
    ctx.fillStyle = 'rgba(24,24,27,0.28)';
    ctx.fillRect(0, 198, 256, 58);
    drawMouth('smirk', '#703428');
  } else {
    // bot_beard
    drawEyes('#27272a', 'sharp', true, '#111827');
    drawBrows('#271c15', 9, 6, false);
    drawNose();
    ctx.fillStyle = '#2b2019';
    ctx.fillRect(24, 188, 208, 68);
    drawMouth('stern', '#5a2b20');
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  faceCache.set(key, tex);
  faceDataUrlCache.set(key, c.toDataURL('image/png'));
  return tex;
}

export function getCharacterFaceDataUrl(variant: FaceVariant, skinHex: number): string {
  const key = `${variant}_${skinHex}`;
  const cached = faceDataUrlCache.get(key);
  if (cached) return cached;
  getCharacterFaceTexture(variant, skinHex);
  return faceDataUrlCache.get(key) ?? '';
}
