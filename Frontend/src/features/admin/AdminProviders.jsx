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
import { CategoryIcon } from '../../components/ui/icons.jsx';
import {
  RiFileTextLine,
  RiMapPinLine,
  RiStarFill,
  RiUserStarLine
} from 'react-icons/ri';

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
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isLoading && <Spinner label="Loading providers..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load providers')}</div>}
      {!isLoading && !isError && items.length === 0 && (
        <EmptyState icon={<RiUserStarLine />} title="No provider applications in this view" description="Try another status filter or search term." />
      )}

      <div className="space-y-3">
        {items.map((provider) => {
          const approval = APPROVAL_STATUS[provider.approvalStatus] || { label: provider.approvalStatus, badge: 'info' };
          const userStatus = USER_STATUS[provider.userStatus] || { label: provider.userStatus, badge: 'info' };
          return (
            <article
              key={provider.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white">
                      {provider.fullName}
                    </h3>
                    <span className={`badge badge-${approval.badge}`}>{approval.label}</span>
                    {provider.isVerified && <span className="badge badge-success">✓ CTEVT Verified</span>}
                    {provider.userStatus !== 'ACTIVE' && <span className={`badge badge-${userStatus.badge}`}>{userStatus.label}</span>}
                  </div>
                  <div className="mt-1 inline-flex flex-wrap items-center gap-1 text-xs font-semibold text-royal-900 dark:text-blue-400">
                    <CategoryIcon category={provider.category} className="inline-icon" /> {provider.category?.name} •{' '}
                    {provider.experienceYears} yrs experience •{' '}
                    <RiMapPinLine className="inline-icon" aria-hidden="true" /> {provider.city || 'Nepal'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {provider.email} {provider.phone ? `• ${provider.phone}` : ''} • Applied {formatDate(provider.createdAt)}
                  </div>
                  <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                    {provider.bio || 'No bio provided.'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-700">
                      <RiFileTextLine className="inline-icon" aria-hidden="true" /> {provider.documentsCount} document{provider.documentsCount === 1 ? '' : 's'}
                      {provider.pendingDocumentsCount > 0 ? ` (${provider.pendingDocumentsCount} pending)` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-700">
                      <RiStarFill className="inline-icon text-amber-500" aria-hidden="true" /> {provider.averageRating || 'New'} ({provider.reviewCount} reviews)
                    </span>
                  </div>
                  {provider.rejectionReason && (
                    <div className="mt-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                      Rejection reason: {provider.rejectionReason}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 lg:flex-col">
                  {provider.approvalStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === provider.id}
                      onClick={() => approve(provider)}
                    >
                      {busyId === provider.id ? 'Working...' : '✓ Approve'}
                    </button>
                  )}
                  {provider.approvalStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyId === provider.id}
                      onClick={() => setRejectTarget(provider)}
                    >
                      {provider.approvalStatus === 'APPROVED' ? 'Revoke / Reject' : 'Reject'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Pagination pagination={data?.pagination} onPageChange={setPage} />

      <ReasonModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.fullName || 'provider'}?`}
        description="The provider will be notified with your reason and removed from the marketplace."
        label="Rejection Reason"
        placeholder="e.g. CTEVT license document is unreadable. Please re-upload."
        confirmLabel="Reject Application"
        danger
        loading={Boolean(rejectTarget && busyId === rejectTarget.id)}
        onConfirm={submitRejection}
      />
    </div>
  );
}
