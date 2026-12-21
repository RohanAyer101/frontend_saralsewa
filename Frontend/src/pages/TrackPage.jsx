import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import TrackingResult from '../features/bookings/TrackingResult.jsx';
import { trackBooking } from '../features/bookings/bookingsApi.js';
import { getApiError } from '../lib/errors.js';
import { RiSearchLine } from 'react-icons/ri';

export default function TrackPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';
  const [code, setCode] = useState(initialCode);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookup = async (value) => {
    const normalized = value.trim().toUpperCase();
    if (!normalized) {
      setError('Enter a booking code to track.');
      setBooking(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await trackBooking(normalized);
      setBooking(result);
    } catch (err) {
      setBooking(null);
      setError(getApiError(err, 'Booking not found. Check the code and try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) lookup(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    setSearchParams(normalized ? { code: normalized } : {});
    lookup(normalized);
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <PageHeader
        eyebrow="Live Tracking"
        title={
          <span className="inline-flex items-center gap-2">
            <RiSearchLine className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Track Your Booking
          </span>
        }
        description="Enter the booking code from your confirmation to see the latest status. No sign-in required."
      />

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:flex-row"
      >
        <label htmlFor="tracking-code" className="sr-only">
          Booking code
        </label>
        <input
          id="tracking-code"
          type="text"
          className="form-control flex-1 font-mono font-bold uppercase"
          placeholder="e.g. BK-C3D4E5F6"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          maxLength={20}
        />
        <Button type="submit" loading={loading}>
          Track Status →
        </Button>
      </form>

      {error && <div className="form-error-banner">{error}</div>}
      {booking && <TrackingResult booking={booking} />}
      {!booking && !error && !loading && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
          Your booking code looks like <span className="font-mono font-bold">BK-XXXXXXXX</span>. You received it when you
          confirmed your booking.
        </div>
      )}
    </div>
  );
}
