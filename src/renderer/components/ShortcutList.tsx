import { useMemo } from 'react';
import { Shortcut, Category, AppSettings, getEffectiveTrigger } from '../../shared/types';

interface Props {
  shortcuts: Shortcut[];
  categories: Category[];
  settings: AppSettings | null;
  onEdit: (shortcut: Shortcut) => void;
  onDelete: (id: string) => void;
}

export default function ShortcutList({ shortcuts, categories, settings, onEdit, onDelete }: Props) {
  if (shortcuts.length === 0) {
    return (
      <div className="empty-state">
        <h2>No shortcuts yet</h2>
        <p>Create your first text shortcut to get started.</p>
      </div>
    );
  }

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach(c => map.set(c.id, c.name));
    return map;
  }, [categories]);

  return (
    <div className="shortcut-grid">
      {shortcuts.map((shortcut) => {
        const displayTrigger = settings
          ? getEffectiveTrigger(shortcut, settings)
          : shortcut.trigger;
        const categoryName = shortcut.categoryId ? (categoryMap.get(shortcut.categoryId) ?? null) : null;

        return (
          <div key={shortcut.id} className="shortcut-card">
            <div className="trigger">{displayTrigger}</div>
            <div className="expansion">{shortcut.expansion}</div>
            <div className="meta">
              {categoryName && (
                <span className="badge">{categoryName}</span>
              )}
              {shortcut.requiresPrefix && <span className="badge">Prefix</span>}
              {!shortcut.caseSensitive && <span className="badge">Case-insensitive</span>}
              {shortcut.formFields && shortcut.formFields.length > 0 && (
                <span className="badge">Form</span>
              )}
            </div>
            <div className="actions">
              <button className="secondary" onClick={() => onEdit(shortcut)}>
                Edit
              </button>
              <button className="danger" onClick={() => {
                if (!confirm('Delete this shortcut?')) return;
                onDelete(shortcut.id);
              }}>
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
