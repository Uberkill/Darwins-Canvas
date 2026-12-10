import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { closeSaveDB } from '../../utils/saveSystem';
import { closeCollectionDB } from '../../features/collection/collectionDB';

// Only the databases owned by this app may be deleted. The site shares its
// origin (uberkill.github.io) with other projects, and IndexedDB/LocalStorage
// are origin-scoped: a blanket wipe would destroy their data too.
const APP_DATABASES = ['darwins-canvas-saves', 'DarwinCollectionDB'] as const;
const APP_STORAGE_PREFIX = 'darwins-canvas-';
const APP_SCOPE = '/Darwins-Canvas/';
const APP_CACHE_NAMES = ['darwins-canvas-audio'];

type DeleteResult = 'deleted' | 'blocked';

function deleteAppDatabase(name: string): Promise<DeleteResult> {
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.deleteDatabase(name);
    } catch {
      resolve('deleted');
      return;
    }
    // A still-open connection in another tab blocks deletion. Report it
    // instead of reloading as if the reset had worked.
    request.onsuccess = () => resolve('deleted');
    request.onerror = () => resolve('deleted');
    request.onblocked = () => resolve('blocked');
  });
}

export function EmergencyResetButton() {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  const handleEmergencyReset = async () => {
    setIsResetting(true);
    setIsBlocked(false);

    // 1. Close this tab's cached connections, otherwise the deletes block.
    await closeSaveDB();
    await closeCollectionDB();

    // 2. Wipe only this app's IndexedDB databases (Saves & Darwinpedia).
    let blocked = false;
    for (const name of APP_DATABASES) {
      if (await deleteAppDatabase(name) === 'blocked') blocked = true;
    }
    if (blocked) {
      // Do NOT reload: the data is still there, and a reload would look like
      // a successful reset.
      setIsResetting(false);
      setIsBlocked(true);
      return;
    }

    // 3. Clear only this app's persisted keys (settings), not the whole origin.
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(APP_STORAGE_PREFIX)) keys.push(key);
      }
      for (const key of keys) localStorage.removeItem(key);
    } catch (e) {
      console.error(e);
    }

    // 4. Unregister only this app's service workers.
    if ('serviceWorker' in navigator) {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          if (reg.scope.includes(APP_SCOPE)) await reg.unregister();
        }
      } catch (e) {
        console.error(e);
      }
    }

    // 5. Delete only this app's caches (precache + runtime audio cache).
    try {
      if (typeof caches !== 'undefined') {
        const cacheKeys = await caches.keys();
        for (const key of cacheKeys) {
          if (key.includes(APP_SCOPE) || APP_CACHE_NAMES.includes(key)) {
            await caches.delete(key);
          }
        }
      }
    } catch (e) {
      console.error(e);
    }

    window.location.reload();
  };

  if (isConfirming) {
    return (
      <div style={{ 
        background: 'rgba(255, 68, 68, 0.05)', 
        border: '2px solid #ff4444', 
        borderRadius: '12px', 
        padding: '16px', 
        textAlign: 'center',
        fontFamily: 'var(--font-body)',
        width: '100%'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#ff4444', marginBottom: '8px', fontWeight: 800 }}>
          <AlertTriangle size={16} />
          FACTORY RESET APP?
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-text)', marginBottom: '16px', lineHeight: '1.4' }}>
          This wipes <b>Darwin's Canvas saved games, custom creatures, settings, and caches</b>. Other apps on this site are not affected. Only do this if your game is completely broken.
        </p>
        {isBlocked && (
          <p role="alert" style={{ fontSize: '0.85rem', color: '#ff4444', fontWeight: 800, marginBottom: '16px', lineHeight: '1.4' }}>
            Another tab is still using the game's data. Close all other Darwin's Canvas tabs, then try again.
          </p>
        )}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={() => setIsConfirming(false)}
            disabled={isResetting}
            style={{ 
              flex: 1, 
              padding: '8px', 
              borderRadius: '8px', 
              border: 'none', 
              background: '#e0e0e0',
              color: '#333',
              cursor: isResetting ? 'default' : 'pointer',
              fontWeight: 'bold',
              opacity: isResetting ? 0.5 : 1
            }}>
            Cancel
          </button>
          <button 
            onClick={handleEmergencyReset}
            disabled={isResetting}
            style={{ 
              flex: 1, 
              padding: '8px', 
              borderRadius: '8px', 
              border: 'none', 
              background: '#ff4444', 
              color: 'white',
              cursor: isResetting ? 'default' : 'pointer',
              fontWeight: 'bold',
              opacity: isResetting ? 0.5 : 1
            }}>
            {isResetting ? 'Resetting...' : 'Yes, Hard Reset'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button 
      className="settings-action-btn"
      style={{ 
        fontFamily: 'var(--font-body)', fontSize: '0.8rem', fontWeight: 800, padding: '8px 16px', 
        borderRadius: '20px', background: 'transparent', color: '#ff4444', border: '2px solid #ff4444', 
        display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' 
      }}
      onClick={() => setIsConfirming(true)}
    >
      <AlertTriangle size={14} />
      Reset App
    </button>
  );
}
