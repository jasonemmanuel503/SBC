import { useState } from 'react';
import { LuDownload, LuShare, LuX } from 'react-icons/lu';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="h-8 px-2.5 rounded-[9px] bg-[var(--p)] text-white text-[11px] font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer shrink-0"
      >
        <LuDownload size={13} />
        <span className="hidden lg:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 px-2.5 rounded-[9px] border border-[var(--line)] bg-white text-[var(--ink)] text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-[var(--bg)] cursor-pointer shrink-0"
        >
          <LuShare size={13} />
          <span className="hidden lg:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1f1a]/50 p-4">
            <div className="w-full max-w-sm rounded-[16px] bg-white p-5 shadow-2xl border border-[var(--line)]">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-extrabold text-[var(--ink)]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--mut)] hover:bg-[var(--bg)] cursor-pointer"
                >
                  <LuX size={16} />
                </button>
              </div>
              <p className="text-xs text-[var(--mut)] leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full h-9 rounded-[10px] bg-[var(--p)] text-white text-xs font-bold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
