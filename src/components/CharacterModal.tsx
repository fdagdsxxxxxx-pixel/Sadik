import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Palette, Shield, Sparkles, User } from 'lucide-react';
import { FaceVariant, getCharacterFaceDataUrl } from '../game/faces';
import {
  GUN_SKINS,
  HEADGEARS,
  HeroCharacter,
  HERO_CHARACTERS,
  OUTFITS,
  PlayerLoadout,
} from '../game/types';

interface CharacterModalProps {
  loadout: PlayerLoadout;
  initialTab?: CustomTab;
  onChange: (next: PlayerLoadout) => void;
  onSpin: (deltaX: number) => void;
  onClose: () => void;
  onPlay: () => void;
}

export type CustomTab = 'characters' | 'outfits' | 'skins';

/** Renders each character's exact unique painted face + stylized hairstyle preview */
export function HeroFacePortrait({ hero, size = 'md' }: { hero: HeroCharacter; size?: 'sm' | 'md' | 'lg' }) {
  const faceUrl = useMemo(
    () => getCharacterFaceDataUrl(hero.id as FaceVariant, hero.skinTone),
    [hero.id, hero.skinTone]
  );
  const hairHex = `#${hero.hairColor.toString(16).padStart(6, '0')}`;
  const dim = size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-10 h-10' : 'w-12 h-12';
  const imgDim = size === 'lg' ? 'w-11 h-11' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';

  return (
    <div
      className={`relative ${dim} rounded-xl overflow-hidden shrink-0 border-2 shadow-md flex items-end justify-center`}
      style={{ borderColor: hero.accentHex, backgroundColor: '#16202c' }}
    >
      {/* Hairstyle silhouette layer */}
      {hero.id === 'zara' && (
        <div
          className="absolute inset-x-1 top-1.5 bottom-0 rounded-t-xl"
          style={{ backgroundColor: hairHex }}
        />
      )}
      {hero.id === 'tania' && (
        <div
          className="absolute right-0.5 top-1.5 w-3.5 h-8 rounded-full rotate-12"
          style={{ backgroundColor: hairHex }}
        />
      )}

      {/* Actual painted face texture matching the 3D character */}
      <img
        src={faceUrl}
        alt={hero.name}
        className={`relative ${imgDim} object-cover rounded-t-md shadow-inner`}
        style={{ marginBottom: 1 }}
      />

      {/* Top hair crown */}
      <div
        className="absolute top-0 left-1.5 right-1.5 h-2.5 rounded-b-sm"
        style={{ backgroundColor: hairHex }}
      />
      {hero.id === 'arif' && (
        <div className="absolute top-0 inset-x-0 flex justify-center gap-1 pointer-events-none">
          <span className="w-2 h-2 -mt-0.5 rotate-45" style={{ backgroundColor: hairHex }} />
          <span className="w-2.5 h-2.5 -mt-1 rotate-45" style={{ backgroundColor: hairHex }} />
          <span className="w-2 h-2 -mt-0.5 rotate-45" style={{ backgroundColor: hairHex }} />
        </div>
      )}
      {hero.id === 'ronny' && (
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3 rounded-b"
          style={{ backgroundColor: hairHex }}
        />
      )}
    </div>
  );
}

