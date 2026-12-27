import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import { FaceVariant } from './faces';
import { buildLobbyStage, LobbyStage } from './lobby';
import { CharacterRig, createCharacterRig } from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  BOT_NAMES,
  CHARACTER_SKINS,
  CharacterSkin,
  DamagePopup,
  Difficulty,
  GamePhase,
  GUN_SKINS,
  HERO_CHARACTERS,
  HeroCharacter,
  HudSnapshot,
  KillFeedEntry,
  LootPrompt,
  MatchStats,
  MinimapEntity,
  OUTFITS,
  PlayerLoadout,
  resolveCharacterSkin,
  WeaponId,
  WeaponSlotState,
} from './types';
import { LOOT_WEAPONS, WEAPONS } from './weapons';
import {
  BoxCollider,
  buildIslandWorld,
  groundHeightAt,
  ISLAND_RADIUS,
  IslandWorld,
  LANDMARKS,
  LootItem,
} from './world';

// Module-level reusable math helpers (zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();

interface BotEntity {
  id: string;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  vestLv: number;
  vestHp: number;
  helmetLv: number;
  helmetHp: number;
  glooWalls: number;
  weaponId: WeaponId;
  alive: boolean;
  fireCooldown: number;
  fireKick: number;
  flashTimer: number;
  lastFireTime: number;
  aiTimer: number;
  moveDirX: number;
  moveDirZ: number;
  strafeSign: number;
  targetId: string | null;
  crouching: boolean;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarTimer: number;
  glooCooldown: number;
}

interface GlooEntity {
  id: string;
  mesh: THREE.Mesh;
  collider: BoxCollider;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  expireAt: number;
}

interface TracerFX {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  grow?: number;
}

interface AirdropEntity {
  x: number;
  y: number;
  z: number;
  landed: boolean;
  looted: boolean;
  group: THREE.Group;
  chute: THREE.Mesh;
  smoke: THREE.Mesh;
}

const ZONE_PHASES = [
  { wait: 18, shrink: 18, radius: 78, dps: 2 },
  { wait: 15, shrink: 16, radius: 48, dps: 5 },
  { wait: 12, shrink: 14, radius: 24, dps: 9 },
  { wait: 10, shrink: 12, radius: 10, dps: 15 },
  { wait: 8, shrink: 10, radius: 2, dps: 25 },
];

const TOTAL_PLAYERS = 20;

