import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchAdminReviews, setReviewVisibility } from './adminApi.js';
import { formatDate } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

export default function AdminReviews() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [visibility, setVisibility] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);

  const params = { page, limit: 12 };
  if (visibility) params.visibility = visibility;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminReviews(params),
    queryFn: () => fetchAdminReviews(params)
  });

  const items = data?.items || [];

  const toggle = async (review) => {
    const nextVisible = !review.isVisible;
    const ok = await confirm({
      title: nextVisible ? 'Restore this review?' : 'Hide this review?',
      message: nextVisible
        ? 'The review will appear on the technician public profile again.'
        : 'The review will be hidden from the technician public profile but kept for audit.',
      confirmLabel: nextVisible ? 'Restore Review' : 'Hide Review',
      danger: !nextVisible
    });
    if (!ok) return;
    setBusyId(review.id);
    try {
      await setReviewVisibility({ id: review.id, isVisible: nextVisible });
      await queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
      showToast(nextVisible ? 'Review restored.' : 'Review hidden.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update review'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/90">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Moderate customer feedback. Hidden reviews never appear on public technician profiles.
        </span>
        <select
          className="form-control w-48"
          value={visibility}
          onChange={(event) => {
