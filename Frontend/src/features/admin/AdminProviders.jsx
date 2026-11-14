import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import ReasonModal from '../../components/ui/ReasonModal.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchAdminProviders, updateProviderApproval } from './adminApi.js';
import { APPROVAL_STATUS, USER_STATUS } from '../../lib/constants.js';
import { formatDate } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

export default function AdminProviders() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [approvalStatus, setApprovalStatus] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const params = { page, limit: 12 };
  if (approvalStatus) params.approvalStatus = approvalStatus;
  if (search.trim()) params.search = search.trim();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminProviders(params),
    queryFn: () => fetchAdminProviders(params)
  });

  const items = data?.items || [];

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-providers'] });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
  };

  const approve = async (provider) => {
    const ok = await confirm({
      title: 'Approve this provider?',
      message: `${provider.fullName} (${provider.category?.name}) will become visible in the marketplace and eligible for job assignment.`,
      confirmLabel: 'Approve Provider'
    });
    if (!ok) return;
    setBusyId(provider.id);
    try {
      await updateProviderApproval({ id: provider.id, approvalStatus: 'APPROVED' });
      await refresh();
      showToast('Provider approved.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to approve provider'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const submitRejection = async (reason) => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await updateProviderApproval({ id: rejectTarget.id, approvalStatus: 'REJECTED', reason });
      await refresh();
      showToast('Provider application rejected.', 'success');
      setRejectTarget(null);
    } catch (err) {
      showToast(getApiError(err, 'Unable to reject provider'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/90 md:flex-row md:items-center">
        <input
          type="search"
          className="form-control flex-1"
          placeholder="Search providers by name, email or trade..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <select
          className="form-control md:w-48"
          value={approvalStatus}
          onChange={(event) => {
            setApprovalStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by approval status"
        >
          <option value="">All Applications</option>
          <option value="PENDING">Pending Approval</option>
