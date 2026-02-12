import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Globe, Save, X } from 'lucide-react';
import api from '../services/api';

interface Language {
  id: string;
  code: string;
  name: string;
  native_name: string;
  is_active: boolean;
  order: number;
}

export default function Languages() {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingLanguage, setEditingLanguage] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLanguages();
  }, []);

  const loadLanguages = async () => {
    try {
      const response = await api.get('/languages?is_active=null'); // Get all languages
      setLanguages(response.data);
    } catch (error) {
      console.error('Failed to load languages:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      if (!editingLanguage.code || !editingLanguage.name || !editingLanguage.native_name) {
        alert('Please fill all required fields');
        return;
      }

      // Validate code format (2-3 lowercase letters)
      if (!/^[a-z]{2,3}$/.test(editingLanguage.code)) {
        alert('Language code must be 2-3 lowercase letters (e.g., "en", "ga")');
        return;
      }

      if (editingLanguage.id) {
        await api.put(`/admin/languages/${editingLanguage.id}`, editingLanguage);
      } else {
        await api.post('/admin/languages', {
          ...editingLanguage,
          order: languages.length,
          is_active: true
        });
      }
      loadLanguages();
      setShowModal(false);
      setEditingLanguage(null);
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to save language');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete language "${name}"? This will fail if any content uses this language.`)) {
      return;
    }

    try {
      await api.delete(`/admin/languages/${id}`);
      loadLanguages();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to delete language');
    }
  };

  const toggleActive = async (lang: Language) => {
    try {
      await api.put(`/admin/languages/${lang.id}`, {
        ...lang,
        is_active: !lang.is_active
      });
      loadLanguages();
    } catch (error) {
      console.error('Failed to toggle language status:', error);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Languages</h1>
          <p className="text-gray-500">Manage available languages for your content</p>
        </div>
        <button
          onClick={() => {
            setEditingLanguage({ code: '', name: '', native_name: '', is_active: true, order: languages.length });
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
          Add Language
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Native Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {languages.map((lang) => (
              <tr key={lang.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="font-mono text-sm font-medium text-gray-900">{lang.code}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{lang.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{lang.native_name}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button
                    onClick={() => toggleActive(lang)}
                    className={`px-2 py-1 text-xs font-medium rounded-full ${
                      lang.is_active
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {lang.is_active ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button
                    onClick={() => {
                      setEditingLanguage(lang);
                      setShowModal(true);
                    }}
                    className="text-blue-600 hover:text-blue-900 mr-4"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(lang.id, lang.name)}
                    className="text-red-600 hover:text-red-900"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">{editingLanguage.id ? 'Edit' : 'Add'} Language</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Language Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., en, ga, pl"
                  value={editingLanguage.code || ''}
                  onChange={(e) => setEditingLanguage({ ...editingLanguage, code: e.target.value.toLowerCase() })}
                  className="w-full px-3 py-2 border rounded-lg font-mono"
                  maxLength={3}
                  disabled={!!editingLanguage.id} // Can't change code after creation
                />
                <p className="text-xs text-gray-500 mt-1">2-3 lowercase letters (ISO 639-1 code)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name (English) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., English, Irish (Gaeilge)"
                  value={editingLanguage.name || ''}
                  onChange={(e) => setEditingLanguage({ ...editingLanguage, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Native Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., English, Gaeilge, Polski"
                  value={editingLanguage.native_name || ''}
                  onChange={(e) => setEditingLanguage({ ...editingLanguage, native_name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
                <p className="text-xs text-gray-500 mt-1">Name in the language itself</p>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={editingLanguage.is_active || false}
                  onChange={(e) => setEditingLanguage({ ...editingLanguage, is_active: e.target.checked })}
                  className="mr-2"
                />
                <label className="text-sm text-gray-700">Active (visible in app and admin)</label>
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={handleSave}
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Save size={18} />
                Save Language
              </button>
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
