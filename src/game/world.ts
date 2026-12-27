import * as THREE from 'three';
import { createWeaponMesh } from './models';
import { ProceduralTextures } from './textures';
import { Landmark, WeaponId } from './types';
import { LOOT_WEAPONS } from './weapons';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  id?: string;
  destructible?: boolean;
  hp?: number;
  maxHp?: number;
  mesh?: THREE.Object3D;
  kind: 'solid' | 'gloo' | 'barrel';
}

export interface LootItem {
  id: string;
  kind: 'weapon' | 'vest' | 'helmet' | 'medkit' | 'gloo' | 'ammo' | 'ep';
  weaponId?: WeaponId;
  level?: number;
  amount?: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  picked: boolean;
}

export interface BarrelEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  exploded: boolean;
  mesh: THREE.Mesh;
  collider: BoxCollider;
}

export const ISLAND_RADIUS = 112; // Playable island radius
export const MAP_HALF = 128; // Minimap world extent

export const LANDMARKS: Landmark[] = [
  { name: 'Satmatha', nameBn: 'সাতমাথা', x: 0, z: -6, radius: 22 },
  { name: 'Mahasthangarh', nameBn: 'মহাস্থানগড়', x: -42, z: -28, radius: 20 },
  { name: 'Chandu Stadium', nameBn: 'চান্দু স্টেডিয়াম', x: 46, z: -32, radius: 22 },
  { name: 'Nawab Bari', nameBn: 'নবাব বাড়ি', x: 4, z: 46, radius: 22 },
  { name: 'Karatoya Ghat', nameBn: 'করতোয়া ঘাট', x: -50, z: 36, radius: 20 },
  { name: 'Bogra Bazar', nameBn: 'বগুড়া বাজার', x: 52, z: 34, radius: 18 },
];

// Deterministic seeded RNG so island layout is always balanced & iconic
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Smooth height function used by terrain mesh, buildings, actors, and loot
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  // Central Peak elevation
  const peak = Math.max(0, 1 - Math.hypot(x, z + 6) / 36) * 4.8;
  // Gentle rolling hills
  const hills =
    Math.sin(x * 0.042) * Math.cos(z * 0.042) * 1.4 +
    Math.sin(x * 0.095 + 1.2) * Math.sin(z * 0.088) * 0.45;
  // Flatten main landmark plateaus slightly so buildings sit flush
  let flatWeight = 1;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < lm.radius * 0.85) {
      flatWeight = Math.min(flatWeight, THREE.MathUtils.smoothstep(d, lm.radius * 0.35, lm.radius * 0.85));
    }
  }
  let h = peak + hills * flatWeight;

  // Coastal drop-off into beach & ocean
  if (dist > ISLAND_RADIUS - 20) {
    const t = THREE.MathUtils.smoothstep(dist, ISLAND_RADIUS - 20, ISLAND_RADIUS + 8);
    h = THREE.MathUtils.lerp(h, -1.8, t);
  }
  return h;
}

export interface IslandWorld {
  group: THREE.Group;
  colliders: BoxCollider[];
  solidMeshes: THREE.Object3D[];
  lootItems: LootItem[];
  barrels: BarrelEntity[];
  zoneMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  planeGroup: THREE.Group;
  spawnPoints: { x: number; z: number }[];
  createLootMesh: (item: Omit<LootItem, 'mesh' | 'picked'>) => THREE.Group;
  removeCollider: (col: BoxCollider) => void;
}

