import { useState } from 'react';
import { Shortcut, Category, AppSettings, FormField } from '../../shared/types';

interface Props {
  shortcut: Shortcut | null;
  categories: Category[];
  settings: AppSettings | null;
  onSave: (data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCancel: () => void;
}

export default function ShortcutEditor({ shortcut, categories, settings, onSave, onCancel }: Props) {
  const [trigger, setTrigger] = useState(shortcut?.trigger ?? '');
  const [expansion, setExpansion] = useState(shortcut?.expansion ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(shortcut?.categoryId ?? null);
  const [requiresPrefix, setRequiresPrefix] = useState(shortcut?.requiresPrefix ?? false);
  const [caseSensitive, setCaseSensitive] = useState(shortcut?.caseSensitive ?? false);
  const [formFields, setFormFields] = useState<FormField[]>(shortcut?.formFields ?? []);
  const [saving, setSaving] = useState(false);

  const handleAddFormField = () => {
    setFormFields([...formFields, { name: '', label: '', defaultValue: '' }]);
  };

  const handleUpdateFormField = (index: number, field: Partial<FormField>) => {
    const updated = [...formFields];
    updated[index] = { ...updated[index], ...field };
    setFormFields(updated);
  };

  const handleRemoveFormField = (index: number) => {
    setFormFields(formFields.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trigger.trim() || !expansion.trim()) return;

    setSaving(true);
    try {
      const validFormFields = formFields.filter((f) => f.name.trim() && f.label.trim());
      await onSave({
        trigger: trigger.trim(),
        expansion: expansion.trim(),
        categoryId,
        requiresPrefix,
        caseSensitive,
        formFields: validFormFields.length > 0 ? validFormFields : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{shortcut ? 'Edit Shortcut' : 'New Shortcut'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Trigger</label>
              <input
                type="text"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                placeholder="e.g. btw"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Category</label>
              <select
                value={categoryId ?? ''}
                onChange={(e) => setCategoryId(e.target.value || null)}
              >
                <option value="">No category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Expansion</label>
            <textarea
              value={expansion}
              onChange={(e) => setExpansion(e.target.value)}
              placeholder={'e.g. By the way\n\nSupports {{date}}, {{time}}, {{clipboard}}'}
              rows={4}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <div className="checkbox-group">
                <input
                  type="checkbox"
                  id="requiresPrefix"
                  checked={requiresPrefix}
                  onChange={(e) => setRequiresPrefix(e.target.checked)}
                />
                <label htmlFor="requiresPrefix" style={{ marginBottom: 0 }}>
                  Requires prefix ({settings?.prefix ?? ';;'})
                </label>
              </div>
            </div>
            <div className="form-group">
              <div className="checkbox-group">
                <input
                  type="checkbox"
                  id="caseSensitive"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                />
                <label htmlFor="caseSensitive" style={{ marginBottom: 0 }}>
                  Case sensitive
                </label>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 8 }}>
            <label>
              Form Fields{' '}
              <span style={{ color: 'var(--text-secondary)', fontWeight: 'normal' }}>
                (use {'{{fieldName}}'} in expansion)
              </span>
            </label>
            {formFields.map((field, index) => (
              <div key={index} className="form-row" style={{ marginBottom: 8 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <input
                    type="text"
                    placeholder="Field name"
                    value={field.name}
                    onChange={(e) => handleUpdateFormField(index, { name: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <input
                    type="text"
                    placeholder="Display label"
                    value={field.label}
                    onChange={(e) => handleUpdateFormField(index, { label: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <input
                    type="text"
                    placeholder="Default value"
                    value={field.defaultValue ?? ''}
                    onChange={(e) => handleUpdateFormField(index, { defaultValue: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="danger"
                  onClick={() => handleRemoveFormField(index)}
                  style={{ alignSelf: 'center', padding: '6px 10px' }}
                >
                  x
                </button>
              </div>
            ))}
            <button type="button" className="secondary" onClick={handleAddFormField}>
              + Add Field
            </button>
          </div>

          <div className="form-actions">
            <button type="button" className="secondary" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={saving || !trigger.trim() || !expansion.trim()}>
              {saving ? 'Saving...' : shortcut ? 'Save Changes' : 'Create Shortcut'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
