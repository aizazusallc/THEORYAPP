import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, X, Save } from 'lucide-react';
import api from '../services/api';

interface Category {
  id: string;
  name: string;
  description: string;
  mode: string;
  time_limit_minutes: number | null;
  pass_percentage: number | null;
  icon: string;
  order: number;
  is_active: boolean;
  language: string;
}

interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  description: string;
  order: number;
  is_active: boolean;
  language: string;
}

const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ga', name: 'Irish (Gaeilge)' },
  { code: 'pl', name: 'Polish (Polski)' },
  { code: 'ro', name: 'Romanian (Română)' },
  { code: 'fr', name: 'French (Français)' },
  { code: 'es', name: 'Spanish (Español)' },
  { code: 'de', name: 'German (Deutsch)' },
];

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSubcategoryModal, setShowSubcategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [editingSubcategory, setEditingSubcategory] = useState<Partial<Subcategory> | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState('en'); // Language filter

  useEffect(() => {
    loadCategories();
  }, [selectedLanguage]); // Reload when language changes

  const loadCategories = async () => {
    try {
      const response = await api.get(`/categories?language=${selectedLanguage}`);
      setCategories(response.data);
      if (response.data.length > 0) {
        setSelectedCategory(response.data[0]);
        loadSubcategories(response.data[0].id);
      } else {
        setSelectedCategory(null);
        setSubcategories([]);
      }
    } catch (error) {
      console.error('Failed to load categories:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSubcategories = async (categoryId: string) => {
    try {
      const response = await api.get(`/categories/${categoryId}/subcategories?language=${selectedLanguage}`);
      setSubcategories(response.data);
    } catch (error) {
      console.error('Failed to load subcategories:', error);
    }
  };

  const handleCategoryClick = (category: Category) => {
    setSelectedCategory(category);
    loadSubcategories(category.id);
  };

  const handleSaveCategory = async () => {
    if (!editingCategory) return;
    try {
      if (editingCategory.id) {
        await api.put(`/admin/categories/${editingCategory.id}`, editingCategory);
      } else {
        await api.post('/admin/categories', editingCategory);
      }
      loadCategories();
      setShowCategoryModal(false);
      setEditingCategory(null);
    } catch (error) {
      console.error('Failed to save category:', error);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      await api.delete(`/admin/categories/${id}`);
      loadCategories();
    } catch (error) {
      console.error('Failed to delete category:', error);
    }
  };

  const handleSaveSubcategory = async () => {
    if (!editingSubcategory || !selectedCategory) return;
    try {
      const data = { ...editingSubcategory, category_id: selectedCategory.id };
      if (editingSubcategory.id) {
        await api.put(`/admin/subcategories/${editingSubcategory.id}`, data);
      } else {
        await api.post('/admin/subcategories', data);
      }
      loadSubcategories(selectedCategory.id);
      setShowSubcategoryModal(false);
      setEditingSubcategory(null);
    } catch (error) {
      console.error('Failed to save subcategory:', error);
    }
  };

  const handleDeleteSubcategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this subcategory?')) return;
    try {
      await api.delete(`/admin/subcategories/${id}`);
      if (selectedCategory) loadSubcategories(selectedCategory.id);
    } catch (error) {
      console.error('Failed to delete subcategory:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Categories</h1>
          <p className="text-gray-500">Manage categories and subcategories</p>
        </div>
        <div className="flex items-center gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Language Filter</label>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>{lang.name}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => {
              setEditingCategory({ name: '', description: '', mode: 'practice', order: 0, is_active: true, language: selectedLanguage });
              setShowCategoryModal(true);
            }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />
            Add Category
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Categories List */}
        <div className="col-span-1 bg-white rounded-xl p-4 shadow-sm">
          <h2 className="font-bold text-gray-700 mb-4">Categories</h2>
          <div className="space-y-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                onClick={() => handleCategoryClick(cat)}
                className={`p-4 rounded-lg cursor-pointer transition-colors ${
                  selectedCategory?.id === cat.id
                    ? 'bg-blue-50 border-2 border-blue-500'
                    : 'bg-gray-50 hover:bg-gray-100'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium text-gray-900">{cat.name}</h3>
                    <span className={`text-xs px-2 py-1 rounded ${
                      cat.mode === 'practice' ? 'bg-green-100 text-green-700' :
                      cat.mode === 'test' ? 'bg-orange-100 text-orange-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {cat.mode}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingCategory(cat);
                        setShowCategoryModal(true);
                      }}
                      className="p-1 hover:bg-white rounded"
                    >
                      <Edit2 size={16} className="text-gray-500" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCategory(cat.id);
                      }}
                      className="p-1 hover:bg-white rounded"
                    >
                      <Trash2 size={16} className="text-red-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subcategories */}
        <div className="col-span-2 bg-white rounded-xl p-4 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-gray-700">
              Subcategories {selectedCategory && `- ${selectedCategory.name}`}
            </h2>
            <button
              onClick={() => {
                setEditingSubcategory({ name: '', description: '', order: 0, is_active: true, language: selectedLanguage });
                setShowSubcategoryModal(true);
              }}
              disabled={!selectedCategory}
              className="flex items-center gap-2 bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-50"
            >
              <Plus size={16} />
              Add Subcategory
            </button>
          </div>

          <div className="space-y-2">
            {subcategories.map((sub) => (
              <div key={sub.id} className="p-4 bg-gray-50 rounded-lg flex justify-between items-center">
                <div>
                  <h3 className="font-medium text-gray-900">{sub.name}</h3>
                  <p className="text-sm text-gray-500">{sub.description}</p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingSubcategory(sub);
                      setShowSubcategoryModal(true);
                    }}
                    className="p-2 hover:bg-white rounded"
                  >
                    <Edit2 size={16} className="text-gray-500" />
                  </button>
                  <button
                    onClick={() => handleDeleteSubcategory(sub.id)}
                    className="p-2 hover:bg-white rounded"
                  >
                    <Trash2 size={16} className="text-red-500" />
                  </button>
                </div>
              </div>
            ))}
            {subcategories.length === 0 && (
              <p className="text-gray-500 text-center py-8">No subcategories yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {editingCategory?.id ? 'Edit Category' : 'New Category'}
              </h2>
              <button onClick={() => setShowCategoryModal(false)}>
                <X size={24} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  value={editingCategory?.name || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={editingCategory?.description || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  rows={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Mode</label>
                <select
                  value={editingCategory?.mode || 'practice'}
                  onChange={(e) => setEditingCategory({ ...editingCategory, mode: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="practice">Practice</option>
                  <option value="test">Test</option>
                  <option value="official">Official</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Language</label>
                <select
                  value={editingCategory?.language || 'en'}
                  onChange={(e) => setEditingCategory({ ...editingCategory, language: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {SUPPORTED_LANGUAGES.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
              {(editingCategory?.mode === 'test' || editingCategory?.mode === 'official') && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Time Limit (minutes)</label>
                    <input
                      type="number"
                      value={editingCategory?.time_limit_minutes || ''}
                      onChange={(e) => setEditingCategory({ ...editingCategory, time_limit_minutes: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 border rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Pass Percentage</label>
                    <input
                      type="number"
                      value={editingCategory?.pass_percentage || ''}
                      onChange={(e) => setEditingCategory({ ...editingCategory, pass_percentage: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 border rounded-lg"
                    />
                  </div>
                </>
              )}
              <button
                onClick={handleSaveCategory}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Save size={20} />
                Save Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subcategory Modal */}
      {showSubcategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {editingSubcategory?.id ? 'Edit Subcategory' : 'New Subcategory'}
              </h2>
              <button onClick={() => setShowSubcategoryModal(false)}>
                <X size={24} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  value={editingSubcategory?.name || ''}
                  onChange={(e) => setEditingSubcategory({ ...editingSubcategory, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={editingSubcategory?.description || ''}
                  onChange={(e) => setEditingSubcategory({ ...editingSubcategory, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  rows={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Language</label>
                <select
                  value={editingSubcategory?.language || selectedCategory?.language || 'en'}
                  onChange={(e) => setEditingSubcategory({ ...editingSubcategory, language: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {SUPPORTED_LANGUAGES.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Should match parent category language</p>
              </div>
              <button
                onClick={handleSaveSubcategory}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Save size={20} />
                Save Subcategory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
