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

