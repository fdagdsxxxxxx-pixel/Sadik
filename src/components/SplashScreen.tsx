import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

/** Brief Free Fire-style launch splash screen shown when opening from Home Screen */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [pct, setPct] = useState(12);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 950;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setPct(Math.round(12 + p * 88));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setFading(true);
        window.setTimeout(onDone, 280);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between p-6 bg-gradient-to-b from-[#07101c] via-[#0d1c2b] to-[#1a1512] transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top BD Edition Tag */}
      <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#006a4e]/85 border border-emerald-300/40 text-xs font-bold text-white">
        <span className="w-2 h-2 rounded-full bg-[#f42a41]" />
        বগুড়া, বাংলাদেশ এডিশন
      </div>

      {/* Center Iconic Fire Zone Emblem */}
      <div className="flex flex-col items-center gap-4">
        <img
          src="/icon.svg"
          alt="Fire Zone"
          className="w-24 h-24 rounded-2xl shadow-[0_0_40px_rgba(245,158,11,0.5)] border-2 border-amber-400/70"
        />
        <div className="text-center">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-amber-400 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
            SP DENger
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-white/75 tracking-wider mt-1">
            ৩ডি ব্যাটেল রয়্যাল · ফুলস্ক্রিন মোবাইল গেম
          </p>
        </div>
      </div>

      {/* Bottom Free Fire-style Loading Bar */}
      <div className="w-full max-w-sm flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-bold text-white/85">
          <span>লবি লোড হচ্ছে...</span>
          <span className="font-hud text-amber-400">{pct}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-white/12 border border-white/15 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
