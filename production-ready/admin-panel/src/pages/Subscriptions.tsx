import React, { useEffect, useState } from 'react';
import { Users, Crown, Clock, Search, Edit2, Save, X } from 'lucide-react';
import api from '../services/api';

interface User {
  id: string;
  email: string;
  name: string;
  subscription_status: string;
  subscription_expires: string | null;
  created_at: string;
}

interface SubscriptionStats {
  total_users: number;
  free_users: number;
  monthly_users: number;
  yearly_users: number;
  premium_users: number;
  expiring_soon: number;
}

export default function Subscriptions() {
  const [stats, setStats] = useState<SubscriptionStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [newExpiry, setNewExpiry] = useState('');

  useEffect(() => {
    loadData();
  }, [filterStatus]);

  const loadData = async () => {
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.get('/admin/subscriptions'),
        api.get('/admin/users', {
          params: {
            subscription_status: filterStatus || undefined,
            limit: 100
          }
        })
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateSubscription = async () => {
    if (!editingUser) return;
    
    try {
      let expiryDate = null;
      if (newStatus !== 'free' && newExpiry) {
        expiryDate = new Date(newExpiry).toISOString();
      }
      
      await api.post('/admin/subscription/update', {
        user_id: editingUser.id,
        subscription_status: newStatus,
        subscription_platform: 'admin',
        subscription_expires: expiryDate,
        subscription_product_id: `admin_${newStatus}`
      });
      
      alert('Subscription updated successfully!');
      setEditingUser(null);
      loadData();
    } catch (error) {
      console.error('Failed to update subscription:', error);
      alert('Failed to update subscription');
    }
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setNewStatus(user.subscription_status);
    setNewExpiry(user.subscription_expires ? user.subscription_expires.split('T')[0] : '');
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'free':
        return <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">Free</span>;
      case 'monthly':
        return <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">Monthly</span>;
      case 'yearly':
        return <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Yearly</span>;
      default:
        return <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">{status}</span>;
    }
  };

  const filteredUsers = users.filter(user => {
    if (!searchQuery) return true;
    return user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
           user.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Subscriptions</h1>
        <p className="text-gray-500">Manage user subscriptions</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.total_users || 0}</p>
              <p className="text-xs text-gray-500">Total Users</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
              <Users size={20} className="text-gray-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.free_users || 0}</p>
              <p className="text-xs text-gray-500">Free</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Crown size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.monthly_users || 0}</p>
              <p className="text-xs text-gray-500">Monthly</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <Crown size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.yearly_users || 0}</p>
              <p className="text-xs text-gray-500">Yearly</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <Crown size={20} className="text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.premium_users || 0}</p>
              <p className="text-xs text-gray-500">Premium Total</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock size={20} className="text-orange-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.expiring_soon || 0}</p>
              <p className="text-xs text-gray-500">Expiring Soon</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
        <div className="flex gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users..."
                className="w-full pl-10 pr-3 py-2 border rounded-lg"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setFilterStatus('')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === '' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterStatus('free')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === 'free' ? 'bg-gray-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Free
            </button>
            <button
              onClick={() => setFilterStatus('monthly')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === 'monthly' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setFilterStatus('yearly')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === 'yearly' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Yearly
            </button>
          </div>
        </div>
      </div>

      {/* Users List */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expires</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Joined</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-gray-900">{user.name}</p>
                      <p className="text-sm text-gray-500">{user.email}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {getStatusBadge(user.subscription_status)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {user.subscription_expires ? formatDate(user.subscription_expires) : '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {formatDate(user.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openEditModal(user)}
                      className="p-2 hover:bg-gray-100 rounded"
                    >
                      <Edit2 size={16} className="text-gray-500" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Subscription Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Edit Subscription</h2>
              <button onClick={() => setEditingUser(null)} className="text-gray-500 hover:text-gray-700">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500 mb-1">User</p>
                <p className="font-medium">{editingUser.name}</p>
                <p className="text-sm text-gray-500">{editingUser.email}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subscription Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="free">Free</option>
                  <option value="monthly">Monthly Premium</option>
                  <option value="yearly">Yearly Premium</option>
                </select>
              </div>

              {newStatus !== 'free' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={newExpiry}
                    onChange={(e) => setNewExpiry(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
              )}

              <button
                onClick={handleUpdateSubscription}
                className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Save size={20} />
                Update Subscription
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
