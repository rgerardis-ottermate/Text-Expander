import { useState, useRef } from 'react';
import { Shortcut, Category } from '../../shared/types';

interface Props {
  onClose: () => void;
  onImportComplete: () => void;
}

interface ExportData {
  version: 1;
  shortcuts: Shortcut[];
  categories: Category[];
}

export default function ImportExportModal({ onClose, onImportComplete }: Props) {
  const [mode, setMode] = useState<'export' | 'import'>('export');
  const [status, setStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      const shortcuts = await window.electronAPI.getShortcuts();
      const categories = await window.electronAPI.getCategories();

      const data: ExportData = {
        version: 1,
        shortcuts,
        categories,
      };

      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `text-expander-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);

      setStatus('Export completed!');
    } catch (error) {
      setStatus('Export failed: ' + (error as Error).message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data: ExportData = JSON.parse(text);

      if (data.version !== 1) {
        setStatus('Unsupported file version');
        return;
      }

      // Import categories first
      for (const category of data.categories) {
        const { id, ...rest } = category;
        await window.electronAPI.createCategory(rest);
      }

      // Import shortcuts (without category references since IDs change)
      for (const shortcut of data.shortcuts) {
        const { id, createdAt, updatedAt, categoryId, ...rest } = shortcut;
        await window.electronAPI.createShortcut({
          ...rest,
          categoryId: null,
        });
      }

      setStatus(`Imported ${data.shortcuts.length} shortcuts and ${data.categories.length} categories!`);
      onImportComplete();
    } catch (error) {
      setStatus('Import failed: ' + (error as Error).message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Import / Export</h2>

        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          <button
            className={mode === 'export' ? 'primary' : 'secondary'}
            onClick={() => setMode('export')}
          >
            Export
          </button>
          <button
            className={mode === 'import' ? 'primary' : 'secondary'}
            onClick={() => setMode('import')}
          >
            Import
          </button>
        </div>

        {mode === 'export' ? (
          <div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              Export all your shortcuts and categories as a JSON file.
            </p>
            <button className="primary" onClick={handleExport}>
              Download Export File
            </button>
          </div>
        ) : (
          <div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              Import shortcuts from a previously exported JSON file. Imported shortcuts will be added
              alongside existing ones.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              style={{ display: 'none' }}
            />
            <button className="primary" onClick={() => fileInputRef.current?.click()}>
              Select File to Import
            </button>
          </div>
        )}

        {status && (
          <p style={{ marginTop: 16, color: status.includes('failed') ? 'var(--danger)' : 'var(--success)' }}>
            {status}
          </p>
        )}

        <div className="form-actions">
          <button className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
