import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import TrackingResult from '../features/bookings/TrackingResult.jsx';
import { cancelBooking, fetchBookings, reviewBooking } from '../features/bookings/bookingsApi.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BOOKING_STATUS } from '../lib/constants.js';
import { formatDate, formatNpr, formatTime } from '../lib/formatters.js';
import { getApiError } from '../lib/errors.js';
import { queryKeys } from '../lib/queryKeys.js';

const TABS = [
  { key: 'ALL', label: 'All Bookings' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' }
];

const ACTIVE_STATUSES = ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS'];

export default function BookingsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  const { data: bookings = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.bookings,
    queryFn: fetchBookings
  });

  const counts = useMemo(
    () => ({
      ALL: bookings.length,
      ACTIVE: bookings.filter((booking) => ACTIVE_STATUSES.includes(booking.status)).length,
      COMPLETED: bookings.filter((booking) => booking.status === 'COMPLETED').length,
      CANCELLED: bookings.filter((booking) => booking.status === 'CANCELLED').length
    }),
    [bookings]
  );

  const filtered = useMemo(() => {
    if (tab === 'ALL') return bookings;
    if (tab === 'ACTIVE') return bookings.filter((booking) => ACTIVE_STATUSES.includes(booking.status));
    return bookings.filter((booking) => booking.status === tab);
  }, [bookings, tab]);

  const handleCancel = async (booking) => {
    const ok = await confirm({
      title: 'Cancel this booking?',
      message: `Booking ${booking.bookingCode} for ${booking.service?.name} will be cancelled and the reserved slot released.`,
      confirmLabel: 'Yes, cancel booking',
      cancelLabel: 'Keep booking',
      danger: true
    });
    if (!ok) return;
    setCancellingId(booking.id);
    try {
      await cancelBooking({ id: booking.id, reason: 'Cancelled by customer' });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      showToast('Booking cancelled.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to cancel booking'), 'danger');
    } finally {
      setCancellingId(null);
    }
  };

  const openReview = (booking) => {
    setReviewTarget(booking);
    setRating(5);
    setComment('');
    setReviewError('');
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    setReviewError('');
    try {
      await reviewBooking({ id: reviewTarget.id, rating, comment: comment.trim() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: ['providers'] });
      queryClient.invalidateQueries({ queryKey: ['provider'] });
      showToast('Thank you! Your review has been published.', 'success');
      setReviewTarget(null);
    } catch (err) {
      setReviewError(getApiError(err, 'Unable to submit review'));
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        eyebrow="Customer Portal"
        title="📋 My Service Bookings"
        description="Track live technician progress, manage appointments, and submit verified reviews."
        actions={
          <>
            <span className="badge badge-info">{counts.ACTIVE} Active</span>
            <span className="badge badge-success">{counts.COMPLETED} Completed</span>
            <Link to="/" className="btn btn-primary btn-sm rounded-xl">
              + New Booking
            </Link>
          </>
        }
      />

      <div className="tab-scroll mb-6" role="tablist" aria-label="Booking filters">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`tab-btn ${tab === item.key ? 'active' : ''}`}
            onClick={() => setTab(item.key)}
          >
            {item.label} ({counts[item.key]})
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="skeleton h-28 w-full" />
          ))}
        </div>
      )}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load bookings')}</div>}

      {!isLoading && !isError && filtered.length === 0 && (
        <EmptyState
          icon="📭"
          title={tab === 'ALL' ? 'No bookings yet' : `No ${tab.toLowerCase()} bookings`}
          description="Book a verified technician from the marketplace and your bookings will appear here."
          action={
            <Link to="/" className="btn btn-primary btn-sm">
              Browse Services
            </Link>
          }
        />
      )}

      <div className="space-y-4">
        {filtered.map((booking) => {
          const status = BOOKING_STATUS[booking.status] || { label: booking.status, badge: 'info' };
          const isExpanded = expandedId === booking.id;
          const canCancel = booking.status === 'CONFIRMED';
          const canReview = booking.status === 'COMPLETED' && !booking.review;
          return (
            <article
              key={booking.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/90"
            >
              <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-royal-900 dark:text-blue-400">
                      {booking.bookingCode}
                    </span>
                    <span className={`badge badge-${status.badge}`}>{status.label}</span>
                    {booking.isEmergency && <span className="badge badge-danger">⚡ Emergency</span>}
                  </div>
                  <h3 className="mt-1.5 font-heading text-lg font-extrabold text-slate-900 dark:text-white">
                    {booking.service?.categoryIcon} {booking.service?.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      📅 {formatDate(booking.scheduledDate)} at {formatTime(booking.scheduledTime)}
                    </span>
                    <span>
                      👷 {booking.provider?.fullName}
                      {booking.provider?.isVerified ? ' ✓' : ''}
                    </span>
                    <span>📍 {booking.city}</span>
