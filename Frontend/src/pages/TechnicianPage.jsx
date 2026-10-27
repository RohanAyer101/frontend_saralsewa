import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createSlot,
  deleteDocument,
  deleteSlot,
  fetchMyDocuments,
  fetchMySlots,
  fetchProviderDashboard,
  openPrivateDocument,
  uploadDocument
} from '../features/providers/providersApi.js';
import { fetchBookings, updateBookingStatus } from '../features/bookings/bookingsApi.js';
import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  DOCUMENT_STATUS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS
} from '../lib/constants.js';
import { formatDate, formatFileSize, formatNpr, formatTime, todayKathmandu } from '../lib/formatters.js';
import { getApiError } from '../lib/errors.js';
import { queryKeys } from '../lib/queryKeys.js';

const TABS = [
  { key: 'overview', label: '📊 Overview' },
  { key: 'jobs', label: '🧰 Assigned Jobs' },
  { key: 'slots', label: '🗓️ Availability' },
  { key: 'documents', label: '📄 Documents' }
];

const NEXT_ACTION = {
  CONFIRMED: { next: 'ON_THE_WAY', label: '🚗 Start Journey (On The Way)' },
  ON_THE_WAY: { next: 'IN_PROGRESS', label: '🔧 Start Work (In Progress)' },
  IN_PROGRESS: { next: 'COMPLETED', label: '✅ Mark Job Completed' }
};

const ACTIVE_STATUSES = ['CONFIRMED', 'ON_THE_WAY', 'IN_PROGRESS'];

