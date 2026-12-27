import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Coins,
  Flame,
  Gem,
  Gift,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CareerStats } from '../game/types';

export interface EventSaveState {
  claimedIds: string[];
  checkInDay: number; // 0..7 claimed count
  lastCheckInDate: string; // YYYY-MM-DD
  bonusCoins: number;
  diamonds: number;
}

export const DEFAULT_EVENT_STATE: EventSaveState = {
  claimedIds: [],
  checkInDay: 0,
  lastCheckInDate: '',
  bonusCoins: 300, // Starter welcome gift so players can enjoy the spin right away!
  diamonds: 20,
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

interface MissionDef {
  id: string;
  title: string;
  desc: string;
  progress: number;
  goal: number;
  coins: number;
  diamonds: number;
}

const DAILY_REWARDS = [
  { day: 1, label: 'দিন ১', coins: 200, diamonds: 0 },
  { day: 2, label: 'দিন ২', coins: 300, diamonds: 10 },
  { day: 3, label: 'দিন ৩', coins: 400, diamonds: 15 },
  { day: 4, label: 'দিন ৪', coins: 500, diamonds: 20 },
  { day: 5, label: 'দিন ৫', coins: 650, diamonds: 25 },
  { day: 6, label: 'দিন ৬', coins: 800, diamonds: 35 },
  { day: 7, label: 'দিন ৭', coins: 1200, diamonds: 80 },
];

const SPIN_PRIZES = [
  { label: '+100 কয়েন', coins: 100, diamonds: 0 },
  { label: '+350 কয়েন', coins: 350, diamonds: 0 },
  { label: '+15 ডায়মন্ড', coins: 0, diamonds: 15 },
  { label: '+500 কয়েন', coins: 500, diamonds: 0 },
  { label: '+30 ডায়মন্ড', coins: 0, diamonds: 30 },
  { label: '+150 কয়েন', coins: 150, diamonds: 0 },
  { label: '+800 কয়েন', coins: 800, diamonds: 0 },
  { label: '+60 ডায়মন্ড', coins: 0, diamonds: 60 },
];

export function buildMissions(career: CareerStats): MissionDef[] {
  return [
    {
      id: 'm_first_match',
      title: 'বগুড়ায় প্রথম ড্রপ',
      desc: 'মোট ১টি ম্যাচ খেলুন',
      progress: career.matches,
      goal: 1,
      coins: 250,
      diamonds: 10,
    },
    {
      id: 'm_kills_5',
      title: 'সাতমাথা ফাইটার',
      desc: 'মোট ৫টি কিল করুন',
      progress: career.kills,
      goal: 5,
      coins: 500,
      diamonds: 20,
    },
    {
      id: 'm_hs_3',
      title: 'শার্পশুটার হেডশট',
      desc: 'মোট ৩টি হেডশট মারুন',
      progress: career.headshots,
      goal: 3,
      coins: 400,
      diamonds: 35,
    },
    {
      id: 'm_booyah_1',
      title: 'বগুড়া চ্যাম্পিয়ন (BOOYAH)',
      desc: '১টি ম্যাচে প্রথম স্থান অর্জন করুন',
      progress: career.wins,
      goal: 1,
      coins: 1000,
      diamonds: 50,
    },
    {
      id: 'm_kills_15',
      title: 'মহাস্থানগড় লিজেন্ড',
      desc: 'মোট ১৫টি কিল করুন',
      progress: career.kills,
      goal: 15,
      coins: 1200,
      diamonds: 80,
    },
  ];
}

export function countClaimableEvents(career: CareerStats, state: EventSaveState): number {
  let count = 0;
  for (const m of buildMissions(career)) {
    if (m.progress >= m.goal && !state.claimedIds.includes(m.id)) count++;
  }
  const today = getTodayKey();
  if (state.lastCheckInDate !== today && state.checkInDay < DAILY_REWARDS.length) {
    count++;
  }
  return count;
}

interface EventsModalProps {
  career: CareerStats;
  state: EventSaveState;
  totalCoins: number;
  onUpdateState: (next: EventSaveState) => void;
  onClose: () => void;
}

type EventTab = 'special' | 'daily' | 'spin';

export function EventsModal({
  career,
  state,
  totalCoins,
  onUpdateState,
  onClose,
}: EventsModalProps) {
  const [tab, setTab] = useState<EventTab>('special');
  const [spinning, setSpinning] = useState(false);
  const [activeTile, setActiveTile] = useState<number | null>(null);
  const [lastWin, setLastWin] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearInterval(spinTimerRef.current);
      }
    };
  }, []);

  const missions = buildMissions(career);
  const today = getTodayKey();
  const canCheckIn = state.lastCheckInDate !== today && state.checkInDay < DAILY_REWARDS.length;
  const spinCost = 200;

  const claimMission = (m: MissionDef) => {
    if (m.progress < m.goal || state.claimedIds.includes(m.id)) return;
    onUpdateState({
      ...state,
      claimedIds: [...state.claimedIds, m.id],
      bonusCoins: state.bonusCoins + m.coins,
      diamonds: state.diamonds + m.diamonds,
    });
  };

  const claimDaily = () => {
    if (!canCheckIn) return;
    const reward = DAILY_REWARDS[state.checkInDay];
    onUpdateState({
      ...state,
      checkInDay: state.checkInDay + 1,
      lastCheckInDate: today,
      bonusCoins: state.bonusCoins + reward.coins,
      diamonds: state.diamonds + reward.diamonds,
    });
  };

  const handleSpin = () => {
    if (spinning || totalCoins < spinCost) return;
    setSpinning(true);
    setLastWin(null);
    const targetIdx = Math.floor(Math.random() * SPIN_PRIZES.length);
    let step = 0;
    const totalSteps = 16 + targetIdx;

    spinTimerRef.current = window.setInterval(() => {
      setActiveTile(step % SPIN_PRIZES.length);
      step++;
      if (step > totalSteps) {
        if (spinTimerRef.current !== null) {
          window.clearInterval(spinTimerRef.current);
          spinTimerRef.current = null;
        }
        const prize = SPIN_PRIZES[targetIdx];
        setActiveTile(targetIdx);
        setLastWin(prize.label);
        setSpinning(false);
        onUpdateState({
          ...state,
          bonusCoins: state.bonusCoins - spinCost + prize.coins,
          diamonds: state.diamonds + prize.diamonds,
        });
      }
    }, 85);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[660px] max-h-[88vh] flex flex-col rounded-2xl bg-[#0d141c]/97 border border-amber-400/40 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#006a4e]/85 via-[#132030] to-[#7c2d12]/80 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center">
              <Gift className="w-5 h-5 text-amber-300" />
            </span>
            <div>
              <div className="font-display text-lg sm:text-xl font-bold text-amber-300 leading-none">
                ইভেন্ট সেন্টার
              </div>
              <div className="text-[11px] text-white/80 mt-0.5">
                বগুড়া ফেস্টিভ্যাল · ফ্রি রিওয়ার্ড ও মিশন
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1 rounded-lg bg-black/50 border border-white/15 font-hud text-xs">
              <span className="flex items-center gap-1 text-amber-300 font-bold">
                <Coins className="w-3.5 h-3.5" /> {totalCoins}
              </span>
              <span className="flex items-center gap-1 text-cyan-300 font-bold">
                <Gem className="w-3.5 h-3.5" /> {state.diamonds}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-red-500/80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 bg-black/35 border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('special')}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
              tab === 'special'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            বগুড়া স্পেশাল
          </button>
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
              tab === 'daily'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            ডেইলি লগইন
            {canCheckIn && <span className="w-2 h-2 rounded-full bg-red-500" />}
          </button>
          <button
            type="button"
            onClick={() => setTab('spin')}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
              tab === 'spin'
                ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/10'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            লাকি স্পিন
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-3">
          {tab === 'special' && (
            <>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#006a4e]/60 to-[#0f172a] border border-emerald-400/35">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#f42a41] flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4 text-white" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">বগুড়া চ্যাম্পিয়নশিপ ইভেন্ট</div>
                    <div className="text-[11px] text-emerald-200">
                      ম্যাচ খেলে কয়েন ও ডায়মন্ড জিতে নিন
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-hud font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  লাইভ
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {missions.map((m) => {
                  const claimed = state.claimedIds.includes(m.id);
                  const ready = m.progress >= m.goal && !claimed;
                  const pct = Math.min(100, (m.progress / m.goal) * 100);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                        ready
                          ? 'bg-amber-500/12 border-amber-400/60'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {m.title}
                          </span>
                          <span className="text-[10px] font-hud text-amber-300">
                            {Math.min(m.progress, m.goal)}/{m.goal}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/65">{m.desc}</div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-1.5">
                          <div
                            className={`h-full ${claimed ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex items-center gap-2 text-[11px] font-hud">
                          <span className="text-amber-300 font-bold">+{m.coins}C</span>
                          <span className="text-cyan-300 font-bold">+{m.diamonds}D</span>
                        </div>
                        {claimed ? (
                          <span className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> নেওয়া হয়েছে
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={() => claimMission(m)}
                            className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors ${
                              ready
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                : 'bg-white/10 text-white/40 cursor-not-allowed'
                            }`}
                          >
                            ক্লেইম
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'daily' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DAILY_REWARDS.map((r, idx) => {
                  const claimed = idx < state.checkInDay;
                  const isToday = idx === state.checkInDay && canCheckIn;
                  return (
                    <div
                      key={r.day}
                      className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border text-center ${
                        idx === 6 ? 'col-span-2 sm:col-span-2' : ''
                      } ${
                        claimed
                          ? 'bg-emerald-500/15 border-emerald-400/50'
                          : isToday
                          ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-white/80">{r.label}</span>
                      <div className="flex items-center gap-1.5 text-xs font-hud font-bold">
                        <span className="text-amber-300 flex items-center gap-0.5">
                          <Coins className="w-3.5 h-3.5" /> {r.coins}
                        </span>
                        {r.diamonds > 0 && (
                          <span className="text-cyan-300 flex items-center gap-0.5">
                            <Gem className="w-3.5 h-3.5" /> {r.diamonds}
                          </span>
                        )}
                      </div>
                      {claimed && (
                        <span className="text-[10px] font-bold text-emerald-300">সম্পন্ন</span>
                      )}
                      {isToday && (
                        <span className="text-[10px] font-bold text-amber-300">আজকের পুরস্কার!</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!canCheckIn}
                onClick={claimDaily}
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${
                  canCheckIn
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110 cursor-pointer'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                {canCheckIn
                  ? `দিন ${state.checkInDay + 1} এর পুরস্কার ক্লেইম করুন`
                  : state.checkInDay >= DAILY_REWARDS.length
                  ? 'সব ৭ দিনের পুরস্কার নেওয়া হয়েছে!'
                  : 'আজকের লগইন পুরস্কার নেওয়া হয়েছে'}
              </button>
            </div>
          )}

          {tab === 'spin' && (
            <div className="flex flex-col items-center gap-3">
              <div className="grid grid-cols-4 gap-2 w-full">
                {SPIN_PRIZES.map((p, idx) => {
                  const highlighted = activeTile === idx;
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border text-center transition-all ${
                        highlighted
                          ? 'bg-amber-500/35 border-amber-300 scale-105 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                          : 'bg-white/5 border-white/12'
                      }`}
                    >
                      {p.diamonds > 0 ? (
                        <Gem className="w-5 h-5 text-cyan-300" />
                      ) : (
                        <Coins className="w-5 h-5 text-amber-400" />
                      )}
                      <span className="text-[11px] font-bold text-white leading-tight">
                        {p.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {lastWin && (
                <div className="px-4 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-300">
                  অভিনন্দন! আপনি জিতেছেন {lastWin}
                </div>
              )}

              <button
                type="button"
                disabled={spinning || totalCoins < spinCost}
                onClick={handleSpin}
                className={`flex items-center justify-center gap-2 w-full max-w-xs py-3 rounded-xl font-bold text-sm transition-all ${
                  !spinning && totalCoins >= spinCost
                    ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 text-slate-950 hover:brightness-110 cursor-pointer'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                {spinning ? 'ঘুরছে...' : `লাকি স্পিন (${spinCost} কয়েন)`}
              </button>
              <span className="text-[11px] text-white/55">
                ম্যাচ খেলে ও ইভেন্ট ক্লেইম করে কয়েন সংগ্রহ করুন
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
