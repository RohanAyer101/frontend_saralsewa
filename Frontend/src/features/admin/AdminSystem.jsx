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
import {
  RiCalendarLine,
  RiFileList3Line,
  RiFileTextLine,
  RiStarFill,
  RiTeamLine,
  RiUploadCloud2Line,
  RiUserStarLine
} from 'react-icons/ri';

const EXPORT_RESOURCES = [
  { key: 'users', label: 'Users', icon: RiTeamLine },
  { key: 'providers', label: 'Providers', icon: RiUserStarLine },
  { key: 'bookings', label: 'Bookings', icon: RiCalendarLine },
  { key: 'reviews', label: 'Reviews', icon: RiStarFill },
  { key: 'documents', label: 'Documents', icon: RiFileTextLine }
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
        <h3 className="mb-1 inline-flex items-center gap-2 font-heading text-lg font-extrabold text-slate-900 dark:text-white">
          <RiUploadCloud2Line className="inline-icon" aria-hidden="true" /> Data Exports
        </h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Download platform data for reporting. Every export is recorded in the audit trail.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORT_RESOURCES.map((resource) => {
            const Icon = resource.icon;
            return (
            <div
              key={resource.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50"
            >
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 dark:text-slate-200">
                <Icon className="inline-icon" aria-hidden="true" /> {resource.label}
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
                  disabled={exporting === `${resource.key}-json`}
                  onClick={() => handleExport(resource.key, 'json')}
                >
                  {exporting === `${resource.key}-json` ? '...' : 'JSON'}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="mb-1 inline-flex items-center gap-2 font-heading text-lg font-extrabold text-slate-900 dark:text-white">
          <RiFileList3Line className="inline-icon" aria-hidden="true" /> Audit Trail
        </h3>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Read-only record of administrative actions performed on the platform.
        </p>

        {isLoading && <Spinner label="Loading audit logs..." />}
        {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load audit logs')}</div>}
        {!isLoading && !isError && logs.length === 0 && (
          <EmptyState icon={<RiFileList3Line />} title="No audit entries yet" description="Administrative actions will be recorded here." />
        )}

        {!isLoading && !isError && logs.length > 0 && (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap text-xs">{formatDateTime(log.createdAt)}</td>
                    <td className="text-xs">
                      <div className="font-bold text-slate-700 dark:text-slate-200">{log.actor?.fullName || 'System'}</div>
                      <div className="text-slate-400">{log.actor?.email}</div>
                    </td>
                    <td>
                      <span className="badge badge-info">{log.action}</span>
                    </td>
                    <td className="text-xs">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">{log.entityType}</div>
                      <div className="font-mono text-[10px] text-slate-400">{log.entityId}</div>
                    </td>
                    <td className="max-w-xs">
                      {log.metadata ? (
                        <code className="block truncate rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                          {JSON.stringify(log.metadata)}
                        </code>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap font-mono text-[11px] text-slate-400">{log.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination pagination={data?.pagination} onPageChange={setPage} />
      </section>
    </div>
  );
}
