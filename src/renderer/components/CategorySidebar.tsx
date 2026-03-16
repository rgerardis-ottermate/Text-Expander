import { useState } from 'react';
import { Category } from '../../shared/types';

interface Props {
  categories: Category[];
  selectedCategoryId: string | null;
  currentView: string;
  onSelectCategory: (id: string | null) => void;
  onSelectView: (view: 'shortcuts' | 'settings' | 'history') => void;
  onCreateCategory: (data: Omit<Category, 'id'>) => Promise<Category>;
  onUpdateCategory: (id: string, data: Partial<Category>) => Promise<Category | null>;
  onDeleteCategory: (id: string) => Promise<boolean>;
  onImportExport: () => void;
}

export default function CategorySidebar({
  categories,
  selectedCategoryId,
  currentView,
  onSelectCategory,
  onSelectView,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onImportExport,
}: Props) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const handleCreateCategory = async () => {
    if (newCategoryName.trim()) {
      await onCreateCategory({ name: newCategoryName.trim() });
      setNewCategoryName('');
      setShowInput(false);
    }
  };

  const handleStartEdit = (category: Category) => {
    setEditingId(category.id);
    setEditName(category.name);
  };

  const handleSaveEdit = async () => {
    if (editingId && editName.trim()) {
      await onUpdateCategory(editingId, { name: editName.trim() });
      setEditingId(null);
      setEditName('');
    }
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h1>Text Expander</h1>
      </div>

      <nav className="sidebar-nav">
        <div
          className={`nav-item ${currentView === 'shortcuts' && selectedCategoryId === null ? 'active' : ''}`}
          onClick={() => {
            onSelectView('shortcuts');
            onSelectCategory(null);
          }}
        >
          All Shortcuts
        </div>

        <div className="nav-section">Categories</div>

        {categories.map((category) => (
          <div
            key={category.id}
            className={`nav-item ${selectedCategoryId === category.id ? 'active' : ''}`}
            onClick={() => {
              onSelectView('shortcuts');
              onSelectCategory(category.id);
            }}
          >
            {editingId === category.id ? (
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={handleSaveEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit();
                  if (e.key === 'Escape') setEditingId(null);
                }}
                onClick={(e) => e.stopPropagation()}
                autoFocus
                style={{ width: '100%', padding: '4px 8px' }}
              />
            ) : (
              <>
                <span style={{ flex: 1 }}>
                  {category.color && (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: category.color,
                        marginRight: 8,
                      }}
                    />
                  )}
                  {category.name}
                </span>
                <span
                  style={{ fontSize: 12, opacity: 0.5, cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartEdit(category);
                  }}
                  title="Rename"
                >
                  ...
                </span>
                <span
                  style={{ fontSize: 12, opacity: 0.5, cursor: 'pointer', color: 'var(--danger)' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!confirm('Delete this category? Shortcuts in this category will be uncategorized.')) return;
                    onDeleteCategory(category.id);
                  }}
                  title="Delete"
                >
                  x
                </span>
              </>
            )}
          </div>
        ))}

        {showInput ? (
          <div style={{ padding: '4px 12px' }}>
            <input
              type="text"
              placeholder="Category name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateCategory();
                if (e.key === 'Escape') setShowInput(false);
              }}
              autoFocus
              style={{ width: '100%', padding: '6px 8px' }}
            />
          </div>
        ) : (
          <div
            className="nav-item"
            onClick={() => setShowInput(true)}
            style={{ color: 'var(--accent)', fontSize: 13 }}
          >
            + Add Category
          </div>
        )}

        <div className="nav-section" style={{ marginTop: 16 }}>
          Views
        </div>

        <div
          className={`nav-item ${currentView === 'history' ? 'active' : ''}`}
          onClick={() => onSelectView('history')}
        >
          History
        </div>

        <div
          className={`nav-item ${currentView === 'settings' ? 'active' : ''}`}
          onClick={() => onSelectView('settings')}
        >
          Settings
        </div>

        <div className="nav-item" onClick={onImportExport}>
          Import / Export
        </div>
      </nav>
    </div>
  );
}
