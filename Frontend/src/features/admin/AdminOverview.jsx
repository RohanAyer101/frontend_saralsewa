import { useQuery } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import { fetchAdminStats } from './adminApi.js';
import { BOOKING_STATUS } from '../../lib/constants.js';
import { formatDate, formatNpr, formatTime } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { CategoryIcon } from '../../components/ui/icons.jsx';
import {
  RiCalendarLine,
  RiCheckboxCircleLine,
  RiFlashlightLine,
  RiHomeLine,
  RiMoneyDollarCircleLine,
  RiStarFill,
  RiTeamLine,
  RiUserStarLine
} from 'react-icons/ri';

export default function AdminOverview({ onGoTo }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminStats,
    queryFn: fetchAdminStats
  });

  if (isLoading) return <Spinner label="Loading platform statistics..." />;
  if (isError) return <div className="form-error-banner">{getApiError(error, 'Unable to load statistics')}</div>;

  const { stats, categoryStats = [], recentBookings = [], bookingsByStatus = {} } = data || {};
  const maxCategoryBookings = Math.max(1, ...categoryStats.map((item) => item.bookings || 0));

  return (
    <div className="fade-in">
      <div className="stats-grid">
        {[
          [RiTeamLine, stats.totalUsers, 'Total Users'],
          [RiHomeLine, stats.customers, 'Customers'],
          [RiUserStarLine, stats.providers, 'Providers'],
          [RiCheckboxCircleLine, stats.approvedProviders, 'Approved Providers'],
          [RiCalendarLine, stats.totalBookings, 'Total Bookings'],
          [RiFlashlightLine, stats.activeBookings, 'Active Bookings'],
          [RiMoneyDollarCircleLine, formatNpr(stats.totalRevenue), 'Completed Revenue (Cash)'],
          [RiStarFill, stats.averageRating ? `${stats.averageRating} / 5` : '—', `Avg Rating (${stats.reviewCount})`]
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

      {/* Action required */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onGoTo('providers')}
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left transition-all hover:shadow-md dark:border-amber-900 dark:bg-amber-950/30"
        >
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300">{stats.pendingProviders}</div>
          <div className="text-xs font-bold text-amber-800 dark:text-amber-200">Provider applications awaiting approval →</div>
        </button>
        <button
          type="button"
          onClick={() => onGoTo('documents')}
          className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-left transition-all hover:shadow-md dark:border-blue-900 dark:bg-royal-950/40"
        >
          <div className="text-2xl font-black text-royal-900 dark:text-blue-300">{stats.pendingDocuments}</div>
          <div className="text-xs font-bold text-royal-900 dark:text-blue-200">Documents awaiting verification →</div>
        </button>
        <button
          type="button"
          onClick={() => onGoTo('users')}
          className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition-all hover:shadow-md dark:border-slate-700 dark:bg-slate-800/60"
        >
          <div className="text-2xl font-black text-slate-800 dark:text-slate-100">{stats.blockedUsers}</div>
          <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Blocked accounts • {stats.hiddenReviews} hidden reviews →
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card">
          <h3 className="mb-3 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Bookings by Category</h3>
          {categoryStats.length === 0 ? (
            <p className="text-xs text-slate-500">No categories yet.</p>
          ) : (
            <div className="space-y-3">
              {categoryStats.map((category) => (
                <div key={category.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                      <CategoryIcon category={category} className="inline-icon" /> {category.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {category.bookings} bookings • {formatNpr(category.revenue)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-royal-900 dark:bg-blue-500"
                      style={{ width: `${Math.round(((category.bookings || 0) / maxCategoryBookings) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
            {Object.entries(BOOKING_STATUS).map(([key, meta]) => (
              <span key={key} className={`badge badge-${meta.badge}`}>
                {meta.label}: {bookingsByStatus[key] || 0}
              </span>
            ))}
          </div>
        </section>

        <section className="card">
          <h3 className="mb-3 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Recent Bookings</h3>
          {recentBookings.length === 0 ? (
            <p className="text-xs text-slate-500">No bookings yet.</p>
          ) : (
            <div className="space-y-2">
              {recentBookings.map((booking) => {
                const status = BOOKING_STATUS[booking.status] || { label: booking.status, badge: 'info' };
                return (
                  <div
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div>
                      <div className="font-mono font-bold text-royal-900 dark:text-blue-400">{booking.bookingCode}</div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                        {booking.service?.name} • {booking.customer?.fullName}
                      </div>
                      <div className="text-slate-400">
                        {formatDate(booking.scheduledDate)} at {formatTime(booking.scheduledTime)}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`badge badge-${status.badge}`}>{status.label}</span>
                      <div className="mt-1 font-bold text-slate-700 dark:text-slate-200">{formatNpr(booking.totalPrice)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
