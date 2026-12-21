import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import ReasonModal from '../../components/ui/ReasonModal.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { adminCancelBooking, adminCompleteBooking, fetchAdminBookings } from './adminApi.js';
import { BOOKING_STATUS } from '../../lib/constants.js';
import { formatDate, formatNpr, formatTime } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { CategoryIcon } from '../../components/ui/icons.jsx';
import { RiCalendarLine, RiCashLine, RiFlashlightLine, RiMapPinLine } from 'react-icons/ri';

const TERMINAL = ['COMPLETED', 'CANCELLED'];

export default function AdminBookings() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const params = { page, limit: 12 };
  if (status) params.status = status;
  if (search.trim()) params.search = search.trim();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminBookings(params),
    queryFn: () => fetchAdminBookings(params)
  });

  const items = data?.items || [];

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
  };

  const complete = async (booking) => {
    const ok = await confirm({
      title: 'Force-complete this booking?',
      message: `${booking.bookingCode} will be marked Completed and cash payment recorded as collected. This cannot be undone.`,
      confirmLabel: 'Force Complete'
    });
    if (!ok) return;
    setBusyId(booking.id);
    try {
      await adminCompleteBooking(booking.id);
      await refresh();
      showToast('Booking force-completed.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to complete booking'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const submitCancel = async (reason) => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      await adminCancelBooking({ id: cancelTarget.id, reason });
      await refresh();
      showToast('Booking cancelled by admin.', 'success');
      setCancelTarget(null);
    } catch (err) {
      showToast(getApiError(err, 'Unable to cancel booking'), 'danger');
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
          placeholder="Search by booking code, customer, provider or service..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <select
          className="form-control md:w-48"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by booking status"
        >
          <option value="">All Statuses</option>
          {Object.entries(BOOKING_STATUS).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <Spinner label="Loading bookings..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load bookings')}</div>}
      {!isLoading && !isError && items.length === 0 && (
        <EmptyState icon={<RiCalendarLine />} title="No bookings match these filters" description="Try another status or search term." />
      )}

      {!isLoading && !isError && items.length > 0 && (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Booking</th>
                <th>Customer</th>
                <th>Technician</th>
                <th>Schedule</th>
                <th>Amount</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((booking) => {
                const meta = BOOKING_STATUS[booking.status] || { label: booking.status, badge: 'info' };
                const isTerminal = TERMINAL.includes(booking.status);
                return (
                  <tr key={booking.id}>
                    <td>
                      <div className="font-mono text-xs font-bold text-royal-900 dark:text-blue-400">
                        {booking.bookingCode}
                      </div>
                      <div className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <CategoryIcon
                          category={{ name: booking.service?.categoryName }}
                          className="inline-icon"
                        />{' '}
                        {booking.service?.name}
                      </div>
                      {booking.isEmergency && (
                        <span className="badge badge-danger mt-1">
                          <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Emergency
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{booking.customer?.fullName}</div>
                      <div className="text-[11px] text-slate-400">{booking.customer?.email}</div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <RiMapPinLine className="inline-icon" aria-hidden="true" /> {booking.city}
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {booking.provider?.fullName}
                        {booking.provider?.isVerified ? ' ✓' : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">{booking.provider?.phone}</div>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(booking.scheduledDate)}
                      <div className="text-slate-400">{formatTime(booking.scheduledTime)}</div>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100">{formatNpr(booking.totalPrice)}</span>
                      <div className="inline-flex items-center gap-1 text-slate-400">
                        <RiCashLine className="inline-icon" aria-hidden="true" /> {booking.paymentStatus === 'COLLECTED' ? 'Collected' : 'Pending'}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${meta.badge}`}>{meta.label}</span>
                    </td>
                    <td className="text-right">
                      {isTerminal ? (
                        <span className="text-[11px] text-slate-400">Closed</span>
                      ) : (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === booking.id}
                            onClick={() => complete(booking)}
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyId === booking.id}
                            onClick={() => setCancelTarget(booking)}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data?.pagination} onPageChange={setPage} />

      <ReasonModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel booking ${cancelTarget?.bookingCode || ''}?`}
        description="The customer and technician will be notified and the booking will be closed as Cancelled."
        label="Cancellation Reason"
        placeholder="Explain why this booking is being cancelled by admin..."
        confirmLabel="Cancel Booking"
        danger
        loading={Boolean(cancelTarget && busyId === cancelTarget.id)}
        onConfirm={submitCancel}
      />
    </div>
  );
}
