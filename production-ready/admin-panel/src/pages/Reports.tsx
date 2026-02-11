import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, Clock, MessageSquare } from 'lucide-react';
import api from '../services/api';

interface Report {
  id: string;
  user_id: string;
  question_id: string;
  reason: string;
  comment: string | null;
  status: string;
  admin_response: string | null;
  created_at: string;
  resolved_at: string | null;
}

export default function Reports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    loadReports();
  }, [filter]);

  const loadReports = async () => {
    try {
      const params: any = {};
      if (filter) params.status_filter = filter;
      const response = await api.get('/admin/reports', { params });
      setReports(response.data);
    } catch (error) {
      console.error('Failed to load reports:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateStatus = async (reportId: string, status: string) => {
    try {
      await api.patch(`/admin/reports/${reportId}?status=${status}`);
      loadReports();
    } catch (error) {
      console.error('Failed to update report:', error);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs">Pending</span>;
      case 'resolved':
        return <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Resolved</span>;
      case 'dismissed':
        return <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">Dismissed</span>;
      default:
        return null;
    }
  };

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case 'wrong_answer': return 'Wrong Answer';
      case 'unclear': return 'Unclear Question';
      case 'typo': return 'Typo';
      case 'other': return 'Other';
      default: return reason;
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
          <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-500">Manage user-submitted reports</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('')}
            className={`px-4 py-2 rounded-lg transition-colors ${
              filter === '' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-lg transition-colors ${
              filter === 'pending' ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setFilter('resolved')}
            className={`px-4 py-2 rounded-lg transition-colors ${
              filter === 'resolved' ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Resolved
          </button>
        </div>
      </div>

      {/* Reports List */}
      <div className="bg-white rounded-xl shadow-sm">
        {reports.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            No reports found
          </div>
        ) : (
          <div className="divide-y">
            {reports.map((report) => (
              <div key={report.id} className="p-4 hover:bg-gray-50">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {getStatusBadge(report.status)}
                      <span className="text-sm text-gray-500">
                        {formatDate(report.created_at)}
                      </span>
                    </div>
                    <p className="text-gray-900 font-medium mb-1">
                      Reason: {getReasonLabel(report.reason)}
                    </p>
                    {report.comment && (
                      <p className="text-gray-600 text-sm mb-2">
                        <MessageSquare className="inline w-4 h-4 mr-1" />
                        {report.comment}
                      </p>
                    )}
                    <p className="text-xs text-gray-400">
                      Question ID: {report.question_id}
                    </p>
                  </div>
                  {report.status === 'pending' && (
                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => handleUpdateStatus(report.id, 'resolved')}
                        className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg hover:bg-green-200"
                      >
                        <CheckCircle size={16} />
                        Resolve
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(report.id, 'dismissed')}
                        className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                      >
                        <XCircle size={16} />
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
