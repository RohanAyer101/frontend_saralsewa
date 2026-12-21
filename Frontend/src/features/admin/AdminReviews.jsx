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
import { RatingStars } from '../../components/ui/icons.jsx';
import {
  RiCalendarLine,
  RiStarFill,
  RiToolsLine,
  RiUserLine,
  RiUserStarLine
} from 'react-icons/ri';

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
            setVisibility(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by visibility"
        >
          <option value="">All Reviews</option>
          <option value="VISIBLE">Visible</option>
          <option value="HIDDEN">Hidden</option>
        </select>
      </div>

      {isLoading && <Spinner label="Loading reviews..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load reviews')}</div>}
      {!isLoading && !isError && items.length === 0 && (
        <EmptyState icon={<RiStarFill />} title="No reviews in this view" description="Customer reviews will appear here once submitted." />
      )}

      <div className="space-y-3">
        {items.map((review) => (
          <article
            key={review.id}
            className={`rounded-2xl border p-4 shadow-sm ${
              review.isVisible
                ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/90'
                : 'border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/20'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <RatingStars rating={review.rating} starClassName="h-4 w-4" />
                  <span className={`badge ${review.isVisible ? 'badge-success' : 'badge-danger'}`}>
                    {review.isVisible ? 'Visible' : 'Hidden'}
                  </span>
                  <span className="font-mono text-xs text-slate-400">{review.booking?.bookingCode}</span>
                </div>
                {review.comment && (
                  <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">“{review.comment}”</p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <RiUserLine className="inline-icon" aria-hidden="true" /> {review.customer?.fullName} ({review.customer?.email})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RiUserStarLine className="inline-icon" aria-hidden="true" /> {review.provider?.fullName} • {review.provider?.categoryName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RiToolsLine className="inline-icon" aria-hidden="true" /> {review.booking?.serviceName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RiCalendarLine className="inline-icon" aria-hidden="true" /> {formatDate(review.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${review.isVisible ? 'btn-danger' : 'btn-outline'}`}
                disabled={busyId === review.id}
                onClick={() => toggle(review)}
              >
                {busyId === review.id ? 'Working...' : review.isVisible ? 'Hide Review' : 'Restore Review'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <Pagination pagination={data?.pagination} onPageChange={setPage} />
    </div>
  );
}