export class FireZoneEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onRecordMatch: (stats: MatchStats) => boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextures;
  private world!: IslandWorld;
  private lobbyStage!: LobbyStage;
  private islandSkyTex!: THREE.CanvasTexture;
  private islandFog!: THREE.FogExp2;
  private audio = new GameAudio();
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudEmitTimer = 0;
  private stepTimer = 0;

  // Game state
  private phase: GamePhase = 'lobby';
  private difficulty: Difficulty = 'normal';
  private currentSkin: CharacterSkin = CHARACTER_SKINS[0];
  private activeHero: HeroCharacter = HERO_CHARACTERS[0];
  private showcaseMode = false;
  private showcaseYaw = 0.25;
  private matchTime = 0;

  // Player
  private playerRig!: CharacterRig;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private playerYaw = Math.PI; // Facing +Z/-Z camera direction
  private bodyYaw = Math.PI; // Smooth character body facing direction
  private playerPitch = -0.06;
  private autoSprint = false;
  private playerOnGround = true;
  private playerHp = 200;
  private playerMaxHp = 200;
  private playerEp = 0;
  private playerMaxEp = 200;
  private vestLv = 0;
  private vestHp = 0;
  private helmetLv = 0;
  private helmetHp = 0;
  private glooWalls = 2;
  private medkits = 1;
  private kills = 0;
  private headshots = 0;
  private damageDealt = 0;
  private slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null] = [
    { id: 'm4a1', ammo: WEAPONS.m4a1.magSize, reserve: 90 },
    null,
    { id: 'deagle', ammo: WEAPONS.deagle.magSize, reserve: 28 },
  ];
  private activeSlot = 0;
  private fireCooldown = 0;
  private fireKick = 0;
  private flashTimer = 0;
  private recoilAccum = 0;
  private reloading = false;
  private reloadTimer = 0;
  private healing = false;
  private healTimer = 0;
  private ads = false;
  private crouching = false;
  private sprinting = false;
  private chuteOpen = false;
  private dropSpeed = 0;
  private camShake = 0;
  private lastPlayerFireTime = -10;
  private epTickTimer = 0;
  private lobbyAngle = 0.55;
  private matchStats: MatchStats | null = null;
  private streakCount = 0;
  private streakTimer = 0;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private fireHeld = false;
  private uiFireHeld = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  public sensitivity = 1.0;

  // Entities
  private bots: BotEntity[] = [];
  private glooEntities: GlooEntity[] = [];
  private tracers: TracerFX[] = [];
  private particles: ParticleFX[] = [];
  private airdrop: AirdropEntity | null = null;
  private airdropSpawned = false;
  private airdropAlertTimer = 0;
  private raycaster = new THREE.Raycaster();

  // Safe Zone state
  private zonePhase = 0;
  private zoneTimer = ZONE_PHASES[0].wait;
  private zoneShrinking = false;
  private zoneCenterX = 0;
  private zoneCenterZ = 0;
  private zoneRadius = ISLAND_RADIUS;
  private startZoneCenterX = 0;
  private startZoneCenterZ = 0;
  private startZoneRadius = ISLAND_RADIUS;
  private nextZoneCenterX = 0;
  private nextZoneCenterZ = 0;
  private nextZoneRadius = ZONE_PHASES[0].radius;

  // UI transient FX
  private hitMarker: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private hitMarkerId = 0;
  private damageDirAngle: number | null = null;
  private damageFlashTimer = 0;
  private damageFlashId = 0;
  private killBanner: { text: string; sub: string; id: number } | null = null;
  private killBannerTimer = 0;
  private killBannerId = 0;
  private killFeed: KillFeedEntry[] = [];
  private feedIdSeq = 1;
  private damagePopups: DamagePopup[] = [];
  private popupIdSeq = 1;
  private lootPrompt: LootPrompt | null = null;
  private nearbyLoot: LootItem | null = null;
  private aliveCount = TOTAL_PLAYERS;

  // Listeners cleanup refs
  private cleanupFns: (() => void)[] = [];

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onRecordMatch: (stats: MatchStats) => boolean
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onRecordMatch = onRecordMatch;

    this.initRendererAndScene();
    this.bindEvents();
    this.setupLobbyShowcase();
    this.emitHud(true);
    this.startLoop();
  }

  private initRendererAndScene() {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss gracefully
    const canvas = this.renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', onLost, false);
    this.cleanupFns.push(() => canvas.removeEventListener('webglcontextlost', onLost));

    this.scene = new THREE.Scene();

    // Bright sunny tropical Bermuda sky gradient backdrop
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext('2d')!;
    const grad = sCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e6ec7');
    grad.addColorStop(0.45, '#5bb0ef');
    grad.addColorStop(0.75, '#b8e0f7');
    grad.addColorStop(1.0, '#dcecf2');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.islandSkyTex = skyTex;
    this.islandFog = new THREE.FogExp2(0xc4e3f2, 0.0046);
    this.scene.background = this.islandSkyTex;
    this.scene.fog = this.islandFog;

    // Studio PMREM reflections for crisp metallic weapons & containers
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.15, 520);

    // Balanced warm/cool outdoor daylight rig
    const hemi = new THREE.HemisphereLight(0x93d2ff, 0x5c6b3a, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.9);
    this.sunLight.position.set(55, 85, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rim.position.set(-40, 30, -50);
    this.scene.add(rim);

    // Textures & Island World
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildIslandWorld(this.textures);
    this.scene.add(this.world.group);

    // Dedicated Free Fire-style 3D Lobby Showroom Stage
    this.lobbyStage = buildLobbyStage();
    this.scene.add(this.lobbyStage.group);

    // Player character rig
    this.playerRig = createCharacterRig(this.currentSkin, this.textures.contactShadow, 'player');
    this.playerRig.setWeapon('m4a1');
    this.scene.add(this.playerRig.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private setupLobbyShowcase() {
    this.phase = 'lobby';
    // Show dedicated tactical lobby stage & HIDE the battle island map!
    this.lobbyStage.group.visible = true;
    this.world.group.visible = false;
    this.scene.background = this.lobbyStage.skyTex;
    this.scene.fog = this.lobbyStage.fog;

    // Hero stands centered cleanly on the glowing circular pedestal (y = 0)
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerYaw = 0.12;
    this.lobbyAngle = 0.12;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.setWeapon('m4a1');
    this.playerRig.setArmor(2, 0);
    this.playerRig.parachuteGroup.visible = false;
    this.world.zoneMesh.visible = false;
    this.world.planeGroup.visible = false;
  }

  public startMatch(difficulty?: Difficulty) {
    this.audio.unlock();
    if (difficulty) this.difficulty = difficulty;

    // Hide lobby stage & reveal the full Bogura, Bangladesh battle island!
    this.lobbyStage.group.visible = false;
    this.world.group.visible = true;
    this.scene.background = this.islandSkyTex;
    this.scene.fog = this.islandFog;

    // Clear previous match transient entities
    this.clearBotsAndFx();

    // Reset loot items
    for (const item of this.world.lootItems) {
      item.picked = false;
      item.mesh.visible = true;
    }

    // Reset barrels
    for (const b of this.world.barrels) {
      b.exploded = false;
      b.hp = 40;
      b.mesh.visible = true;
      if (!this.world.colliders.includes(b.collider)) {
        this.world.colliders.push(b.collider);
      }
    }

    // Reset player near center island with exciting parachute drop!
    const angle = Math.random() * Math.PI * 2;
    const dist = 10 + Math.random() * 20;
    this.playerX = Math.cos(angle) * dist;
    this.playerZ = Math.sin(angle) * dist;
    this.playerY = groundHeightAt(this.playerX, this.playerZ) + 46;
    this.playerVy = -5;
    this.playerYaw = Math.atan2(-this.playerX, -this.playerZ);
    this.bodyYaw = this.playerYaw;
    this.autoSprint = false;
    this.playerPitch = -0.15;
    this.playerOnGround = false;
    this.chuteOpen = true;
    this.dropSpeed = 9.5;

    const maxHp = 200 + (this.activeHero.maxHpBonus ?? 0);
    this.playerHp = maxHp;
    this.playerMaxHp = maxHp;
    this.playerEp = 25;
    this.vestLv = 1;
    this.vestHp = 60;
    this.helmetLv = 0;
    this.helmetHp = 0;
    this.glooWalls = 1 + (this.activeHero.extraGloo ?? 0);
    this.medkits = 1;
    this.kills = 0;
    this.headshots = 0;
    this.damageDealt = 0;
    this.streakCount = 0;
    this.streakTimer = 0;
    this.slots = [
      { id: 'm4a1', ammo: WEAPONS.m4a1.magSize, reserve: 96 },
      null,
      { id: 'deagle', ammo: WEAPONS.deagle.magSize, reserve: 28 },
    ];
    this.activeSlot = 0;
    this.playerRig.setWeapon('m4a1');
    this.playerRig.setArmor(this.vestLv, this.helmetLv);
    this.reloading = false;
    this.healing = false;
    this.ads = false;
    this.crouching = false;
    this.fireHeld = false;
    this.uiFireHeld = false;
    this.recoilAccum = 0;
    this.matchTime = 0;
    this.matchStats = null;
    this.killFeed = [];
    this.damagePopups = [];
    this.killBanner = null;
    this.damageDirAngle = null;
    this.hitMarker = 'none';
    this.airdropSpawned = false;
    this.airdropAlertTimer = 0;

    // Reset Safe Zone
    this.zonePhase = 0;
    this.zoneShrinking = false;
    this.zoneTimer = ZONE_PHASES[0].wait;
    this.zoneCenterX = 0;
    this.zoneCenterZ = 0;
    this.zoneRadius = ISLAND_RADIUS;
    this.startZoneCenterX = 0;
    this.startZoneCenterZ = 0;
    this.startZoneRadius = ISLAND_RADIUS;
    const nextAng = Math.random() * Math.PI * 2;
    const nextDist = 14 + Math.random() * 18;
    this.nextZoneCenterX = Math.cos(nextAng) * nextDist;
    this.nextZoneCenterZ = Math.sin(nextAng) * nextDist;
    this.nextZoneRadius = ZONE_PHASES[0].radius;
    this.world.zoneMesh.visible = true;
    this.updateZoneVisual();

    // Transport plane flying overhead
    this.world.planeGroup.visible = true;
    this.world.planeGroup.position.set(this.playerX, this.playerY + 18, this.playerZ - 15);
    this.world.planeGroup.rotation.y = Math.PI * 0.25;

    // Spawn 19 AI Bots spread around the island landmarks & hills
    this.spawnBots(TOTAL_PLAYERS - 1);
    this.aliveCount = TOTAL_PLAYERS;

    this.phase = 'dropping';
    this.emitHud(true);
  }

  public returnToLobby() {
    this.clearBotsAndFx();
    this.exitPointerLock();
    this.setupLobbyShowcase();
    this.emitHud(true);
  }

  public setSkin(skin: CharacterSkin) {
    this.currentSkin = skin;
    this.playerRig.setSkin(skin);
  }

  public applyLoadout(loadout: PlayerLoadout) {
    const hero = HERO_CHARACTERS.find((h) => h.id === loadout.characterId) || HERO_CHARACTERS[0];
    const outfit = OUTFITS.find((o) => o.id === loadout.outfitId) || OUTFITS[0];
    const gunSkin = GUN_SKINS.find((g) => g.id === loadout.gunSkinId) || GUN_SKINS[0];
    this.activeHero = hero;
    this.currentSkin = resolveCharacterSkin(loadout);
    this.playerRig.setSkin(this.currentSkin);
    this.playerRig.setFaceAppearance(hero.id as FaceVariant, hero.skinTone, hero.hairColor);
    this.playerRig.setBackpackColor(outfit.backpack);
    this.playerRig.setHeadgear(loadout.headgearId);
    this.playerRig.setGunSkin(gunSkin);
  }

  public setShowcaseMode(enabled: boolean) {
    this.showcaseMode = enabled;
    if (enabled) {
      this.showcaseYaw = 0.25;
    }
  }

  public spinShowcase(deltaX: number) {
    this.showcaseYaw += deltaX * 0.012;
  }

  public setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
  }

  public setMuted(m: boolean) {
    this.audio.setMuted(m);
  }

  public setSensitivity(s: number) {
    this.sensitivity = THREE.MathUtils.clamp(s, 0.35, 2.2);
  }

  private clearBotsAndFx() {
    for (const b of this.bots) {
      this.scene.remove(b.rig.root);
      this.scene.remove(b.hpBarGroup);
    }
    this.bots = [];

    for (const g of this.glooEntities) {
      this.scene.remove(g.mesh);
      this.world.removeCollider(g.collider);
    }
    this.glooEntities = [];

    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];

    if (this.airdrop) {
      this.scene.remove(this.airdrop.group);
      this.airdrop = null;
    }
  }

  private spawnBots(count: number) {
    const shuffled = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 26 + Math.random() * 64;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = groundHeightAt(x, z);
      const id = `bot_${i}`;
      const skin = CHARACTER_SKINS[i % CHARACTER_SKINS.length];
      // Distinct bot color variation
      const customSkin: CharacterSkin = {
        ...skin,
        jacket: [0x2c3e50, 0x4a2c2a, 0x2f4839, 0x3b3054, 0x4b4a36][i % 5],
        accent: [0xe63946, 0xf59e0b, 0x38bdf8, 0x10b981, 0xf97316][i % 5],
      };
      const rig = createCharacterRig(customSkin, this.textures.contactShadow, id);
      const botFaces: FaceVariant[] = ['bot_beard', 'bot_mask', 'bot_scar', 'bot_aviator'];
      const botSkins = [0xc98c63, 0xb57b52, 0xdba47c, 0xa86f49];
      const botHairs = [0x1a1512, 0x2b1b14, 0x111114, 0x3a2a1e];
      rig.setFaceAppearance(
        botFaces[i % botFaces.length],
        botSkins[i % botSkins.length],
        botHairs[i % botHairs.length]
      );
      const weaponId = LOOT_WEAPONS[Math.floor(Math.random() * 4)]; // AK, M4, MP40, M1014
      rig.setWeapon(weaponId);
      const vestLv = Math.random() > 0.55 ? 1 : Math.random() > 0.85 ? 2 : 0;
      const helmetLv = Math.random() > 0.65 ? 1 : 0;
      rig.setArmor(vestLv, helmetLv);
      rig.root.position.set(x, y, z);
      this.scene.add(rig.root);

      // Tiny overhead floating HP bar (shown briefly after damage)
      const hpBarGroup = new THREE.Group();
      const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide })
      );
      const fillGeo = new THREE.PlaneGeometry(1.02, 0.085);
      fillGeo.translate(0.51, 0, 0);
      const hpBarFill = new THREE.Mesh(
        fillGeo,
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      hpBarFill.position.set(-0.51, 0, 0.01);
      hpBarGroup.add(bg, hpBarFill);
      hpBarGroup.visible = false;
      this.scene.add(hpBarGroup);

      this.bots.push({
        id,
        name: shuffled[i % shuffled.length],
        rig,
        x,
        y,
        z,
        vy: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: this.difficulty === 'easy' ? 140 : this.difficulty === 'hard' ? 200 : 170,
        maxHp: this.difficulty === 'easy' ? 140 : this.difficulty === 'hard' ? 200 : 170,
        vestLv,
        vestHp: vestLv * 55,
        helmetLv,
        helmetHp: helmetLv * 45,
        glooWalls: this.difficulty === 'easy' ? 0 : this.difficulty === 'normal' ? 1 : 2,
        weaponId,
        alive: true,
        fireCooldown: 0.4 + Math.random() * 0.6,
        fireKick: 0,
        flashTimer: 0,
        lastFireTime: -10,
        aiTimer: Math.random() * 2,
        moveDirX: 0,
        moveDirZ: 0,
        strafeSign: Math.random() > 0.5 ? 1 : -1,
        targetId: null,
        crouching: false,
        hpBarGroup,
        hpBarFill,
        hpBarTimer: 0,
        glooCooldown: 0,
      });
    }
  }

  // ---- PUBLIC UI CONTROL HOOKS ----
  public setMoveInput(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addLookDelta(dx: number, dy: number) {
    const mult = 0.0056 * this.sensitivity * (this.ads ? 0.55 : 1);
    this.playerYaw -= dx * mult;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * mult, -1.15, 1.05);
  }

  public setFireHeld(held: boolean) {
    this.audio.unlock();
    this.uiFireHeld = held;
    if (held && this.phase === 'playing') {
      this.tryPlayerShoot();
    }
  }

  public triggerJump() {
    this.audio.unlock();
    if (this.phase === 'dropping') {
      // Fast dive toggle
      this.dropSpeed = this.dropSpeed > 14 ? 9.5 : 22;
      return;
    }
    if (this.phase === 'playing' && this.playerOnGround) {
      this.playerVy = 8.4;
      this.playerOnGround = false;
      this.crouching = false;
    }
  }

  public toggleCrouch() {
    if (this.phase === 'playing') {
      this.crouching = !this.crouching;
      if (this.crouching) this.autoSprint = false;
    }
  }

  public toggleAutoSprint() {
    if (this.phase === 'playing') {
      this.autoSprint = !this.autoSprint;
      if (this.autoSprint) this.crouching = false;
    }
  }

  public toggleAds() {
    if (this.phase === 'playing') {
      this.ads = !this.ads;
    }
  }

  public setAds(on: boolean) {
    if (this.phase === 'playing') {
      this.ads = on;
    }
  }

  public triggerReload() {
    if (this.phase !== 'playing' || this.reloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const def = WEAPONS[slot.id];
    if (slot.ammo >= def.magSize || slot.reserve <= 0) return;
    this.reloading = true;
    this.healing = false;
    this.reloadTimer = def.reloadTime;
    this.audio.playReload();
  }

  public selectSlot(idx: number) {
    if (idx < 0 || idx > 2) return;
    const slot = this.slots[idx];
    if (!slot || idx === this.activeSlot) return;
    this.activeSlot = idx;
    this.reloading = false;
    this.ads = false;
    this.playerRig.setWeapon(slot.id);
    this.audio.playReload();
  }

  public deployGlooWall() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.glooWalls <= 0) return;
    this.glooWalls--;
    this.spawnGlooWall(this.playerX, this.playerY, this.playerZ, this.playerYaw);
    this.audio.playGlooWall();
  }

  public useMedkit() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.medkits <= 0 || this.healing || this.playerHp >= this.playerMaxHp) return;
    this.healing = true;
    this.reloading = false;
    const speedFactor = 1 - (this.activeHero.healSpeedBonus ?? 0);
    this.healTimer = Math.max(0.9, 2.0 * speedFactor);
    this.audio.playHeal();
  }

  public triggerLoot() {
    if (this.phase !== 'playing') return;
    if (this.nearbyLoot && !this.nearbyLoot.picked) {
      this.collectLoot(this.nearbyLoot, true);
      return;
    }
    // Check airdrop pickup
    if (this.airdrop && this.airdrop.landed && !this.airdrop.looted) {
      if (Math.hypot(this.playerX - this.airdrop.x, this.playerZ - this.airdrop.z) < 4.5) {
        this.airdrop.looted = true;
        this.airdrop.smoke.visible = false;
        this.vestLv = 3;
        this.vestHp = 180;
        this.helmetLv = 3;
        this.helmetHp = 140;
        this.glooWalls = Math.min(8, this.glooWalls + 3);
        this.medkits = Math.min(6, this.medkits + 2);
        this.playerRig.setArmor(this.vestLv, this.helmetLv);
        // Grant AWM in slot 1 or 2!
        const awmSlot: WeaponSlotState = { id: 'awm', ammo: WEAPONS.awm.magSize, reserve: 15 };
        if (!this.slots[1]) this.slots[1] = awmSlot;
        else this.slots[this.activeSlot === 2 ? 0 : this.activeSlot] = awmSlot;
        this.playerRig.setWeapon(this.slots[this.activeSlot]!.id);
        this.audio.playPickup();
        this.showKillBanner('AIRDROP LOOTED!', 'AWM + Lv.3 Armor + Gloo Walls');
      }
    }
  }

  public requestPointerLock() {
    if (this.phase !== 'playing' && this.phase !== 'dropping') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Sandboxed iframes may block pointer lock; drag-to-look stays active seamlessly
    }
  }

  private exitPointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && ['Space', 'KeyR', 'KeyG', 'KeyE', 'KeyH', 'KeyF', 'KeyC', 'Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        return;
      }
      this.keys.add(e.code);
      if (this.phase === 'playing' || this.phase === 'dropping') {
        if (e.code === 'Space') {
          e.preventDefault();
          this.triggerJump();
        } else if (e.code === 'KeyC') {
          this.toggleCrouch();
        } else if (e.code === 'KeyR') {
          this.triggerReload();
        } else if (e.code === 'KeyG' || e.code === 'KeyE') {
          this.deployGlooWall();
        } else if (e.code === 'KeyH' || e.code === 'Digit4') {
          this.useMedkit();
        } else if (e.code === 'KeyF') {
          this.triggerLoot();
        } else if (e.code === 'Digit1') {
          this.selectSlot(0);
        } else if (e.code === 'Digit2') {
          this.selectSlot(1);
        } else if (e.code === 'Digit3') {
          this.selectSlot(2);
        } else if (e.code === 'KeyQ') {
          this.toggleAds();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === dom;
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);

    // Full-screen multi-touch & mouse pointer camera rotation (works smoothly on mobile, desktop & iframes!)
    let activeLookPointerId: number | null = null;
    let lastLookX = 0;
    let lastLookY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== dom) return;
      this.audio.unlock();

      if (this.phase === 'lobby') {
        activeLookPointerId = e.pointerId;
        lastLookX = e.clientX;
        lastLookY = e.clientY;
        dom.setPointerCapture?.(e.pointerId);
        return;
      }

      if (this.phase !== 'playing' && this.phase !== 'dropping') return;

      if (e.pointerType === 'mouse' && e.button === 2) {
        this.ads = true;
        return;
      }

      if (e.pointerType === 'mouse' && e.button === 0 && this.pointerLocked) {
        this.fireHeld = true;
        this.tryPlayerShoot();
        return;
      }

      // Engage smooth 360° camera drag with any finger / mouse button anywhere on screen
      if (activeLookPointerId === null) {
        activeLookPointerId = e.pointerId;
        lastLookX = e.clientX;
        lastLookY = e.clientY;
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        try {
          dom.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture unsupported
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.pointerLocked && e.pointerType === 'mouse') {
        this.addLookDelta(e.movementX, e.movementY);
        return;
      }
      if (activeLookPointerId !== e.pointerId) return;

      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;

      if (this.phase === 'lobby') {
        if (this.showcaseMode) {
          this.spinShowcase(dx);
        } else {
          this.lobbyAngle -= dx * 0.009;
        }
        return;
      }

      if (this.phase === 'playing' || this.phase === 'dropping') {
        this.addLookDelta(dx, dy);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 2) this.ads = false;
      if (e.pointerType === 'mouse' && e.button === 0) this.fireHeld = false;
      if (activeLookPointerId === e.pointerId) {
        activeLookPointerId = null;
        this.draggingLook = false;
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (e.target !== dom) return;
      if (this.phase === 'playing' || this.phase === 'dropping') {
        this.requestPointerLock();
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('dblclick', onDoubleClick);

    const onContext = (e: MouseEvent) => e.preventDefault();
    dom.addEventListener('contextmenu', onContext);

    this.cleanupFns.push(
      () => window.removeEventListener('resize', onResize),
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
      () => document.removeEventListener('pointerlockchange', onPointerLockChange),
      () => dom.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('pointerup', onPointerUp),
      () => window.removeEventListener('pointercancel', onPointerUp),
      () => dom.removeEventListener('dblclick', onDoubleClick),
      () => dom.removeEventListener('contextmenu', onContext)
    );
  }

  // ---- GAME LOOP ----
  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      this.elapsed += dt;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.clock.start();
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    // Gentle ocean texture drift
    this.textures.water.offset.x += dt * 0.015;
    this.textures.water.offset.y += dt * 0.008;

    // Spin loot items gently
    for (const item of this.world.lootItems) {
      if (!item.picked) {
        item.mesh.rotation.y += dt * 1.4;
      }
    }

    if (this.phase === 'lobby') {
      this.lobbyStage.update(this.elapsed);
      if (this.showcaseMode) {
        this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, this.showcaseYaw, 10, dt);
        this.camera.position.lerp(_camGoal.set(0.28, 1.54, 2.95), 1 - Math.exp(-8 * dt));
        this.camera.lookAt(0.22, 1.24, 0);
      } else {
        this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, 0.12, 8, dt);
        const cx = Math.sin(this.lobbyAngle) * 4.4;
        const cz = Math.cos(this.lobbyAngle) * 4.4;
        this.camera.position.set(cx, 1.78, cz);
        this.camera.lookAt(0.25, 1.16, 0);
      }
      this.playerRig.animate(dt, {
        speed: 0,
        sprinting: false,
        crouching: false,
        airborne: false,
        chuteOpen: false,
        reloading: false,
        aimPitch: 0.05,
        fireKick: 0,
        phaseTime: this.elapsed,
      });
      this.sunLight.position.set(12, 22, 16);
      this.sunLight.target.position.set(0, 0, 0);
      return;
    }

    if (this.phase === 'dropping' || this.phase === 'playing') {
      this.matchTime += dt;
      this.updateZone(dt);
      this.updateAirdrop(dt);
      this.updatePlayer(dt);
      this.updateBots(dt);
    }

    this.updateFX(dt);
    this.updateCamera(dt);

    // Follow player with tight sun shadow frustum
    this.sunLight.position.set(this.playerX + 42, 76, this.playerZ + 35);
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);

    // Decay transient UI timers
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer -= dt;
      if (this.damageFlashTimer <= 0) this.damageDirAngle = null;
    }
    if (this.killBannerTimer > 0) {
      this.killBannerTimer -= dt;
      if (this.killBannerTimer <= 0) this.killBanner = null;
    }
    if (this.streakTimer > 0) {
      this.streakTimer -= dt;
      if (this.streakTimer <= 0) this.streakCount = 0;
    }
    if (this.airdropAlertTimer > 0) this.airdropAlertTimer -= dt;

    // Prune expired popups & feed entries
    const now = performance.now();
    if (this.damagePopups.length > 0) {
      this.damagePopups = this.damagePopups.filter((p) => now - p.createdAt < 780);
    }
    if (this.killFeed.length > 0) {
      this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 6500);
    }

    // Throttled HUD updates (~22 Hz keeps React crisp and WebGL buttery smooth)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.045) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }
  }

  private updatePlayer(dt: number) {
    // Move input vector
    let ix = this.touchMoveX;
    let iz = -this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    // Forward & Right basis from camera yaw
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);

    const worldMoveX = fwdX * iz + rightX * ix;
    const worldMoveZ = fwdZ * iz + rightZ * ix;

    if (this.phase === 'dropping') {
      // Plane flies overhead smoothly
      this.world.planeGroup.position.x += dt * 22;
      this.world.planeGroup.position.z += dt * 16;

      // Steerable parachute glide!
      const glideSpeed = 14.5;
      this.playerX += worldMoveX * glideSpeed * dt;
      this.playerZ += worldMoveZ * glideSpeed * dt;
      const dive = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 22 : this.dropSpeed;
      this.playerY -= dive * dt;

      const maxR = ISLAND_RADIUS - 14;
      const curR = Math.hypot(this.playerX, this.playerZ);
      if (curR > maxR) {
        this.playerX = (this.playerX / curR) * maxR;
        this.playerZ = (this.playerZ / curR) * maxR;
      }

      const ground = groundHeightAt(this.playerX, this.playerZ);
      if (this.playerY <= ground) {
        this.playerY = ground;
        this.chuteOpen = false;
        this.playerOnGround = true;
        this.phase = 'playing';
        this.world.planeGroup.visible = false;
        this.emitHud(true);
      }

      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.animate(dt, {
        speed: len * glideSpeed,
        sprinting: false,
        crouching: false,
        airborne: true,
        chuteOpen: this.chuteOpen,
        reloading: false,
        aimPitch: this.playerPitch,
        fireKick: 0,
        phaseTime: this.elapsed,
      });
      return;
    }

    // Active ground combat movement — allow sprinting in ALL directions (360°)!
    const wantRun =
      len > 0.12 &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || len > 0.72 || this.autoSprint);

    this.sprinting =
      wantRun &&
      !this.ads &&
      !this.crouching &&
      !this.healing;

    const speedMult = 1 + (this.activeHero.speedBonus ?? 0);
    const baseSpeed = (this.healing ? 3.2 : this.crouching ? 4.6 : this.ads ? 5.6 : this.sprinting ? 9.8 : 7.6) * speedMult;
    const speed = len * baseSpeed;

    const nextX = this.playerX + worldMoveX * baseSpeed * dt;
    const nextZ = this.playerZ + worldMoveZ * baseSpeed * dt;
    const resolved = this.resolveActorCollision(nextX, this.playerY, nextZ, 0.45);
    this.playerX = resolved.x;
    this.playerZ = resolved.z;

    // Gravity & ground snap
    const gH = groundHeightAt(this.playerX, this.playerZ);
    if (!this.playerOnGround) {
      this.playerVy -= 22 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= gH) {
        this.playerY = gH;
        this.playerVy = 0;
        this.playerOnGround = true;
      }
    } else {
      this.playerY = gH;
    }

    // Footstep sound cadence
    if (this.playerOnGround && speed > 1.2) {
      this.stepTimer += dt * (this.sprinting ? 1.55 : 1.0);
      if (this.stepTimer >= 0.34) {
        this.stepTimer = 0;
        this.audio.playStep();
      }
    }

    // Weapon cooldown & recoil recovery
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    this.fireKick = THREE.MathUtils.damp(this.fireKick, 0, 18, dt);
    this.recoilAccum = THREE.MathUtils.damp(this.recoilAccum, 0, 11, dt);
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.playerRig.muzzleFlash.visible = this.flashTimer > 0;
    }

    // Reloading progress
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const slot = this.slots[this.activeSlot];
        if (slot) {
          const def = WEAPONS[slot.id];
          const need = def.magSize - slot.ammo;
          const take = Math.min(need, slot.reserve);
          slot.ammo += take;
          slot.reserve -= take;
        }
        this.reloading = false;
      }
    }

    // Healing progress
    if (this.healing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 75);
        this.medkits = Math.max(0, this.medkits - 1);
        this.healing = false;
        this.audio.playPickup();
      }
    }

    // EP passive regen (authentic Free Fire Mushroom mechanic!)
    if (this.playerEp > 0 && this.playerHp < this.playerMaxHp) {
      this.epTickTimer += dt;
      if (this.epTickTimer >= 0.5) {
        this.epTickTimer = 0;
        const healAmt = Math.min(2, this.playerEp, this.playerMaxHp - this.playerHp);
        this.playerEp -= healAmt;
        this.playerHp += healAmt;
      }
    }

    // Continuous auto-fire
    const activeW = this.slots[this.activeSlot];
    if ((this.fireHeld || this.uiFireHeld) && activeW && WEAPONS[activeW.id].auto) {
      this.tryPlayerShoot();
    }

    // Auto-loot essentials & detect nearby prompt
    this.checkPlayerLoot();

    // Authentic Free Fire character rotation: face movement direction when freely running in any direction,
    // snap smoothly to camera aim direction when ADS / firing!
    const isCombatAiming =
      this.ads || this.fireHeld || this.uiFireHeld || this.elapsed - this.lastPlayerFireTime < 0.65;
    let targetBodyYaw = this.playerYaw;
    if (!isCombatAiming && len > 0.12) {
      targetBodyYaw = Math.atan2(worldMoveX, worldMoveZ);
    }
    this.bodyYaw = this.dampAngle(this.bodyYaw, targetBodyYaw, isCombatAiming ? 20 : 12, dt);

    // Update character rig transform & animation
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.bodyYaw;
    this.playerRig.animate(dt, {
      speed,
      sprinting: this.sprinting,
      crouching: this.crouching,
      airborne: !this.playerOnGround,
      chuteOpen: false,
      reloading: this.reloading,
      aimPitch: isCombatAiming ? this.playerPitch : 0,
      fireKick: this.fireKick,
      phaseTime: this.elapsed,
    });
  }

  private checkPlayerLoot() {
    let bestPrompt: LootPrompt | null = null;
    this.nearbyLoot = null;
    let bestDist = 4.2;

    for (const item of this.world.lootItems) {
      if (item.picked) continue;
      const d = Math.hypot(this.playerX - item.x, this.playerZ - item.z);
      if (d < 2.75) {
        // Auto-pickup essentials just like Free Fire!
        if (
          item.kind === 'medkit' ||
          item.kind === 'gloo' ||
          item.kind === 'ep' ||
          item.kind === 'ammo' ||
          (item.kind === 'vest' && (item.level || 1) > this.vestLv) ||
          (item.kind === 'helmet' && (item.level || 1) > this.helmetLv) ||
          (item.kind === 'weapon' && !this.slots[1])
        ) {
          this.collectLoot(item, true);
          continue;
        }
      }
      if (d < bestDist) {
        bestDist = d;
        this.nearbyLoot = item;
        if (item.kind === 'weapon' && item.weaponId) {
          bestPrompt = {
            id: item.id,
            label: WEAPONS[item.weaponId].name,
            sublabel: 'কুড়াতে ট্যাপ/F চাপুন',
            kind: 'weapon',
          };
        } else if (item.kind === 'medkit') {
          bestPrompt = { id: item.id, label: 'Medkit', sublabel: 'নিতে F চাপুন', kind: 'medkit' };
        } else if (item.kind === 'gloo') {
          bestPrompt = { id: item.id, label: 'Gloo Wall', sublabel: 'নিতে F চাপুন', kind: 'gloo' };
        } else if (item.kind === 'vest') {
          bestPrompt = { id: item.id, label: `Vest Lv.${item.level}`, sublabel: 'নিতে F চাপুন', kind: 'vest' };
        } else if (item.kind === 'helmet') {
          bestPrompt = { id: item.id, label: `Helmet Lv.${item.level}`, sublabel: 'নিতে F চাপুন', kind: 'helmet' };
        }
      }
    }

    // Airdrop check
    if (this.airdrop && this.airdrop.landed && !this.airdrop.looted) {
      const ad = Math.hypot(this.playerX - this.airdrop.x, this.playerZ - this.airdrop.z);
      if (ad < 4.5) {
        bestPrompt = {
          id: 'airdrop',
          label: 'AIRDROP BOX',
          sublabel: 'AWM + Lv.3 Armor (F)',
          kind: 'box',
        };
      }
    }

    this.lootPrompt = bestPrompt;
  }

  private collectLoot(item: LootItem, isPlayer: boolean) {
    item.picked = true;
    item.mesh.visible = false;
    if (!isPlayer) return;

    if (item.kind === 'medkit') {
      this.medkits = Math.min(8, this.medkits + (item.amount || 1));
    } else if (item.kind === 'gloo') {
      this.glooWalls = Math.min(8, this.glooWalls + (item.amount || 2));
    } else if (item.kind === 'ep') {
      this.playerEp = Math.min(this.playerMaxEp, this.playerEp + (item.amount || 50));
    } else if (item.kind === 'vest') {
      const lv = item.level || 1;
      this.vestLv = Math.max(this.vestLv, lv);
      this.vestHp = this.vestLv * 60;
      this.playerRig.setArmor(this.vestLv, this.helmetLv);
    } else if (item.kind === 'helmet') {
      const lv = item.level || 1;
      this.helmetLv = Math.max(this.helmetLv, lv);
      this.helmetHp = this.helmetLv * 50;
      this.playerRig.setArmor(this.vestLv, this.helmetLv);
    } else if (item.kind === 'weapon' && item.weaponId) {
      const wDef = WEAPONS[item.weaponId];
      // Give ammo if already carrying same weapon
      const existing = this.slots.find((s) => s && s.id === item.weaponId);
      if (existing) {
        existing.reserve = Math.min(wDef.reserveMax, existing.reserve + wDef.magSize * 2);
      } else if (!this.slots[1]) {
        this.slots[1] = { id: item.weaponId, ammo: wDef.magSize, reserve: wDef.magSize * 3 };
      } else {
        const targetIdx = this.activeSlot === 2 ? 0 : this.activeSlot;
        this.slots[targetIdx] = { id: item.weaponId, ammo: wDef.magSize, reserve: wDef.magSize * 3 };
        if (targetIdx === this.activeSlot) {
          this.playerRig.setWeapon(item.weaponId);
          this.reloading = false;
        }
      }
    }
    this.audio.playPickup();
  }

  private tryPlayerShoot() {
    if (this.phase !== 'playing' || this.reloading || this.fireCooldown > 0) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const def = WEAPONS[slot.id];

    if (slot.ammo <= 0) {
      this.triggerReload();
      return;
    }

    this.healing = false;
    slot.ammo--;
    this.fireCooldown = 1 / def.fireRate;
    this.fireKick = Math.min(0.28, def.recoil * 5.2);
    this.recoilAccum = Math.min(0.11, this.recoilAccum + def.recoil);
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + def.recoil * 0.42, -1.05, 0.92);
    this.camShake = Math.min(0.12, this.camShake + (def.id === 'awm' || def.id === 'm1014' ? 0.08 : 0.025));
    this.flashTimer = 0.06;
    this.playerRig.muzzleFlash.visible = true;
    this.lastPlayerFireTime = this.elapsed;

    this.audio.playGunshot(slot.id, 1);

    // Get muzzle world position for crisp tracer origin
    this.playerRig.root.updateMatrixWorld(true);
    this.playerRig.muzzlePos.getWorldPosition(_vec3A);

    // Gather shootable enemy proxies + solid world meshes
    const hitList: THREE.Object3D[] = [...this.world.solidMeshes];
    for (const b of this.bots) {
      if (b.alive) hitList.push(...b.rig.hitTargets);
    }
    for (const g of this.glooEntities) {
      hitList.push(g.mesh);
    }

    // Cast from center crosshair ray (exact Free Fire over-the-shoulder aiming!)
    for (let p = 0; p < def.pellets; p++) {
      const spread = (this.ads ? def.adsSpread : def.spread) * (this.sprinting ? 1.45 : 1);
      const sx = (Math.random() - 0.5) * spread * 2;
      const sy = (Math.random() - 0.5) * spread * 2;
      this.raycaster.setFromCamera({ x: sx, y: sy } as THREE.Vector2, this.camera);
      this.raycaster.far = def.range;

      const hits = this.raycaster.intersectObjects(hitList, false);
      let endPt = _vec3B.copy(this.raycaster.ray.origin).addScaledVector(this.raycaster.ray.direction, def.range);

      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point;
        const ud = hit.object.userData;

        if (ud.entityId && ud.entityId.startsWith('bot_')) {
          const bot = this.bots.find((b) => b.id === ud.entityId && b.alive);
          if (bot) {
            const isHead = ud.hitZone === 'head';
            this.damageBot(bot, def.damage, isHead, def.name, 'player', hit.point);
          }
        } else if (ud.glooId) {
          this.damageGloo(ud.glooId, def.damage * 1.15);
          this.spawnImpactParticles(hit.point, 0x38bdf8, 4);
        } else if (ud.barrelId) {
          this.damageBarrel(ud.barrelId, def.damage, 'player');
          this.spawnImpactParticles(hit.point, 0xfbbf24, 5);
        } else {
          this.spawnImpactParticles(hit.point, 0xfef08a, 3);
        }
      }

      this.spawnTracer(_vec3A, endPt, def.id === 'awm' ? 0xfef08a : 0xffd166);
    }

    if (slot.ammo === 0 && slot.reserve > 0) {
      this.triggerReload();
    }
  }

  private damageBot(
    bot: BotEntity,
    baseDmg: number,
    isHead: boolean,
    weaponName: string,
    attackerId: string,
    hitPoint?: THREE.Vector3
  ) {
    if (!bot.alive) return;
    const isPlayerAtk = attackerId === 'player';

    let dmg = baseDmg;
    if (isHead) {
      dmg *= 2.1;
      if (bot.helmetLv > 0 && bot.helmetHp > 0) {
        const red = bot.helmetLv === 1 ? 0.22 : bot.helmetLv === 2 ? 0.36 : 0.48;
        dmg *= 1 - red;
        bot.helmetHp = Math.max(0, bot.helmetHp - dmg * 0.4);
      }
    } else if (bot.vestLv > 0 && bot.vestHp > 0) {
      const red = bot.vestLv === 1 ? 0.22 : bot.vestLv === 2 ? 0.36 : 0.48;
      dmg *= 1 - red;
      bot.vestHp = Math.max(0, bot.vestHp - dmg * 0.4);
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    bot.hp -= finalDmg;
    bot.hpBarTimer = 3.2;
    bot.hpBarGroup.visible = true;
    bot.hpBarFill.scale.x = Math.max(0.01, bot.hp / bot.maxHp);

    // Defensive Gloo Wall reaction for bots on Normal/Hard!
    if (bot.hp > 0 && bot.hp < 95 && bot.glooWalls > 0 && bot.glooCooldown <= 0) {
      bot.glooWalls--;
      bot.glooCooldown = 7;
      this.spawnGlooWall(bot.x, bot.y, bot.z, bot.yaw);
    }

    // Visual impact burst
    if (hitPoint) {
      this.spawnImpactParticles(hitPoint, isHead ? 0xef4444 : 0xffaa33, isHead ? 7 : 4);
    }

    if (isPlayerAtk) {
      this.damageDealt += finalDmg;
      this.audio.playHit(isHead);
      this.hitMarker = bot.hp <= 0 ? 'kill' : isHead ? 'head' : 'body';
      this.hitMarkerTimer = 0.24;
      this.hitMarkerId++;

      // Project floating damage number to screen
      const targetPos = _vec3C.set(bot.x, bot.y + (isHead ? 2.15 : 1.5), bot.z);
      targetPos.project(this.camera);
      if (targetPos.z < 1) {
        const sx = (targetPos.x * 0.5 + 0.5) * 100;
        const sy = (-targetPos.y * 0.5 + 0.5) * 100;
        this.damagePopups.push({
          id: this.popupIdSeq++,
          x: sx + (Math.random() - 0.5) * 2.4,
          y: sy + (Math.random() - 0.5) * 2.0,
          amount: finalDmg,
          headshot: isHead,
          createdAt: performance.now(),
        });
      }
    }

    if (bot.hp <= 0) {
      this.eliminateBot(bot, attackerId, weaponName, isHead);
    }
  }

  private eliminateBot(bot: BotEntity, killerId: string, weaponName: string, isHead: boolean) {
    bot.alive = false;
    bot.rig.root.visible = false;
    bot.hpBarGroup.visible = false;
    this.aliveCount = Math.max(1, this.aliveCount - 1);

    // Drop glowing loot box (medkit / gloo / weapon)
    const lx = bot.x;
    const lz = bot.z;
    const dropKind = Math.random() > 0.5 ? 'gloo' : 'medkit';
    const drop: Omit<LootItem, 'mesh' | 'picked'> = {
      id: `drop_${bot.id}`,
      kind: dropKind,
      amount: dropKind === 'gloo' ? 2 : 1,
      x: lx,
      y: groundHeightAt(lx, lz),
      z: lz,
    };
    const mesh = this.world.createLootMesh(drop);
    this.world.group.add(mesh);
    this.world.lootItems.push({ ...drop, mesh, picked: false });

    const killerBot = killerId.startsWith('bot_') ? this.bots.find((b) => b.id === killerId) : null;
    const killerName = killerId === 'player' ? 'তুমি (YOU)' : killerId === 'zone' ? 'Safe Zone' : killerBot?.name || 'Enemy';

    this.killFeed.unshift({
      id: this.feedIdSeq++,
      killer: killerName,
      victim: bot.name,
      weapon: weaponName,
      headshot: isHead,
      isPlayerKiller: killerId === 'player',
      isPlayerVictim: false,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 4) this.killFeed.pop();

    if (killerId === 'player') {
      this.kills++;
      if (isHead) this.headshots++;
      this.streakCount++;
      this.streakTimer = 9;
      this.audio.playKill();

      let title = isHead ? 'HEADSHOT KILL!' : 'ELIMINATED!';
      if (this.streakCount === 2) title = 'DOUBLE KILL!';
      else if (this.streakCount === 3) title = 'TRIPLE KILL!';
      else if (this.streakCount >= 4) title = 'UNSTOPPABLE!';
      else if (this.kills === 1) title = 'FIRST BLOOD!';
      this.showKillBanner(title, bot.name);
    }

    // Check Booyah Victory!
    if (this.phase === 'playing' && this.bots.every((b) => !b.alive)) {
      this.finishMatch(true);
    }
  }

  private damagePlayer(baseDmg: number, attackerX?: number, attackerZ?: number, weaponName = 'Rifle', killerName = 'Enemy') {
    if (this.phase !== 'playing') return;
    let dmg = baseDmg;
    if (this.vestLv > 0 && this.vestHp > 0) {
      const red = this.vestLv === 1 ? 0.25 : this.vestLv === 2 ? 0.38 : 0.52;
      dmg *= 1 - red;
      this.vestHp = Math.max(0, this.vestHp - dmg * 0.35);
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    this.playerHp = Math.max(0, this.playerHp - finalDmg);
    this.camShake = Math.min(0.14, this.camShake + 0.055);
    this.damageFlashTimer = 0.45;
    this.damageFlashId++;

    if (attackerX !== undefined && attackerZ !== undefined) {
      const worldAng = Math.atan2(attackerX - this.playerX, attackerZ - this.playerZ);
      this.damageDirAngle = worldAng - this.playerYaw;
    }

    if (this.playerHp <= 0) {
      this.killFeed.unshift({
        id: this.feedIdSeq++,
        killer: killerName,
        victim: 'তুমি (YOU)',
        weapon: weaponName,
        headshot: false,
        isPlayerKiller: false,
        isPlayerVictim: true,
        timestamp: performance.now(),
      });
      this.finishMatch(false);
    }
  }

  private finishMatch(won: boolean) {
    this.phase = won ? 'victory' : 'defeat';
    this.fireHeld = false;
    this.uiFireHeld = false;
    this.exitPointerLock();

    const rank = won ? 1 : this.aliveCount;
    const stats: MatchStats = {
      rank,
      totalPlayers: TOTAL_PLAYERS,
      kills: this.kills,
      headshots: this.headshots,
      damage: this.damageDealt,
      survivalTime: Math.round(this.matchTime),
      isNewKillRecord: false,
    };
    stats.isNewKillRecord = this.onRecordMatch(stats);
    this.matchStats = stats;

    if (won) this.audio.playBooyah();
    this.emitHud(true);
  }

  // ---- GLOO WALL DEPLOYMENT ----
  private spawnGlooWall(x: number, y: number, z: number, yaw: number) {
    const dist = 3.2;
    const gx = x + Math.sin(yaw) * dist;
    const gz = z + Math.cos(yaw) * dist;
    const gy = Math.max(y, groundHeightAt(gx, gz));

    const w = 4.6;
    const h = 2.6;
    const geo = new THREE.BoxGeometry(w, h, 0.34);
    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.gloo,
      color: 0x7dd3fc,
      roughness: 0.18,
      metalness: 0.25,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(gx, gy + h / 2 - 0.1, gz);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const id = `gloo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    mesh.userData = { glooId: id };
    this.scene.add(mesh);

    const effW = Math.abs(Math.cos(yaw)) > 0.7 ? w : 1.0;
    const effD = Math.abs(Math.cos(yaw)) > 0.7 ? 1.0 : w;
    const collider: BoxCollider = {
      minX: gx - effW / 2,
      maxX: gx + effW / 2,
      minY: gy - 0.2,
      maxY: gy + h,
      minZ: gz - effD / 2,
      maxZ: gz + effD / 2,
      id,
      destructible: true,
      hp: 260,
      maxHp: 260,
      mesh,
      kind: 'gloo',
    };
    this.world.colliders.push(collider);
    this.glooEntities.push({
      id,
      mesh,
      collider,
      hp: 260,
      maxHp: 260,
      x: gx,
      z: gz,
      expireAt: this.elapsed + 28,
    });
    this.spawnImpactParticles(_vec3D.set(gx, gy + 1.2, gz), 0x38bdf8, 8);
  }

  private damageGloo(id: string, dmg: number) {
    const idx = this.glooEntities.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const g = this.glooEntities[idx];
    g.hp -= dmg;
    const mat = g.mesh.material as THREE.MeshStandardMaterial;
    mat.opacity = 0.45 + 0.45 * Math.max(0, g.hp / g.maxHp);
    if (g.hp <= 0) {
      this.spawnImpactParticles(g.mesh.position, 0x7dd3fc, 12);
      this.scene.remove(g.mesh);
      this.world.removeCollider(g.collider);
      this.glooEntities.splice(idx, 1);
    }
  }

  private damageBarrel(id: string, dmg: number, attackerId: string) {
    const b = this.world.barrels.find((x) => x.id === id && !x.exploded);
    if (!b) return;
    b.hp -= dmg;
    if (b.hp <= 0) {
      b.exploded = true;
      b.mesh.visible = false;
      this.world.removeCollider(b.collider);
      this.audio.playExplosion();
      this.camShake = Math.min(0.28, this.camShake + 0.18);

      // Fiery shockwave explosion particles
      const center = new THREE.Vector3(b.x, b.y, b.z);
      this.spawnImpactParticles(center, 0xff5500, 18, 0.25);
      const blast = new THREE.Mesh(
        new THREE.SphereGeometry(0.9, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xffa500, transparent: true, opacity: 0.85 })
      );
      blast.position.copy(center);
      this.scene.add(blast);
      this.particles.push({ mesh: blast, vx: 0, vy: 1, vz: 0, life: 0.38, maxLife: 0.38, grow: 14 });

      // AoE damage to nearby bots & player
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        const d = Math.hypot(bot.x - b.x, bot.z - b.z);
        if (d < 8.5) {
          this.damageBot(bot, Math.round(145 * (1 - d / 10)), false, 'Barrel', attackerId);
        }
      }
      const dp = Math.hypot(this.playerX - b.x, this.playerZ - b.z);
      if (dp < 8.0) {
        this.damagePlayer(Math.round(90 * (1 - dp / 9.5)), b.x, b.z, 'Barrel', 'Explosion');
      }
    }
  }

  // ---- BOT AI ----
  private updateBots(dt: number) {
    const accuracyScale = this.difficulty === 'easy' ? 0.28 : this.difficulty === 'hard' ? 0.62 : 0.44;
    const dmgScale = this.difficulty === 'easy' ? 0.55 : this.difficulty === 'hard' ? 1.0 : 0.78;
    const activeBots = this.bots.filter((b) => b.alive);

    for (const bot of activeBots) {
      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.glooCooldown > 0) bot.glooCooldown -= dt;
      bot.fireKick = THREE.MathUtils.damp(bot.fireKick, 0, 16, dt);
      if (bot.flashTimer > 0) {
        bot.flashTimer -= dt;
        bot.rig.muzzleFlash.visible = bot.flashTimer > 0;
      }
      if (bot.hpBarTimer > 0) {
        bot.hpBarTimer -= dt;
        if (bot.hpBarTimer <= 0) bot.hpBarGroup.visible = false;
      }

      // Safe zone damage
      const distFromZone = Math.hypot(bot.x - this.zoneCenterX, bot.z - this.zoneCenterZ);
      if (distFromZone > this.zoneRadius) {
        const dps = ZONE_PHASES[Math.min(this.zonePhase, ZONE_PHASES.length - 1)].dps;
        bot.hp -= dps * dt * 0.9;
        if (bot.hp <= 0) {
          this.eliminateBot(bot, 'zone', 'Zone', false);
          continue;
        }
      }

      // Find nearest visible enemy (player or another bot)
      let bestTarget: { id: string; x: number; y: number; z: number; dist: number; isPlayer: boolean } | null = null;
      const detectRange = 54;

      if (this.phase === 'playing') {
        const dp = Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);
        if (dp < detectRange) {
          bestTarget = { id: 'player', x: this.playerX, y: this.playerY, z: this.playerZ, dist: dp, isPlayer: true };
        }
      }
      for (const other of activeBots) {
        if (other.id === bot.id) continue;
        const db = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (db < (bestTarget ? bestTarget.dist : detectRange)) {
          bestTarget = { id: other.id, x: other.x, y: other.y, z: other.z, dist: db, isPlayer: false };
        }
      }

      bot.aiTimer -= dt;
      let moveSpeed = 5.4;

      if (distFromZone > this.zoneRadius * 0.85) {
        // Rotate into safe zone!
        const ang = Math.atan2(this.nextZoneCenterX - bot.x, this.nextZoneCenterZ - bot.z);
        bot.moveDirX = Math.sin(ang);
        bot.moveDirZ = Math.cos(ang);
        bot.yaw = this.dampAngle(bot.yaw, ang, 6, dt);
        moveSpeed = 6.5;
      } else if (bestTarget) {
        const targetYaw = Math.atan2(bestTarget.x - bot.x, bestTarget.z - bot.z);
        bot.yaw = this.dampAngle(bot.yaw, targetYaw, 9, dt);

        if (bot.aiTimer <= 0) {
          bot.aiTimer = 0.8 + Math.random() * 1.1;
          bot.strafeSign = Math.random() > 0.5 ? 1 : -1;
          bot.crouching = Math.random() > 0.78;
        }
        // Tactical strafe + hold ideal engagement distance
        const strafeX = -Math.cos(targetYaw) * bot.strafeSign;
        const strafeZ = Math.sin(targetYaw) * bot.strafeSign;
        const push = bestTarget.dist > 26 ? 0.55 : bestTarget.dist < 10 ? -0.45 : 0;
        bot.moveDirX = strafeX * 0.7 + Math.sin(targetYaw) * push;
        bot.moveDirZ = strafeZ * 0.7 + Math.cos(targetYaw) * push;
        moveSpeed = bot.crouching ? 3.0 : 4.4;

        // Shoot burst when ready & clear line of sight
        if (bot.fireCooldown <= 0 && bestTarget.dist < 48) {
          const def = WEAPONS[bot.weaponId];
          bot.fireCooldown = Math.max(0.28, (1 / def.fireRate) * (this.difficulty === 'easy' ? 2.6 : this.difficulty === 'hard' ? 1.55 : 2.0));
          bot.fireKick = 0.14;
          bot.flashTimer = 0.055;
          bot.rig.muzzleFlash.visible = true;
          bot.lastFireTime = this.elapsed;

          const playerDist = Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);
          if (playerDist < 72) {
            this.audio.playGunshot(bot.weaponId, Math.max(0.08, 1 - playerDist / 72) * 0.45);
          }

          // Compute tracer & hit probability
          bot.rig.root.updateMatrixWorld(true);
          bot.rig.muzzlePos.getWorldPosition(_vec3A);
          const toX = bestTarget.x - bot.x + (Math.random() - 0.5) * 1.4;
          const toZ = bestTarget.z - bot.z + (Math.random() - 0.5) * 1.4;
          _vec3B.set(bot.x + toX, bestTarget.y + 1.15 + (Math.random() - 0.5) * 0.6, bot.z + toZ);
          this.spawnTracer(_vec3A, _vec3B, 0xfca5a5);

          // Line-of-sight wall check (so bots cannot shoot through buildings or Gloo Walls!)
          const blocked = this.isLineBlocked(_vec3A, _vec3B);
          if (!blocked) {
            const hitChance = accuracyScale * THREE.MathUtils.clamp(1.15 - bestTarget.dist / 62, 0.2, 0.95);
            if (Math.random() < hitChance) {
              const shotDmg = Math.round(def.damage * dmgScale * 0.62);
              if (bestTarget.isPlayer) {
                this.damagePlayer(shotDmg, bot.x, bot.z, def.name, bot.name);
              } else {
                const targetBot = activeBots.find((b) => b.id === bestTarget!.id);
                if (targetBot) {
                  this.damageBot(targetBot, shotDmg, Math.random() > 0.85, def.name, bot.id);
                }
              }
            }
          }
        }
      } else {
        // Patrol smoothly toward zone interior
        if (bot.aiTimer <= 0) {
          bot.aiTimer = 2.5 + Math.random() * 2.5;
          const randAng = Math.random() * Math.PI * 2;
          const targetX = this.nextZoneCenterX + Math.cos(randAng) * (this.nextZoneRadius * 0.65);
          const targetZ = this.nextZoneCenterZ + Math.sin(randAng) * (this.nextZoneRadius * 0.65);
          const dirAng = Math.atan2(targetX - bot.x, targetZ - bot.z);
          bot.moveDirX = Math.sin(dirAng);
          bot.moveDirZ = Math.cos(dirAng);
          bot.yaw = dirAng;
        }
        bot.crouching = false;
      }

      // Move bot & resolve obstacle collisions
      const resolved = this.resolveActorCollision(
        bot.x + bot.moveDirX * moveSpeed * dt,
        bot.y,
        bot.z + bot.moveDirZ * moveSpeed * dt,
        0.48
      );
      bot.x = resolved.x;
      bot.z = resolved.z;
      bot.y = groundHeightAt(bot.x, bot.z);

      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      bot.rig.animate(dt, {
        speed: moveSpeed,
        sprinting: moveSpeed > 6,
        crouching: bot.crouching,
        airborne: false,
        chuteOpen: false,
        reloading: false,
        aimPitch: 0,
        fireKick: bot.fireKick,
        phaseTime: this.elapsed + bot.x * 0.1,
      });

      if (bot.hpBarGroup.visible) {
        bot.hpBarGroup.position.set(bot.x, bot.y + 2.38, bot.z);
        bot.hpBarGroup.lookAt(this.camera.position);
      }
    }
  }

  private isLineBlocked(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = THREE.MathUtils.lerp(a.x, b.x, t);
      const py = THREE.MathUtils.lerp(a.y, b.y, t);
      const pz = THREE.MathUtils.lerp(a.z, b.z, t);
      for (const col of this.world.colliders) {
        if (px >= col.minX && px <= col.maxX && pz >= col.minZ && pz <= col.maxZ && py >= col.minY && py <= col.maxY) {
          if (col.kind === 'gloo' && col.id) {
            this.damageGloo(col.id, 14);
          }
          return true;
        }
      }
    }
    return false;
  }

  // ---- SAFE ZONE PROGRESSION ----
  private updateZone(dt: number) {
    if (this.zonePhase >= ZONE_PHASES.length) return;
    const spec = ZONE_PHASES[this.zonePhase];
    this.zoneTimer -= dt;

    if (!this.zoneShrinking) {
      if (this.zoneTimer <= 0) {
        this.zoneShrinking = true;
        this.zoneTimer = spec.shrink;
        this.startZoneCenterX = this.zoneCenterX;
        this.startZoneCenterZ = this.zoneCenterZ;
        this.startZoneRadius = this.zoneRadius;
      }
    } else {
      const progress = THREE.MathUtils.clamp(1 - this.zoneTimer / spec.shrink, 0, 1);
      this.zoneCenterX = THREE.MathUtils.lerp(this.startZoneCenterX, this.nextZoneCenterX, progress);
      this.zoneCenterZ = THREE.MathUtils.lerp(this.startZoneCenterZ, this.nextZoneCenterZ, progress);
      this.zoneRadius = THREE.MathUtils.lerp(this.startZoneRadius, this.nextZoneRadius, progress);
      this.updateZoneVisual();

      if (this.zoneTimer <= 0) {
        this.zonePhase++;
        this.zoneShrinking = false;
        if (this.zonePhase < ZONE_PHASES.length) {
          const nextSpec = ZONE_PHASES[this.zonePhase];
          this.zoneTimer = nextSpec.wait;
          const off = Math.max(0, (this.zoneRadius - nextSpec.radius) * 0.55);
          const ang = Math.random() * Math.PI * 2;
          this.nextZoneCenterX = this.zoneCenterX + Math.cos(ang) * off;
          this.nextZoneCenterZ = this.zoneCenterZ + Math.sin(ang) * off;
          this.nextZoneRadius = nextSpec.radius;
        }
      }
    }

    // Apply zone storm damage to player if outside
    if (this.phase === 'playing' && !this.inSafeZone()) {
      const dps = ZONE_PHASES[Math.min(this.zonePhase, ZONE_PHASES.length - 1)].dps;
      this.playerHp = Math.max(0, this.playerHp - dps * dt);
      if (this.playerHp <= 0) {
        this.finishMatch(false);
      }
    }
  }

  private inSafeZone(): boolean {
    return Math.hypot(this.playerX - this.zoneCenterX, this.playerZ - this.zoneCenterZ) <= this.zoneRadius;
  }

  private updateZoneVisual() {
    this.world.zoneMesh.position.set(this.zoneCenterX, 34, this.zoneCenterZ);
    this.world.zoneMesh.scale.set(Math.max(1, this.zoneRadius), 1, Math.max(1, this.zoneRadius));
  }

  // ---- AIRDROP CRATE ----
  private updateAirdrop(dt: number) {
    if (!this.airdropSpawned && this.matchTime > 24 && this.phase === 'playing') {
      this.airdropSpawned = true;
      this.airdropAlertTimer = 5;
      const ax = this.nextZoneCenterX + (Math.random() - 0.5) * 14;
      const az = this.nextZoneCenterZ + (Math.random() - 0.5) * 14;
      const ay = groundHeightAt(ax, az) + 52;

      const g = new THREE.Group();
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.0, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.42, metalness: 0.35 })
      );
      crate.position.y = 1.0;
      crate.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.38, 2.35),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.4 })
      );
      lid.position.y = 2.0;
      const chute = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
      );
      chute.position.y = 4.6;
      const smoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.9, 44, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
      );
      smoke.position.y = 23;
      smoke.visible = false;
      g.add(crate, lid, chute, smoke);
      g.position.set(ax, ay, az);
      this.scene.add(g);
      this.airdrop = { x: ax, y: ay, z: az, landed: false, looted: false, group: g, chute, smoke };
    }

    if (this.airdrop && !this.airdrop.landed) {
      this.airdrop.y -= 8.5 * dt;
      const gH = groundHeightAt(this.airdrop.x, this.airdrop.z);
      if (this.airdrop.y <= gH) {
        this.airdrop.y = gH;
        this.airdrop.landed = true;
        this.airdrop.chute.visible = false;
        this.airdrop.smoke.visible = true;
      }
      this.airdrop.group.position.set(this.airdrop.x, this.airdrop.y, this.airdrop.z);
    }
  }

  // ---- CAMERA RIG (Over-the-shoulder Free Fire style!) ----
  private updateCamera(dt: number) {
    const activeW = this.slots[this.activeSlot];
    const targetFov =
      this.phase === 'dropping'
        ? 68
        : this.ads && activeW
        ? WEAPONS[activeW.id].adsFov
        : this.sprinting
        ? 65
        : 60;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
    this.camera.updateProjectionMatrix();

    // Hide character body when zoomed into sniper scope overlay
    const sniperScope = this.ads && activeW && WEAPONS[activeW.id].scopeOverlay;
    this.playerRig.root.visible = !sniperScope;

    const shoulderOffset = this.phase === 'dropping' ? 0 : this.ads ? 0.52 : 0.78;
    const camDist = this.phase === 'dropping' ? 7.8 : sniperScope ? 0.2 : this.ads ? 1.9 : 4.25;
    const camHeight = this.phase === 'dropping' ? 2.6 : this.crouching ? 1.32 : this.ads ? 1.68 : 1.82;

    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);
    const fwdX = Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const fwdY = Math.sin(this.playerPitch);
    const fwdZ = Math.cos(this.playerYaw) * Math.cos(this.playerPitch);

    const anchorX = this.playerX + rightX * shoulderOffset;
    const anchorY = this.playerY + camHeight;
    const anchorZ = this.playerZ + rightZ * shoulderOffset;

    _camGoal.set(anchorX - fwdX * camDist, anchorY - fwdY * camDist, anchorZ - fwdZ * camDist);

    // Fast ray-AABB spring-arm pull-in so camera never clips behind walls inside houses!
    if (this.phase === 'playing' && !sniperScope && camDist > 0.8) {
      const rx = -fwdX;
      const ry = -fwdY;
      const rz = -fwdZ;
      let hitT = camDist;
      for (const c of this.world.colliders) {
        // Ignore tiny low props well below camera line
        if (c.maxY < this.playerY + 0.6) continue;
        let tmin = 0;
        let tmax = hitT;

        if (Math.abs(rx) < 1e-6) {
          if (anchorX < c.minX || anchorX > c.maxX) continue;
        } else {
          const inv = 1 / rx;
          let t1 = (c.minX - anchorX) * inv;
          let t2 = (c.maxX - anchorX) * inv;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) continue;
        }

        if (Math.abs(ry) < 1e-6) {
          if (anchorY < c.minY || anchorY > c.maxY) continue;
        } else {
          const inv = 1 / ry;
          let t1 = (c.minY - anchorY) * inv;
          let t2 = (c.maxY - anchorY) * inv;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) continue;
        }

        if (Math.abs(rz) < 1e-6) {
          if (anchorZ < c.minZ || anchorZ > c.maxZ) continue;
        } else {
          const inv = 1 / rz;
          let t1 = (c.minZ - anchorZ) * inv;
          let t2 = (c.maxZ - anchorZ) * inv;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) continue;
        }

        if (tmin > 0.15 && tmin < hitT) {
          hitT = tmin;
        }
      }

      if (hitT < camDist) {
        const safeDist = Math.max(0.62, hitT - 0.3);
        _camGoal.set(anchorX + rx * safeDist, anchorY + ry * safeDist, anchorZ + rz * safeDist);
      }
    }

    // Clamp above terrain
    const camGround = groundHeightAt(_camGoal.x, _camGoal.z) + 0.55;
    if (_camGoal.y < camGround) _camGoal.y = camGround;

    // Micro camera shake
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 14, dt);
    if (this.camShake > 0.002) {
      _camGoal.x += (Math.random() - 0.5) * this.camShake;
      _camGoal.y += (Math.random() - 0.5) * this.camShake;
    }

    if (this.phase === 'playing' || this.phase === 'dropping') {
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-22 * dt));
      _camLook.set(anchorX + fwdX * 40, anchorY + fwdY * 40, anchorZ + fwdZ * 40);
      this.camera.lookAt(_camLook);
    } else {
      // Slow orbit on victory/defeat screen
      this.lobbyAngle += dt * 0.28;
      this.camera.position.set(
        this.playerX + Math.sin(this.lobbyAngle) * 5.2,
        this.playerY + 2.4,
        this.playerZ + Math.cos(this.lobbyAngle) * 5.2
      );
      this.camera.lookAt(this.playerX, this.playerY + 1.2, this.playerZ);
    }
  }

  // ---- COLLISION ----
  private resolveActorCollision(x: number, y: number, z: number, radius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    // Clamp inside island coastline
    const maxR = ISLAND_RADIUS - 8;
    const dist = Math.hypot(rx, rz);
    if (dist > maxR) {
      rx = (rx / dist) * maxR;
      rz = (rz / dist) * maxR;
    }

    for (const c of this.world.colliders) {
      if (y + 1.6 < c.minY || y + 0.35 > c.maxY) continue;
      if (rx + radius > c.minX && rx - radius < c.maxX && rz + radius > c.minZ && rz - radius < c.maxZ) {
        const pushLeft = rx + radius - c.minX;
        const pushRight = c.maxX - (rx - radius);
        const pushFront = rz + radius - c.minZ;
        const pushBack = c.maxZ - (rz - radius);
        const m = Math.min(pushLeft, pushRight, pushFront, pushBack);
        if (m === pushLeft) rx -= pushLeft;
        else if (m === pushRight) rx += pushRight;
        else if (m === pushFront) rz -= pushFront;
        else rz += pushBack;
      }
    }
    return { x: rx, z: rz };
  }

  // ---- VFX HELPERS ----
  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.085, maxLife: 0.085 });
  }

  private spawnImpactParticles(pos: THREE.Vector3, colorHex: number, count: number, size = 0.09) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const geo = new THREE.BoxGeometry(size, size, size);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 1.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 6,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
      });
    }
  }

  private updateFX(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.grow) {
        const s = 1 + (1 - p.life / p.maxLife) * p.grow;
        p.mesh.scale.set(s, s, s);
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
    // Expire old gloo walls
    for (let i = this.glooEntities.length - 1; i >= 0; i--) {
      if (this.elapsed > this.glooEntities[i].expireAt) {
        const g = this.glooEntities[i];
        this.scene.remove(g.mesh);
        this.world.removeCollider(g.collider);
        this.glooEntities.splice(i, 1);
      }
    }
  }

  private showKillBanner(text: string, sub: string) {
    this.killBanner = { text, sub, id: ++this.killBannerId };
    this.killBannerTimer = 1.9;
  }

  private dampAngle(a: number, b: number, lambda: number, dt: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * (1 - Math.exp(-lambda * dt));
  }

  private getNearestLandmark(): string {
    let best = 'বগুড়া';
    let bestD = Infinity;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(this.playerX - lm.x, this.playerZ - lm.z);
      if (d < bestD) {
        bestD = d;
        best = lm.nameBn;
      }
    }
    return best;
  }

  private emitHud(force: boolean) {
    void force;
    const activeW = this.slots[this.activeSlot];
    const def = activeW ? WEAPONS[activeW.id] : null;
    const minimapEntities: MinimapEntity[] = [
      { x: this.playerX, z: this.playerZ, yaw: this.playerYaw, kind: 'player' },
    ];
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (this.elapsed - b.lastFireTime < 1.6) {
        minimapEntities.push({ x: b.x, z: b.z, kind: 'enemy_fire' });
      } else if (Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 28) {
        minimapEntities.push({ x: b.x, z: b.z, kind: 'enemy_near' });
      }
    }
    for (const g of this.glooEntities) {
      minimapEntities.push({ x: g.x, z: g.z, kind: 'gloo' });
    }
    if (this.airdrop && !this.airdrop.looted) {
      minimapEntities.push({ x: this.airdrop.x, z: this.airdrop.z, kind: 'airdrop' });
    }

    const groundH = groundHeightAt(this.playerX, this.playerZ);

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.ceil(this.playerHp),
      maxHp: this.playerMaxHp,
      ep: Math.floor(this.playerEp),
      maxEp: this.playerMaxEp,
      vestLv: this.vestLv,
      vestHp: Math.round(this.vestHp),
      helmetLv: this.helmetLv,
      helmetHp: Math.round(this.helmetHp),
      glooWalls: this.glooWalls,
      medkits: this.medkits,
      alive: this.aliveCount,
      totalPlayers: TOTAL_PLAYERS,
      kills: this.kills,
      headshots: this.headshots,
      damage: this.damageDealt,
      slots: [
        this.slots[0] ? { ...this.slots[0] } : null,
        this.slots[1] ? { ...this.slots[1] } : null,
        this.slots[2] ? { ...this.slots[2] } : null,
      ],
      activeSlot: this.activeSlot,
      reloading: this.reloading,
      reloadProgress: this.reloading && def ? 1 - this.reloadTimer / def.reloadTime : 0,
      healing: this.healing,
      healProgress: this.healing ? 1 - this.healTimer / 2.0 : 0,
      ads: this.ads,
      crouching: this.crouching,
      sprinting: this.sprinting,
      scopedOverlay: Boolean(this.ads && def?.scopeOverlay),
      pointerLocked: this.pointerLocked,
      inSafeZone: this.inSafeZone(),
      zonePhase: this.zonePhase + 1,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneShrinking: this.zoneShrinking,
      zoneCenterX: this.zoneCenterX,
      zoneCenterZ: this.zoneCenterZ,
      zoneRadius: this.zoneRadius,
      nextZoneCenterX: this.nextZoneCenterX,
      nextZoneCenterZ: this.nextZoneCenterZ,
      nextZoneRadius: this.nextZoneRadius,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerY: this.playerY,
      playerYaw: this.playerYaw,
      dropAltitude: Math.max(0, Math.round(this.playerY - groundH)),
      chuteOpen: this.chuteOpen,
      nearestLandmark: this.getNearestLandmark(),
      crosshairSpread: Math.min(28, 6 + this.recoilAccum * 190 + (this.ads ? -4 : 0) + (this.sprinting ? 8 : 0)),
      hitMarker: this.hitMarker,
      hitMarkerId: this.hitMarkerId,
      damageDirAngle: this.damageDirAngle,
      damageFlashId: this.damageFlashId,
      lootPrompt: this.lootPrompt,
      killBanner: this.killBanner,
      killFeed: [...this.killFeed],
      minimapEntities,
      damagePopups: [...this.damagePopups],
      airdropAlert: this.airdropAlertTimer > 0,
      matchStats: this.matchStats,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.cleanupFns.forEach((fn) => fn());
    this.clearBotsAndFx();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
