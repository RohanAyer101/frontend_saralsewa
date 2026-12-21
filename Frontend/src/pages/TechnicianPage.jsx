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
import { CategoryIcon, RatingStars } from '../components/ui/icons.jsx';
import {
  RiBarChart2Line,
  RiCalendarLine,
  RiCashLine,
  RiCheckboxCircleLine,
  RiFileTextLine,
  RiFlashlightLine,
  RiMapPinLine,
  RiNavigationLine,
  RiPhoneLine,
  RiStarFill,
  RiToolsLine,
  RiUserLine
} from 'react-icons/ri';

const TABS = [
  {
    key: 'overview',
    label: (
      <>
        <RiBarChart2Line className="inline-icon" aria-hidden="true" /> Overview
      </>
    )
  },
  {
    key: 'jobs',
    label: (
      <>
        <RiToolsLine className="inline-icon" aria-hidden="true" /> Assigned Jobs
      </>
    )
  },
  {
    key: 'slots',
    label: (
      <>
        <RiCalendarLine className="inline-icon" aria-hidden="true" /> Availability
      </>
    )
  },
  {
    key: 'documents',
    label: (
      <>
        <RiFileTextLine className="inline-icon" aria-hidden="true" /> Documents
      </>
    )
  }
];

const NEXT_ACTION = {
  CONFIRMED: {
    next: 'ON_THE_WAY',
    label: (
      <>
        <RiNavigationLine className="inline-icon" aria-hidden="true" /> Start Journey (On The Way)
      </>
    )
  },
  ON_THE_WAY: {
    next: 'IN_PROGRESS',
    label: (
      <>
        <RiToolsLine className="inline-icon" aria-hidden="true" /> Start Work (In Progress)
      </>
    )
  },
  IN_PROGRESS: {
    next: 'COMPLETED',
    label: (
      <>
        <RiCheckboxCircleLine className="inline-icon" aria-hidden="true" /> Mark Job Completed
      </>
    )
  }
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
          [RiToolsLine, stats.activeJobs, 'Active Jobs'],
          [RiCheckboxCircleLine, stats.completedJobs, 'Completed Jobs'],
          [RiCashLine, formatNpr(stats.totalEarnings), 'Cash Earnings'],
          [RiStarFill, stats.averageRating ? `${stats.averageRating} / 5` : 'New', `Rating (${stats.reviewCount} reviews)`]
        ].map(([Icon, value, label]) => (
          <div key={label} className="stat-box">
            <div className="stat-icon">
              <Icon aria-hidden="true" />
            </div>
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
              <dd className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                <CategoryIcon category={profile.category} className="inline-icon" /> {profile.category?.name}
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
            <EmptyState icon={<RiStarFill />} title="No reviews yet" description="Complete jobs to start receiving customer reviews." />
          ) : (
            <div className="space-y-2">
              {recentReviews.map((review) => (
                <div key={review.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{review.customerName}</span>
                    <RatingStars rating={review.rating} starClassName="h-3.5 w-3.5" />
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
          icon={<RiToolsLine />}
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
                    {booking.isEmergency && (
                      <span className="badge badge-danger">
                        <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Emergency
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 flex items-center gap-1.5 font-heading text-lg font-extrabold text-slate-900 dark:text-white">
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
                      <RiUserLine className="inline-icon" aria-hidden="true" /> {booking.customer?.fullName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <RiMapPinLine className="inline-icon" aria-hidden="true" /> {booking.city}
                    </span>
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
                      <RiPhoneLine className="inline-icon" aria-hidden="true" /> Call Customer: {booking.customer.phone}
                    </a>
                  )}
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="text-right">
                    <div className="font-heading text-lg font-black text-royal-900 dark:text-blue-400">
                      {formatNpr(booking.totalPrice)}
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <RiCashLine className="inline-icon" aria-hidden="true" /> Collect cash •{' '}
                      {booking.paymentStatus === 'COLLECTED' ? 'Collected' : 'Pending'}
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
                    <div className="text-right">
                      <RatingStars rating={booking.review.rating} starClassName="h-3.5 w-3.5" />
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
      showToast(getApiError(err, 'Unable to remove slot'), 'danger');
    } finally {
      setDeletingId(null);
    }
  };

  if (!approved) {
    return (
      <div className="fade-in rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        Availability slots can be managed once your technician profile is approved by an administrator.
      </div>
    );
  }

  return (
    <div className="fade-in grid grid-cols-1 gap-5 lg:grid-cols-3">
      <section className="card lg:col-span-1">
        <h3 className="mb-1 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Add Availability</h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Publish bookable time windows so customers can schedule you directly.
        </p>
        <form onSubmit={handleAdd}>
          {formError && <div className="form-error-banner">{formError}</div>}
          <FormField label="Date" htmlFor="slot-date" required>
            <input id="slot-date" type="date" min={todayKathmandu()} className="form-control" value={date} onChange={(event) => setDate(event.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Time" htmlFor="slot-start" required>
              <input id="slot-start" type="time" className="form-control" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
            </FormField>
            <FormField label="End Time" htmlFor="slot-end" required>
              <input id="slot-end" type="time" className="form-control" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
            </FormField>
          </div>
          <Button type="submit" loading={saving} className="w-full">
            + Add Slot
          </Button>
        </form>
      </section>

      <section className="lg:col-span-2">
        <h3 className="mb-3 font-heading text-lg font-extrabold text-slate-900 dark:text-white">My Published Slots</h3>
        {isLoading && <Spinner label="Loading slots..." />}
        {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load slots')}</div>}
        {!isLoading && !isError && slots.length === 0 && (
          <EmptyState icon={<RiCalendarLine />} title="No slots published" description="Add your first availability window using the form." />
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90"
            >
              <div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{formatDate(slot.date)}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                </div>
                <span className={`badge mt-1.5 ${slot.isBooked ? 'badge-info' : 'badge-success'}`}>
                  {slot.isBooked ? 'Booked' : 'Available'}
                </span>
              </div>
              {!slot.isBooked && (
                <Button
                  variant="danger"
                  size="sm"
                  loading={deletingId === slot.id}
                  onClick={() => handleDelete(slot)}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function DocumentsTab() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [type, setType] = useState('CTEVT_LICENSE');
  const [file, setFile] = useState(null);
  const [formError, setFormError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const { data: documents = [], isLoading, isError, error } = useQuery({
    queryKey: queryKeys.myDocuments,
    queryFn: fetchMyDocuments
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.myDocuments });
    queryClient.invalidateQueries({ queryKey: queryKeys.providerDashboard });
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!file) {
      setFormError('Choose a PDF, JPG, PNG or WEBP file to upload.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('File is larger than the 5 MB limit.');
      return;
    }
    setUploading(true);
    try {
      await uploadDocument({ type, file });
      setFile(null);
      event.target.reset();
      await refresh();
      showToast('Document uploaded and queued for verification.', 'success');
    } catch (err) {
      setFormError(getApiError(err, 'Unable to upload document'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (document) => {
    const ok = await confirm({
      title: 'Remove this document?',
      message: `${document.originalName} will be permanently removed from your profile.`,
      confirmLabel: 'Remove Document',
      danger: true
    });
    if (!ok) return;
    setDeletingId(document.id);
    try {
      await deleteDocument(document.id);
      await refresh();
      showToast('Document removed.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to remove document'), 'danger');
    } finally {
      setDeletingId(null);
    }
  };

  const handleView = async (document) => {
    try {
      await openPrivateDocument(document.id);
    } catch (err) {
      showToast(getApiError(err, 'Unable to open document'), 'danger');
    }
  };

  return (
    <div className="fade-in grid grid-cols-1 gap-5 lg:grid-cols-3">
      <section className="card lg:col-span-1">
        <h3 className="mb-1 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Upload Verification Document</h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Private uploads — only you and authorized administrators can view these files.
        </p>
        <form onSubmit={handleUpload}>
          {formError && <div className="form-error-banner">{formError}</div>}
          <FormField label="Document Type" htmlFor="doc-type" required>
            <select id="doc-type" className="form-control" value={type} onChange={(event) => setType(event.target.value)}>
              {DOCUMENT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="File (PDF, JPG, PNG, WEBP • max 5 MB)" htmlFor="doc-file" required>
            <input
              id="doc-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              className="form-control"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </FormField>
          <Button type="submit" loading={uploading} className="w-full">
            Upload Document
          </Button>
        </form>
      </section>

      <section className="lg:col-span-2">
        <h3 className="mb-3 font-heading text-lg font-extrabold text-slate-900 dark:text-white">My Documents</h3>
        {isLoading && <Spinner label="Loading documents..." />}
        {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load documents')}</div>}
        {!isLoading && !isError && documents.length === 0 && (
          <EmptyState icon={<RiFileTextLine />} title="No documents uploaded" description="Upload your CTEVT license and citizenship certificate." />
        )}
        <div className="space-y-3">
          {documents.map((document) => {
            const status = DOCUMENT_STATUS[document.verificationStatus] || { label: document.verificationStatus, badge: 'info' };
            return (
              <div
                key={document.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{document.originalName}</span>
                    <span className={`badge badge-${status.badge}`}>{status.label}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {DOCUMENT_TYPE_LABELS[document.type] || document.type} • {formatFileSize(document.size)} •{' '}
                    {formatDate(document.createdAt)}
                  </div>
                  {document.reviewNote && (
                    <div className="mt-1 text-xs text-red-600 dark:text-red-400">Reviewer note: {document.reviewNote}</div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleView(document)}>
                    View
                  </Button>
                  {document.verificationStatus !== 'VERIFIED' && (
                    <Button
                      variant="danger"
                      size="sm"
                      loading={deletingId === document.id}
                      onClick={() => handleDelete(document)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function TechnicianPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState('overview');
  const [updatingId, setUpdatingId] = useState(null);

  const dashboardQuery = useQuery({ queryKey: queryKeys.providerDashboard, queryFn: fetchProviderDashboard });
  const bookingsQuery = useQuery({ queryKey: queryKeys.bookings, queryFn: fetchBookings });

  const dashboard = dashboardQuery.data;
  const approved = dashboard?.profile?.approvalStatus === 'APPROVED';

  const handleAdvance = async (booking, nextStatus) => {
    const nextLabel = BOOKING_STATUS[nextStatus]?.label || nextStatus;
    const ok = await confirm({
      title: 'Update job status?',
      message: `Mark ${booking.bookingCode} as "${nextLabel}"? The customer will be notified.`,
      confirmLabel: `Yes, mark ${nextLabel}`
    });
    if (!ok) return;
    setUpdatingId(booking.id);
    try {
      await updateBookingStatus({ id: booking.id, status: nextStatus });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      await queryClient.invalidateQueries({ queryKey: queryKeys.providerDashboard });
      showToast(`Job marked as ${nextLabel}.`, 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update job status'), 'danger');
    } finally {
      setUpdatingId(null);
    }
  };

  if (dashboardQuery.isLoading) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <Spinner label="Loading technician portal..." />
      </div>
    );
  }

  if (dashboardQuery.isError) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <div className="form-error-banner">{getApiError(dashboardQuery.error, 'Unable to load technician portal')}</div>
      </div>
    );
  }

  const activeJobs = (bookingsQuery.data || []).filter((booking) => ACTIVE_STATUSES.includes(booking.status)).length;

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        eyebrow="Technician Portal"
        title={
          <span className="inline-flex items-center gap-2">
            <RiToolsLine className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Welcome, {dashboard.profile.fullName.split(' ')[0]}
          </span>
        }
        description={
          <span className="inline-flex items-center gap-1">
            <CategoryIcon category={dashboard.profile.category} className="inline-icon" />{' '}
            {dashboard.profile.category?.name} • {dashboard.profile.city || 'Nepal'}
          </span>
        }
        actions={
          <>
            <span className="badge badge-info">{activeJobs} Active Jobs</span>
            {dashboard.profile.isVerified && <span className="badge badge-success">✓ CTEVT Verified</span>}
          </>
        }
      />

      <div className="tab-scroll" role="tablist" aria-label="Technician portal sections">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`tab-btn ${tab === item.key ? 'active' : ''}`}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab dashboard={dashboard} onGoTo={setTab} />}
      {tab === 'jobs' && (
        <JobsTab
          bookings={bookingsQuery.data || []}
          isLoading={bookingsQuery.isLoading}
          isError={bookingsQuery.isError}
          error={bookingsQuery.error}
          onAdvance={handleAdvance}
          updatingId={updatingId}
        />
      )}
      {tab === 'slots' && <SlotsTab approved={approved} />}
      {tab === 'documents' && <DocumentsTab />}
    </div>
  );
}
