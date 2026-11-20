import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchAdminUsers, updateUserStatus } from './adminApi.js';
import { ROLE_LABELS, USER_STATUS } from '../../lib/constants.js';
import { formatDate, initials } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { user: currentUser } = useAuth();

  const [filters, setFilters] = useState({ role: '', status: '', search: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [busyId, setBusyId] = useState(null);

  const params = { page: filters.page, limit: 15 };
  if (filters.role) params.role = filters.role;
  if (filters.status) params.status = filters.status;
  if (filters.search) params.search = filters.search;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminUsers(params),
    queryFn: () => fetchAdminUsers(params)
  });

  const items = data?.items || [];

  const applySearch = (event) => {
    event.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const toggleStatus = async (target) => {
    const nextStatus = target.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED';
    const ok = await confirm({
      title: nextStatus === 'BLOCKED' ? 'Block this account?' : 'Reactivate this account?',
      message:
        nextStatus === 'BLOCKED'
          ? `${target.fullName} (${target.email}) will be signed out immediately and cannot sign in until reactivated.`
          : `${target.fullName} (${target.email}) will be able to sign in again.`,
      confirmLabel: nextStatus === 'BLOCKED' ? 'Block Account' : 'Activate Account',
      danger: nextStatus === 'BLOCKED'
    });
    if (!ok) return;
    setBusyId(target.id);
    try {
      await updateUserStatus({ id: target.id, status: nextStatus });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
      showToast(nextStatus === 'BLOCKED' ? 'User blocked.' : 'User activated.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update user'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/90 md:flex-row md:items-center">
        <form onSubmit={applySearch} className="flex flex-1 gap-2">
          <input
            type="search"
            className="form-control"
            placeholder="Search by name, email or phone..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>
        </form>
        <select
          className="form-control md:w-44"
          value={filters.role}
          onChange={(event) => setFilters((prev) => ({ ...prev, role: event.target.value, page: 1 }))}
          aria-label="Filter by role"
        >
          <option value="">All Roles</option>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
