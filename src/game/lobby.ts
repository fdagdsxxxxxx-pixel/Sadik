import * as THREE from 'three';

export interface LobbyStage {
  group: THREE.Group;
  skyTex: THREE.CanvasTexture;
  fog: THREE.FogExp2;
  update: (elapsed: number) => void;
}

/** Rich Free Fire-style sunset-gold & deep-teal tactical skyline gradient */
function createLobbySkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0a1426');
  grad.addColorStop(0.32, '#152e4d');
  grad.addColorStop(0.62, '#2a435d');
  grad.addColorStop(0.84, '#7d4a30');
  grad.addColorStop(1.0, '#c86f2d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sleek illuminated circular pedestal surface with hex core & radar ticks */
function createPedestalTopTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const rad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  rad.addColorStop(0, '#334155');
  rad.addColorStop(0.65, '#1e293b');
  rad.addColorStop(1, '#0f172a');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric gold glow rings
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 4;
  for (const r of [96, 178, 228]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cyan compass degree ticks
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 186 : 202;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * 218, 256 + Math.sin(a) * 218);
    ctx.stroke();
  }

  // Hex emblem core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = 256 + Math.cos(a) * 72;
    const py = 256 + Math.sin(a) * 72;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Inner warm amber core dot
  ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Brushed dark hangar floor with crisp geometric grid & subtle gold intersections */
function createStudioFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#141f30';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Tiny warm gold ticks at major grid crosses
  ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  for (let x = 0; x <= 512; x += 128) {
    for (let y = 0; y <= 512; y += 128) {
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

/** Bold illuminated main rear hangar marquee signboard */
function createHeaderSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d1624';
  ctx.fillRect(0, 0, 1024, 256);

  // Diagonal hazard stripes along left/right edges
  ctx.fillStyle = '#f59e0b';
  for (let i = -256; i < 220; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 18, 256);
    ctx.lineTo(i + 118, 0);
    ctx.lineTo(i + 100, 0);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 810; i < 1200; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 18, 256);
    ctx.lineTo(i + 118, 0);
    ctx.lineTo(i + 100, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Dark inner center plate
  ctx.fillStyle = '#111b2b';
  ctx.fillRect(145, 22, 734, 212);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(145, 22, 734, 212);

  // Crisp glowing title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('SP DENger', 512, 134);

  // Subtitle with BD green dot
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('BOGURA  •  BANGLADESH', 512, 196);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Bangladesh / Bogura emblem banner texture */
function createBdBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, 256, 384);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 12, 384);
  ctx.fillRect(244, 0, 12, 384);

  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(128, 152, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BOGURA', 128, 282);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('BANGLADESH', 128, 316);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a flagship Free Fire-style 3D tactical lobby showroom stage
 * with sunset-gold skyline lighting, double-ring LED pedestal,
 * giant marquee signboard, BD banner, weapon armory rack,
 * soft spotlight cone, and floating golden embers.
 */
export function buildLobbyStage(): LobbyStage {
  const group = new THREE.Group();
  const skyTex = createLobbySkyTexture();
  const fog = new THREE.FogExp2(0x1f2b3d, 0.025);

  // Seamless wide metallic studio floor
  const floorTex = createStudioFloorTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 68),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.34,
      metalness: 0.42,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.34;
  floor.receiveShadow = true;
  group.add(floor);

  // Two-tier circular steel pedestal (top sits flush at y = 0!)
  const pedBaseMat = new THREE.MeshStandardMaterial({
    color: 0x223044,
    roughness: 0.36,
    metalness: 0.72,
  });
  const lowerStep = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.25, 0.17, 48), pedBaseMat);
  lowerStep.position.y = -0.255;
  lowerStep.receiveShadow = true;
  group.add(lowerStep);

  const pedTop = new THREE.Mesh(
    new THREE.CylinderGeometry(2.22, 2.48, 0.18, 48),
    [
      pedBaseMat,
      new THREE.MeshStandardMaterial({
        map: createPedestalTopTexture(),
        roughness: 0.28,
        metalness: 0.56,
      }),
      pedBaseMat,
    ]
  );
  pedTop.position.y = -0.09;
  pedTop.receiveShadow = true;
  group.add(pedTop);

  // Glowing Amber LED inner trim ring
  const amberRingMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.5,
  });
  const amberRing = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.045, 12, 56), amberRingMat);
  amberRing.rotation.x = Math.PI / 2;
  amberRing.position.y = -0.02;
  group.add(amberRing);

  // Rotating Cyan outer dashed-style halo ring
  const cyanRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.45,
  });
  const cyanOuter = new THREE.Group();
  cyanOuter.position.y = -0.31;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.036, 8, 16, Math.PI * 0.24),
      cyanRingMat
    );
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = (i / 6) * Math.PI * 2;
    cyanOuter.add(seg);
  }
  group.add(cyanOuter);

  // Curved Panoramic Hangar Backdrop Pillars & Arches
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x263549,
    roughness: 0.42,
    metalness: 0.68,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x132032,
    roughness: 0.55,
    metalness: 0.42,
    side: THREE.BackSide,
  });

  const wallArc = new THREE.Mesh(
    new THREE.CylinderGeometry(8.6, 8.6, 6.2, 32, 1, true, Math.PI * 0.56, Math.PI * 0.88),
    wallMat
  );
  wallArc.position.y = 2.75;
  group.add(wallArc);

  const ribAngles = [-1.15, -0.62, 0, 0.62, 1.15];
  ribAngles.forEach((ang, idx) => {
    const r = 8.0;
    const x = Math.sin(ang) * r;
    const z = -Math.cos(ang) * r;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.72, 6.6, 0.55), pillarMat);
    rib.position.set(x, 2.95, z);
    rib.rotation.y = -ang;
    group.add(rib);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 5.4, 0.1),
      idx % 2 === 0 ? cyanRingMat : amberRingMat
    );
    strip.position.set(Math.sin(ang) * (r - 0.3), 2.8, -Math.cos(ang) * (r - 0.3));
    strip.rotation.y = -ang;
    group.add(strip);
  });

  // Giant Illuminated "FIRE ZONE • BOGURA BANGLADESH" Marquee Banner high on rear arch
  const marquee = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: createHeaderSignTexture() })
  );
  marquee.position.set(0, 4.15, -7.45);
  group.add(marquee);

  const marqueeFrame = new THREE.Mesh(
    new THREE.BoxGeometry(5.82, 1.58, 0.16),
    pillarMat
  );
  marqueeFrame.position.set(0, 4.15, -7.56);
  group.add(marqueeFrame);

  // Rear-left Bangladesh / Bogura vertical flag emblem banner
  const bdBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 2.13),
    new THREE.MeshBasicMaterial({ map: createBdBannerTexture() })
  );
  bdBanner.position.set(-3.3, 2.3, -6.9);
  bdBanner.rotation.y = 0.38;
  group.add(bdBanner);

  // Rear-right Tactical Armory Weapon Rack (gives instant shooter HQ atmosphere!)
  const rack = new THREE.Group();
  rack.position.set(3.45, 0.9, -6.55);
  rack.rotation.y = -0.38;
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.16), pillarMat);
  rack.add(rackBack);
  const rackFrameGlow = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.2), amberRingMat);
  rackFrameGlow.position.y = 1.22;
  rack.add(rackFrameGlow);
  const rackBotGlow = rackFrameGlow.clone();
  rackBotGlow.position.y = -1.22;
  rack.add(rackBotGlow);

  // Stylized backlit rifle silhouettes inside armory rack
  const gunSilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const ry = -0.58 + i * 0.58;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.13, 0.08), gunSilMat);
    body.position.set(-0.05, ry, 0.14);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.06), gunSilMat);
    barrel.position.set(0.68, ry + 0.03, 0.14);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.07), amberRingMat);
    mag.position.set(-0.08, ry - 0.14, 0.14);
    mag.rotation.z = 0.25;
    rack.add(body, barrel, mag);
  }
  group.add(rack);

  // Low foreground-flank tactical crates (far left/right so hero stays completely unobstructed)
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x263242,
    roughness: 0.48,
    metalness: 0.58,
  });
  for (const side of [-1, 1]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.74), crateMat);
    crate.position.set(side * 4.5, 0.02, -2.9);
    crate.rotation.y = side * -0.4;
    group.add(crate);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.07, 0.76),
      side === -1 ? amberRingMat : cyanRingMat
    );
    stripe.position.set(side * 4.5, 0.22, -2.9);
    stripe.rotation.y = side * -0.4;
    group.add(stripe);
  }

  // Overhead circular spotlight truss + soft volumetric spotlight beam
  const truss = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.075, 10, 48), pillarMat);
  truss.rotation.x = Math.PI / 2;
  truss.position.y = 4.65;
  group.add(truss);

  const trussGlow = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.03, 8, 48), amberRingMat);
  trussGlow.rotation.x = Math.PI / 2;
  trussGlow.position.y = 4.6;
  group.add(trussGlow);

  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(2.75, 4.9, 28, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.065,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beam.position.y = 2.15;
  group.add(beam);

  // Floating Golden Ember / Spark Particles rising around the pedestal
  const emberCount = 85;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSpeed = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.6 + Math.random() * 4.6;
    emberPos[i * 3] = Math.cos(a) * r;
    emberPos[i * 3 + 1] = Math.random() * 4.4;
    emberPos[i * 3 + 2] = Math.sin(a) * r - 1.2;
    emberSpeed[i] = 0.25 + Math.random() * 0.45;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.085,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  group.add(embers);

  // Crisp 3-point Lobby Studio Lights (bright front key so faces & dresses pop!)
  const frontKey = new THREE.PointLight(0xfff5e0, 26, 18, 1.3);
  frontKey.position.set(1.6, 3.0, 4.5);
  group.add(frontKey);

  const fillLight = new THREE.PointLight(0xdbeafe, 14, 16, 1.4);
  fillLight.position.set(-2.8, 2.2, 3.4);
  group.add(fillLight);

  const leftRim = new THREE.PointLight(0x22d3ee, 18, 15, 1.4);
  leftRim.position.set(-3.8, 2.5, -2.5);
  group.add(leftRim);

  const rightRim = new THREE.PointLight(0xf59e0b, 18, 15, 1.4);
  rightRim.position.set(3.8, 2.5, -2.4);
  group.add(rightRim);

  let lastTime = 0;
  const update = (elapsed: number) => {
    const dt = Math.min(0.05, Math.max(0, elapsed - lastTime));
    lastTime = elapsed;

    amberRingMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 2.4) * 0.35;
    cyanRingMat.emissiveIntensity = 0.85 + Math.cos(elapsed * 1.9) * 0.25;
    cyanOuter.rotation.y = elapsed * 0.22;

    // Gentle upward golden ember drift
    const attr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < emberCount; i++) {
      let y = attr.getY(i) + emberSpeed[i] * dt;
      if (y > 4.6) y = 0.05;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  };

  return { group, skyTex, fog, update };
}
