import { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Heart,
  Pause,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
  ArrowUp,
  ChevronDown,
  Footprints,
  Package,
  Skull,
  Users,
} from 'lucide-react';
import { FireZoneEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';
import { WEAPONS } from '../game/weapons';
import { BigMapModal, MapWaypoint, Minimap } from './Minimap';
import { GlooWallIcon, MedkitIcon, WeaponSilhouette } from './WeaponIcons';

interface GameHudProps {
  hud: HudSnapshot;
  engineRef: React.RefObject<FireZoneEngine | null>;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function GameHud({ hud, engineRef, muted, onToggleMute, onPause }: GameHudProps) {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const fireLastPos = useRef({ x: 0, y: 0 });
  const [fireActive, setFireActive] = useState(false);
  const [showBigMap, setShowBigMap] = useState(false);
  const [mapPin, setMapPin] = useState<MapWaypoint | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyM') {
        e.preventDefault();
        setShowBigMap((prev) => !prev);
      } else if (e.code === 'Escape') {
        setShowBigMap(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const epPct = Math.max(0, Math.min(100, (hud.ep / hud.maxEp) * 100));
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 28 ? '#f59e0b' : '#ef4444';

  const activeWeapon = hud.slots[hud.activeSlot];
  const activeDef = activeWeapon ? WEAPONS[activeWeapon.id] : null;

  // Virtual Joystick handlers (works smoothly for both touch & mouse!)
  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setMoveInput(dx / maxR, dy / maxR);
  };

  const resetJoystick = () => {
    joyActiveId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setMoveInput(0, 0);
  };

  // Compass bearing calculation
  const deg = ((-hud.playerYaw * 180) / Math.PI + 360) % 360;
  const cardinal =
    deg >= 337.5 || deg < 22.5
      ? 'S'
      : deg < 67.5
      ? 'SE'
      : deg < 112.5
      ? 'E'
      : deg < 157.5
      ? 'NE'
      : deg < 202.5
      ? 'N'
      : deg < 247.5
      ? 'NW'
      : deg < 292.5
      ? 'W'
      : 'SW';

  return (
    <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Safe Zone storm edge warning overlay */}
      {!hud.inSafeZone && hud.phase === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none animate-zone-edge"
          style={{
            boxShadow: 'inset 0 0 90px 28px rgba(6, 182, 212, 0.55)',
          }}
        />
      )}

      {/* Damage red edge flash */}
      {hud.damageDirAngle !== null && (
        <div
          key={hud.damageFlashId}
          className="fixed inset-0 pointer-events-none animate-hit-flash"
          style={{
            boxShadow: 'inset 0 0 75px 22px rgba(239, 68, 68, 0.5)',
          }}
        />
      )}

      {/* AWM Sniper Scope Fullscreen Reticle */}
      {hud.scopedOverlay && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 28%, rgba(5,10,16,0.96) 36%)',
            }}
          />
          <div className="relative w-[56vmin] h-[56vmin] rounded-full border-2 border-amber-400/70">
            <div className="absolute top-1/2 left-0 right-0 h-[1.5px] bg-black/85 -translate-y-1/2" />
            <div className="absolute left-1/2 top-0 bottom-0 w-[1.5px] bg-black/85 -translate-x-1/2" />
            <div className="absolute top-1/2 left-1/2 w-2 h-2 rounded-full bg-red-500 -translate-x-1/2 -translate-y-1/2" />
          </div>
        </div>
      )}

      {/* Center Dynamic Tactical Crosshair & Hitmarker */}
      {hud.phase === 'playing' && !hud.scopedOverlay && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          {/* Center dot */}
          <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_3px_#000]" />
          {/* 4 expanding brackets */}
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/95 shadow-[0_0_2px_#000]"
            style={{ bottom: `${hud.crosshairSpread}px` }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-white/95 shadow-[0_0_2px_#000]"
            style={{ top: `${hud.crosshairSpread}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95 shadow-[0_0_2px_#000]"
            style={{ right: `${hud.crosshairSpread}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-white/95 shadow-[0_0_2px_#000]"
            style={{ left: `${hud.crosshairSpread}px` }}
          />

          {/* Crisp Hitmarker X */}
          {hud.hitMarker !== 'none' && (
            <svg
              key={hud.hitMarkerId}
              viewBox="0 0 36 36"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 animate-hit-flash"
            >
              <g
                stroke={hud.hitMarker === 'body' ? '#ffffff' : '#ef4444'}
                strokeWidth={hud.hitMarker === 'kill' ? '3.5' : '2.4'}
                strokeLinecap="round"
              >
                <line x1="6" y1="6" x2="14" y2="14" />
                <line x1="30" y1="6" x2="22" y2="14" />
                <line x1="6" y1="30" x2="14" y2="22" />
                <line x1="30" y1="30" x2="22" y2="22" />
              </g>
            </svg>
          )}
        </div>
      )}

      {/* Floating World-to-Screen Damage Numbers (Free Fire red headshot numbers!) */}
      {hud.damagePopups.map((p) => (
        <div
          key={p.id}
          className="fixed pointer-events-none animate-dmg-pop font-hud font-bold leading-none"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            color: p.headshot ? '#ef4444' : '#facc15',
            fontSize: p.headshot ? '26px' : '19px',
            textShadow: '0 2px 4px rgba(0,0,0,0.95)',
          }}
        >
          {p.amount}
          {p.headshot && <span className="block text-[9px] text-red-400 tracking-wider text-center">HEAD</span>}
        </div>
      ))}

      {/* Directional Damage Arc Indicator */}
      {hud.damageDirAngle !== null && (
        <div
          className="fixed top-1/2 left-1/2 w-28 h-28 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ transform: `translate(-50%, -50%) rotate(${(-hud.damageDirAngle * 180) / Math.PI}deg)` }}
        >
          <div className="mx-auto w-10 h-2 rounded-full bg-red-500/90 shadow-[0_0_12px_rgba(239,68,68,0.9)]" />
        </div>
      )}

      {/* TOP-LEFT: Minimap + Zone Info */}
      <div className="fixed top-3 left-3 flex flex-col gap-2">
        <Minimap hud={hud} pin={mapPin} onOpenBigMap={() => setShowBigMap(true)} />
      </div>

      {/* TOP-CENTER: Compass & Contextual Alerts */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-3 px-4 py-1 rounded-lg bg-[#0d141c]/85 border border-white/15 font-hud text-xs text-white">
          <span className="text-white/50">W</span>
          <span className="text-amber-400 font-bold text-sm min-w-[28px] text-center">{cardinal}</span>
          <span className="text-white/50">E</span>
          <span className="text-white/30">·</span>
          <span className="text-white/80">{Math.round(deg)}°</span>
        </div>

        {/* Parachute drop altitude banner */}
        {hud.phase === 'dropping' && (
          <div className="px-4 py-1.5 rounded-lg bg-amber-500/95 text-slate-950 font-bold text-sm shadow-lg">
            প্যারাসুট ল্যান্ডিং · উচ্চতা {hud.dropAltitude}m (WASD দিক · Shift ফাস্ট ডাইভ)
          </div>
        )}

        {/* Safe Zone Warning */}
        {hud.phase === 'playing' && !hud.inSafeZone && (
          <div className="px-3.5 py-1 rounded-lg bg-cyan-600/95 text-white text-xs font-bold shadow-lg">
            সেফ জোনের বাইরে! সাদা বৃত্তের দিকে দৌড়াও
          </div>
        )}

        {/* Airdrop Incoming Alert */}
        {hud.airdropAlert && (
          <div className="px-4 py-1 rounded-lg bg-red-600/95 text-white text-xs font-bold shadow-lg">
            এয়ারড্রপ আসছে! মিনি ম্যাপে লাল বক্স দেখো
          </div>
        )}

        {/* Kill / Streak Banner */}
        {hud.killBanner && (
          <div
            key={hud.killBanner.id}
            className="mt-4 flex flex-col items-center animate-kill-banner"
          >
            <span className="font-display text-3xl sm:text-4xl font-bold text-amber-400 drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
              {hud.killBanner.text}
            </span>
            <span className="text-xs font-semibold text-white bg-black/75 px-3 py-0.5 rounded-md mt-0.5">
              {hud.killBanner.sub}
            </span>
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Alive / Kills / Settings / Kill Feed */}
      <div className="fixed top-3 right-3 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-[#0d141c]/90 border border-white/15 font-hud">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] text-white/65">জীবিত</span>
              <span className="text-base font-bold text-white leading-none">{hud.alive}</span>
            </div>
            <span className="w-[1px] h-4 bg-white/15" />
            <div className="flex items-center gap-1.5">
              <Skull className="w-3.5 h-3.5 text-red-400" />
              <span className="text-[11px] text-white/65">কিল</span>
              <span className="text-base font-bold text-amber-400 leading-none">{hud.kills}</span>
            </div>
          </div>

          <button
            onClick={onToggleMute}
            title={muted ? 'সাউন্ড চালু' : 'মিউট'}
            className="w-9 h-9 rounded-lg bg-[#0d141c]/90 border border-white/15 flex items-center justify-center text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onPause}
            title="পজ"
            className="w-9 h-9 rounded-lg bg-[#0d141c]/90 border border-white/15 flex items-center justify-center text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Live Kill Feed */}
        <div className="flex flex-col items-end gap-1 pointer-events-none max-w-[230px]">
          {hud.killFeed.map((entry) => (
            <div
              key={entry.id}
              className={`px-2.5 py-1 rounded text-[11px] leading-tight flex items-center gap-1.5 ${
                entry.isPlayerKiller
                  ? 'bg-amber-600/88 text-white font-semibold'
                  : entry.isPlayerVictim
                  ? 'bg-red-700/88 text-white font-semibold'
                  : 'bg-[#0d141c]/78 text-white/88'
              }`}
            >
              <span className="truncate max-w-[78px]">{entry.killer}</span>
              <span className={entry.headshot ? 'text-red-200 font-bold' : 'text-amber-300'}>
                {entry.headshot ? 'HS' : entry.weapon}
              </span>
              <span className="truncate max-w-[72px] opacity-85">{entry.victim}</span>
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM-LEFT: Virtual Joystick + Sprint + Medkit & Gloo Wall Buttons */}
      <div className="fixed bottom-4 left-4 flex items-end gap-3 pointer-events-auto">
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => engineRef.current?.toggleAutoSprint()}
            title="দৌড়ানো (Sprint)"
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
              hud.sprinting
                ? 'bg-amber-500 border-white text-slate-950'
                : 'bg-[#0d141c]/88 border-white/25 text-white/90 hover:border-amber-400'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>দৌড়</span>
          </button>

          {/* Virtual Movement Joystick */}
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              joyActiveId.current = e.pointerId;
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyActiveId.current === e.pointerId) {
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (joyActiveId.current === e.pointerId) {
                resetJoystick();
              }
            }}
            onPointerCancel={resetJoystick}
            className="relative w-28 h-28 rounded-full bg-black/38 border-2 border-white/25 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          >
            <span className="absolute top-1.5 text-[9px] font-hud text-white/40">W</span>
            <span className="absolute bottom-1.5 text-[9px] font-hud text-white/40">S</span>
            <span className="absolute left-2 text-[9px] font-hud text-white/40">A</span>
            <span className="absolute right-2 text-[9px] font-hud text-white/40">D</span>
            <div
              className="w-11 h-11 rounded-full bg-white/75 border-2 border-amber-400 shadow-lg pointer-events-none"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>
        </div>

        {/* Utility Buttons: Medkit & Gloo Wall */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => engineRef.current?.deployGlooWall()}
            disabled={hud.glooWalls <= 0}
            className="relative flex items-center gap-1.5 px-2.5 h-12 rounded-xl bg-[#0d141c]/90 border border-cyan-400/50 text-white hover:bg-cyan-950/90 active:scale-95 transition-transform disabled:opacity-40 cursor-pointer"
          >
            <GlooWallIcon className="w-6 h-6 shrink-0" />
            <div className="text-left leading-tight">
              <div className="font-hud text-sm font-bold text-cyan-300">{hud.glooWalls}</div>
              <div className="text-[9px] text-white/60">গ্লু [G]</div>
            </div>
          </button>

          <button
            onClick={() => engineRef.current?.useMedkit()}
            disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
            className="relative flex items-center gap-1.5 px-2.5 h-12 rounded-xl bg-[#0d141c]/90 border border-emerald-400/50 text-white hover:bg-emerald-950/90 active:scale-95 transition-transform disabled:opacity-40 cursor-pointer"
          >
            <MedkitIcon className="w-6 h-6 shrink-0" />
            <div className="text-left leading-tight">
              <div className="font-hud text-sm font-bold text-emerald-300">{hud.medkits}</div>
              <div className="text-[9px] text-white/60">হিল [H]</div>
            </div>
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER: Health Bar (HP), EP Bar, Armor & Action Progress */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[270px] sm:w-[320px] pointer-events-none">
        {/* Nearby Loot Pickup Prompt Button */}
        {hud.lootPrompt && (
          <button
            onClick={() => engineRef.current?.triggerLoot()}
            className="pointer-events-auto mb-1 flex items-center gap-2 px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs shadow-lg hover:bg-amber-400 active:scale-95 cursor-pointer"
          >
            <Package className="w-4 h-4" />
            <span>{hud.lootPrompt.label}</span>
            <span className="opacity-75">· {hud.lootPrompt.sublabel}</span>
          </button>
        )}

        {/* Reload / Healing Channel Progress Bar */}
        {(hud.reloading || hud.healing) && (
          <div className="w-full px-3 py-1 rounded-md bg-[#0d141c]/90 border border-white/20">
            <div className="flex justify-between text-[10px] font-semibold text-amber-300 mb-0.5">
              <span>{hud.healing ? 'মেডকিট ব্যবহার হচ্ছে...' : 'রিলোড হচ্ছে...'}</span>
              <span className="font-hud">
                {Math.round((hud.healing ? hud.healProgress : hud.reloadProgress) * 100)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className={`h-full ${hud.healing ? 'bg-emerald-400' : 'bg-amber-400'}`}
                style={{ width: `${(hud.healing ? hud.healProgress : hud.reloadProgress) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Vest & Helmet mini status row */}
        <div className="w-full flex items-center justify-between px-1 text-[11px] font-hud">
          <div className="flex items-center gap-2 text-white/90">
            <span className="flex items-center gap-1">
              <Shield className={`w-3.5 h-3.5 ${hud.vestLv >= 3 ? 'text-amber-400' : hud.vestLv === 2 ? 'text-blue-400' : 'text-white/50'}`} />
              <span>ভেস্ট Lv.{hud.vestLv}</span>
            </span>
            <span className="text-white/30">·</span>
            <span className={hud.helmetLv >= 3 ? 'text-amber-400' : hud.helmetLv === 2 ? 'text-blue-400' : 'text-white/75'}>
              হেলমেট Lv.{hud.helmetLv}
            </span>
          </div>
          {hud.ep > 0 && (
            <span className="text-amber-300 font-bold">EP {hud.ep}</span>
          )}
        </div>

        {/* EP Bar (Golden Mushroom Regeneration) */}
        <div className="w-full h-2 rounded-sm bg-[#0d141c]/90 border border-white/15 overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-[width] duration-150"
            style={{ width: `${epPct}%` }}
          />
        </div>

        {/* Primary Health Bar (হেলথ বার) */}
        <div className="relative w-full h-7 rounded-md bg-[#0d141c]/92 border border-white/25 overflow-hidden shadow-lg">
          <div
            className="h-full transition-[width,background-color] duration-150"
            style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
          />
          <div className="absolute inset-0 flex items-center justify-between px-3">
            <div className="flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-white fill-white" />
              <span className="text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                HP
              </span>
            </div>
            <span className="font-hud text-sm font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM-RIGHT: Weapon Loadout Slots + Iconic Fire Button & Action Controls */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2.5 pointer-events-auto">
        {/* 3 Weapon Slots */}
        <div className="flex items-center gap-1.5">
          {hud.slots.map((slot, idx) => {
            const active = idx === hud.activeSlot;
            const def = slot ? WEAPONS[slot.id] : null;
            return (
              <button
                key={idx}
                onClick={() => engineRef.current?.selectSlot(idx)}
                disabled={!slot}
                className={`relative flex flex-col items-center justify-between px-2 py-1.5 rounded-lg border min-w-[76px] h-[54px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/22 border-amber-400 text-white'
                    : slot
                    ? 'bg-[#0d141c]/88 border-white/15 text-white/75 hover:border-white/40'
                    : 'bg-[#0d141c]/45 border-white/10 text-white/30 cursor-default'
                }`}
              >
                <span className="self-start text-[9px] font-hud leading-none opacity-75">
                  {idx + 1} · {def ? def.name : 'খালি'}
                </span>
                {slot && (
                  <>
                    <WeaponSilhouette id={slot.id} className="w-12 h-5 -my-0.5" />
                    <span className="font-hud text-[10px] leading-none font-bold text-amber-300">
                      {slot.ammo}/{slot.reserve}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Action Cluster: Scope, Jump, Crouch, Reload + Prominent FIRE BUTTON */}
        <div className="flex items-end gap-2.5">
          {/* Secondary tactical buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => engineRef.current?.toggleAds()}
              title="স্কোপ (Right Click / Q)"
              className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                hud.ads
                  ? 'bg-amber-500 border-white text-slate-950'
                  : 'bg-[#0d141c]/88 border-white/30 text-white hover:border-amber-400'
              }`}
            >
              <Crosshair className="w-5 h-5" />
              <span className="text-[8px] font-bold leading-none mt-0.5">স্কোপ</span>
            </button>

            <button
              onClick={() => engineRef.current?.triggerReload()}
              title="রিলোড (R)"
              className="w-12 h-12 rounded-full bg-[#0d141c]/88 border-2 border-white/30 text-white hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center cursor-pointer"
            >
              <RotateCw className={`w-4 h-4 ${hud.reloading ? 'animate-spin text-amber-400' : ''}`} />
              <span className="text-[8px] font-bold leading-none mt-0.5">রিলোড</span>
            </button>

            <button
              onClick={() => engineRef.current?.triggerJump()}
              title="জাম্প (Space)"
              className="w-12 h-12 rounded-full bg-[#0d141c]/88 border-2 border-white/30 text-white hover:border-amber-400 active:scale-95 flex flex-col items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[8px] font-bold leading-none">জাম্প</span>
            </button>

            <button
              onClick={() => engineRef.current?.toggleCrouch()}
              title="ক্রাউচ (C)"
              className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                hud.crouching
                  ? 'bg-amber-500 border-white text-slate-950'
                  : 'bg-[#0d141c]/88 border-white/30 text-white hover:border-amber-400'
              }`}
            >
              <ChevronDown className="w-5 h-5" />
              <span className="text-[8px] font-bold leading-none">বসা</span>
            </button>
          </div>

          {/* Iconic Large Free Fire Circular FIRE BUTTON (ফায়ার বাটন + Drag-to-Aim!) */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              firePointerId.current = e.pointerId;
              fireLastPos.current = { x: e.clientX, y: e.clientY };
              setFireActive(true);
              engineRef.current?.setFireHeld(true);
            }}
            onPointerMove={(e) => {
              if (firePointerId.current !== e.pointerId) return;
              const dx = e.clientX - fireLastPos.current.x;
              const dy = e.clientY - fireLastPos.current.y;
              fireLastPos.current = { x: e.clientX, y: e.clientY };
              engineRef.current?.addLookDelta(dx, dy);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              firePointerId.current = null;
              setFireActive(false);
              engineRef.current?.setFireHeld(false);
            }}
            onPointerCancel={() => {
              firePointerId.current = null;
              setFireActive(false);
              engineRef.current?.setFireHeld(false);
            }}
            aria-label="ফায়ার বাটন"
            className={`w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center shadow-[0_6px_24px_rgba(239,68,68,0.45)] touch-none cursor-pointer transition-transform ${
              fireActive
                ? 'bg-red-600 border-amber-300 scale-95'
                : 'bg-gradient-to-b from-amber-500 to-red-600 border-white/90 hover:brightness-110'
            }`}
          >
            <Crosshair className="w-9 h-9 text-white stroke-[2.4]" />
            <span className="text-[11px] font-bold text-white leading-none mt-1 tracking-wide">
              ফায়ার
            </span>
          </button>
        </div>

        {/* Tiny compact ammo readout on active gun */}
        {activeDef && activeWeapon && (
          <div className="text-[10px] text-white/65 font-hud hidden sm:block">
            {activeDef.name} · {activeWeapon.ammo} / {activeWeapon.reserve} · LMB / ফায়ার বাটন
          </div>
        )}
      </div>

      {/* Expandable Full-Screen Bogura Tactical Big Map */}
      {showBigMap && (
        <BigMapModal
          hud={hud}
          pin={mapPin}
          onSetPin={setMapPin}
          onClose={() => setShowBigMap(false)}
        />
      )}
    </div>
  );
}
