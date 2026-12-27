import React, { useState } from 'react';
import { MapPin, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { HudSnapshot } from '../game/types';
import { ISLAND_RADIUS, LANDMARKS, MAP_HALF } from '../game/world';

export interface MapWaypoint {
  x: number;
  z: number;
}

interface MinimapProps {
  hud: HudSnapshot;
  pin?: MapWaypoint | null;
  onOpenBigMap?: () => void;
}

interface BigMapModalProps {
  hud: HudSnapshot;
  pin: MapWaypoint | null;
  onSetPin: (pin: MapWaypoint | null) => void;
  onClose: () => void;
}

function nczSafe(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Shared SVG tactical map renderer used by both the small Minimap and expandable BigMapModal */
function IslandMapSvg({
  hud,
  size,
  pin,
  large,
  zoom = 1,
  maskId,
}: {
  hud: HudSnapshot;
  size: number;
  pin?: MapWaypoint | null;
  large: boolean;
  zoom?: number;
  maskId: string;
}) {
  const toMap = (coord: number) => ((coord + MAP_HALF) / (MAP_HALF * 2)) * size;
  const toRad = (r: number) => (r / (MAP_HALF * 2)) * size;

  const px = toMap(hud.playerX);
  const pz = toMap(hud.playerZ);
  // yaw = 0 faces +Z (down on SVG), rotate so cone points in player look direction
  const headingDeg = (-hud.playerYaw * 180) / Math.PI;

  const zcx = toMap(hud.zoneCenterX);
  const zcz = toMap(hud.zoneCenterZ);
  const zr = Math.max(2, toRad(hud.zoneRadius));

  const nzcx = toMap(hud.nextZoneCenterX);
  const nzcz = toMap(hud.nextZoneCenterZ);
  const nzr = Math.max(2, toRad(hud.nextZoneRadius));

  // Zoomed viewBox centered around the player (for Free Fire-style Big Map zoom!)
  const vbW = size / zoom;
  const vbH = size / zoom;
  const vbX = zoom > 1 ? Math.max(0, Math.min(size - vbW, px - vbW / 2)) : 0;
  const vbY = zoom > 1 ? Math.max(0, Math.min(size - vbH, pz - vbH / 2)) : 0;

  return (
    <svg viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`} className="w-full h-full block select-none">
      <defs>
        <mask id={maskId}>
          <rect width={size} height={size} fill="white" />
          <circle cx={zcx} cy={zcz} r={zr} fill="black" />
        </mask>
      </defs>

      {/* Subtle ocean grid on large map */}
      {large &&
        [0.25, 0.5, 0.75].map((t) => (
          <g key={t} stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1">
            <line x1={size * t} y1={0} x2={size * t} y2={size} />
            <line x1={0} y1={size * t} x2={size} y2={size * t} />
          </g>
        ))}

      {/* Island coastline & sandy beach */}
      <circle cx={size / 2} cy={size / 2} r={toRad(ISLAND_RADIUS)} fill="#d9c293" />
      <circle cx={size / 2} cy={size / 2} r={toRad(ISLAND_RADIUS - 7)} fill="#568740" />

      {/* Karatoya River visual channel on the west side of Bogura */}
      <path
        d={`M ${toMap(-76)} ${toMap(-54)} Q ${toMap(-58)} ${toMap(0)} ${toMap(-70)} ${toMap(38)} Q ${toMap(-74)} ${toMap(62)} ${toMap(-44)} ${toMap(90)}`}
        fill="none"
        stroke="#2286a8"
        strokeWidth={large ? 11 : 4.2}
        strokeLinecap="round"
        strokeOpacity="0.72"
      />

      {/* Elevation contours around Satmatha center */}
      <circle cx={toMap(0)} cy={toMap(-6)} r={toRad(36)} fill="#629449" />
      <circle cx={toMap(0)} cy={toMap(-6)} r={toRad(22)} fill="#6da152" />
      {large && (
        <circle
          cx={toMap(0)}
          cy={toMap(-6)}
          r={toRad(22)}
          fill="none"
          stroke="#d9f99d"
          strokeOpacity="0.24"
          strokeDasharray="4 4"
        />
      )}

      {/* Cross-island asphalt roads */}
      <line
        x1={toMap(-74)}
        y1={toMap(0)}
        x2={toMap(74)}
        y2={toMap(0)}
        stroke="#4b5563"
        strokeWidth={large ? 5 : 2.4}
      />
      <line
        x1={toMap(0)}
        y1={toMap(-68)}
        x2={toMap(0)}
        y2={toMap(72)}
        stroke="#4b5563"
        strokeWidth={large ? 5 : 2.4}
      />
      <line
        x1={toMap(-42)}
        y1={toMap(-28)}
        x2={toMap(4)}
        y2={toMap(46)}
        stroke="#4b5563"
        strokeWidth={large ? 3.5 : 1.6}
      />
      <line
        x1={toMap(46)}
        y1={toMap(-32)}
        x2={toMap(4)}
        y2={toMap(46)}
        stroke="#4b5563"
        strokeWidth={large ? 3.5 : 1.6}
      />

      {/* Satmatha roundabout circle */}
      <circle
        cx={toMap(0)}
        cy={toMap(0)}
        r={large ? 7 : 3}
        fill="#006a4e"
        stroke="#f8fafc"
        strokeWidth={large ? 1.5 : 0.8}
      />
      {large && <circle cx={toMap(0)} cy={toMap(0)} r="2.6" fill="#f42a41" />}

      {/* Landmarks dots & readable Bogura labels */}
      {LANDMARKS.map((lm) => {
        const lx = toMap(lm.x);
        const ly = toMap(lm.z);
        return (
          <g key={lm.name}>
            <rect
              x={lx - (large ? 6 : 3.5)}
              y={ly - (large ? 6 : 3.5)}
              width={large ? 12 : 7}
              height={large ? 12 : 7}
              rx={large ? 2 : 1}
              fill="#a89e8c"
              fillOpacity="0.88"
              stroke="#0f172a"
              strokeOpacity="0.65"
              strokeWidth={large ? 1 : 0.5}
            />
            <text
              x={lx}
              y={ly + (large ? 19 : 11)}
              textAnchor="middle"
              fill="#fefce8"
              fontSize={large ? 12 : 6.4}
              fontWeight="700"
              paintOrder="stroke"
              stroke="#0f172a"
              strokeWidth={large ? 3.2 : 1.5}
            >
              {lm.nameBn}
            </text>
            {large && (
              <text
                x={lx}
                y={ly + 31}
                textAnchor="middle"
                fill="#fde68a"
                fontSize="8.8"
                fontWeight="600"
                paintOrder="stroke"
                stroke="#0f172a"
                strokeWidth="2.4"
              >
                {lm.name}
              </text>
            )}
          </g>
        );
      })}

      {/* Shrinking Safe Zone blue storm ring */}
      <rect
        width={size}
        height={size}
        fill="#06b6d4"
        fillOpacity="0.34"
        mask={`url(#${maskId})`}
      />
      <circle
        cx={zcx}
        cy={zcz}
        r={zr}
        fill="none"
        stroke="#22d3ee"
        strokeWidth={large ? 2.6 : 1.6}
      />
      {/* Next Safe Zone white dashed ring */}
      <circle
        cx={nzcx}
        cy={nczSafe(nzcz, size / 2)}
        r={nzr}
        fill="none"
        stroke="#ffffff"
        strokeWidth={large ? 2 : 1.2}
        strokeDasharray={large ? '6 4' : '3 2'}
        strokeOpacity="0.95"
      />

      {/* Entities: Gloo walls, gunfire red dots, airdrop crate */}
      {hud.minimapEntities.map((ent, idx) => {
        if (ent.kind === 'player') return null;
        const ex = toMap(ent.x);
        const ez = toMap(ent.z);
        if (ent.kind === 'enemy_fire') {
          return (
            <g key={`e_${idx}`}>
              <circle cx={ex} cy={ez} r={large ? 10 : 5.5} fill="#ef4444" fillOpacity="0.35" />
              <circle
                cx={ex}
                cy={ez}
                r={large ? 4.8 : 2.8}
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth={large ? 1.2 : 0.6}
              />
            </g>
          );
        }
        if (ent.kind === 'enemy_near') {
          return (
            <circle
              key={`n_${idx}`}
              cx={ex}
              cy={ez}
              r={large ? 3.8 : 2.2}
              fill="#f97316"
              fillOpacity="0.88"
            />
          );
        }
        if (ent.kind === 'airdrop') {
          const hw = large ? 6 : 3.5;
          return (
            <rect
              key={`a_${idx}`}
              x={ex - hw}
              y={ez - hw}
              width={hw * 2}
              height={hw * 2}
              fill="#ef4444"
              stroke="#fde047"
              strokeWidth={large ? 1.8 : 1.2}
            />
          );
        }
        if (ent.kind === 'gloo') {
          return <circle key={`g_${idx}`} cx={ex} cy={ez} r={large ? 3 : 1.8} fill="#67e8f9" />;
        }
        return null;
      })}

      {/* Dashed route line from Player -> Waypoint Pin (Free Fire style!) */}
      {pin && (
        <line
          x1={px}
          y1={pz}
          x2={toMap(pin.x)}
          y2={toMap(pin.z)}
          stroke="#facc15"
          strokeWidth={large ? 2 : 1.1}
          strokeDasharray={large ? '5 4' : '2.5 2'}
          strokeOpacity="0.9"
        />
      )}

      {/* Waypoint Pin (synced between Small & Big Map!) */}
      {pin && (
        <g transform={`translate(${toMap(pin.x)}, ${toMap(pin.z)})`}>
          <circle
            cx="0"
            cy="0"
            r={large ? 11 : 5}
            fill="#facc15"
            fillOpacity="0.28"
            stroke="#facc15"
            strokeWidth={large ? 1.5 : 0.9}
          />
          <path
            d={
              large
                ? 'M0 0 C-6 -8 -7 -16 0 -16 C7 -16 6 -8 0 0 Z'
                : 'M0 0 C-3 -4.5 -3.5 -8.5 0 -8.5 C3.5 -8.5 3 -4.5 0 0 Z'
            }
            fill="#facc15"
            stroke="#0f172a"
            strokeWidth={large ? 1.4 : 0.8}
          />
          <circle cx="0" cy={large ? -10.5 : -5.5} r={large ? 2.4 : 1.2} fill="#0f172a" />
        </g>
      )}

      {/* Player direction cone + arrow */}
      <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
        <path
          d={large ? 'M0 0 L-16 36 A38 38 0 0 0 16 36 Z' : 'M0 0 L-9 20 A22 22 0 0 0 9 20 Z'}
          fill="#fef08a"
          fillOpacity="0.3"
        />
        <path
          d={large ? 'M0 10 L-7 -6 L0 -2.6 L7 -6 Z' : 'M0 6 L-4.5 -4 L0 -1.8 L4.5 -4 Z'}
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth={large ? 1.4 : 1}
        />
      </g>
    </svg>
  );
}

export function Minimap({ hud, pin, onOpenBigMap }: MinimapProps) {
  const size = 152;
  const pinDist = pin ? Math.round(Math.hypot(pin.x - hud.playerX, pin.z - hud.playerZ)) : null;

  return (
    <div className="relative flex flex-col gap-1 pointer-events-auto">
      <button
        type="button"
        onClick={onOpenBigMap}
        title="বড় ম্যাপ খুলুন (M)"
        className="group relative overflow-hidden rounded-xl border border-white/30 bg-[#0e4f68] shadow-lg cursor-pointer hover:border-amber-400 transition-colors focus:outline-none"
        style={{ width: size, height: size }}
      >
        <IslandMapSvg hud={hud} size={size} pin={pin} large={false} maskId="miniZoneMask" />

        {/* North indicator */}
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-hud font-bold text-white/90 leading-none pointer-events-none">
          N
        </span>

        {/* Bogura BD tiny top-left tag */}
        <span className="absolute top-1 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#006a4e]/90 text-[8px] font-bold text-white leading-none pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-[#f42a41]" />
          বগুড়া
        </span>

        {/* Clear expand badge */}
        <span className="absolute bottom-1 right-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/80 border border-amber-400/50 text-[8.5px] font-bold text-amber-300 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors pointer-events-none">
          <Maximize2 className="w-2.5 h-2.5" />
          বড় ম্যাপ
        </span>
      </button>

      {/* Zone countdown & Bogura location strip below minimap */}
      <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-[#0d141c]/90 border border-white/15 text-[11px] font-hud text-white/95 pointer-events-none">
        <span className="truncate max-w-[82px] font-sans font-semibold text-amber-300">
          {hud.nearestLandmark}
        </span>
        <span className={hud.zoneShrinking ? 'text-cyan-300 font-bold' : 'text-white'}>
          {hud.zoneShrinking ? 'জোন ' : 'সেফ '}
          {Math.floor(hud.zoneTimer / 60)}:{String(hud.zoneTimer % 60).padStart(2, '0')}
        </span>
      </div>

      {/* Live Pin distance chip when waypoint is placed */}
      {pinDist !== null && (
        <div className="flex items-center justify-between px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 pointer-events-none">
          <span className="flex items-center gap-1">
            <MapPin className="w-3 h-3" /> পিন দূরত্ব
          </span>
          <span className="font-hud">{pinDist}m</span>
        </div>
      )}
    </div>
  );
}

export function BigMapModal({ hud, pin, onSetPin, onClose }: BigMapModalProps) {
  const size = 380;
  const [zoom, setZoom] = useState(1);

  const px = ((hud.playerX + MAP_HALF) / (MAP_HALF * 2)) * size;
  const pz = ((hud.playerZ + MAP_HALF) / (MAP_HALF * 2)) * size;
  const vbW = size / zoom;
  const vbH = size / zoom;
  const vbX = zoom > 1 ? Math.max(0, Math.min(size - vbW, px - vbW / 2)) : 0;
  const vbY = zoom > 1 ? Math.max(0, Math.min(size - vbH, pz - vbH / 2)) : 0;

  const pinDist = pin ? Math.round(Math.hypot(pin.x - hud.playerX, pin.z - hud.playerZ)) : null;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const svgX = vbX + rx * vbW;
    const svgY = vbY + ry * vbH;
    const wx = (svgX / size) * (MAP_HALF * 2) - MAP_HALF;
    const wz = (svgY / size) * (MAP_HALF * 2) - MAP_HALF;
    onSetPin({
      x: Math.max(-ISLAND_RADIUS + 4, Math.min(ISLAND_RADIUS - 4, wx)),
      z: Math.max(-ISLAND_RADIUS + 4, Math.min(ISLAND_RADIUS - 4, wz)),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="flex flex-col gap-2.5 w-full max-w-[560px] rounded-2xl bg-[#0d141c]/97 border border-white/25 p-3.5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#006a4e] border border-emerald-300/35 text-xs font-bold text-white">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f42a41]" />
              বগুড়া, বাংলাদেশ
            </span>
            <span className="text-xs sm:text-sm font-bold text-amber-300">
              বড় ম্যাপ {pinDist !== null ? `· পিন ${pinDist}m` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {pin && (
              <button
                type="button"
                onClick={() => onSetPin(null)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30 cursor-pointer"
              >
                <MapPin className="w-3 h-3" />
                পিন সরান
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ছোট ম্যাপে ফিরুন"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-[11px] font-bold text-white hover:bg-red-500/80 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              ছোট ম্যাপ
              <X className="w-3.5 h-3.5 ml-0.5" />
            </button>
          </div>
        </div>

        {/* Quick Landmark Pin Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {LANDMARKS.map((lm) => (
            <button
              key={lm.name}
              type="button"
              onClick={() => onSetPin({ x: lm.x, z: lm.z })}
              className="shrink-0 px-2.5 py-1 rounded-md bg-white/8 border border-white/15 text-[11px] font-semibold text-white/90 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
            >
              {lm.nameBn}
            </button>
          ))}
        </div>

        {/* Interactive Big Island Map */}
        <div
          onClick={handleMapClick}
          className="relative w-full aspect-square max-h-[60vh] mx-auto overflow-hidden rounded-xl border-2 border-white/25 bg-[#0e4f68] cursor-crosshair shadow-inner"
        >
          <IslandMapSvg hud={hud} size={size} pin={pin} large={true} zoom={zoom} maskId="bigZoneMask" />

          {/* Zoom Controls (+ / -) */}
          <div
            className="absolute right-2.5 top-2.5 flex flex-col gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.4).toFixed(1)))}
              title="জুম ইন"
              className="w-8 h-8 rounded-lg bg-[#0d141c]/90 border border-white/25 flex items-center justify-center text-white hover:border-amber-400 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, +(z - 0.4).toFixed(1)))}
              title="জুম আউট"
              className="w-8 h-8 rounded-lg bg-[#0d141c]/90 border border-white/25 flex items-center justify-center text-white hover:border-amber-400 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>

          {/* Cardinal labels */}
          <span className="absolute top-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/55 text-[10px] font-hud font-bold text-white pointer-events-none">
            N · উত্তর
          </span>
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/55 text-[10px] font-hud font-bold text-white/80 pointer-events-none">
            S · দক্ষিণ
          </span>
          <span className="absolute left-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-hud font-bold text-white/80 pointer-events-none">
            W
          </span>
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-hud font-bold text-white/80 pointer-events-none">
            E
          </span>
        </div>

        {/* Compact Legend & Instruction Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/85 pt-0.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#facc15] inline-block" /> আপনি / পিন
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] inline-block" /> শত্রুর গুলি
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#22d3ee] inline-block" /> জোন
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full border border-dashed border-white inline-block" /> সেফ জোন
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#ef4444] border border-[#fde047] inline-block" /> এয়ারড্রপ
            </span>
          </div>
          <span className="text-amber-300 font-semibold">
            ট্যাপ করে পিন বসান · জুম {zoom.toFixed(1)}×
          </span>
        </div>
      </div>
    </div>
  );
}
