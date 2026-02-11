import React, { useEffect, useState } from 'react';
import { Users, HelpCircle, FolderOpen, Flag, TrendingUp, Clock } from 'lucide-react';
import api from '../services/api';

interface Stats {
  total_users: number;
  total_questions: number;
  total_categories: number;
  total_attempts: number;
  pending_reports: number;
  most_missed_questions: any[];
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await api.get('/admin/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Users', value: stats?.total_users || 0, icon: Users, color: 'blue' },
    { label: 'Questions', value: stats?.total_questions || 0, icon: HelpCircle, color: 'green' },
    { label: 'Categories', value: stats?.total_categories || 0, icon: FolderOpen, color: 'purple' },
    { label: 'Test Attempts', value: stats?.total_attempts || 0, icon: TrendingUp, color: 'orange' },
    { label: 'Pending Reports', value: stats?.pending_reports || 0, icon: Flag, color: 'red' },
  ];

  const colorMap: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Overview of your exam prep platform</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-xl p-6 shadow-sm">
              <div className={`w-12 h-12 rounded-lg ${colorMap[card.color]} flex items-center justify-center mb-4`}>
                <Icon size={24} />
              </div>
              <p className="text-3xl font-bold text-gray-900">{card.value}</p>
              <p className="text-sm text-gray-500">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Most Missed Questions */}
      <div className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Most Missed Questions</h2>
        {stats?.most_missed_questions && stats.most_missed_questions.length > 0 ? (
          <div className="space-y-3">
            {stats.most_missed_questions.map((q, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <span className="text-gray-700">{q._id}</span>
                <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-sm font-medium">
                  {q.total_incorrect} incorrect
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No data available yet</p>
        )}
      </div>
    </div>
  );
}
