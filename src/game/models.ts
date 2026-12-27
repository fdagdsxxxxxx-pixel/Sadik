import * as THREE from 'three';
import { FaceVariant, getCharacterFaceTexture } from './faces';
import { CharacterSkin, GunSkinDef, HeadgearDef, WeaponId } from './types';
import { WEAPONS } from './weapons';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh; // raycast target tagged as headshot
  torsoMesh: THREE.Mesh; // raycast target tagged as body
  vestMesh: THREE.Mesh;
  helmetMesh: THREE.Mesh;
  backpack: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  weaponMount: THREE.Group;
  weaponMesh: THREE.Group | null;
  muzzleFlash: THREE.Mesh;
  muzzlePos: THREE.Object3D;
  parachuteGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
  hitTargets: THREE.Object3D[];
  currentWeaponId: WeaponId;
  setWeapon: (id: WeaponId) => void;
  setGunSkin: (skin: GunSkinDef | null) => void;
  setHeadgear: (style: HeadgearDef['id']) => void;
  setBackpackColor: (hex: number) => void;
  setFaceAppearance: (variant: FaceVariant, skinHex: number, hairHex: number) => void;
  setArmor: (vestLv: number, helmetLv: number) => void;
  setSkin: (skin: CharacterSkin) => void;
  animate: (dt: number, params: {
    speed: number;
    sprinting: boolean;
    crouching: boolean;
    airborne: boolean;
    chuteOpen: boolean;
    reloading: boolean;
    aimPitch: number;
    fireKick: number;
    phaseTime: number;
  }) => void;
}

export function createWeaponMesh(id: WeaponId, gunSkin?: GunSkinDef | null): { group: THREE.Group; muzzle: THREE.Object3D } {
  const def = WEAPONS[id];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: gunSkin ? gunSkin.bodyColor : def.bodyColor,
    roughness: gunSkin ? 0.3 : 0.42,
    metalness: gunSkin ? 0.8 : 0.72,
    emissive: gunSkin?.emissive ?? 0x000000,
    emissiveIntensity: gunSkin?.emissive ? 0.35 : 0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: gunSkin ? gunSkin.accentColor : def.accentColor,
    roughness: gunSkin ? 0.25 : id === 'ak47' ? 0.65 : 0.35,
    metalness: gunSkin ? 0.75 : id === 'ak47' ? 0.15 : 0.6,
    emissive: gunSkin?.emissive ?? 0x000000,
    emissiveIntensity: gunSkin?.emissive ? 0.25 : 0,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.28,
    metalness: 0.88,
  });

  if (id === 'deagle') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.32), bodyMat);
    slide.position.set(0, 0.05, 0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.08), accentMat);
    grip.position.set(0, -0.04, 0.02);
    grip.rotation.x = 0.24;
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.06, 0.34);
    group.add(slide, grip, muzzle);
    return { group, muzzle };
  }

  // Main receiver
  const recLen = id === 'awm' ? 0.52 : id === 'woodpecker' ? 0.48 : id === 'mp40' ? 0.34 : 0.42;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, recLen), bodyMat);
  receiver.position.set(0, 0.03, 0.18);
  group.add(receiver);

  // Barrel
  const bLen = id === 'awm' ? 0.62 : id === 'woodpecker' ? 0.52 : id === 'mp40' ? 0.22 : 0.38;
  const bRad = id === 'm1014' ? 0.026 : 0.017;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, bLen, 8), barrelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.05, 0.18 + recLen / 2 + bLen / 2 - 0.03);
  group.add(barrel);

  // Stock
  const stockLen = id === 'mp40' ? 0.2 : 0.28;
  const stock = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, id === 'mp40' ? 0.03 : 0.095, stockLen),
    id === 'ak47' || id === 'woodpecker' ? accentMat : bodyMat
  );
  stock.position.set(0, 0.01, -stockLen / 2 + 0.02);
  group.add(stock);

  // Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.07), bodyMat);
  grip.position.set(0, -0.07, 0.07);
  grip.rotation.x = 0.25;
  group.add(grip);

  // Magazine
  if (id === 'ak47' || id === 'm4a1' || id === 'mp40' || id === 'woodpecker') {
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, id === 'mp40' ? 0.2 : 0.15, 0.065),
      id === 'ak47' ? accentMat : barrelMat
    );
    mag.position.set(0, -0.075, 0.24);
    mag.rotation.x = id === 'ak47' ? -0.32 : -0.1;
    group.add(mag);
  }

  // Handguard / rail accent
  const handguard = new THREE.Mesh(
    new THREE.BoxGeometry(0.074, 0.08, id === 'm1014' ? 0.28 : 0.24),
    accentMat
  );
  handguard.position.set(0, 0.025, 0.36);
  group.add(handguard);

  // Scope for AWM / Woodpecker / optic for M4A1
  if (id === 'awm' || id === 'woodpecker') {
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(id === 'awm' ? 0.032 : 0.026, id === 'awm' ? 0.028 : 0.024, id === 'awm' ? 0.28 : 0.22, 10),
      barrelMat
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.13, 0.22);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.045, 10), id === 'woodpecker' ? accentMat : bodyMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.13, 0.32);
    group.add(scope, ring);
  } else if (id === 'm4a1') {
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.09), barrelMat);
    sight.position.set(0, 0.11, 0.18);
    group.add(sight);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.05, 0.18 + recLen / 2 + bLen);
  group.add(muzzle);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });

  return { group, muzzle };
}

