import { useState, useEffect, useMemo } from 'react';
import CategorySidebar from './components/CategorySidebar';
import ShortcutList from './components/ShortcutList';
import ShortcutEditor from './components/ShortcutEditor';
import SettingsPanel from './components/SettingsPanel';
import HistoryView from './components/HistoryView';
import ImportExportModal from './components/ImportExportModal';
import FormFieldDialog from './components/FormFieldDialog';
import { useShortcuts, useCategories, useSettings } from './hooks/useStore';
import { Shortcut, FormField } from '../shared/types';

type View = 'shortcuts' | 'settings' | 'history';

interface FormFieldRequest {
  shortcut: Shortcut;
  matchedTrigger: string;
}

export default function App() {
  const { shortcuts, create, update, deleteItem, refresh: refreshShortcuts } = useShortcuts();
  const { categories, create: createCategory, update: updateCategory, deleteItem: deleteCategory } = useCategories();
  const { settings, update: updateSettings } = useSettings();

  const [view, setView] = useState<View>('shortcuts');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [editingShortcut, setEditingShortcut] = useState<Shortcut | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showImportExport, setShowImportExport] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formFieldRequest, setFormFieldRequest] = useState<FormFieldRequest | null>(null);

  // Listen for form field requests from the main process
  useEffect(() => {
    const cleanup = window.electronAPI.onFormFieldRequest((data) => {
      setFormFieldRequest(data);
    });
    return cleanup;
  }, []);

  const filteredShortcuts = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return shortcuts.filter((s) => {
      const matchesCategory = selectedCategoryId === null || s.categoryId === selectedCategoryId;
      const matchesSearch =
        query === '' ||
        s.trigger.toLowerCase().includes(query) ||
        s.expansion.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [shortcuts, searchQuery, selectedCategoryId]);

  const handleCreateShortcut = () => {
    setEditingShortcut(null);
    setShowEditor(true);
  };

  const handleEditShortcut = (shortcut: Shortcut) => {
    setEditingShortcut(shortcut);
    setShowEditor(true);
  };

  const handleSaveShortcut = async (data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (editingShortcut) {
      await update(editingShortcut.id, data);
    } else {
      await create(data);
    }
    setShowEditor(false);
    setEditingShortcut(null);
  };

  const handleDeleteShortcut = async (id: string) => {
    await deleteItem(id);
  };

  const handleFormFieldSubmit = (values: Record<string, string>) => {
    if (formFieldRequest) {
      window.electronAPI.sendFormFieldResponse({
        shortcutId: formFieldRequest.shortcut.id,
        values,
        matchedTrigger: formFieldRequest.matchedTrigger,
      });
    }
    setFormFieldRequest(null);
  };

  return (
    <div className="app-layout">
      <CategorySidebar
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        currentView={view}
        onSelectCategory={setSelectedCategoryId}
        onSelectView={setView}
        onCreateCategory={createCategory}
        onUpdateCategory={updateCategory}
        onDeleteCategory={deleteCategory}
        onImportExport={() => setShowImportExport(true)}
      />

      <div className="main-content">
        {view === 'shortcuts' && (
          <>
            <div className="toolbar">
              <input
                className="search-input"
                type="text"
                placeholder="Search shortcuts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button className="primary" onClick={handleCreateShortcut}>
                + New Shortcut
              </button>
            </div>
            <div className="content-area">
              <ShortcutList
                shortcuts={filteredShortcuts}
                categories={categories}
                settings={settings}
                onEdit={handleEditShortcut}
                onDelete={handleDeleteShortcut}
              />
            </div>
          </>
        )}

        {view === 'settings' && settings && (
          <div className="content-area">
            <SettingsPanel settings={settings} onUpdate={updateSettings} />
          </div>
        )}

        {view === 'history' && (
          <div className="content-area">
            <HistoryView />
          </div>
        )}
      </div>

      {showEditor && (
        <ShortcutEditor
          shortcut={editingShortcut}
          categories={categories}
          settings={settings}
          onSave={handleSaveShortcut}
          onCancel={() => {
            setShowEditor(false);
            setEditingShortcut(null);
          }}
        />
      )}

      {showImportExport && (
        <ImportExportModal
          onClose={() => setShowImportExport(false)}
          onImportComplete={refreshShortcuts}
        />
      )}

      {formFieldRequest && formFieldRequest.shortcut.formFields && (
        <FormFieldDialog
          fields={formFieldRequest.shortcut.formFields}
          onSubmit={handleFormFieldSubmit}
          onCancel={() => setFormFieldRequest(null)}
        />
      )}
    </div>
  );
}
