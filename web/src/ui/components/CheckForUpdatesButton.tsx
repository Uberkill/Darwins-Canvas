import { useEffect, useRef, useState } from 'react';
import { RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';

export const UPDATE_AVAILABLE_EVENT = 'DARWINS_UPDATE_AVAILABLE';

export function CheckForUpdatesButton() {
  const [status, setStatus] = useState<'idle' | 'checking' | 'up-to-date' | 'update-ready' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);

  // One owned timer: overlapping checks used to leave timers that flipped the
  // status back to idle mid-check, and they kept running after unmount.
  const schedule = (fn: () => void, ms: number) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(fn, ms);
  };

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const checkForUpdates = async () => {
    if (!('serviceWorker' in navigator)) {
      setStatus('error');
      schedule(() => setStatus('idle'), 3000);
      return;
    }

    setStatus('checking');

    try {
      // `serviceWorker.ready` never resolves when no SW is active (dev server,
      // unsupported browser, broken registration) which used to leave this
      // button stuck on "Checking..." forever. Race it with a timeout.
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);

      if (!registration) {
        setStatus('error');
        schedule(() => setStatus('idle'), 3000);
        return;
      }

      const notifyUpdateReady = () => {
        window.dispatchEvent(new Event(UPDATE_AVAILABLE_EVENT));
        setStatus('update-ready');
        schedule(() => setStatus('idle'), 4000);
      };

      if (registration.waiting) {
        notifyUpdateReady();
        return;
      }

      await registration.update();

      if (registration.waiting) {
        notifyUpdateReady();
        return;
      }

      if (registration.installing) {
        const installing = registration.installing;
        const becameWaiting = await new Promise<boolean>((resolve) => {
          const timeoutId = window.setTimeout(() => resolve(Boolean(registration.waiting)), 5000);
          const onStateChange = () => {
            if (installing.state === 'installed' || installing.state === 'redundant') {
              installing.removeEventListener('statechange', onStateChange);
              window.clearTimeout(timeoutId);
              resolve(Boolean(registration.waiting) || installing.state === 'installed');
            }
          };
          installing.addEventListener('statechange', onStateChange);
        });
        if (becameWaiting) {
          notifyUpdateReady();
          return;
        }
      }

      // No waiting or installing worker found: show up-to-date feedback.
      schedule(() => {
        setStatus('up-to-date');
        schedule(() => setStatus('idle'), 3000);
      }, 800);
      
    } catch (err) {
      console.error('Failed to check for updates:', err);
      setStatus('error');
      schedule(() => setStatus('idle'), 3000);
    }
  };

  return (
    <button 
      className="settings-action-btn"
      style={{ 
        fontFamily: 'var(--font-body)', fontSize: '0.8rem', fontWeight: 800, padding: '8px 16px', 
        minHeight: '44px',
        borderRadius: '20px', background: 'transparent', color: 'var(--color-text)', border: '2px solid var(--color-border)', 
        display: 'flex', alignItems: 'center', gap: '6px', cursor: status === 'checking' ? 'default' : 'pointer',
        opacity: status === 'checking' ? 0.7 : 1,
        marginBottom: '12px'
      }}
      onClick={checkForUpdates}
      disabled={status === 'checking'}
    >
      {status === 'idle' && <><RefreshCw size={14} /> Check for Updates</>}
      {status === 'checking' && <><RefreshCw size={14} className="spin" /> Checking...</>}
      {status === 'update-ready' && <><CheckCircle size={14} color="var(--color-primary)" /> Update Ready</>}
      {status === 'up-to-date' && <><CheckCircle size={14} color="var(--color-tertiary)" /> Up to Date</>}
      {status === 'error' && <><AlertCircle size={14} color="#ff4444" /> Check Failed</>}
    </button>
  );
}
