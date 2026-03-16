import { useState } from 'react';
import { FormField } from '../../shared/types';
import Modal from './Modal';

interface Props {
  fields: FormField[];
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}

export default function FormFieldDialog({ fields, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const field of fields) {
      initial[field.name] = field.defaultValue ?? '';
    }
    return initial;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <Modal onClose={onCancel}>
      <div className="modal-body-narrow">
        <h2>Fill in Fields</h2>
        <form onSubmit={handleSubmit}>
          {fields.map((field) => (
            <div key={field.name} className="form-group">
              <label>{field.label}</label>
              <input
                type="text"
                value={values[field.name] ?? ''}
                onChange={(e) =>
                  setValues({ ...values, [field.name]: e.target.value })
                }
                placeholder={field.defaultValue || field.label}
                autoFocus={fields.indexOf(field) === 0}
              />
            </div>
          ))}
          <div className="form-actions">
            <button type="button" className="secondary" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="primary">
              Insert
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