function OverviewTab({ dashboard, onGoTo }) {
  const { profile, stats, recentReviews } = dashboard;
  const approval = APPROVAL_STATUS[profile.approvalStatus] || { label: profile.approvalStatus, badge: 'info' };
  return (
    <div className="fade-in">
      {profile.approvalStatus !== 'APPROVED' && (
        <div
          className={`mb-5 rounded-2xl border p-4 text-sm ${
            profile.approvalStatus === 'REJECTED'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          {profile.approvalStatus === 'REJECTED' ? (
            <>
              <strong>Your application was rejected.</strong> {profile.rejectionReason || 'Contact support for details.'}
            </>
          ) : (
            <>
              <strong>Your technician profile is pending approval.</strong> Upload your CTEVT license and citizenship
              documents so an administrator can verify them. You will start receiving jobs once approved.
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onGoTo('documents')}>
              Manage Documents
            </button>
          </div>
        </div>
      )}

      <div className="stats-grid">
        {[
          ['🧰', stats.activeJobs, 'Active Jobs'],
          ['✅', stats.completedJobs, 'Completed Jobs'],
          ['💰', formatNpr(stats.totalEarnings), 'Cash Earnings'],
          ['⭐', stats.averageRating ? `${stats.averageRating} / 5` : 'New', `Rating (${stats.reviewCount} reviews)`]
        ].map(([icon, value, label]) => (
          <div key={label} className="stat-box">
            <div className="stat-icon">{icon}</div>
            <div>
              <div className="stat-val">{value}</div>
              <div className="stat-lbl">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white">My Technician Profile</h3>
            <span className={`badge badge-${approval.badge}`}>{approval.label}</span>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Full name</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-100">{profile.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Trade category</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-100">
                {profile.category?.icon} {profile.category?.name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Service city</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-100">{profile.city || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Experience</dt>
              <dd className="font-semibold text-slate-800 dark:text-slate-100">{profile.experienceYears} years</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">CTEVT verification</dt>
              <dd>
                {profile.isVerified ? (
                  <span className="badge badge-success">✓ Verified</span>
                ) : (
                  <span className="badge badge-warning">Pending document verification</span>
                )}
              </dd>
            </div>
          </dl>
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
            {profile.bio || 'No bio added yet.'}
          </p>
        </section>

        <section className="card">
          <h3 className="mb-3 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Recent Reviews</h3>
          {recentReviews.length === 0 ? (
            <EmptyState icon="⭐" title="No reviews yet" description="Complete jobs to start receiving customer reviews." />
          ) : (
            <div className="space-y-2">
              {recentReviews.map((review) => (
                <div key={review.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{review.customerName}</span>
                    <span className="font-bold text-amber-500">{'⭐'.repeat(review.rating)}</span>
                  </div>
                  {review.comment && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{review.comment}</p>}
                  <div className="mt-1 text-[11px] text-slate-400">{formatDate(review.createdAt)}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function JobsTab({ bookings, isLoading, isError, error, onAdvance, updatingId }) {
  const [filter, setFilter] = useState('ACTIVE');
  const visible = useMemo(() => {
    if (filter === 'ACTIVE') return bookings.filter((booking) => ACTIVE_STATUSES.includes(booking.status));
    if (filter === 'ALL') return bookings;
    return bookings.filter((booking) => booking.status === filter);
  }, [bookings, filter]);

  const activeCount = bookings.filter((booking) => ACTIVE_STATUSES.includes(booking.status)).length;

  return (
    <div className="fade-in">
      <div className="tab-scroll">
        {[
          ['ACTIVE', `Active (${activeCount})`],
          ['COMPLETED', 'Completed'],
          ['CANCELLED', 'Cancelled'],
          ['ALL', 'All Jobs']
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab-btn ${filter === key ? 'active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading && <Spinner label="Loading assigned jobs..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load jobs')}</div>}
      {!isLoading && !isError && visible.length === 0 && (
        <EmptyState
          icon="🧰"
          title="No jobs in this view"
          description="New bookings in your trade category and city are assigned to you automatically."
        />
      )}

      <div className="space-y-4">
        {visible.map((booking) => {
          const status = BOOKING_STATUS[booking.status] || { label: booking.status, badge: 'info' };
          const action = NEXT_ACTION[booking.status];
          return (
            <article
              key={booking.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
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
                    <span>👤 {booking.customer?.fullName}</span>
                    <span>📍 {booking.city}</span>
                  </div>
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                    <div>
                      <strong>Address:</strong> {booking.address}
                    </div>
                    {booking.notes && (
                      <div className="mt-1">
                        <strong>Customer note:</strong> {booking.notes}
                      </div>
                    )}
                  </div>
                  {ACTIVE_STATUSES.includes(booking.status) && booking.customer?.phone && (
                    <a href={`tel:${booking.customer.phone}`} className="btn btn-outline btn-sm mt-3">
                      📞 Call Customer: {booking.customer.phone}
                    </a>
                  )}
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="text-right">
                    <div className="font-heading text-lg font-black text-royal-900 dark:text-blue-400">
                      {formatNpr(booking.totalPrice)}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      💵 Collect cash • {booking.paymentStatus === 'COLLECTED' ? 'Collected' : 'Pending'}
                    </div>
                  </div>
                  {action && (
                    <Button
                      size="sm"
                      loading={updatingId === booking.id}
                      onClick={() => onAdvance(booking, action.next)}
                    >
                      {action.label}
                    </Button>
                  )}
                  {booking.review && (
                    <div className="text-right text-xs text-amber-500">
                      {'⭐'.repeat(booking.review.rating)}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function SlotsTab({ approved }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [date, setDate] = useState(todayKathmandu());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const { data: slots = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.mySlots,
    queryFn: fetchMySlots,
    enabled: approved
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.mySlots });
    queryClient.invalidateQueries({ queryKey: ['provider-slots'] });
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!date || !startTime || !endTime) {
      setFormError('Date, start time and end time are required.');
      return;
    }
    if (startTime >= endTime) {
      setFormError('End time must be after start time.');
      return;
    }
    setSaving(true);
    try {
      await createSlot({ date, startTime, endTime });
      await refresh();
      showToast('Availability slot added.', 'success');
    } catch (err) {
      setFormError(getApiError(err, 'Unable to add slot'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slot) => {
    const ok = await confirm({
      title: 'Remove this slot?',
      message: `${formatDate(slot.date)} • ${formatTime(slot.startTime)} – ${formatTime(slot.endTime)} will no longer be bookable.`,
      confirmLabel: 'Remove Slot',
      danger: true
    });
    if (!ok) return;
    setDeletingId(slot.id);
    try {
      await deleteSlot(slot.id);
      await refresh();
      showToast('Slot removed.', 'success');
    } catch (err) {
