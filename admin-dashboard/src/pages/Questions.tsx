import React, { useEffect, useState, useRef } from 'react';
import { Plus, Edit2, Trash2, X, Save, Upload, Search, Filter, Volume2, VolumeX } from 'lucide-react';
import api from '../services/api';

interface Question {
  id: string;
  subcategory_id: string;
  text: string;
  image_base64: string | null;
  explanation_text: string | null;
  options: Option[];
  is_active: boolean;
  is_demo: boolean;
}

interface Option {
  id: string;
  text: string;
  image_base64?: string | null;
  is_correct: boolean;
  order: number;
}

interface Category {
  id: string;
  name: string;
  language: string;
}

interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  language: string;
}

interface AudioItem {
  language_code: string;
  audio_base64: string;
}

const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ga', name: 'Irish' },
  { code: 'pl', name: 'Polish' },
  { code: 'lt', name: 'Lithuanian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'ar', name: 'Arabic' },
  { code: 'ur', name: 'Urdu' },
  { code: 'hi', name: 'Hindi' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ru', name: 'Russian' },
];

export default function Questions() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('en'); // Content language filter
  
  // Audio states
  const [questionAudio, setQuestionAudio] = useState<AudioItem[]>([]);
  const [explanationAudio, setExplanationAudio] = useState<AudioItem[]>([]);
  const [optionAudios, setOptionAudios] = useState<{[key: number]: AudioItem[]}>({});
  const [selectedAudioLanguage, setSelectedAudioLanguage] = useState('en');
  
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [currentAudioTarget, setCurrentAudioTarget] = useState<{type: string, index?: number} | null>(null);

  useEffect(() => {
    loadCategories();
  }, [selectedLanguage]); // Reload when language changes

  useEffect(() => {
    if (selectedCategoryId) {
      loadSubcategories(selectedCategoryId);
    }
  }, [selectedCategoryId]);

  useEffect(() => {
    if (selectedSubcategoryId) {
      loadQuestions();
    }
  }, [selectedSubcategoryId]);

  const loadCategories = async () => {
    try {
      const response = await api.get(`/categories?language=${selectedLanguage}`);
      setCategories(response.data);
      if (response.data.length > 0) {
        setSelectedCategoryId(response.data[0].id);
      } else {
        setSelectedCategoryId('');
        setSubcategories([]);
      }
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const loadSubcategories = async (categoryId: string) => {
    try {
      const response = await api.get(`/categories/${categoryId}/subcategories?language=${selectedLanguage}`);
      setSubcategories(response.data);
      if (response.data.length > 0) {
        setSelectedSubcategoryId(response.data[0].id);
      } else {
        setSelectedSubcategoryId('');
        setQuestions([]);
      }
    } catch (error) {
      console.error('Failed to load subcategories:', error);
    }
  };

  const loadQuestions = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/questions', {
        params: { subcategory_id: selectedSubcategoryId }
      });
      setQuestions(response.data);
    } catch (error) {
      console.error('Failed to load questions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentAudioTarget) return;
    
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      const audioItem: AudioItem = {
        language_code: selectedAudioLanguage,
        audio_base64: base64
      };
      
      if (currentAudioTarget.type === 'question') {
        setQuestionAudio(prev => [...prev.filter(a => a.language_code !== selectedAudioLanguage), audioItem]);
      } else if (currentAudioTarget.type === 'explanation') {
        setExplanationAudio(prev => [...prev.filter(a => a.language_code !== selectedAudioLanguage), audioItem]);
      } else if (currentAudioTarget.type === 'option' && currentAudioTarget.index !== undefined) {
        setOptionAudios(prev => ({
          ...prev,
          [currentAudioTarget.index!]: [...(prev[currentAudioTarget.index!] || []).filter(a => a.language_code !== selectedAudioLanguage), audioItem]
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const triggerAudioUpload = (type: string, index?: number) => {
    setCurrentAudioTarget({ type, index });
    audioInputRef.current?.click();
  };

  const handleSaveQuestion = async () => {
    if (!editingQuestion) return;
    try {
      const data = {
        ...editingQuestion,
        subcategory_id: selectedSubcategoryId,
        options: editingQuestion.options?.map((opt: any, idx: number) => ({
          ...opt,
          audio: optionAudios[idx] || []
        })) || [],
        question_audio: questionAudio,
        explanation_audio: explanationAudio
      };
      
      if (editingQuestion.id) {
        await api.put(`/admin/questions/${editingQuestion.id}`, data);
      } else {
        await api.post('/admin/questions', data);
      }
      loadQuestions();
      resetModal();
    } catch (error) {
      console.error('Failed to save question:', error);
    }
  };

  const resetModal = () => {
    setShowModal(false);
    setEditingQuestion(null);
    setQuestionAudio([]);
    setExplanationAudio([]);
    setOptionAudios({});
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    try {
      await api.delete(`/admin/questions/${id}`);
      loadQuestions();
    } catch (error) {
      console.error('Failed to delete question:', error);
    }
  };

  const addOption = () => {
    if (!editingQuestion) return;
    const newOption = {
      id: `temp-${Date.now()}`,
      text: '',
      is_correct: false,
      order: (editingQuestion.options?.length || 0)
    };
    setEditingQuestion({
      ...editingQuestion,
      options: [...(editingQuestion.options || []), newOption]
    });
  };

  const updateOption = (index: number, updates: any) => {
    if (!editingQuestion?.options) return;
    const newOptions = [...editingQuestion.options];
    newOptions[index] = { ...newOptions[index], ...updates };
    
    if (updates.is_correct) {
      newOptions.forEach((opt, i) => {
        if (i !== index) opt.is_correct = false;
      });
    }
    
    setEditingQuestion({ ...editingQuestion, options: newOptions });
  };

  const removeOption = (index: number) => {
    if (!editingQuestion?.options) return;
    const newOptions = editingQuestion.options.filter((_: any, i: number) => i !== index);
    setEditingQuestion({ ...editingQuestion, options: newOptions });
    
    const newOptionAudios = { ...optionAudios };
    delete newOptionAudios[index];
    setOptionAudios(newOptionAudios);
  };

  const openNewQuestion = () => {
    setEditingQuestion({
      text: '',
      explanation_text: '',
      is_active: true,
      is_demo: false,
      language: selectedLanguage, // Set language from filter
      options: [
        { id: 'temp-1', text: '', is_correct: true, order: 0 },
        { id: 'temp-2', text: '', is_correct: false, order: 1 },
        { id: 'temp-3', text: '', is_correct: false, order: 2 },
      ]
    });
    setQuestionAudio([]);
    setExplanationAudio([]);
    setOptionAudios({});
    setShowModal(true);
  };

  const filteredQuestions = questions.filter((q) =>
    q.text.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getAudioCount = (audios: AudioItem[]) => {
    return audios.length;
  };

  // Image upload handlers
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>, target: 'question' | 'explanation' | { type: 'option', index: number }) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('Image size must be less than 2MB');
      return;
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      
      if (target === 'question') {
        setEditingQuestion({ ...editingQuestion, image_base64: base64 });
      } else if (target === 'explanation') {
        setEditingQuestion({ ...editingQuestion, explanation_image_base64: base64 });
      } else if (target.type === 'option') {
        updateOption(target.index, { image_base64: base64 });
      }
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (target: 'question' | 'explanation' | { type: 'option', index: number }) => {
    if (target === 'question') {
      setEditingQuestion({ ...editingQuestion, image_base64: null });
    } else if (target === 'explanation') {
      setEditingQuestion({ ...editingQuestion, explanation_image_base64: null });
    } else if (target.type === 'option') {
      updateOption(target.index, { image_base64: null });
    }
  };

  return (
    <div>
      <input
        type="file"
        ref={audioInputRef}
        onChange={handleFileUpload}
        accept="audio/*"
        className="hidden"
      />
      
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Questions</h1>
          <p className="text-gray-500">Manage exam questions with audio support</p>
        </div>
        <button
          onClick={openNewQuestion}
          disabled={!selectedSubcategoryId}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus size={20} />
          Add Question
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
        <div className="flex gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">Content Language</label>
            <select
              value={selectedLanguage}
              onChange={(e) => {
                setSelectedLanguage(e.target.value);
                setSelectedCategoryId('');
                setSelectedSubcategoryId('');
              }}
              className="w-full px-3 py-2 border rounded-lg bg-blue-50 font-medium"
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>{lang.name}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              disabled={!categories.length}
            >
              {categories.length === 0 ? (
                <option value="">No categories for this language</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))
              )}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">Subcategory</label>
            <select
              value={selectedSubcategoryId}
              onChange={(e) => setSelectedSubcategoryId(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              disabled={!subcategories.length}
            >
              {subcategories.length === 0 ? (
                <option value="">No subcategories available</option>
              ) : (
                subcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.name}</option>
                ))
              )}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions..."
                className="w-full pl-10 pr-3 py-2 border rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div className="bg-white rounded-xl shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            No questions found. Add your first question!
          </div>
        ) : (
          <div className="divide-y">
            {filteredQuestions.map((question, index) => (
              <div key={question.id} className="p-4 hover:bg-gray-50">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-medium text-blue-600">Q{index + 1}</span>
                      {question.is_demo && (
                        <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">Demo</span>
                      )}
                    </div>
                    <p className="text-gray-900 mb-2">{question.text}</p>
                    <div className="flex flex-wrap gap-2">
                      {question.options.map((opt, i) => (
                        <span
                          key={opt.id}
                          className={`text-xs px-2 py-1 rounded ${
                            opt.is_correct ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {String.fromCharCode(65 + i)}. {opt.text.substring(0, 30)}{opt.text.length > 30 ? '...' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1 ml-4">
                    <button
                      onClick={async () => {
                        setEditingQuestion(question);
                        
                        // Load audio data for the question
                        setQuestionAudio(question.question_audio || []);
                        setExplanationAudio(question.explanation_audio || []);
                        
                        // Load audio for options
                        const optionAudiosData: any = {};
                        question.options?.forEach((opt: any, index: number) => {
                          if (opt.option_audio) {
                            optionAudiosData[index] = opt.option_audio;
                          }
                        });
                        setOptionAudios(optionAudiosData);
                        
                        setShowModal(true);
                      }}
                      className="p-2 hover:bg-gray-100 rounded"
                    >
                      <Edit2 size={18} className="text-gray-500" />
                    </button>
                    <button
                      onClick={() => handleDeleteQuestion(question.id)}
                      className="p-2 hover:bg-gray-100 rounded"
                    >
                      <Trash2 size={18} className="text-red-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Question Modal with Audio Upload */}
      {showModal && editingQuestion && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {editingQuestion.id ? 'Edit Question' : 'New Question'}
              </h2>
              <button onClick={resetModal}>
                <X size={24} />
              </button>
            </div>

            {/* Audio Language Selector */}
            <div className="mb-4 p-3 bg-blue-50 rounded-lg">
              <label className="block text-sm font-medium text-blue-700 mb-2">
                Audio Upload Language
              </label>
              <select
                value={selectedAudioLanguage}
                onChange={(e) => setSelectedAudioLanguage(e.target.value)}
                className="w-full px-3 py-2 border border-blue-200 rounded-lg bg-white"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>{lang.name}</option>
                ))}
              </select>
              <p className="text-xs text-blue-600 mt-1">Select language before uploading audio</p>
            </div>

            <div className="space-y-4">
              {/* Question Text with Audio */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-sm font-medium">Question Text</label>
                  <button
                    onClick={() => triggerAudioUpload('question')}
                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                  >
                    <Volume2 size={16} />
                    Upload Audio ({getAudioCount(questionAudio)} languages)
                  </button>
                </div>
                <textarea
                  value={editingQuestion.text || ''}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, text: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  rows={3}
                  placeholder="Enter the question text..."
                />
                {questionAudio.length > 0 && (
                  <div className="flex gap-1 mt-1">
                    {questionAudio.map(a => (
                      <span key={a.language_code} className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">
                        {a.language_code.toUpperCase()}
                      </span>
                    ))}
                  </div>
                )}
                
                {/* Question Image Upload */}
                <div className="mt-3">
                  <label className="text-xs font-medium text-gray-600">Question Image (Optional)</label>
                  <div className="flex gap-2 items-center mt-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'question')}
                      className="text-sm"
                    />
                    {editingQuestion.image_base64 && (
                      <button
                        onClick={() => removeImage('question')}
                        className="text-red-600 hover:text-red-700 text-sm"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {editingQuestion.image_base64 && (
                    <img
                      src={editingQuestion.image_base64}
                      alt="Question"
                      className="mt-2 max-w-xs h-32 object-contain border rounded"
                    />
                  )}
                </div>
              </div>

              {/* Explanation with Audio */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-sm font-medium">Explanation</label>
                  <button
                    onClick={() => triggerAudioUpload('explanation')}
                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                  >
                    <Volume2 size={16} />
                    Upload Audio ({getAudioCount(explanationAudio)} languages)
                  </button>
                </div>
                <textarea
                  value={editingQuestion.explanation_text || ''}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, explanation_text: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  rows={2}
                  placeholder="Explain the correct answer..."
                />
                {explanationAudio.length > 0 && (
                  <div className="flex gap-1 mt-1">
                    {explanationAudio.map(a => (
                      <span key={a.language_code} className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">
                        {a.language_code.toUpperCase()}
                      </span>
                    ))}
                  </div>
                )}
                
                {/* Explanation Image Upload */}
                <div className="mt-3">
                  <label className="text-xs font-medium text-gray-600">Explanation Image (Optional)</label>
                  <div className="flex gap-2 items-center mt-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'explanation')}
                      className="text-sm"
                    />
                    {editingQuestion.explanation_image_base64 && (
                      <button
                        onClick={() => removeImage('explanation')}
                        className="text-red-600 hover:text-red-700 text-sm"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {editingQuestion.explanation_image_base64 && (
                    <img
                      src={editingQuestion.explanation_image_base64}
                      alt="Explanation"
                      className="mt-2 max-w-xs h-32 object-contain border rounded"
                    />
                  )}
                </div>
              </div>

              {/* Options with Audio */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium">Options</label>
                  <button
                    onClick={addOption}
                    disabled={(editingQuestion.options?.length || 0) >= 4}
                    className="text-sm text-blue-600 hover:text-blue-700 disabled:opacity-50"
                  >
                    + Add Option
                  </button>
                </div>
                <div className="space-y-3">
                  {editingQuestion.options?.map((opt: any, index: number) => (
                    <div key={opt.id} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex gap-2 items-start">
                        <span className="w-6 text-center font-medium text-gray-500 mt-2">
                          {String.fromCharCode(65 + index)}.
                        </span>
                        <div className="flex-1">
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => updateOption(index, { text: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg mb-2"
                            placeholder="Option text..."
                          />
                          <div className="flex items-center justify-between">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="correct"
                                checked={opt.is_correct}
                                onChange={() => updateOption(index, { is_correct: true })}
                                className="w-4 h-4 text-green-600"
                              />
                              <span className="text-sm text-gray-600">Correct Answer</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => triggerAudioUpload('option', index)}
                                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                              >
                                <Volume2 size={14} />
                                Audio ({getAudioCount(optionAudios[index] || [])})
                              </button>
                              {(editingQuestion.options?.length || 0) > 2 && (
                                <button
                                  onClick={() => removeOption(index)}
                                  className="p-1 hover:bg-white rounded"
                                >
                                  <X size={16} className="text-red-500" />
                                </button>
                              )}
                            </div>
                          </div>
                          {optionAudios[index]?.length > 0 && (
                            <div className="flex gap-1 mt-2">
                              {optionAudios[index].map(a => (
                                <span key={a.language_code} className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">
                                  {a.language_code.toUpperCase()}
                                </span>
                              ))}
                            </div>
                          )}
                          
                          {/* Option Image Upload */}
                          <div className="mt-3">
                            <label className="text-xs font-medium text-gray-600">Option Image (Optional)</label>
                            <div className="flex gap-2 items-center mt-1">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, { type: 'option', index })}
                                className="text-sm"
                              />
                              {opt.image_base64 && (
                                <button
                                  onClick={() => removeImage({ type: 'option', index })}
                                  className="text-red-600 hover:text-red-700 text-sm"
                                >
                                  <X size={16} />
                                </button>
                              )}
                            </div>
                            {opt.image_base64 && (
                              <img
                                src={opt.image_base64}
                                alt={`Option ${String.fromCharCode(65 + index)}`}
                                className="mt-2 max-w-xs h-24 object-contain border rounded"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flags */}
              <div className="flex gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingQuestion.is_demo || false}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, is_demo: e.target.checked })}
                    className="w-4 h-4 rounded"
                  />
                  <span className="text-sm">Available in Free Demo</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingQuestion.is_active !== false}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, is_active: e.target.checked })}
                    className="w-4 h-4 rounded"
                  />
                  <span className="text-sm">Active</span>
                </label>
              </div>

              <button
                onClick={handleSaveQuestion}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 mt-4"
              >
                <Save size={20} />
                Save Question
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