export function createCharacterRig(
  skin: CharacterSkin,
  shadowTexture: THREE.Texture,
  entityId: string
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Shared materials
  const jacketMat = new THREE.MeshStandardMaterial({
    color: skin.jacket,
    roughness: 0.72,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accent,
    roughness: 0.45,
    metalness: 0.18,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: skin.pants,
    roughness: 0.85,
    metalness: 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skin.skin,
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: skin.hair,
    roughness: 0.88,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.55,
    metalness: 0.2,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.48,
    metalness: 0.35,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.38,
    metalness: 0.45,
  });

  // Legs
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.42, 0.22), pantsMat);
    thigh.position.y = -0.21;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.19), pantsMat);
    shin.position.y = -0.56;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.21), bootMat);
    knee.position.set(0, -0.4, 0.03);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.3), bootMat);
    boot.position.set(0, -0.78, 0.04);
    pivot.add(thigh, shin, knee, boot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-0.14);
  const rightLegPivot = makeLeg(0.14);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Pelvis / Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.3), bootMat);
  belt.position.y = 0.89;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), accentMat);
  buckle.position.set(0, 0.89, 0.16);
  bodyPivot.add(belt, buckle);

  // Torso (primary body hit collider)
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), jacketMat);
  torsoMesh.position.y = 1.24;
  torsoMesh.userData = { entityId, hitZone: 'body' };
  bodyPivot.add(torsoMesh);

  // Jacket accent collar & shoulder stripes
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.33), accentMat);
  collar.position.y = 1.5;
  bodyPivot.add(collar);

  // Tactical Vest (visible when armored)
  const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.44, 0.36), vestMat);
  vestMesh.position.y = 1.26;
  vestMesh.visible = false;
  bodyPivot.add(vestMesh);

  // Backpack
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.44, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x3f4338, roughness: 0.78, metalness: 0.1 })
  );
  backpack.position.set(0, 1.28, -0.24);
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.08, 0.21), accentMat);
  packTrim.position.set(0, 1.4, -0.24);
  bodyPivot.add(backpack, packTrim);

  // Head group (positioned at neck pivot)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.58, 0);
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.12, 8), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  // Head (primary headshot hit collider!) — +Z face uses unique painted CanvasTexture!
  const faceMat = new THREE.MeshStandardMaterial({
    map: getCharacterFaceTexture('arif', skin.skin),
    roughness: 0.62,
    metalness: 0.02,
  });
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), headMats);
  headMesh.position.y = 0.22;
  headMesh.userData = { entityId, hitZone: 'head' };
  headGroup.add(headMesh);

  // Base hair & 4 unique character hairstyles
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), hairMat);
  hairTop.position.set(0, 0.36, -0.01);

  const hairSpiky = new THREE.Group();
  for (const sx of [-0.08, 0, 0.08]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5), hairMat);
    spike.position.set(sx, 0.44, 0.02 - Math.abs(sx) * 0.4);
    spike.rotation.x = 0.22;
    hairSpiky.add(spike);
  }

  const hairZara = new THREE.Group();
  const zBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.11), hairMat);
  zBack.position.set(0, 0.2, -0.14);
  const zSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.18), hairMat);
  zSideL.position.set(-0.15, 0.21, -0.03);
  const zSideR = zSideL.clone();
  zSideR.position.x = 0.15;
  hairZara.add(zBack, zSideL, zSideR);
  hairZara.visible = false;

  const hairMohawk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.3), hairMat);
  hairMohawk.position.set(0, 0.44, 0);
  hairMohawk.visible = false;

  const hairTania = new THREE.Group();
  const ponytail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.32, 7), hairMat);
  ponytail.position.set(0, 0.26, -0.22);
  ponytail.rotation.x = 0.42;
  const scrunch = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 10), accentMat);
  scrunch.position.set(0, 0.36, -0.16);
  hairTania.add(ponytail, scrunch);
  hairTania.visible = false;

  // Customizable headgear (bandana / cap / visor goggles)
  const headband = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.06, 0.33), accentMat);
  headband.position.set(0, 0.315, 0);

  const capGroup = new THREE.Group();
  const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.15, 0.33), jacketMat);
  capCrown.position.set(0, 0.37, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.04, 0.22), accentMat);
  capBrim.position.set(0, 0.31, 0.22);
  capGroup.add(capCrown, capBrim);
  capGroup.visible = false;

  const visorGroup = new THREE.Group();
  const visorLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.1,
      metalness: 0.9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.38,
    })
  );
  visorLens.position.set(0, 0.235, 0.16);
  const visorStrap = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.06, 0.33), accentMat);
  visorStrap.position.set(0, 0.24, 0);
  visorGroup.add(visorLens, visorStrap);
  visorGroup.visible = false;

  headGroup.add(hairTop, hairSpiky, hairZara, hairMohawk, hairTania, headband, capGroup, visorGroup);

  // Helmet (visible when equipped)
  const helmetMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), helmetMat);
  helmetMesh.position.set(0, 0.27, -0.01);
  helmetMesh.userData = { entityId, hitZone: 'head' };
  helmetMesh.visible = false;
  headGroup.add(helmetMesh);

  // Arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 1.46, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), jacketMat);
  lUpper.position.y = -0.14;
  const lLower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), skinMat);
  lLower.position.set(0, -0.4, 0.04);
  const lBand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.17), accentMat);
  lBand.position.y = -0.26;
  leftArmPivot.add(lUpper, lLower, lBand);
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 1.46, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), jacketMat);
  rUpper.position.y = -0.14;
  const rLower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), skinMat);
  rLower.position.set(0, -0.4, 0.04);
  const rBand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.17), accentMat);
  rBand.position.y = -0.26;
  rightArmPivot.add(rUpper, rLower, rBand);
  bodyPivot.add(rightArmPivot);

  // Weapon mount attached to right arm
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.04, -0.46, 0.14);
  rightArmPivot.add(weaponMount);

  // Muzzle flash cone
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 7), flashMat);
  muzzleFlash.rotation.x = Math.PI / 2;
  muzzleFlash.visible = false;

  const muzzlePos = new THREE.Object3D();

  // Parachute canopy (shown during sky drop!)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.1, 0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: skin.accent,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45),
    canopyMat
  );
  canopy.position.y = 2.6;
  canopy.scale.set(1.25, 0.72, 0.78);
  parachuteGroup.add(canopy);
  const stripe = new THREE.Mesh(
    new THREE.SphereGeometry(2.63, 12, 6, -0.35, 0.7, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, side: THREE.DoubleSide })
  );
  stripe.position.y = 2.6;
  stripe.scale.set(1.25, 0.72, 0.78);
  parachuteGroup.add(stripe);
  // Suspension lines
  const lineMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
  const linePts = [
    new THREE.Vector3(-0.3, -0.3, 0),
    new THREE.Vector3(-2.6, 2.6, 0.6),
    new THREE.Vector3(-0.3, -0.3, 0),
    new THREE.Vector3(-2.6, 2.6, -0.6),
    new THREE.Vector3(0.3, -0.3, 0),
    new THREE.Vector3(2.6, 2.6, 0.6),
    new THREE.Vector3(0.3, -0.3, 0),
    new THREE.Vector3(2.6, 2.6, -0.6),
  ];
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts), lineMat);
  parachuteGroup.add(lines);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  // Invisible enlarged hit capsules for generous, snappy Free Fire shooting feel
  const bodyHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.38, 0.56),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bodyHitProxy.position.y = 0.85;
  bodyHitProxy.userData = { entityId, hitZone: 'body' };
  bodyPivot.add(bodyHitProxy);

  const headHitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitProxy.position.set(0, 0.24, 0);
  headHitProxy.userData = { entityId, hitZone: 'head' };
  headGroup.add(headHitProxy);

  const hitTargets: THREE.Object3D[] = [bodyHitProxy, headHitProxy];

  // Enable shadows on visible body parts
  bodyPivot.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c !== bodyHitProxy && c !== headHitProxy) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  let currentWeaponId: WeaponId = 'm4a1';
  let currentGunSkin: GunSkinDef | null = null;
  let weaponMesh: THREE.Group | null = null;

  const setWeapon = (id: WeaponId) => {
    currentWeaponId = id;
    if (weaponMesh) {
      weaponMount.remove(weaponMesh);
    }
    const created = createWeaponMesh(id, currentGunSkin);
    weaponMesh = created.group;
    muzzlePos.position.copy(created.muzzle.position);
    muzzleFlash.position.copy(created.muzzle.position);
    muzzleFlash.position.z += 0.16;
    weaponMesh.add(muzzlePos, muzzleFlash);
    weaponMount.add(weaponMesh);
  };
  setWeapon('m4a1');

  const setGunSkin = (gunSkin: GunSkinDef | null) => {
    currentGunSkin = gunSkin;
    setWeapon(currentWeaponId);
  };

  const setHeadgear = (style: HeadgearDef['id']) => {
    headband.visible = style === 'bandana';
    hairTop.visible = style !== 'cap';
    capGroup.visible = style === 'cap';
    visorGroup.visible = style === 'visor';
  };

  const setBackpackColor = (hex: number) => {
    (backpack.material as THREE.MeshStandardMaterial).color.setHex(hex);
  };

  const setFaceAppearance = (variant: FaceVariant, skinHex: number, hairHex: number) => {
    faceMat.map = getCharacterFaceTexture(variant, skinHex);
    faceMat.needsUpdate = true;
    skinMat.color.setHex(skinHex);
    hairMat.color.setHex(hairHex);
    hairSpiky.visible = variant === 'arif' || variant === 'bot_aviator';
    hairZara.visible = variant === 'zara';
    hairMohawk.visible = variant === 'ronny' || variant === 'bot_scar';
    hairTania.visible = variant === 'tania';
  };

  const setArmor = (vestLv: number, helmetLv: number) => {
    vestMesh.visible = vestLv > 0;
    if (vestLv === 1) vestMat.color.setHex(0x475569);
    else if (vestLv === 2) vestMat.color.setHex(0x1e40af);
    else if (vestLv >= 3) vestMat.color.setHex(0xb45309);

    helmetMesh.visible = helmetLv > 0;
    if (helmetLv === 1) helmetMat.color.setHex(0x475569);
    else if (helmetLv === 2) helmetMat.color.setHex(0x1e40af);
    else if (helmetLv >= 3) helmetMat.color.setHex(0xb45309);
  };

  const setSkin = (newSkin: CharacterSkin) => {
    jacketMat.color.setHex(newSkin.jacket);
    accentMat.color.setHex(newSkin.accent);
    pantsMat.color.setHex(newSkin.pants);
    hairMat.color.setHex(newSkin.hair);
    skinMat.color.setHex(newSkin.skin);
    canopyMat.color.setHex(newSkin.accent);
  };

  const animate: CharacterRig['animate'] = (dt, p) => {
    // Crouch drop
    const targetBodyY = p.crouching ? -0.32 : 0;
    bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, targetBodyY, 14, dt);

    // Parachute
    parachuteGroup.visible = p.chuteOpen;
    if (p.chuteOpen) {
      parachuteGroup.rotation.z = Math.sin(p.phaseTime * 2.2) * 0.08;
      leftLegPivot.rotation.x = 0.35;
      rightLegPivot.rotation.x = -0.2;
      leftArmPivot.rotation.x = -2.5;
      rightArmPivot.rotation.x = -2.5;
      rightArmPivot.rotation.y = 0;
      leftArmPivot.rotation.y = 0;
      return;
    }

    // Leg swing
    if (p.airborne) {
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0.45, 10, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, -0.35, 10, dt);
    } else if (p.speed > 0.25) {
      const freq = p.sprinting ? 14 : 9.5;
      const amp = p.sprinting ? 0.72 : 0.48;
      const swing = Math.sin(p.phaseTime * freq) * amp;
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      bodyPivot.position.y += Math.abs(Math.cos(p.phaseTime * freq)) * (p.sprinting ? 0.055 : 0.03);
    } else {
      leftLegPivot.rotation.x = THREE.MathUtils.damp(leftLegPivot.rotation.x, 0, 12, dt);
      rightLegPivot.rotation.x = THREE.MathUtils.damp(rightLegPivot.rotation.x, 0, 12, dt);
    }

    // Aim arms forward holding weapon cleanly (+Z is character forward)
    const pitch = THREE.MathUtils.clamp(p.aimPitch, -0.75, 0.75);
    const reloadDip = p.reloading ? 0.55 : 0;
    rightArmPivot.rotation.x = -Math.PI / 2 + pitch * 0.85 - p.fireKick * 1.4 + reloadDip;
    rightArmPivot.rotation.y = -0.14;
    leftArmPivot.rotation.x = -Math.PI / 2 + pitch * 0.85 + 0.14 + reloadDip * 0.7;
    leftArmPivot.rotation.y = 0.58;
    leftArmPivot.rotation.z = -0.15;

    // Head tracks pitch slightly
    headGroup.rotation.x = -pitch * 0.35;
  };

  return {
    root,
    bodyPivot,
    headGroup,
    headMesh,
    torsoMesh,
    vestMesh,
    helmetMesh,
    backpack,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    weaponMesh,
    muzzleFlash,
    muzzlePos,
    parachuteGroup,
    shadowDisc,
    hitTargets,
    currentWeaponId,
    setWeapon,
    setGunSkin,
    setHeadgear,
    setBackpackColor,
    setFaceAppearance,
    setArmor,
    setSkin,
    animate,
  };
}