export function CharacterModal({
  loadout,
  initialTab = 'characters',
  onChange,
  onSpin,
  onClose,
  onPlay,
}: CharacterModalProps) {
  const [tab, setTab] = useState<CustomTab>(initialTab);
  const dragging = useRef(false);
  const lastX = useRef(0);

  const activeHero = HERO_CHARACTERS.find((h) => h.id === loadout.characterId) || HERO_CHARACTERS[0];
  const activeOutfit = OUTFITS.find((o) => o.id === loadout.outfitId) || OUTFITS[0];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none">
      {/* Top header */}
      <div className="flex items-center justify-between px-5 py-4 pointer-events-auto">
        <button
          onClick={onClose}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0d141c]/90 border border-white/20 text-white text-sm font-semibold hover:bg-white/15 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>লবিতে ফিরুন</span>
        </button>

        <div className="text-center hidden sm:block">
          <div className="font-display text-2xl font-bold tracking-wider text-amber-400">
            ক্যারেক্টার ও ভল্ট
          </div>
          <div className="text-xs text-white/75">
            {activeHero.name} · {activeOutfit.name}
          </div>
        </div>

        <button
          onClick={onPlay}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 font-bold text-sm shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer"
        >
          ম্যাচ শুরু
        </button>
      </div>

      {/* Interactive Middle: Left Character Info, Center Open Drag-to-Rotate Showcase, Right Customization Panel */}
      <div className="flex-1 flex items-center justify-between px-5 pb-6 gap-4 min-h-0">
        {/* Left Hero Summary Panel */}
        <div className="hidden lg:flex flex-col gap-3 w-72 p-4 rounded-xl bg-[#0d141c]/88 border border-white/15 pointer-events-auto">
          <div className="flex items-center gap-3">
            <HeroFacePortrait hero={activeHero} size="lg" />
            <div>
              <div className="font-bold text-lg text-white leading-tight">{activeHero.name}</div>
              <div className="text-xs text-white/65">{activeHero.role}</div>
            </div>
          </div>
          <div className="h-[1px] bg-white/10" />
          <div>
            <div className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>স্পেশাল স্কিল: {activeHero.abilityTitle}</span>
            </div>
            <p className="text-sm text-white/85 mt-1 leading-snug">{activeHero.abilityDesc}</p>
          </div>
          <div className="text-[11px] text-white/55 pt-1">
            মাঝখানে ড্র্যাগ করে ৩৬০° ঘুরিয়ে মুখ ও ড্রেস দেখো
          </div>
        </div>

        {/* Center Open Draggable Showcase Zone (Live 3D Character!) */}
        <div
          onPointerDown={(e) => {
            dragging.current = true;
            lastX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragging.current) return;
            const dx = e.clientX - lastX.current;
            lastX.current = e.clientX;
            onSpin(dx);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          className="flex-1 h-full pointer-events-auto cursor-grab active:cursor-grabbing flex items-end justify-center pb-4"
        >
          <div className="px-3 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] text-white/80 pointer-events-none">
            ↔ ঘুরাতে ড্র্যাগ করুন
          </div>
        </div>

        {/* Right Customization Drawer */}
        <div className="w-full max-w-[360px] max-h-[78vh] flex flex-col rounded-xl bg-[#0d141c]/92 border border-white/18 overflow-hidden pointer-events-auto shadow-2xl">
          {/* Category Tabs */}
          <div className="grid grid-cols-3 border-b border-white/10 bg-black/30">
            <button
              onClick={() => setTab('characters')}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'characters'
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>ক্যারেক্টার</span>
            </button>
            <button
              onClick={() => setTab('outfits')}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'outfits'
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>ড্রেস</span>
            </button>
            <button
              onClick={() => setTab('skins')}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'skins'
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>স্কিন</span>
            </button>
          </div>

          {/* Scrollable Selection Grid */}
          <div className="p-4 overflow-y-auto flex flex-col gap-3">
            {tab === 'characters' && (
              <div className="flex flex-col gap-2.5">
                {HERO_CHARACTERS.map((hero) => {
                  const selected = loadout.characterId === hero.id;
                  return (
                    <button
                      key={hero.id}
                      onClick={() => onChange({ ...loadout, characterId: hero.id })}
                      className={`flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/18 border-amber-400'
                          : 'bg-white/5 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <HeroFacePortrait hero={hero} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white">{hero.name}</span>
                          <span className="text-[10px] text-white/60">{hero.role}</span>
                        </div>
                        <div className="text-xs text-amber-300 font-semibold mt-0.5">
                          {hero.abilityTitle}
                        </div>
                        <div className="text-[11px] text-white/70">{hero.abilityDesc}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'outfits' && (
              <div className="grid grid-cols-2 gap-2.5">
                {OUTFITS.map((outfit) => {
                  const selected = loadout.outfitId === outfit.id;
                  return (
                    <button
                      key={outfit.id}
                      onClick={() => onChange({ ...loadout, outfitId: outfit.id })}
                      className={`flex flex-col gap-2 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/18 border-amber-400'
                          : 'bg-white/5 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="flex -space-x-1.5">
                          <span
                            className="w-6 h-6 rounded-full border border-white/30"
                            style={{ backgroundColor: outfit.swatchPrimary }}
                          />
                          <span
                            className="w-6 h-6 rounded-full border border-white/30"
                            style={{ backgroundColor: outfit.swatchAccent }}
                          />
                        </div>
                        {selected && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">{outfit.name}</div>
                        <div className="text-[10px] text-white/60 mt-0.5">{outfit.tier}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'skins' && (
              <div className="flex flex-col gap-4">
                <div>
                  <div className="text-xs font-bold text-white/80 mb-2">গান স্কিন (Weapon Skin)</div>
                  <div className="flex flex-col gap-2">
                    {GUN_SKINS.map((gs) => {
                      const selected = loadout.gunSkinId === gs.id;
                      return (
                        <button
                          key={gs.id}
                          onClick={() => onChange({ ...loadout, gunSkinId: gs.id })}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500/18 border-amber-400'
                              : 'bg-white/5 border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-5 h-5 rounded-full border border-white/30"
                              style={{ backgroundColor: gs.swatch }}
                            />
                            <span className="text-xs font-semibold text-white">{gs.name}</span>
                          </div>
                          {selected && <Check className="w-4 h-4 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-white/80 mb-2">হেডগিয়ার / স্টাইল</div>
                  <div className="flex flex-col gap-2">
                    {HEADGEARS.map((hg) => {
                      const selected = loadout.headgearId === hg.id;
                      return (
                        <button
                          key={hg.id}
                          onClick={() => onChange({ ...loadout, headgearId: hg.id })}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500/18 border-amber-400'
                              : 'bg-white/5 border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div className="text-left">
                            <div className="text-xs font-semibold text-white">{hg.name}</div>
                            <div className="text-[10px] text-white/60">{hg.desc}</div>
                          </div>
                          {selected && <Check className="w-4 h-4 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
