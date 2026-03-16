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
                className="category-edit-input"
              />
            ) : (
              <>
                <span className="category-name">
                  {category.color && (
                    <span
                      className="category-color-dot"
                      style={{ '--category-color': category.color } as React.CSSProperties}
                    />
                  )}
                  {category.name}
                </span>
                <span
                  className="category-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartEdit(category);
                  }}
                  title="Rename"
                >
                  ...
                </span>
                <span
                  className="category-action--delete"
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
          <div className="category-input-wrapper">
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
              className="category-new-input"
            />
          </div>
        ) : (
          <div
            className="nav-item add-category-btn"
            onClick={() => setShowInput(true)}
          >
            + Add Category
          </div>
        )}

        <div className="nav-section nav-section--views">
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