export function buildIslandWorld(textures: ProceduralTextures): IslandWorld {
  const rng = createRng(42077);
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const solidMeshes: THREE.Object3D[] = [];
  const lootItems: LootItem[] = [];
  const barrels: BarrelEntity[] = [];
  const spawnPoints: { x: number; z: number }[] = [];

  // ---- 1. TERRAIN MESH ----
  const terrainSize = 270;
  const segs = 96;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x7ca64d);
  const cLush = new THREE.Color(0x5d8d3b);
  const cDry = new THREE.Color(0xb6a468);
  const cSand = new THREE.Color(0xe6d29f);
  const _c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const dist = Math.hypot(x, z);
    if (dist > ISLAND_RADIUS - 14) {
      const t = THREE.MathUtils.clamp((dist - (ISLAND_RADIUS - 14)) / 10, 0, 1);
      _c.copy(cGrass).lerp(cSand, t);
    } else if (y > 3.2) {
      _c.copy(cGrass).lerp(cDry, THREE.MathUtils.clamp((y - 3.2) / 3.0, 0, 0.5));
    } else {
      const n = (Math.sin(x * 0.08) + Math.cos(z * 0.09)) * 0.5;
      _c.copy(n > 0 ? cLush : cGrass);
    }
    colors[i * 3] = _c.r;
    colors[i * 3 + 1] = _c.g;
    colors[i * 3 + 2] = _c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  solidMeshes.push(terrainMesh);

  // ---- 2. TURQUOISE TROPICAL OCEAN ----
  const waterGeo = new THREE.PlaneGeometry(900, 900);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    color: 0x1ca3c4,
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.9,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.75;
  group.add(waterMesh);

  // ---- 3. CROSS-ISLAND ASPHALT ROADS ----
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughness: 0.88,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const buildRoadStrip = (x1: number, z1: number, x2: number, z2: number, width = 5.4) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const segLen = 6;
    const count = Math.ceil(len / segLen);
    for (let i = 0; i < count; i++) {
      const t0 = i / count;
      const t1 = (i + 1) / count;
      const mx = THREE.MathUtils.lerp(x1, x2, (t0 + t1) / 2);
      const mz = THREE.MathUtils.lerp(z1, z2, (t0 + t1) / 2);
      const y = groundHeightAt(mx, mz) + 0.08;
      const geo = new THREE.BoxGeometry(width, 0.14, len / count + 0.35);
      const m = new THREE.Mesh(geo, roadMat);
      m.position.set(mx, y, mz);
      m.rotation.y = angle;
      m.receiveShadow = true;
      group.add(m);
    }
  };
  buildRoadStrip(-74, 0, 74, 0, 5.2);
  buildRoadStrip(0, -68, 0, 72, 5.2);
  buildRoadStrip(-42, -28, 4, 46, 4.2);
  buildRoadStrip(46, -32, 4, 46, 4.2);

  // Helper to add box collider
  const addBoxCol = (
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mesh?: THREE.Object3D
  ) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: baseY,
      maxY: baseY + h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      mesh,
      kind: 'solid',
    });
  };

  // Shared PBR materials
  const stuccoMat = new THREE.MeshStandardMaterial({ map: textures.stuccoWall, roughness: 0.84, metalness: 0.04 });
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.brickWall, roughness: 0.88, metalness: 0.05 });
  const roofRedMat = new THREE.MeshStandardMaterial({ map: textures.roofRed, roughness: 0.56, metalness: 0.38 });
  const roofBlueMat = new THREE.MeshStandardMaterial({ map: textures.roofBlue, roughness: 0.52, metalness: 0.42 });
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.crateWood, roughness: 0.82, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.72, metalness: 0.25 });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x1a2836, roughness: 0.18, metalness: 0.7 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9, metalness: 0.05 });
  const cRedMat = new THREE.MeshStandardMaterial({ map: textures.containerRed, roughness: 0.48, metalness: 0.5 });
  const cBlueMat = new THREE.MeshStandardMaterial({ map: textures.containerBlue, roughness: 0.48, metalness: 0.5 });
  const cYellowMat = new THREE.MeshStandardMaterial({ map: textures.containerYellow, roughness: 0.5, metalness: 0.45 });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xb6a27a, roughness: 0.95, metalness: 0.02 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x73736b, roughness: 0.92, metalness: 0.05 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6f5035, roughness: 0.94, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7b32, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3d8b35, roughness: 0.88, metalness: 0.02 });

  // ---- 4. COMPOSITE ENTERABLE BUILDING FACTORY ----
  const innerFloorMat = new THREE.MeshStandardMaterial({ color: 0xb5afa3, roughness: 0.9, metalness: 0.04 });
  const buildHouse = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    roofStyle: 'red' | 'blue' = 'red',
    useBrick = false,
    twoStory = false
  ) => {
    const baseY = groundHeightAt(x, z);
    const house = new THREE.Group();
    house.position.set(x, baseY, z);

    const wallMat = useBrick ? brickMat : stuccoMat;
    const wallH = twoStory ? Math.max(4.4, h * 1.45) : Math.max(3.6, h);
    const t = 0.36; // Wall thickness
    const doorW = Math.min(2.8, w * 0.34); // Generous doorway for player & bots
    const doorH = 2.75; // Taller than player head (1.8m)

    // Smooth walk-in concrete foundation & interior floor slab
    const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5), innerFloorMat);
    found.position.y = -0.22;
    found.receiveShadow = true;
    house.add(found);

    // Helper to add a wall segment mesh + matching world-space collider
    const addWallSeg = (
      lx: number,
      ly: number,
      lz: number,
      sw: number,
      sh: number,
      sd: number,
      mat: THREE.Material = wallMat,
      collide = true
    ) => {
      if (sw <= 0.05 || sh <= 0.05 || sd <= 0.05) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), mat);
      m.position.set(lx, ly + sh / 2, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      house.add(m);
      solidMeshes.push(m);
      if (collide) {
        addBoxCol(x + lx, baseY + ly, z + lz, sw, sh, sd, m);
      }
    };

    // Front (+Z) & Back (-Z) walls with REAL OPEN DOORWAYS
    const wingW = (w - doorW) / 2;
    for (const dir of [1, -1]) {
      const wz = dir * (d / 2 - t / 2);
      // Left & right wings flanking doorway
      addWallSeg(-(doorW / 2 + wingW / 2), 0, wz, wingW, wallH, t);
      addWallSeg(doorW / 2 + wingW / 2, 0, wz, wingW, wallH, t);
      // Header beam above open doorway
      addWallSeg(0, doorH, wz, doorW + 0.08, wallH - doorH, t);

      // Doorframe trim (visual affordance showing open entrance!)
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH, t + 0.14), trimMat);
      postL.position.set(-doorW / 2 + 0.04, doorH / 2, wz);
      const postR = postL.clone();
      postR.position.x = doorW / 2 - 0.04;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.18, 0.18, t + 0.16), trimMat);
      lintel.position.set(0, doorH + 0.04, wz);
      house.add(postL, postR, lintel);

      // Front/back windows on the left & right wings (visual accent)
      if (wingW > 1.8) {
        for (const s of [-1, 1]) {
          const wx = s * (doorW / 2 + wingW / 2);
          const wf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, t + 0.08), windowMat);
          wf.position.set(wx, 1.95, wz);
          house.add(wf);
        }
      }
    }

    // Left (-X) & Right (+X) walls with real see-through / shoot-through WINDOW cutouts
    const winW = Math.min(2.4, d * 0.34);
    const winSill = 1.05;
    const winTop = 2.45;
    const sideWingD = (d - t * 2 - winW) / 2;
    for (const dir of [-1, 1]) {
      const wx = dir * (w / 2 - t / 2);
      if (sideWingD > 0.4) {
        addWallSeg(wx, 0, -(winW / 2 + sideWingD / 2), t, wallH, sideWingD);
        addWallSeg(wx, 0, winW / 2 + sideWingD / 2, t, wallH, sideWingD);
        addWallSeg(wx, 0, 0, t, winSill, winW + 0.06);
        addWallSeg(wx, winTop, 0, t, wallH - winTop, winW + 0.06);
        // Thin wooden window sill bar
        const sillBar = new THREE.Mesh(new THREE.BoxGeometry(t + 0.14, 0.1, winW + 0.16), trimMat);
        sillBar.position.set(wx, winSill, 0);
        house.add(sillBar);
      } else {
        addWallSeg(wx, 0, 0, t, wallH, d - t * 2);
      }
    }

    // Subtle exterior mid-floor trim band for 2-story look
    if (twoStory) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.28, d + 0.38), concreteMat);
      band.position.y = wallH * 0.56;
      house.add(band);
    }

    // Overhanging corrugated pitched roof (acts as solid ceiling from inside)
    const roofMat = roofStyle === 'red' ? roofRedMat : roofBlueMat;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.36, d + 1.1), roofMat);
    roof.position.y = wallH + 0.18;
    roof.castShadow = true;
    roof.receiveShadow = true;
    house.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.55, d * 0.58), roofMat);
    ridge.position.y = wallH + 0.55;
    ridge.castShadow = true;
    house.add(ridge);

    // Subtle interior tactical crate tucked in a corner (leaves wide walkway clear!)
    if (w >= 7.5 && d >= 6.5) {
      const cx = -w * 0.32;
      const cz = -d * 0.26;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 1.15), crateMat);
      box.position.set(cx, 0.525, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      house.add(box);
      solidMeshes.push(box);
      addBoxCol(x + cx, baseY, z + cz, 1.15, 1.05, 1.15, box);
    }

    // Roof collider (stops bullets & camera clipping upward when inside)
    addBoxCol(x, baseY + wallH, z, w + 0.6, 0.5, d + 0.6, roof);

    group.add(house);
    solidMeshes.push(roof, found);

    // Register loot spots BOTH inside the room AND right outside the doorway!
    spawnPoints.push(
      { x: x + w * 0.22, z: z },
      { x: x - w * 0.2, z: z + d * 0.18 },
      { x: x, z: z + d * 0.68 }
    );
  };

  // ---- 5. MAHASTHANGARH CLOCK TOWER (Open Walk-Through Ground Archway!) ----
  const buildClockTower = (x: number, z: number) => {
    const baseY = groundHeightAt(x, z);
    const tower = new THREE.Group();
    tower.position.set(x, baseY, z);

    // Smooth walk-in floor slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.45, 8.6), innerFloorMat);
    floor.position.y = -0.18;
    floor.receiveShadow = true;
    tower.add(floor);

    // 4 heavy corner stone pillars creating a wide walk-through archway on all 4 sides
    const pillarW = 1.9;
    const archH = 4.1;
    const off = 8.5 / 2 - pillarW / 2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * off;
        const pz = sz * off;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, archH, pillarW), concreteMat);
        pillar.position.set(px, archH / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        tower.add(pillar);
        solidMeshes.push(pillar);
        addBoxCol(x + px, baseY - 0.2, z + pz, pillarW, archH + 0.2, pillarW, pillar);
      }
    }

    // Ceiling / upper base slab above archway
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.7, 8.6), concreteMat);
    ceiling.position.y = archH + 0.35;
    ceiling.castShadow = true;
    ceiling.receiveShadow = true;
    tower.add(ceiling);
    solidMeshes.push(ceiling);
    addBoxCol(x, baseY + archH, z, 8.6, 0.8, 8.6, ceiling);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(5.2, 13, 5.2), stuccoMat);
    shaft.position.y = 10.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 6.2), brickMat);
    belfry.position.y = 18.2;
    belfry.castShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 5.4, 4), roofRedMat);
    spire.position.y = 22.4;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;

    // Iconic white clock faces
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ec, roughness: 0.4 });
    const face1 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 16), faceMat);
    face1.rotation.x = Math.PI / 2;
    face1.position.set(0, 14.5, 2.65);
    const face2 = face1.clone();
    face2.position.z = -2.65;
    const face3 = face1.clone();
    face3.rotation.z = Math.PI / 2;
    face3.position.set(2.65, 14.5, 0);
    const face4 = face3.clone();
    face4.position.x = -2.65;

    tower.add(shaft, belfry, spire, face1, face2, face3, face4);
    group.add(tower);
    solidMeshes.push(floor, shaft, belfry);
    addBoxCol(x, baseY + archH + 0.7, z, 5.2, 14.0, 5.2, shaft);

    // Loot spawns right INSIDE the tower archway + perimeter
    spawnPoints.push(
      { x, z },
      { x: x + 6.5, z },
      { x: x - 6.5, z },
      { x, z: z + 6.5 },
      { x, z: z - 6.5 }
    );
  };

  // ---- 6. SHIPPING CONTAINER & CRATE FACTORIES ----
  const buildContainer = (x: number, z: number, rotY: number, color: 'red' | 'blue' | 'yellow', stacked = false) => {
    const baseY = groundHeightAt(x, z);
    const mat = color === 'red' ? cRedMat : color === 'blue' ? cBlueMat : cYellowMat;
    const w = 3.1;
    const h = 2.9;
    const d = 7.4;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, baseY + h / 2 - 0.1, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    solidMeshes.push(mesh);

    const effW = Math.abs(Math.cos(rotY)) > 0.7 ? w : d;
    const effD = Math.abs(Math.cos(rotY)) > 0.7 ? d : w;
    addBoxCol(x, baseY - 0.5, z, effW, stacked ? h * 2 + 0.5 : h + 0.4, effD, mesh);

    if (stacked) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), color === 'blue' ? cYellowMat : cBlueMat);
      top.position.set(x, baseY + h * 1.5 - 0.1, z);
      top.rotation.y = rotY;
      top.castShadow = true;
      top.receiveShadow = true;
      group.add(top);
      solidMeshes.push(top);
    }
    spawnPoints.push({ x: x + (effW / 2 + 2.2), z });
  };

  const buildCrateCluster = (x: number, z: number) => {
    const baseY = groundHeightAt(x, z);
    const size = 1.65;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat);
    c1.position.set(x, baseY + size / 2 - 0.05, z);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);
    solidMeshes.push(c1);
    addBoxCol(x, baseY - 0.2, z, size, size, size, c1);

    if (rng() > 0.45) {
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), crateMat);
      c2.position.set(x + 1.52, baseY + 0.6, z + 0.25);
      c2.rotation.y = 0.2;
      c2.castShadow = true;
      c2.receiveShadow = true;
      group.add(c2);
      solidMeshes.push(c2);
      addBoxCol(x + 1.52, baseY - 0.2, z + 0.25, 1.3, 1.3, 1.3, c2);
    }
  };

  const buildSandbag = (x: number, z: number, rotY = 0) => {
    const baseY = groundHeightAt(x, z);
    const w = Math.abs(Math.cos(rotY)) > 0.7 ? 3.8 : 0.9;
    const d = Math.abs(Math.cos(rotY)) > 0.7 ? 0.9 : 3.8;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, d), sandbagMat);
    wall.position.set(x, baseY + 0.52, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    solidMeshes.push(wall);
    addBoxCol(x, baseY - 0.2, z, w, 1.2, d, wall);
  };

  // ---- 7. EXPLOSIVE RED BARRELS ----
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.35, metalness: 0.58 });
  const buildBarrel = (x: number, z: number) => {
    const baseY = groundHeightAt(x, z);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.32, 12), barrelMat.clone());
    mesh.position.set(x, baseY + 0.64, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const id = `barrel_${barrels.length}`;
    mesh.userData = { barrelId: id };
    // White hazard stripe
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.475, 0.475, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    mesh.add(stripe);
    group.add(mesh);
    solidMeshes.push(mesh);

    const collider: BoxCollider = {
      minX: x - 0.5,
      maxX: x + 0.5,
      minY: baseY,
      maxY: baseY + 1.32,
      minZ: z - 0.5,
      maxZ: z + 0.5,
      id,
      destructible: true,
      hp: 40,
      maxHp: 40,
      mesh,
      kind: 'barrel',
    };
    colliders.push(collider);
    barrels.push({ id, x, y: baseY + 0.64, z, hp: 40, exploded: false, mesh, collider });
  };

  // ---- 8. WATCHTOWER ----
  const buildWatchtower = (x: number, z: number) => {
    const baseY = groundHeightAt(x, z);
    const wt = new THREE.Group();
    wt.position.set(x, baseY, z);
    for (const [lx, lz] of [
      [-1.5, -1.5],
      [1.5, -1.5],
      [-1.5, 1.5],
      [1.5, 1.5],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.2, 0.28), barkMat);
      leg.position.set(lx, 3.1, lz);
      leg.castShadow = true;
      wt.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 3.8), crateMat);
    deck.position.y = 4.4;
    deck.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 4.4), roofBlueMat);
    roof.position.y = 6.3;
    roof.castShadow = true;
    wt.add(deck, roof);
    group.add(wt);
    solidMeshes.push(deck, roof);
    addBoxCol(x - 1.5, baseY, z - 1.5, 0.4, 6.2, 0.4);
    addBoxCol(x + 1.5, baseY, z - 1.5, 0.4, 6.2, 0.4);
    addBoxCol(x - 1.5, baseY, z + 1.5, 0.4, 6.2, 0.4);
    addBoxCol(x + 1.5, baseY, z + 1.5, 0.4, 6.2, 0.4);
  };

  // ---- POPULATE NAMED BOGURA, BANGLADESH LANDMARKS ----
  // Helper: Satmatha roundabout monument & Bangladesh flag
  const buildSatmathaFlagMonument = (x: number, z: number) => {
    const baseY = groundHeightAt(x, z);
    const mon = new THREE.Group();
    mon.position.set(x, baseY, z);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.75, 0.55, 16),
      concreteMat
    );
    plinth.position.y = 0.25;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    mon.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.25, 0.45, 16),
      brickMat
    );
    ring.position.y = 0.72;
    ring.castShadow = true;
    ring.receiveShadow = true;
    mon.add(ring);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 7.2, 8), poleMat);
    pole.position.y = 4.3;
    pole.castShadow = true;
    mon.add(pole);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
    );
    finial.position.y = 7.95;
    mon.add(finial);

    // Crisp procedural Bangladesh flag CanvasTexture
    const fc = document.createElement('canvas');
    fc.width = 256;
    fc.height = 154;
    const fctx = fc.getContext('2d')!;
    fctx.fillStyle = '#006a4e';
    fctx.fillRect(0, 0, 256, 154);
    fctx.fillStyle = '#f42a41';
    fctx.beginPath();
    fctx.arc(115, 77, 46, 0, Math.PI * 2);
    fctx.fill();
    const flagTex = new THREE.CanvasTexture(fc);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.56),
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.75 })
    );
    flag.position.set(1.32, 6.95, 0);
    flag.castShadow = true;
    mon.add(flag);

    group.add(mon);
    solidMeshes.push(plinth, ring);
    addBoxCol(x, baseY, z, 2.2, 1.2, 2.2, plinth);
  };

  // Satmatha (center hub of Bogura)
  buildHouse(0, -10, 12, 8.5, 4.2, 'red', false, true);
  buildHouse(-13, -1, 7.5, 6.5, 3.8, 'blue', true, false);
  buildSatmathaFlagMonument(0, 0);
  buildCrateCluster(10, -2);
  buildSandbag(6.5, 4, 0);
  buildBarrel(9.5, -10);

  // Mahasthangarh (ancient citadel & tower)
  buildClockTower(-42, -28);
  buildHouse(-55, -24, 9, 7, 3.8, 'red', false, false);
  buildSandbag(-34, -22, Math.PI / 2);
  buildCrateCluster(-38, -36);
  buildBarrel(-36, -28);

  // Chandu Stadium (Bogura tactical arena)
  buildHouse(48, -32, 16, 11, 5.2, 'blue', true, false);
  buildContainer(36, -22, 0, 'red', true);
  buildContainer(34, -36, Math.PI / 2, 'yellow', false);
  buildCrateCluster(42, -16);
  buildBarrel(38, -28);
  buildBarrel(56, -24);

  // Nawab Bari (historic palace compound)
  buildHouse(6, 48, 11, 8, 4.0, 'red', false, true);
  buildHouse(-10, 44, 8, 6.5, 3.6, 'blue', true, false);
  buildHouse(18, 40, 7, 6.5, 3.6, 'red', false, false);
  buildSandbag(0, 34, 0);
  buildBarrel(13, 48);

  // Karatoya Ghat (riverbank dockyard)
  buildContainer(-50, 32, 0, 'blue', true);
  buildContainer(-42, 42, 0, 'red', false);
  buildContainer(-58, 44, Math.PI / 2, 'yellow', true);
  buildContainer(-36, 30, Math.PI / 2, 'red', false);
  buildWatchtower(-46, 22);
  buildCrateCluster(-54, 24);
  buildBarrel(-44, 34);

  // Bogra Bazar (commercial hub)
  buildHouse(54, 36, 9, 7.5, 3.8, 'red', false, false);
  buildHouse(44, 46, 8, 7, 3.6, 'blue', false, false);
  buildHouse(62, 24, 7.5, 6, 3.6, 'red', true, false);
  buildCrateCluster(48, 30);
  buildBarrel(56, 28);

  // Scattered tactical cover & watchtowers between compounds
  buildWatchtower(18, -42);
  buildWatchtower(-22, 16);
  buildCrateCluster(-18, -32);
  buildCrateCluster(24, 14);
  buildCrateCluster(-26, -4);
  buildCrateCluster(18, -18);
  buildSandbag(26, -4, Math.PI / 2);
  buildSandbag(-14, 24, 0);
  buildSandbag(8, -32, 0);
  buildBarrel(22, 12);
  buildBarrel(-22, -2);

  // ---- 9. TROPICAL PALM TREES, BROAD-LEAF TREES, BUSHES & ROCKS ----
  const isClearOfBuildings = (x: number, z: number, pad = 3.5) => {
    for (const c of colliders) {
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) {
        return false;
      }
    }
    return true;
  };

  const buildPalmTree = (x: number, z: number, scale: number) => {
    const baseY = groundHeightAt(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);

    const lean = (rng() - 0.5) * 0.24;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 7.2 * scale, 7),
      barkMat
    );
    trunk.position.set(lean * 2.5, 3.4 * scale, 0);
    trunk.rotation.z = -lean * 0.45;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const topX = lean * 4.2;
    const topY = 6.9 * scale;
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2 + rng() * 0.3;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.75 * scale, 3.6 * scale, 4),
        leafMat
      );
      frond.position.set(topX + Math.cos(ang) * 1.45 * scale, topY - 0.2 * scale, Math.sin(ang) * 1.45 * scale);
      frond.rotation.z = -Math.cos(ang) * 1.15;
      frond.rotation.x = Math.sin(ang) * 1.15;
      frond.castShadow = true;
      tree.add(frond);
    }

    group.add(tree);
    addBoxCol(x, baseY, z, 0.65 * scale, 6.2 * scale, 0.65 * scale);
  };

  const buildBroadTree = (x: number, z: number, scale: number) => {
    const baseY = groundHeightAt(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 3.6 * scale, 7),
      barkMat
    );
    trunk.position.y = 1.8 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const crownColor = rng() > 0.5 ? 0x2f7a2d : 0x418e33;
    const crownMat = new THREE.MeshStandardMaterial({ color: crownColor, roughness: 0.85 });
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * scale, 0), crownMat);
    c1.position.y = 4.5 * scale;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 * scale, 0), crownMat);
    c2.position.set(1.1 * scale, 3.8 * scale, 0.6 * scale);
    c2.castShadow = true;
    tree.add(c1, c2);

    group.add(tree);
    addBoxCol(x, baseY, z, 0.72 * scale, 3.8 * scale, 0.72 * scale);
  };

  for (let i = 0; i < 68; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 16 + Math.sqrt(rng()) * (ISLAND_RADIUS - 22);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    if (Math.abs(x) < 4.5 || Math.abs(z) < 4.5) continue; // keep roads clear
    if (!isClearOfBuildings(x, z, 5.2)) continue;
    const s = 0.85 + rng() * 0.42;
    if (r > ISLAND_RADIUS - 38 || rng() > 0.5) buildPalmTree(x, z, s);
    else buildBroadTree(x, z, s);
  }

  // Scattered boulders
  for (let i = 0; i < 28; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 20 + rng() * (ISLAND_RADIUS - 28);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    if (Math.abs(x) < 4.5 || Math.abs(z) < 4.5) continue;
    if (!isClearOfBuildings(x, z, 4)) continue;
    const baseY = groundHeightAt(x, z);
    const rad = 1.2 + rng() * 1.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), rockMat);
    rock.position.set(x, baseY + rad * 0.38, z);
    rock.scale.set(1.2, 0.72, 1.0);
    rock.rotation.set(rng() * 0.5, rng() * Math.PI, rng() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    solidMeshes.push(rock);
    addBoxCol(x, baseY, z, rad * 1.9, rad * 1.2, rad * 1.7, rock);
  }

  // Lush grass bushes (soft visual cover)
  const bushGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, 55);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 55; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 10 + rng() * (ISLAND_RADIUS - 24);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const s = 0.75 + rng() * 0.7;
    dummy.position.set(x, groundHeightAt(x, z) + s * 0.35, z);
    dummy.scale.set(s * 1.3, s * 0.72, s * 1.15);
    dummy.rotation.y = rng() * Math.PI;
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
  }
  bushInst.computeBoundingSphere();
  bushInst.receiveShadow = true;
  group.add(bushInst);

  // ---- 10. LOOT ITEM MESH GENERATOR ----
  const createLootMesh = (item: Omit<LootItem, 'mesh' | 'picked'>): THREE.Group => {
    const g = new THREE.Group();
    const glowColor =
      item.kind === 'weapon'
        ? item.weaponId === 'awm'
          ? 0xc084fc // purple/sniper glow
          : item.weaponId === 'woodpecker'
          ? 0xf97316 // fiery orange marksman glow
          : 0xf59e0b
        : item.kind === 'gloo'
        ? 0x06b6d4
        : item.kind === 'medkit'
        ? 0x22c55e
        : item.kind === 'vest' || item.kind === 'helmet'
        ? 0x3b82f6
        : item.kind === 'ep'
        ? 0xeab308
        : 0xe5e7eb;

    // Ground glow ring (large enough to spot while parachuting!)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 20),
      new THREE.MeshBasicMaterial({
        color: glowColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    // Subtle vertical light pillar beacon so players spot loot from afar!
    const beaconH = item.weaponId === 'awm' || item.weaponId === 'woodpecker' ? 4.4 : item.kind === 'gloo' || item.kind === 'medkit' ? 3.2 : 2.0;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.34, beaconH, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: item.weaponId === 'awm' || item.weaponId === 'woodpecker' ? 0.28 : 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beacon.position.y = beaconH / 2 + 0.08;
    g.add(beacon);

    const mainMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      roughness: 0.3,
      metalness: 0.45,
      emissive: glowColor,
      emissiveIntensity: 0.32,
    });

    if (item.kind === 'weapon' && item.weaponId) {
      const gunModel = createWeaponMesh(item.weaponId).group;
      gunModel.scale.set(1.45, 1.45, 1.45);
      gunModel.position.set(0, 0.56, -0.32);
      gunModel.rotation.z = 0.12;
      g.add(gunModel);
    } else if (item.kind === 'medkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.46, 0.54),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
      );
      box.position.y = 0.48;
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.56), mainMat);
      cross1.position.y = 0.48;
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.56), mainMat);
      cross2.position.y = 0.48;
      g.add(box, cross1, cross2);
    } else if (item.kind === 'gloo') {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.62, 0.22),
        new THREE.MeshStandardMaterial({
          map: textures.gloo,
          color: 0x67e8f9,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.92,
        })
      );
      wall.position.y = 0.54;
      g.add(wall);
    } else if (item.kind === 'vest') {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 0.3), mainMat);
      v.position.y = 0.5;
      g.add(v);
    } else if (item.kind === 'helmet') {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.68), mainMat);
      h.position.y = 0.44;
      g.add(h);
    } else if (item.kind === 'ep') {
      // Glowing Free Fire mushroom!
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.35, 8), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
      stem.position.y = 0.18;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mainMat);
      cap.position.y = 0.34;
      g.add(stem, cap);
    } else {
      const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.35), mainMat);
      ammoBox.position.y = 0.32;
      g.add(ammoBox);
    }

    g.position.set(item.x, item.y, item.z);
    return g;
  };

  // Spawn loot generously across compounds & roads
  const addLoot = (spec: Omit<LootItem, 'id' | 'y' | 'mesh' | 'picked'>) => {
    const y = groundHeightAt(spec.x, spec.z);
    const id = `loot_${lootItems.length}`;
    const full = { ...spec, id, y };
    const mesh = createLootMesh(full);
    group.add(mesh);
    lootItems.push({ ...full, mesh, picked: false });
  };

  for (const sp of spawnPoints) {
    // Weapon
    const wId = LOOT_WEAPONS[Math.floor(rng() * LOOT_WEAPONS.length)];
    addLoot({ kind: 'weapon', weaponId: wId, x: sp.x + (rng() - 0.5) * 3, z: sp.z + (rng() - 0.5) * 3 });
    // Secondary item
    const r = rng();
    const ox = sp.x + (rng() - 0.5) * 5;
    const oz = sp.z + (rng() - 0.5) * 5;
    if (r < 0.3) addLoot({ kind: 'medkit', amount: 1, x: ox, z: oz });
    else if (r < 0.62) addLoot({ kind: 'gloo', amount: 2, x: ox, z: oz });
    else if (r < 0.76) addLoot({ kind: 'vest', level: rng() > 0.65 ? 3 : rng() > 0.3 ? 2 : 1, x: ox, z: oz });
    else if (r < 0.89) addLoot({ kind: 'helmet', level: rng() > 0.65 ? 3 : rng() > 0.3 ? 2 : 1, x: ox, z: oz });
    else addLoot({ kind: 'ep', amount: 55, x: ox, z: oz });
  }

  // Guaranteed high-value loot clusters (Gloo Wall + Medkit + AWM Sniper + Woodpecker!) at EVERY major landmark
  for (const lm of LANDMARKS) {
    addLoot({ kind: 'weapon', weaponId: 'awm', x: lm.x + 4, z: lm.z + 10 });
    addLoot({ kind: 'weapon', weaponId: 'woodpecker', x: lm.x - 4, z: lm.z + 10 });
    addLoot({ kind: 'gloo', amount: 3, x: lm.x + 2, z: lm.z + 13 });
    addLoot({ kind: 'medkit', amount: 2, x: lm.x - 2, z: lm.z + 13 });
  }

  // Guaranteed right near center road/drop zone so players immediately spot & pick them up after landing!
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const rx = Math.cos(ang) * 14;
    const rz = Math.sin(ang) * 14 + 4;
    addLoot({ kind: 'weapon', weaponId: i % 2 === 0 ? 'woodpecker' : 'awm', x: rx, z: rz });
    addLoot({ kind: 'gloo', amount: 2, x: rx + 2.2, z: rz });
    addLoot({ kind: 'medkit', amount: 1, x: rx - 2.2, z: rz });
  }

  // Extra scattered gloo walls, medkits & mushrooms (EP) across open hills
  for (let i = 0; i < 28; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 10 + rng() * (ISLAND_RADIUS - 26);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    addLoot({ kind: i % 3 === 0 ? 'gloo' : i % 3 === 1 ? 'medkit' : 'ep', amount: i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 60, x, z });
  }

  // ---- 11. SAFE ZONE SHRINKING DOME WALL ----
  const zoneGeo = new THREE.CylinderGeometry(1, 1, 90, 64, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.position.y = 35;
  zoneMesh.scale.set(ISLAND_RADIUS, 1, ISLAND_RADIUS);
  zoneMesh.renderOrder = 10;
  group.add(zoneMesh);

  // ---- 12. TRANSPORT DROP PLANE ----
  const planeGroup = new THREE.Group();
  const planeMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.5, metalness: 0.65 });
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.1, 14, 10), planeMat);
  fuselage.rotation.x = Math.PI / 2;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 3.2), planeMat);
  wings.position.set(0, 0.7, 0.8);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 2.2), planeMat);
  tail.position.set(0, 0.9, -6.2);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.8, 2.4), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }));
  fin.position.set(0, 2.1, -6.1);
  planeGroup.add(fuselage, wings, tail, fin);
  planeGroup.visible = false;
  group.add(planeGroup);

  const removeCollider = (col: BoxCollider) => {
    const idx = colliders.indexOf(col);
    if (idx !== -1) colliders.splice(idx, 1);
  };

  return {
    group,
    colliders,
    solidMeshes,
    lootItems,
    barrels,
    zoneMesh,
    waterMesh,
    planeGroup,
    spawnPoints,
    createLootMesh,
    removeCollider,
  };
}
