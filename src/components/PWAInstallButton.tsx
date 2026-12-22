import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'subtle';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'subtle' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'inline'
            ? 'inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#1A1816] text-[#1A1816] hover:bg-[#1A1816] hover:text-[#F7F3EC] transition-colors cursor-pointer whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 text-xs text-[#57524A] hover:text-[#7C2332] transition-colors cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'inline'
              ? 'inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#1A1816] text-[#1A1816] hover:bg-[#1A1816] hover:text-[#F7F3EC] transition-colors cursor-pointer whitespace-nowrap shrink-0'
              : 'inline-flex items-center gap-1.5 text-xs text-[#57524A] hover:text-[#7C2332] transition-colors cursor-pointer whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm border border-[#E0D8CB] bg-[#FCFBF8] p-6">
              <div className="flex items-start justify-between gap-4 mb-3">
                <h3 className="font-display text-xl text-[#1A1816]">Install on iPhone or iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close guide"
                  className="text-[#767066] hover:text-[#1A1816] p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-editorial text-[15px] leading-relaxed text-[#57524A]">
                1. Tap the <strong>Share</strong> icon in Safari’s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
                <br />
                3. Launch <strong>FutureFoundr</strong> anytime for offline reading.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2.5 bg-[#1A1816] text-[#F7F3EC] text-xs font-medium hover:bg-[#7C2332] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
