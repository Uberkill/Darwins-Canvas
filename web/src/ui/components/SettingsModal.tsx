import { EmergencyResetButton } from './EmergencyResetButton';
import { CheckForUpdatesButton } from './CheckForUpdatesButton';
import { SettingsControls } from './SettingsControls';

interface SettingsModalProps {
  onClose: () => void;
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  return (
    <div className="pause-menu-content" style={{ textAlign: 'left', width: '100%', maxWidth: '400px', margin: '0 auto' }}>
      <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '2.5rem', marginBottom: '16px', textAlign: 'center', color: 'var(--color-text)' }}>Settings</h2>

      <SettingsControls />

      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'flex-end', 
        marginTop: '24px', 
        borderTop: '2px solid var(--color-border)', 
        paddingTop: '24px' 
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <CheckForUpdatesButton />
          <EmergencyResetButton />
        </div>
        <button className="btn-massive" onClick={onClose} style={{ fontSize: '1.2rem', padding: '12px 32px' }}>
          Done
        </button>
      </div>
    </div>
  );
}
