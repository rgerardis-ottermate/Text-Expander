import { useState } from 'react';
import { AppSettings } from '../../shared/types';

interface Props {
  settings: AppSettings;
  onUpdate: (data: Partial<AppSettings>) => Promise<AppSettings>;
}

export default function SettingsPanel({ settings, onUpdate }: Props) {
  const [prefix, setPrefix] = useState(settings.prefix);
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [maxNestingDepth, setMaxNestingDepth] = useState(settings.maxNestingDepth);
  const [undoHotkey, setUndoHotkey] = useState(settings.undoHotkey);
  const [launchOnStartup, setLaunchOnStartup] = useState(settings.launchOnStartup);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    await onUpdate({
      prefix,
      dateFormat,
      maxNestingDepth,
      undoHotkey,
      launchOnStartup,
    });
    window.electronAPI.notifySettingsChanged();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>Settings</h2>
      <div className="settings-grid">
        <div className="form-group">
          <label>Trigger Prefix</label>
          <input
            type="text"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder="e.g. ;;"
          />
          <small style={{ color: 'var(--text-secondary)', marginTop: 4, display: 'block' }}>
            Used for shortcuts that require a prefix (e.g., typing {prefix}btw)
          </small>
        </div>

        <div className="form-group">
          <label>Date Format</label>
          <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
            <option value="YYYY-MM-DD">YYYY-MM-DD (2024-01-15)</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY (01/15/2024)</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY (15/01/2024)</option>
            <option value="MMMM D, YYYY">MMMM D, YYYY (January 15, 2024)</option>
            <option value="MMM D, YYYY">MMM D, YYYY (Jan 15, 2024)</option>
            <option value="D MMMM YYYY">D MMMM YYYY (15 January 2024)</option>
          </select>
          <small style={{ color: 'var(--text-secondary)', marginTop: 4, display: 'block' }}>
            Format used when expanding {'{{date}}'} placeholder
          </small>
        </div>

        <div className="form-group">
          <label>Max Nesting Depth</label>
          <input
            type="number"
            value={maxNestingDepth}
            onChange={(e) => setMaxNestingDepth(parseInt(e.target.value) || 1)}
            min={1}
            max={50}
          />
          <small style={{ color: 'var(--text-secondary)', marginTop: 4, display: 'block' }}>
            Maximum depth for nested/chained shortcut resolution
          </small>
        </div>

        <div className="form-group">
          <label>Undo Hotkey</label>
          <input
            type="text"
            value={undoHotkey}
            onChange={(e) => setUndoHotkey(e.target.value)}
            placeholder="e.g. Ctrl+Shift+Z"
          />
          <small style={{ color: 'var(--text-secondary)', marginTop: 4, display: 'block' }}>
            Global hotkey to undo the last expansion
          </small>
        </div>

        <div className="form-group">
          <div className="checkbox-group">
            <input
              type="checkbox"
              id="launchOnStartup"
              checked={launchOnStartup}
              onChange={(e) => setLaunchOnStartup(e.target.checked)}
            />
            <label htmlFor="launchOnStartup" style={{ marginBottom: 0 }}>
              Launch on Windows startup
            </label>
          </div>
        </div>

        <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
          <button className="primary" onClick={handleSave}>
            {saved ? 'Saved!' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}
