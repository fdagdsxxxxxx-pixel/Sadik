export type GamePhase = 'lobby' | 'dropping' | 'playing' | 'victory' | 'defeat';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type WeaponId = 'ak47' | 'm4a1' | 'mp40' | 'm1014' | 'awm' | 'woodpecker' | 'deagle';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: 'AR' | 'SMG' | 'SG' | 'SR' | 'HG';
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spread: number; // base spread in radians
  adsSpread: number;
  recoil: number; // vertical kick in radians
  pellets: number;
  auto: boolean;
  adsFov: number;
  scopeOverlay?: boolean;
  bodyColor: number;
  accentColor: number;
  muzzleLength: number;
  reserveMax: number;
}

export interface WeaponSlotState {
  id: WeaponId;
  ammo: number;
  reserve: number;
}

export interface CharacterSkin {
  id: string;
  label: string;
  jacket: number;
  accent: number;
  pants: number;
  hair: number;
  skin: number;
  swatch: string;
}

export interface HeroCharacter {
  id: string;
  name: string;
  role: string;
  abilityTitle: string;
  abilityDesc: string;
  skinTone: number;
  hairColor: number;
  accentHex: string;
  speedBonus?: number; // e.g. 0.1 = +10%
  healSpeedBonus?: number; // e.g. 0.25 = 25% faster
  maxHpBonus?: number; // e.g. +20
  extraGloo?: number; // e.g. +2 starting gloo walls
}

export interface OutfitDef {
  id: string;
  name: string;
  tier: 'ক্লাসিক' | 'রেয়ার' | 'এপিক' | 'লেজেন্ডারি';
  jacket: number;
  accent: number;
  pants: number;
  backpack: number;
  swatchPrimary: string;
  swatchAccent: string;
}

export interface GunSkinDef {
  id: string;
  name: string;
  bodyColor: number;
  accentColor: number;
  emissive?: number;
  swatch: string;
}

export interface HeadgearDef {
  id: 'bandana' | 'cap' | 'visor';
  name: string;
  desc: string;
}

export interface PlayerLoadout {
  characterId: string;
  outfitId: string;
  gunSkinId: string;
  headgearId: HeadgearDef['id'];
}

export const HERO_CHARACTERS: HeroCharacter[] = [
  {
    id: 'arif',
    name: 'আরিফ',
    role: 'অ্যাসল্ট রাশার',
    abilityTitle: 'স্পিড বুস্ট',
    abilityDesc: 'দৌড়ানোর গতি +১২% বেশি',
    skinTone: 0xc98c63,
    hairColor: 0x1a1512,
    accentHex: '#f59e0b',
    speedBonus: 0.12,
  },
  {
    id: 'zara',
    name: 'জারা',
    role: 'ট্যাকটিক্যাল মেডিক',
    abilityTitle: 'ফাস্ট রিকভারি',
    abilityDesc: 'মেডকিট ব্যবহারে ৩০% কম সময়',
    skinTone: 0xdba47c,
    hairColor: 0x2b1b14,
    accentHex: '#22c55e',
    healSpeedBonus: 0.3,
  },
  {
    id: 'ronny',
    name: 'রনি',
    role: 'হেভি ডিফেন্ডার',
    abilityTitle: 'আয়রন শিল্ড',
    abilityDesc: 'সর্বোচ্চ হেলথ +২০ বেশি (220 HP)',
    skinTone: 0xb87e58,
    hairColor: 0x111114,
    accentHex: '#ef4444',
    maxHpBonus: 20,
  },
  {
    id: 'tania',
    name: 'তানিয়া',
    role: 'গ্লু স্পেশালিস্ট',
    abilityTitle: 'আইস ফোর্ট্রেস',
    abilityDesc: 'ম্যাচের শুরুতে +২টি অতিরিক্ত গ্লু ওয়াল',
    skinTone: 0xe3b18a,
    hairColor: 0x3b2314,
    accentHex: '#06b6d4',
    extraGloo: 2,
  },
];

