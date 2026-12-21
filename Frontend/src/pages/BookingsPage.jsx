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
import { CategoryIcon, RatingStars } from '../components/ui/icons.jsx';
import {
  RiCalendarLine,
  RiCashLine,
  RiFileList3Line,
  RiFileTextLine,
  RiFlashlightLine,
  RiInboxLine,
  RiMapPinLine,
  RiPhoneLine,
  RiStarFill,
  RiStarLine,
  RiUserStarLine
} from 'react-icons/ri';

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
        title={
          <span className="inline-flex items-center gap-2">
            <RiFileList3Line className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            My Service Bookings
          </span>
        }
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
          icon={<RiInboxLine />}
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
                    {booking.isEmergency && (
                      <span className="badge badge-danger">
                        <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Emergency
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-heading text-lg font-extrabold text-slate-900 dark:text-white">
                    <CategoryIcon
                      category={{ name: booking.service?.categoryName }}
                      className="inline-icon"
                    />{' '}
                    {booking.service?.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <RiCalendarLine className="inline-icon" aria-hidden="true" /> {formatDate(booking.scheduledDate)} at{' '}
                      {formatTime(booking.scheduledTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <RiUserStarLine className="inline-icon" aria-hidden="true" /> {booking.provider?.fullName}
                      {booking.provider?.isVerified ? ' ✓' : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <RiMapPinLine className="inline-icon" aria-hidden="true" /> {booking.city}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="text-right">
                    <div className="font-heading text-lg font-black text-royal-900 dark:text-blue-400">
                      {formatNpr(booking.totalPrice)}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <RiCashLine className="inline-icon" aria-hidden="true" /> Cash •{' '}
                        {booking.paymentStatus === 'COLLECTED' ? 'Paid' : 'Pay after service'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                    >
                      {isExpanded ? 'Hide Details' : 'View Details'}
                    </button>
                    {canCancel && (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={cancellingId === booking.id}
                        onClick={() => handleCancel(booking)}
                      >
                        Cancel
                      </Button>
                    )}
                    {canReview && (
                      <Button size="sm" onClick={() => openReview(booking)}>
                        <RiStarFill className="inline-icon" aria-hidden="true" /> Review
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="fade-in border-t border-slate-100 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/40 sm:p-5">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div>
                      <TrackingResult
                        booking={{
                          bookingCode: booking.bookingCode,
                          status: booking.status,
                          service: {
                            name: booking.service?.name,
                            categoryName: booking.service?.categoryName,
                            categoryIcon: booking.service?.categoryIcon
                          },
                          scheduledDate: booking.scheduledDate,
                          scheduledTime: booking.scheduledTime,
                          city: booking.city,
                          isEmergency: booking.isEmergency,
                          totalPrice: booking.totalPrice,
                          provider: booking.provider,
                          statusHistory: booking.statusHistory
                        }}
                      />
                    </div>
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Service Address &amp; Contact
                        </div>
                        <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                          <RiMapPinLine className="inline-icon" aria-hidden="true" /> {booking.address}
                        </div>
                        <div className="mt-2 inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                          <RiUserStarLine className="inline-icon" aria-hidden="true" /> {booking.provider?.fullName}
                          {booking.provider?.isVerified ? ' • CTEVT Verified' : ''}
                        </div>
                        {booking.provider?.phone && ACTIVE_STATUSES.includes(booking.status) && (
                          <a
                            href={`tel:${booking.provider.phone}`}
                            className="btn btn-outline btn-sm mt-3"
                          >
                            <RiPhoneLine className="inline-icon" aria-hidden="true" /> Call Technician: {booking.provider.phone}
                          </a>
                        )}
                        {booking.notes && (
                          <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                            <RiFileTextLine className="inline-icon" aria-hidden="true" /> {booking.notes}
                          </div>
                        )}
                        {booking.cancellationReason && (
                          <div className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                            Cancelled: {booking.cancellationReason}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Price Breakdown
                        </div>
                        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          <div className="flex justify-between">
                            <span>Base price</span>
                            <span>{formatNpr(booking.basePrice)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Visit fee</span>
                            <span>{formatNpr(booking.visitFee)}</span>
                          </div>
                          {booking.emergencyFee > 0 && (
                            <div className="flex justify-between">
                              <span>Emergency fee</span>
                              <span>{formatNpr(booking.emergencyFee)}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-royal-900 dark:border-slate-700 dark:text-blue-300">
                            <span>Total</span>
                            <span>{formatNpr(booking.totalPrice)}</span>
                          </div>
                        </div>
                        <Link
                          to={`/track?code=${encodeURIComponent(booking.bookingCode)}`}
                          className="mt-3 inline-block text-xs font-bold text-royal-900 underline dark:text-blue-400"
                        >
                          Open public tracking page →
                        </Link>
                      </div>

                      {booking.review && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
                          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            Your Review
                          </div>
                          <RatingStars rating={booking.review.rating} />
                          {booking.review.comment && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{booking.review.comment}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          <span className="inline-flex items-center gap-2">
            <RiStarFill className="h-5 w-5 text-amber-400" aria-hidden="true" />
            Rate Your Service
          </span>
        }
        subtitle={reviewTarget ? `${reviewTarget.service?.name} • ${reviewTarget.provider?.fullName}` : undefined}
      >
        <form onSubmit={submitReview}>
          {reviewError && <div className="form-error-banner">{reviewError}</div>}
          <FormField label="Your Rating" required>
            <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value > 1 ? 's' : ''}`}
                  onClick={() => setRating(value)}
                  className={`transition-transform hover:scale-110 ${value <= rating ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}`}
                >
                  {value <= rating ? <RiStarFill className="h-8 w-8" /> : <RiStarLine className="h-8 w-8" />}
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-slate-500">{rating} / 5</span>
            </div>
          </FormField>
          <FormField label="Your Review (optional)" htmlFor="review-comment">
            <textarea
              id="review-comment"
              rows="3"
              maxLength={1000}
              className="form-control"
              placeholder="How was the technician's work and punctuality?"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReviewTarget(null)} disabled={submittingReview}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingReview}>
              Publish Review
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
