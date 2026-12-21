import { BOOKING_STATUS } from '../../lib/constants.js';
import { formatDate, formatNpr, formatTime } from '../../lib/formatters.js';
import { CategoryIcon } from '../../components/ui/icons.jsx';
import { RiFlashlightLine, RiLockLine } from 'react-icons/ri';

const STEPS = [
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'ON_THE_WAY', label: 'On The Way' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' }
];

export function StatusTimeline({ status }) {
  if (status === 'CANCELLED') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
        This booking was cancelled.
      </div>
    );
  }
  const activeIndex = STEPS.findIndex((step) => step.key === status);
  return (
    <div className="status-timeline" role="list" aria-label="Booking progress">
      {STEPS.map((step, index) => (
        <div key={step.key} className="contents">
          <div className={`timeline-step ${index <= activeIndex ? 'done' : ''}`} role="listitem">
            <div className="step-circle">{index < activeIndex ? '✓' : index + 1}</div>
            <span className="step-label">{step.label}</span>
          </div>
          {index < STEPS.length - 1 && (
            <div className={`timeline-line ${index < activeIndex ? 'active' : ''}`} aria-hidden="true" />
          )}
        </div>
      ))}
    </div>
  );
}

export default function TrackingResult({ booking }) {
  const status = BOOKING_STATUS[booking.status] || { label: booking.status, badge: 'info' };
  return (
    <div className="fade-in card">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-xs font-bold text-slate-400">{booking.bookingCode}</div>
          <h3 className="flex items-center gap-2 font-heading text-xl font-extrabold text-slate-900 dark:text-white">
            <CategoryIcon
              category={{ name: booking.service?.categoryName }}
              className="h-5 w-5 text-royal-900 dark:text-blue-400"
            />
            {booking.service?.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {booking.service?.categoryName} • {booking.city}
          </p>
        </div>
        <span className={`badge badge-${status.badge}`}>{status.label}</span>
      </div>

      <StatusTimeline status={booking.status} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Schedule</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatDate(booking.scheduledDate)} at {formatTime(booking.scheduledTime)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Technician</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {booking.provider?.fullName || 'Assigning...'}
            {booking.provider?.isVerified ? ' ✓ CTEVT Verified' : ''}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Amount &amp; Payment</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatNpr(booking.totalPrice)} • Cash
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Priority</div>
          <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
            {booking.isEmergency ? (
              <>
                <RiFlashlightLine className="inline-icon text-red-500" aria-hidden="true" /> Emergency
              </>
            ) : (
              'Standard'
            )}
          </div>
        </div>
      </div>

      {booking.statusHistory?.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Progress Log</div>
          <ol className="space-y-2 border-l-2 border-slate-200 pl-4 dark:border-slate-700">
            {booking.statusHistory.map((entry, index) => (
              <li key={`${entry.toStatus}-${index}`} className="relative text-xs">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-royal-900 dark:bg-blue-400" />
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {(BOOKING_STATUS[entry.toStatus]?.label || entry.toStatus).replace(/_/g, ' ')}
                </span>
                <span className="ml-2 text-slate-400">{formatDate(entry.createdAt)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
        <RiLockLine className="mt-0.5 inline-icon shrink-0" aria-hidden="true" />
        <span>For your privacy, public tracking never shows your address, phone number, or private notes.</span>
      </p>
    </div>
  );
}