export const OUTFITS: OutfitDef[] = [
  {
    id: 'striker',
    name: 'রেড স্ট্রাইকার',
    tier: 'এপিক',
    jacket: 0x1e242c,
    accent: 0xe63946,
    pants: 0x262b33,
    backpack: 0x3a2628,
    swatchPrimary: '#1e242c',
    swatchAccent: '#e63946',
  },
  {
    id: 'amber',
    name: 'গোল্ড কমান্ডো',
    tier: 'লেজেন্ডারি',
    jacket: 0x22262e,
    accent: 0xf59e0b,
    pants: 0x3b352c,
    backpack: 0x453924,
    swatchPrimary: '#22262e',
    swatchAccent: '#f59e0b',
  },
  {
    id: 'viper',
    name: 'ডেজার্ট ভাইপার',
    tier: 'রেয়ার',
    jacket: 0x5c5342,
    accent: 0x22c55e,
    pants: 0x2d3328,
    backpack: 0x3f4338,
    swatchPrimary: '#5c5342',
    swatchAccent: '#22c55e',
  },
  {
    id: 'arctic',
    name: 'আর্কটিক শ্যাডো',
    tier: 'এপিক',
    jacket: 0xdbe4ec,
    accent: 0x06b6d4,
    pants: 0x1e293b,
    backpack: 0x334155,
    swatchPrimary: '#dbe4ec',
    swatchAccent: '#06b6d4',
  },
  {
    id: 'samurai',
    name: 'ক্রিমসন সামুরাই',
    tier: 'লেজেন্ডারি',
    jacket: 0x7f1d1d,
    accent: 0xfbbf24,
    pants: 0x18181b,
    backpack: 0x450a0a,
    swatchPrimary: '#7f1d1d',
    swatchAccent: '#fbbf24',
  },
  {
    id: 'night',
    name: 'রয়্যাল স্টিলথ',
    tier: 'ক্লাসিক',
    jacket: 0x1e293b,
    accent: 0x3b82f6,
    pants: 0x0f172a,
    backpack: 0x1e3a5f,
    swatchPrimary: '#1e293b',
    swatchAccent: '#3b82f6',
  },
];

export const GUN_SKINS: GunSkinDef[] = [
  {
    id: 'default',
    name: 'ক্লাসিক মেটাল',
    bodyColor: 0x272a30,
    accentColor: 0x9ca3af,
    swatch: '#6b7280',
  },
  {
    id: 'flame',
    name: 'ব্লেজিং ড্রাগন',
    bodyColor: 0x7f1d1d,
    accentColor: 0xf97316,
    emissive: 0x7c2d12,
    swatch: '#f97316',
  },
  {
    id: 'golden',
    name: 'গোল্ডেন রয়্যাল',
    bodyColor: 0xb45309,
    accentColor: 0xfde047,
    emissive: 0x451a03,
    swatch: '#eab308',
  },
  {
    id: 'frost',
    name: 'আইস ফ্রস্ট',
    bodyColor: 0x0e7490,
    accentColor: 0x67e8f9,
    emissive: 0x164e63,
    swatch: '#06b6d4',
  },
  {
    id: 'venom',
    name: 'ভেনম গ্রিন',
    bodyColor: 0x14532d,
    accentColor: 0x4ade80,
    emissive: 0x052e16,
    swatch: '#22c55e',
  },
];

export const HEADGEARS: HeadgearDef[] = [
  { id: 'bandana', name: 'ব্যান্ডানা', desc: 'ক্লাসিক স্ট্রিট হেডব্যান্ড' },
  { id: 'cap', name: 'ট্যাকটিক্যাল ক্যাপ', desc: 'অ্যাসল্ট ভিজর ক্যাপ' },
  { id: 'visor', name: 'হাই-টেক গগলস', desc: 'কমব্যাট ট্যাকটিক্যাল গগলস' },
];

