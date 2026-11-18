import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { downloadAdminExport, fetchAuditLogs } from './adminApi.js';
import { formatDateTime } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

const EXPORT_RESOURCES = [
  { key: 'users', label: 'Users', icon: '👥' },
  { key: 'providers', label: 'Providers', icon: '👷' },
  { key: 'bookings', label: 'Bookings', icon: '📅' },
  { key: 'reviews', label: 'Reviews', icon: '⭐' },
  { key: 'documents', label: 'Documents', icon: '📄' }
];

export default function AdminSystem() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(null);

  const params = { page, limit: 20 };
  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminAudit(params),
    queryFn: () => fetchAuditLogs(params)
  });

  const logs = data?.items || [];

  const handleExport = async (resource, format) => {
    const key = `${resource}-${format}`;
    setExporting(key);
    try {
      await downloadAdminExport(resource, format);
      showToast(`${resource} exported as ${format.toUpperCase()}.`, 'success');
    } catch (err) {
      showToast(getApiError(err, 'Export failed'), 'danger');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fade-in space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
        <h3 className="mb-1 font-heading text-lg font-extrabold text-slate-900 dark:text-white">📤 Data Exports</h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Download platform data for reporting. Every export is recorded in the audit trail.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORT_RESOURCES.map((resource) => (
            <div
              key={resource.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50"
            >
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                {resource.icon} {resource.label}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={exporting === `${resource.key}-csv`}
                  onClick={() => handleExport(resource.key, 'csv')}
                >
                  {exporting === `${resource.key}-csv` ? '...' : 'CSV'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
