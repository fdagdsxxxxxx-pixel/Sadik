import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gem,
  Gift,
  MapPin,
  Play,
  RotateCcw,
  Settings,
  Shirt,
  Skull,
  Sparkles,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterModal, CustomTab, HeroFacePortrait } from './components/CharacterModal';
import {
  countClaimableEvents,
  DEFAULT_EVENT_STATE,
  EventSaveState,
  EventsModal,
} from './components/EventsModal';
import { GameHud } from './components/GameHud';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { FireZoneEngine } from './game/engine';
import {
  CareerStats,
  Difficulty,
  HERO_CHARACTERS,
  HudSnapshot,
  MatchStats,
  OUTFITS,
  PlayerLoadout,
} from './game/types';

const STATS_KEY = 'firezone_career_stats_v1';
const LOADOUT_KEY = 'firezone_loadout_v1';
const EVENTS_KEY = 'firezone_events_v1';

const DEFAULT_STATS: CareerStats = {
  matches: 0,
  wins: 0,
  kills: 0,
  headshots: 0,
  bestKills: 0,
};

const DEFAULT_LOADOUT: PlayerLoadout = {
  characterId: 'arif',
  outfitId: 'striker',
  gunSkinId: 'default',
  headgearId: 'bandana',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FireZoneEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [career, setCareer] = useState<CareerStats>(() => loadJson(STATS_KEY, DEFAULT_STATS));
  const [loadout, setLoadout] = useState<PlayerLoadout>(() => loadJson(LOADOUT_KEY, DEFAULT_LOADOUT));
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [muted, setMuted] = useState(false);
  const [sensitivity, setSensitivity] = useState(1.0);
  const [showCustomize, setShowCustomize] = useState(false);
  const [customTab, setCustomTab] = useState<CustomTab>('characters');
  const [eventState, setEventState] = useState<EventSaveState>(() =>
    loadJson(EVENTS_KEY, DEFAULT_EVENT_STATE)
  );
  const [showEvents, setShowEvents] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const hideSplash = useCallback(() => setShowSplash(false), []);

  const recordMatch = useCallback((stats: MatchStats): boolean => {
    let isRecord = false;
    setCareer((prev) => {
      isRecord = stats.kills > prev.bestKills && stats.kills > 0;
      const next: CareerStats = {
        matches: prev.matches + 1,
        wins: prev.wins + (stats.rank === 1 ? 1 : 0),
        kills: prev.kills + stats.kills,
        headshots: prev.headshots + stats.headshots,
        bestKills: Math.max(prev.bestKills, stats.kills),
      };
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    return isRecord;
  }, []);

  // Mount Three.js engine once inside isolated ref container
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new FireZoneEngine(mountRef.current, setHud, recordMatch);
    engine.applyLoadout(loadout);
    engine.setDifficulty(difficulty);
    engine.setMuted(muted);
    engine.setSensitivity(sensitivity);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist loadout changes & update live 3D character immediately
  const handleLoadoutChange = (next: PlayerLoadout) => {
    setLoadout(next);
    engineRef.current?.applyLoadout(next);
    try {
      localStorage.setItem(LOADOUT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleEventStateChange = (next: EventSaveState) => {
    setEventState(next);
    try {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleCustomize = (open: boolean, tab: CustomTab = 'characters') => {
    setShowEvents(false);
    setCustomTab(tab);
    setShowCustomize(open);
    engineRef.current?.setShowcaseMode(open);
  };

  const handleStart = () => {
    setShowCustomize(false);
    setShowEvents(false);
    setShowPause(false);
    engineRef.current?.setShowcaseMode(false);
    engineRef.current?.startMatch(difficulty);
  };

  const handleReturnLobby = () => {
    setShowPause(false);
    setShowCustomize(false);
    engineRef.current?.returnToLobby();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleSensitivity = (v: number) => {
    setSensitivity(v);
    engineRef.current?.setSensitivity(v);
  };

  const activeHero = HERO_CHARACTERS.find((h) => h.id === loadout.characterId) || HERO_CHARACTERS[0];
  const activeOutfit = OUTFITS.find((o) => o.id === loadout.outfitId) || OUTFITS[0];
  const totalCoins = Math.max(0, career.kills * 50 + career.wins * 300 + eventState.bonusCoins);
  const claimableEvents = countClaimableEvents(career, eventState);

  const phase = hud?.phase ?? 'lobby';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1117]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* LOBBY SCREEN (Free Fire-Style Tactical HQ) */}
      {phase === 'lobby' && !showCustomize && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between pointer-events-none">
          {/* Top Bar: Profile Card (Left) + Stats/Coins & Controls (Right) */}
          <header className="flex items-start sm:items-center justify-between px-4 sm:px-6 pt-3.5 pb-4 pointer-events-auto bg-gradient-to-b from-black/75 via-black/30 to-transparent gap-3">
            {/* Player Profile Card with Live Face Portrait */}
            <button
              onClick={() => toggleCustomize(true, 'characters')}
              className="flex items-center gap-3 pr-4 pl-2 py-1.5 rounded-xl bg-[#0d141c]/90 border border-amber-400/45 hover:border-amber-400 transition-colors cursor-pointer shadow-lg text-left"
            >
              <HeroFacePortrait hero={activeHero} size="sm" />
              <div className="flex flex-col leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base sm:text-lg font-bold tracking-wider text-white">
                    {activeHero.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-hud font-bold">
                    LV.{1 + Math.floor(career.matches / 2) + career.wins}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-white/75 mt-0.5">
                  <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f42a41]" />
                    বগুড়া, বাংলাদেশ
                  </span>
                  <span className="hidden sm:inline text-white/30">·</span>
                  <span className="hidden sm:inline text-amber-300">{activeOutfit.name}</span>
                </div>
              </div>
            </button>

            {/* Right Stats / Gold & Diamond Strip + Sound & Settings */}
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0d141c]/88 border border-white/15 font-hud text-xs text-white/95 shadow-lg">
                <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <Coins className="w-4 h-4 text-amber-400" />
                  {totalCoins}
                </span>
                <span className="w-[1px] h-4 bg-white/15" />
                <span className="flex items-center gap-1.5 text-cyan-300 font-bold">
                  <Gem className="w-3.5 h-3.5 text-cyan-300" />
                  {eventState.diamonds}
                </span>
                <span className="w-[1px] h-4 bg-white/15" />
                <span className="flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {career.wins}
                </span>
                <span className="w-[1px] h-4 bg-white/15" />
                <span className="flex items-center gap-1">
                  <Skull className="w-3.5 h-3.5 text-red-400" />
                  {career.kills}
                </span>
              </div>

              <PWAInstallButton />

              <button
                onClick={handleToggleMute}
                aria-label="সাউন্ড"
                className="w-10 h-10 rounded-xl bg-[#0d141c]/90 border border-white/20 flex items-center justify-center text-white hover:border-amber-400 transition-colors cursor-pointer shadow-lg"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setShowPause(true)}
                aria-label="সেটিংস"
                className="w-10 h-10 rounded-xl bg-[#0d141c]/90 border border-white/20 flex items-center justify-center text-white hover:border-amber-400 transition-colors cursor-pointer shadow-lg"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Left Vertical Free Fire Quick Menu (Unobstructed Center Hero Showcase!) */}
          <div className="fixed left-4 sm:left-5 top-1/2 -translate-y-1/2 flex flex-col gap-2.5 pointer-events-auto">
            <button
              onClick={() => toggleCustomize(true, 'characters')}
              className="group flex items-center gap-2.5 w-36 sm:w-44 px-3 py-2.5 rounded-xl bg-[#0d141c]/90 border border-amber-400/55 text-white hover:bg-amber-500/20 active:scale-95 transition-all cursor-pointer shadow-lg"
            >
              <span className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-amber-400" />
              </span>
              <div className="text-left leading-tight min-w-0">
                <div className="text-xs font-bold">ক্যারেক্টার</div>
                <div className="text-[10px] text-amber-300 truncate">{activeHero.name}</div>
              </div>
            </button>

            <button
              onClick={() => toggleCustomize(true, 'outfits')}
              className="group flex items-center gap-2.5 w-36 sm:w-44 px-3 py-2.5 rounded-xl bg-[#0d141c]/90 border border-white/20 text-white hover:border-cyan-400/60 hover:bg-cyan-500/15 active:scale-95 transition-all cursor-pointer shadow-lg"
            >
              <span className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
                <Shirt className="w-4 h-4 text-cyan-300" />
              </span>
              <div className="text-left leading-tight min-w-0">
                <div className="text-xs font-bold">ভল্ট / ড্রেস</div>
                <div className="text-[10px] text-white/65 truncate">{activeOutfit.name}</div>
              </div>
            </button>

            <button
              onClick={() => toggleCustomize(true, 'skins')}
              className="group flex items-center gap-2.5 w-36 sm:w-44 px-3 py-2.5 rounded-xl bg-[#0d141c]/90 border border-white/20 text-white hover:border-red-400/60 hover:bg-red-500/15 active:scale-95 transition-all cursor-pointer shadow-lg"
            >
              <span className="w-8 h-8 rounded-lg bg-red-500/20 border border-red-400/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-red-300" />
              </span>
              <div className="text-left leading-tight min-w-0">
                <div className="text-xs font-bold">গান স্কিন</div>
                <div className="text-[10px] text-white/65 truncate">অস্ত্র ও স্টাইল</div>
              </div>
            </button>

            <button
              onClick={() => setShowEvents(true)}
              className="relative group flex items-center gap-2.5 w-36 sm:w-44 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#006a4e]/85 to-[#0d141c]/95 border border-emerald-400/60 text-white hover:border-amber-400 active:scale-95 transition-all cursor-pointer shadow-lg"
            >
              <span className="w-8 h-8 rounded-lg bg-amber-500/25 border border-amber-400/55 flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4 text-amber-300" />
              </span>
              <div className="text-left leading-tight min-w-0">
                <div className="text-xs font-bold">ইভেন্ট</div>
                <div className="text-[10px] text-amber-300 truncate">ফ্রি রিওয়ার্ড</div>
              </div>
              {claimableEvents > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 border border-white text-[10px] font-hud font-bold text-white flex items-center justify-center shadow">
                  {claimableEvents}
                </span>
              )}
            </button>

            <PWAInstallButton variant="menu" />
          </div>

          {/* Center-bottom subtle spin hint */}
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 hidden sm:flex items-center px-3.5 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] text-white/80 pointer-events-none">
            ↔ ড্র্যাগ করে ৩৬০° ঘুরিয়ে দেখুন
          </div>

          {/* Bottom Bar: Discreet Controls Guide (Left) + Map Card & Start CTA (Right) */}
          <div className="flex flex-col sm:flex-row items-end justify-between px-4 sm:px-6 pb-5 gap-4 bg-gradient-to-t from-black/75 via-black/25 to-transparent">
            <div className="hidden lg:flex flex-col gap-0.5 text-[11px] text-white/75 pointer-events-none max-w-md">
              <div className="font-bold text-amber-300">কন্ট্রোল গাইড</div>
              <div>WASD চলা · ড্র্যাগ লক্ষ্য · ফায়ার বাটন গুলি · স্কোপ · R রিলোড</div>
              <div>G গ্লু ওয়াল · H মেডকিট · M বড় ম্যাপ · Space জাম্প · C বসা</div>
            </div>

            <div className="flex flex-col items-end gap-2 pointer-events-auto ml-auto w-full sm:w-auto">
              {/* Compact Bogura, Bangladesh Map Mode Card */}
              <div className="flex items-center justify-between gap-3 w-full sm:w-[248px] px-3 py-2 rounded-xl bg-[#0d141c]/92 border border-emerald-400/45 shadow-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#006a4e] border border-emerald-300/40 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-[#f42a41] fill-[#f42a41]" />
                  </span>
                  <div className="leading-tight min-w-0">
                    <div className="text-[10px] font-bold text-emerald-300 uppercase tracking-wide">
                      ব্যাটেল রয়্যাল ম্যাপ
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      বগুড়া, বাংলাদেশ
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-hud font-bold px-1.5 py-0.5 rounded bg-white/10 text-amber-300">
                  SOLO
                </span>
              </div>

              {/* Difficulty Selector */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0d141c]/92 border border-white/15 w-full sm:w-[248px]">
                {(
                  [
                    { id: 'easy', label: 'সহজ' },
                    { id: 'normal', label: 'সাধারণ' },
                    { id: 'hard', label: 'কঠিন' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      setDifficulty(d.id);
                      engineRef.current?.setDifficulty(d.id);
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      difficulty === d.id
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              {/* Iconic Fiery Free Fire START Button */}
              <button
                onClick={handleStart}
                className="flex items-center justify-center gap-3 w-full sm:w-[248px] py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 text-slate-950 font-display text-2xl font-bold tracking-wider border-2 border-amber-200/80 shadow-[0_10px_32px_rgba(245,158,11,0.5)] hover:brightness-110 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-6 h-6 fill-slate-950" />
                <span>ম্যাচ শুরু</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EVENTS MODAL (Bogura Festival, Daily Check-In, Lucky Spin) */}
      {phase === 'lobby' && showEvents && (
        <EventsModal
          career={career}
          state={eventState}
          totalCoins={totalCoins}
          onUpdateState={handleEventStateChange}
          onClose={() => setShowEvents(false)}
        />
      )}

      {/* CHARACTER SELECTION & CUSTOMIZATION SCREEN */}
      {phase === 'lobby' && showCustomize && (
        <CharacterModal
          loadout={loadout}
          initialTab={customTab}
          onChange={handleLoadoutChange}
          onSpin={(dx) => engineRef.current?.spinShowcase(dx)}
          onClose={() => toggleCustomize(false)}
          onPlay={handleStart}
        />
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {hud && (phase === 'dropping' || phase === 'playing') && (
        <GameHud
          hud={hud}
          engineRef={engineRef}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => setShowPause(true)}
        />
      )}

      {/* MATCH END SCREEN: BOOYAH! / ELIMINATED */}
      {hud && (phase === 'victory' || phase === 'defeat') && hud.matchStats && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/58 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0d141c]/96 border border-white/20 p-6 flex flex-col items-center text-center shadow-2xl">
            <div
              className={`font-display text-5xl font-bold tracking-wider ${
                phase === 'victory' ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {phase === 'victory' ? 'BOOYAH!' : `#${hud.matchStats.rank} এলিমিনেটেড`}
            </div>
            <p className="text-sm text-white/75 mt-1">
              {phase === 'victory'
                ? 'অভিনন্দন! তুমি সবাইকে হারিয়ে চ্যাম্পিয়ন হয়েছো!'
                : `মোট ${hud.matchStats.totalPlayers} জনের মধ্যে #${hud.matchStats.rank} স্থানে শেষ`}
            </p>

            {hud.matchStats.isNewKillRecord && (
              <div className="mt-2 px-3 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-xs font-bold text-amber-300">
                নতুন সর্বোচ্চ কিল রেকর্ড!
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-3 my-5">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[11px] text-white/60">কিল (Eliminations)</div>
                <div className="font-hud text-2xl font-bold text-amber-400 mt-0.5">
                  {hud.matchStats.kills}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[11px] text-white/60">হেডশট</div>
                <div className="font-hud text-2xl font-bold text-red-400 mt-0.5">
                  {hud.matchStats.headshots}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[11px] text-white/60">মোট ড্যামেজ</div>
                <div className="font-hud text-2xl font-bold text-white mt-0.5">
                  {hud.matchStats.damage}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[11px] text-white/60">টিকে থাকার সময়</div>
                <div className="font-hud text-2xl font-bold text-emerald-400 mt-0.5">
                  {Math.floor(hud.matchStats.survivalTime / 60)}:
                  {String(hud.matchStats.survivalTime % 60).padStart(2, '0')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full">
              <button
                onClick={handleReturnLobby}
                className="flex-1 py-3 rounded-xl bg-white/10 border border-white/20 text-white font-bold text-sm hover:bg-white/20 transition-colors cursor-pointer"
              >
                লবিতে ফিরুন
              </button>
              <button
                onClick={handleStart}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-600 text-slate-950 font-bold text-sm hover:brightness-110 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>আবার খেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS / PAUSE MODAL */}
      {showPause && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0d141c]/98 border border-white/20 p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-white">সেটিংস</h2>
              <button
                onClick={() => setShowPause(false)}
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-white/85">
                <span>মাউস/ক্যামেরা সেনসিটিভিটি</span>
                <span className="font-hud text-amber-300">{Math.round(sensitivity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.05}
                value={sensitivity}
                onChange={(e) => handleSensitivity(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-sm text-white/90">
              <span>গেম সাউন্ড</span>
              <button
                onClick={handleToggleMute}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  muted ? 'bg-red-500/25 text-red-300' : 'bg-emerald-500/25 text-emerald-300'
                }`}
              >
                {muted ? 'মিউট' : 'চালু'}
              </button>
            </div>

            {phase !== 'lobby' && (
              <div className="flex gap-2.5 pt-2">
                <button
                  onClick={handleReturnLobby}
                  className="flex-1 py-2.5 rounded-lg bg-red-600/85 text-white font-bold text-xs hover:bg-red-500 cursor-pointer"
                >
                  লবিতে যান
                </button>
                <button
                  onClick={() => setShowPause(false)}
                  className="flex-1 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 cursor-pointer"
                >
                  খেলা চালিয়ে যান
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <OfflineIndicator />
      {showSplash && <SplashScreen onDone={hideSplash} />}
    </div>
  );
}
