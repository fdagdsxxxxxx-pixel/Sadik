import { useEffect, useState } from 'react';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const appUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://ais-pre-rvxrgwyn55oincrvumqwtc-16183615997.asia-southeast1.run.app';

  const handleDirectInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="group flex items-center gap-2.5 w-36 sm:w-44 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#006a4e]/90 to-[#0d141c]/95 border border-emerald-400/70 text-white hover:border-amber-400 active:scale-95 transition-all cursor-pointer shadow-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-500/25 border border-emerald-300/60 flex items-center justify-center shrink-0">
            <Download className="w-4 h-4 text-emerald-300" />
          </span>
          <div className="text-left leading-tight min-w-0">
            <div className="text-xs font-bold">ডাউনলোড</div>
            <div className="text-[10px] text-emerald-300 truncate">অ্যাপ / APK গাইড</div>
          </div>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleDirectInstall}
          title="হোম স্ক্রিনে ডাউনলোড করুন"
          className="flex items-center gap-1.5 h-10 px-3 rounded-xl bg-gradient-to-r from-[#006a4e] to-emerald-600 border border-emerald-300/60 text-white text-xs font-bold shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>ডাউনলোড</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 pointer-events-auto"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0d141c] border border-emerald-400/55 p-5 text-white shadow-2xl flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-[#006a4e] border border-emerald-300/40 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-amber-300" />
                </span>
                <div>
                  <div className="font-bold text-base text-amber-300 leading-tight">
                    SP DENger ডাউনলোড
                  </div>
                  <div className="text-[11px] text-white/65">
                    মোবাইল অ্যাপ (WebAPK) ও আসল APK তৈরির নিয়ম
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-red-500/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Direct Native Install (WebAPK on Android Chrome!) */}
            <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/40 flex flex-col gap-2">
              <div className="text-xs font-bold text-emerald-300">
                ১. সরাসরি ফোনে ইনস্টল (সবচেয়ে সহজ)
              </div>
              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  className="w-full py-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-green-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  এখনই ফোনে ইনস্টল করুন
                </button>
              ) : isIOS ? (
                <p className="text-[11.5px] text-white/85 leading-relaxed">
                  Safari-এর নিচে <strong>Share</strong> বাটনে ট্যাপ করে{' '}
                  <strong>Add to Home Screen</strong> → <strong>Add</strong> চাপুন।
                </p>
              ) : (
                <p className="text-[11.5px] text-white/85 leading-relaxed">
                  Chrome-এর ডান ওপরে <strong>⋮</strong> মেনু থেকে{' '}
                  <strong>Install app</strong> / <strong>Add to Home screen</strong> চাপুন—Android
                  এটি অটো আসল ফুলস্ক্রিন অ্যাপ (WebAPK) হিসেবে ইনস্টল করে দেবে।
                </p>
              )}
            </div>

            {/* Option 2: Honest Real Android .APK Packaging Guide */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 flex flex-col gap-2">
              <div className="text-xs font-bold text-amber-300">
                ২. আলাদা `.apk` ফাইল বানাতে চাইলে
              </div>
              <p className="text-[11.5px] text-white/80 leading-relaxed">
                ব্রাউজার থেকে সরাসরি আসল সাইন করা `.apk` ফাইল জেনারেট হয় না। আলাদা `.apk` নিতে নিচের
                লিংকটি কপি করে <strong>pwabuilder.com</strong> সাইটে পেস্ট করে{' '}
                <strong>Android Package (.apk)</strong> ডাউনলোড করুন।
              </p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={appUrl}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/55 border border-white/15 text-[11px] font-hud text-white/90"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] hover:bg-amber-400 cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'কপি হয়েছে' : 'কপি'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 text-white font-bold text-xs hover:bg-white/20 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5" />
      অফলাইন মোড চালু
    </div>
  );
}
