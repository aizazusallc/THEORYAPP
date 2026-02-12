import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Save, Plus, Trash2, Edit2, X, FileText, Shield, HelpCircle, MessageSquare, Check } from 'lucide-react';
import api from '../services/api';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  order: number;
  is_active: boolean;
}

interface LegalContent {
  id: string;
  privacy_policy: string;
  terms_of_service: string;
  last_updated: string;
}

interface SupportMessage {
  id: string;
  user_email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export default function Settings() {
  const [activeTab, setActiveTab] = useState<'faqs' | 'legal' | 'support'>('faqs');
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [legal, setLegal] = useState<LegalContent | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [isNewFaq, setIsNewFaq] = useState(false);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      if (activeTab === 'faqs') {
        const response = await api.get('/content/faqs');
        setFaqs(response.data || []);
      } else if (activeTab === 'legal') {
        const response = await api.get('/content/legal');
        setLegal(response.data);
      } else if (activeTab === 'support') {
        const response = await api.get('/admin/support-messages');
        setSupportMessages(response.data || []);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveFaq = async () => {
    if (!editingFaq) return;
    try {
      if (isNewFaq) {
        await api.post('/admin/faqs', editingFaq);
      } else {
        await api.put(`/admin/faqs/${editingFaq.id}`, editingFaq);
      }
      setEditingFaq(null);
      setIsNewFaq(false);
      loadData();
    } catch (error) {
      console.error('Failed to save FAQ:', error);
    }
  };

  const deleteFaq = async (id: string) => {
    if (!confirm('Are you sure you want to delete this FAQ?')) return;
    try {
      await api.delete(`/admin/faqs/${id}`);
      loadData();
    } catch (error) {
      console.error('Failed to delete FAQ:', error);
    }
  };

  const saveLegal = async () => {
    if (!legal) return;
    try {
      await api.put('/admin/legal', legal);
      alert('Legal content saved successfully');
    } catch (error) {
      console.error('Failed to save legal content:', error);
    }
  };

  const updateMessageStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/admin/support-messages/${id}?status=${status}`);
      loadData();
    } catch (error) {
      console.error('Failed to update message status:', error);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">App Settings</h1>
        <p className="text-gray-500">Manage FAQs, legal content, and support messages</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {[
          { id: 'faqs', label: 'FAQs', icon: HelpCircle },
          { id: 'legal', label: 'Legal Content', icon: Shield },
          { id: 'support', label: 'Support Messages', icon: MessageSquare },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <>
          {/* FAQs Tab */}
          {activeTab === 'faqs' && (
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
                <button
                  onClick={() => {
                    setEditingFaq({
                      id: crypto.randomUUID(),
                      question: '',
                      answer: '',
                      category: 'General',
                      order: faqs.length,
                      is_active: true,
                    });
                    setIsNewFaq(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Plus size={18} />
                  Add FAQ
                </button>
              </div>

              {editingFaq && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                  <div className="bg-white rounded-xl p-6 w-full max-w-2xl">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-semibold">
                        {isNewFaq ? 'Add FAQ' : 'Edit FAQ'}
                      </h3>
                      <button onClick={() => { setEditingFaq(null); setIsNewFaq(false); }}>
                        <X size={24} />
                      </button>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-1">Category</label>
                        <input
                          type="text"
                          value={editingFaq.category}
                          onChange={(e) => setEditingFaq({ ...editingFaq, category: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Question</label>
                        <input
                          type="text"
                          value={editingFaq.question}
                          onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Answer</label>
                        <textarea
                          value={editingFaq.answer}
                          onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                          rows={4}
                          className="w-full px-3 py-2 border rounded-lg"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="is_active"
                          checked={editingFaq.is_active}
                          onChange={(e) => setEditingFaq({ ...editingFaq, is_active: e.target.checked })}
                        />
                        <label htmlFor="is_active">Active</label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => { setEditingFaq(null); setIsNewFaq(false); }}
                          className="px-4 py-2 border rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={saveFaq}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {faqs.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No FAQs yet. Add your first FAQ.</p>
                ) : (
                  faqs.map((faq) => (
                    <div key={faq.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs mb-2">
                            {faq.category}
                          </span>
                          <h4 className="font-medium">{faq.question}</h4>
                          <p className="text-gray-600 text-sm mt-1">{faq.answer}</p>
                        </div>
                        <div className="flex gap-2 ml-4">
                          <button
                            onClick={() => { setEditingFaq(faq); setIsNewFaq(false); }}
                            className="p-2 hover:bg-gray-100 rounded"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => deleteFaq(faq.id)}
                            className="p-2 hover:bg-red-100 rounded text-red-600"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Legal Content Tab */}
          {activeTab === 'legal' && (
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold">Legal Content</h2>
                <button
                  onClick={saveLegal}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Save size={18} />
                  Save Changes
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Privacy Policy</label>
                  <textarea
                    value={legal?.privacy_policy || ''}
                    onChange={(e) => setLegal({ ...legal!, privacy_policy: e.target.value })}
                    rows={12}
                    className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                    placeholder="Enter your privacy policy..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Terms of Service</label>
                  <textarea
                    value={legal?.terms_of_service || ''}
                    onChange={(e) => setLegal({ ...legal!, terms_of_service: e.target.value })}
                    rows={12}
                    className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                    placeholder="Enter your terms of service..."
                  />
                </div>
              </div>
            </div>
          )}

          {/* Support Messages Tab */}
          {activeTab === 'support' && (
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-xl font-semibold mb-6">Support Messages</h2>

              <div className="space-y-4">
                {supportMessages.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No support messages yet.</p>
                ) : (
                  supportMessages.map((msg) => (
                    <div key={msg.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              msg.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                              msg.status === 'resolved' ? 'bg-green-100 text-green-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {msg.status}
                            </span>
                            <span className="text-sm text-gray-500">{msg.user_email}</span>
                            <span className="text-sm text-gray-400">
                              {new Date(msg.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <h4 className="font-medium">{msg.subject}</h4>
                          <p className="text-gray-600 text-sm mt-1">{msg.message}</p>
                        </div>
                        {msg.status === 'pending' && (
                          <button
                            onClick={() => updateMessageStatus(msg.id, 'resolved')}
                            className="flex items-center gap-1 px-3 py-1 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                          >
                            <Check size={14} />
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