export const CHARACTER_SKINS: CharacterSkin[] = OUTFITS.map((o) => ({
  id: o.id,
  label: o.name,
  jacket: o.jacket,
  accent: o.accent,
  pants: o.pants,
  hair: 0x1b1614,
  skin: 0xd9a077,
  swatch: o.swatchAccent,
}));

export function resolveCharacterSkin(loadout: PlayerLoadout): CharacterSkin {
  const hero = HERO_CHARACTERS.find((h) => h.id === loadout.characterId) || HERO_CHARACTERS[0];
  const outfit = OUTFITS.find((o) => o.id === loadout.outfitId) || OUTFITS[0];
  return {
    id: outfit.id,
    label: outfit.name,
    jacket: outfit.jacket,
    accent: outfit.accent,
    pants: outfit.pants,
    hair: hero.hairColor,
    skin: hero.skinTone,
    swatch: outfit.swatchAccent,
  };
}

export interface Landmark {
  name: string;
  nameBn: string;
  x: number;
  z: number;
  radius: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  yaw?: number;
  kind: 'player' | 'enemy_fire' | 'enemy_near' | 'airdrop' | 'lootbox' | 'gloo';
  age?: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
  timestamp: number;
}

export interface DamagePopup {
  id: number;
  x: number;
  y: number;
  amount: number;
  headshot: boolean;
  armorHit?: boolean;
  createdAt: number;
}

export interface LootPrompt {
  id: string;
  label: string;
  sublabel: string;
  kind: 'weapon' | 'vest' | 'helmet' | 'medkit' | 'gloo' | 'ammo' | 'ep' | 'box';
}

export interface MatchStats {
  rank: number;
  totalPlayers: number;
  kills: number;
  headshots: number;
  damage: number;
  survivalTime: number;
  isNewKillRecord: boolean;
}

export interface CareerStats {
  matches: number;
  wins: number;
  kills: number;
  headshots: number;
  bestKills: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  vestLv: number;
  vestHp: number;
  helmetLv: number;
  helmetHp: number;
  glooWalls: number;
  medkits: number;
  alive: number;
  totalPlayers: number;
  kills: number;
  headshots: number;
  damage: number;
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null];
  activeSlot: number;
  reloading: boolean;
  reloadProgress: number;
  healing: boolean;
  healProgress: number;
  ads: boolean;
  crouching: boolean;
  sprinting: boolean;
  scopedOverlay: boolean;
  pointerLocked: boolean;
  inSafeZone: boolean;
  zonePhase: number;
  zoneTimer: number;
  zoneShrinking: boolean;
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneRadius: number;
  nextZoneCenterX: number;
  nextZoneCenterZ: number;
  nextZoneRadius: number;
  playerX: number;
  playerZ: number;
  playerY: number;
  playerYaw: number;
  dropAltitude: number;
  chuteOpen: boolean;
  nearestLandmark: string;
  crosshairSpread: number;
  hitMarker: 'none' | 'body' | 'head' | 'kill';
  hitMarkerId: number;
  damageDirAngle: number | null;
  damageFlashId: number;
  lootPrompt: LootPrompt | null;
  killBanner: { text: string; sub: string; id: number } | null;
  killFeed: KillFeedEntry[];
  minimapEntities: MinimapEntity[];
  damagePopups: DamagePopup[];
  airdropAlert: boolean;
  matchStats: MatchStats | null;
}

export const BOT_NAMES = [
  'BD_Sniper',
  'ShadowKing',
  'Rafiq_FF',
  'TanvirOP',
  'ViperX',
  'NightWolf',
  'Sakib_Pro',
  'GhostBD',
  'TitanX',
  'Reaper99',
  'Arif_007',
  'RedDragon',
  'Nabil_YT',
  'StormRider',
  'Fahim_Boss',
  'IronFist',
  'KobraBD',
  'ZeroCool',
  'Blaze_OP',
  'Rohan_FF',
  'SilentKill',
  'FalconX',
  'DarkHunter',
  'Mehedi_99',
];
