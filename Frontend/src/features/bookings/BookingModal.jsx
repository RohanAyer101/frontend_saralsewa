import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchServices } from '../catalog/catalogApi.js';
import { fetchProviderSlots } from '../providers/providersApi.js';
import { createBooking } from './bookingsApi.js';
import { CITIES, EMERGENCY_FEE, VISIT_FEE } from '../../lib/constants.js';
import { formatNpr, todayKathmandu } from '../../lib/formatters.js';
import { getApiError, getApiErrorDetails } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { CategoryIcon } from '../../components/ui/icons.jsx';
import {
  RiCalendarLine,
  RiCashLine,
  RiCheckboxCircleLine,
  RiFlashlightLine
} from 'react-icons/ri';

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function BookingModal({ open, onClose, initialService = null, initialProvider = null, initialSlot = null }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [serviceId, setServiceId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [slotId, setSlotId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(addDays(todayKathmandu(), 1));
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Kathmandu');
  const [notes, setNotes] = useState('');
  const [isEmergency, setIsEmergency] = useState(false);
  const [rootError, setRootError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const { data: services = [] } = useQuery({ queryKey: queryKeys.services(), queryFn: fetchServices });

  const selectedProvider = initialProvider || null;
  const effectiveProviderId = selectedProvider?.id || providerId;

  const { data: slots = [] } = useQuery({
    queryKey: queryKeys.providerSlots(effectiveProviderId, 'all'),
    queryFn: () => fetchProviderSlots(effectiveProviderId),
    enabled: open && Boolean(effectiveProviderId)
  });

  useEffect(() => {
    if (!open) return;
    setServiceId(initialService?.id || '');
    setProviderId(initialProvider?.id || '');
    setSlotId(initialSlot?.id || '');
    setScheduledDate(initialSlot?.date || addDays(todayKathmandu(), 1));
    setScheduledTime(initialSlot?.startTime || '10:00');
    setAddress('');
    setCity(user?.city || 'Kathmandu');
    setNotes('');
    setIsEmergency(false);
    setRootError('');
    setFieldErrors({});
    setConfirmedBooking(null);
  }, [open, initialService, initialProvider, initialSlot, user?.city]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === serviceId) || null,
    [services, serviceId]
  );

  const filteredServices = useMemo(() => {
    if (!selectedProvider?.category?.id) return services;
    return services.filter((service) => service.categoryId === selectedProvider.category.id);
  }, [services, selectedProvider]);

  const basePrice = selectedService?.basePrice || 0;
  const emergencyFee = isEmergency ? EMERGENCY_FEE : 0;
  const totalPrice = selectedService ? basePrice + VISIT_FEE + emergencyFee : 0;

  const applySlot = (id) => {
    setSlotId(id);
    const slot = slots.find((item) => item.id === id);
    if (slot) {
      setScheduledDate(slot.date);
      setScheduledTime(slot.startTime);
    }
  };

  const handleDateChange = (value) => {
    setScheduledDate(value);
    setSlotId('');
  };

  const handleTimeChange = (value) => {
    setScheduledTime(value);
    setSlotId('');
  };

  const validate = () => {
    const errors = {};
    if (!serviceId) errors.serviceId = 'Select a service';
    if (!scheduledDate) errors.scheduledDate = 'Choose a date';
    if (!scheduledTime) errors.scheduledTime = 'Choose a time';
    if (!address.trim() || address.trim().length < 10) errors.address = 'Please enter a complete address (at least 10 characters)';
    if (!city) errors.city = 'Select your city';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setRootError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const booking = await createBooking({
        serviceId,
        providerId: effectiveProviderId || undefined,
        slotId: slotId || undefined,
        scheduledDate,
        scheduledTime,
        address: address.trim(),
        city,
        notes: notes.trim(),
        isEmergency,
        paymentMethod: 'CASH'
      });
      setConfirmedBooking(booking);
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: ['provider-slots'] });
      showToast(`Booking ${booking.bookingCode} confirmed!`, 'success');
    } catch (error) {
      setRootError(getApiError(error, 'Unable to create booking'));
      setFieldErrors(getApiErrorDetails(error));
    } finally {
      setSubmitting(false);
    }
  };

  const goToBookings = () => {
    onClose();
    navigate('/bookings');
  };

  const goToTrack = () => {
    const code = confirmedBooking?.bookingCode;
    onClose();
    navigate(`/track?code=${encodeURIComponent(code || '')}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        confirmedBooking ? (
          <span className="inline-flex items-center gap-2">
            <RiCheckboxCircleLine className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            Booking Confirmed
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <RiCalendarLine className="h-5 w-5 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Book a Home Service
          </span>
        )
      }
      subtitle={confirmedBooking ? 'Your technician has been assigned' : 'Cash on service • Transparent server-verified pricing'}
      maxWidth="max-w-2xl"
    >
      {confirmedBooking ? (
        <div className="fade-in text-center">
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/40">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Booking Code
            </div>
            <div className="mt-1 font-mono text-3xl font-black tracking-wider text-royal-900 dark:text-blue-300">
              {confirmedBooking.bookingCode}
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Save this code to track your booking. Pay <strong>{formatNpr(confirmedBooking.totalPrice)}</strong> in cash
              after the service is completed.
            </p>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-2 text-left text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Service</div>
              <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">{confirmedBooking.service?.name}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Technician</div>
              <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                {confirmedBooking.provider?.fullName || 'Auto-assigned'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Schedule</div>
              <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                {confirmedBooking.scheduledDate} at {confirmedBooking.scheduledTime}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total (Cash)</div>
              <div className="mt-0.5 font-semibold text-royal-900 dark:text-blue-300">
                {formatNpr(confirmedBooking.totalPrice)}
              </div>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button variant="outline" onClick={goToTrack}>
              Track Booking
            </Button>
            <Button onClick={goToBookings}>View My Bookings →</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {rootError && <div className="form-error-banner">{rootError}</div>}

          {selectedProvider && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900 dark:bg-royal-950/40">
              <div className="text-2xl text-royal-900 dark:text-blue-400">
                <CategoryIcon category={selectedProvider.category} className="h-7 w-7" />
              </div>
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-100">
                  Booking with {selectedProvider.fullName}
                  {selectedProvider.isVerified ? ' ✓' : ''}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {selectedProvider.category?.name} • {selectedProvider.city}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="Service" htmlFor="booking-service" error={fieldErrors.serviceId} required>
              <select
                id="booking-service"
                className="form-control"
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
              >
                <option value="">Select a service</option>
                {(selectedProvider ? filteredServices : services).map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {formatNpr(service.basePrice)}
                  </option>
                ))}
              </select>
            </FormField>

            {!selectedProvider && (
              <FormField
                label="Technician"
                htmlFor="booking-provider"
                hint="Leave as auto-assign and we will pick the best available technician in your city."
              >
                <select
                  id="booking-provider"
                  className="form-control"
                  value={providerId}
                  onChange={(event) => {
                    setProviderId(event.target.value);
                    setSlotId('');
                  }}
                >
                  <option value="">Auto-assign best available</option>
                  {selectedService?.categoryId && (
                    <option value="" disabled>
                      — Choose from technicians on the home page for a specific pro —
                    </option>
                  )}
                </select>
              </FormField>
            )}
          </div>

          {selectedProvider && slots.length > 0 && (
            <FormField label="Available Time Slots" htmlFor="booking-slot" hint="Pick a published slot or choose any custom time below.">
              <select id="booking-slot" className="form-control" value={slotId} onChange={(event) => applySlot(event.target.value)}>
                <option value="">Custom date &amp; time</option>
                {slots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.date} • {slot.startTime} – {slot.endTime}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="Preferred Date" htmlFor="booking-date" error={fieldErrors.scheduledDate} required>
              <input
                id="booking-date"
                type="date"
                min={todayKathmandu()}
                className="form-control"
                value={scheduledDate}
                onChange={(event) => handleDateChange(event.target.value)}
              />
            </FormField>
            <FormField label="Preferred Time" htmlFor="booking-time" error={fieldErrors.scheduledTime} required>
              <input
                id="booking-time"
                type="time"
                className="form-control"
                value={scheduledTime}
                onChange={(event) => handleTimeChange(event.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="City" htmlFor="booking-city" error={fieldErrors.city} required>
              <select id="booking-city" className="form-control" value={city} onChange={(event) => setCity(event.target.value)}>
                {CITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Complete Address" htmlFor="booking-address" error={fieldErrors.address} required>
              <input
                id="booking-address"
                type="text"
                className="form-control"
                placeholder="House no., street, area / landmark"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Problem Description (optional)" htmlFor="booking-notes" error={fieldErrors.notes}>
            <textarea
              id="booking-notes"
              rows="2"
              className="form-control"
              placeholder="Briefly describe the issue so the technician can bring the right tools."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </FormField>

          <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/30">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-royal-900"
              checked={isEmergency}
              onChange={(event) => setIsEmergency(event.target.checked)}
            />
            <span className="text-xs">
              <span className="block font-bold text-amber-800 dark:text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Emergency Priority Dispatch (+
                {formatNpr(EMERGENCY_FEE)})
              </span>
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                Prioritize my request for urgent issues like active leaks or electrical faults.
              </span>
            </span>
          </label>

          <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Payment Method</div>
            <div className="payment-card selected flex items-center gap-3">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                <RiCashLine aria-hidden="true" />
              </span>
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-100">Cash on Service</div>
                <div className="text-slate-500 dark:text-slate-400">Pay the technician in cash after the job is done.</div>
              </div>
              <span className="badge badge-success">Selected</span>
            </div>
          </div>

          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/60">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Price Breakdown</div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Service base price</span>
                <span>{selectedService ? formatNpr(basePrice) : '—'}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Standard visit fee</span>
                <span>{formatNpr(VISIT_FEE)}</span>
              </div>
              {isEmergency && (
                <div className="flex justify-between text-amber-700 dark:text-amber-300">
                  <span>Emergency dispatch fee</span>
                  <span>{formatNpr(emergencyFee)}</span>
                </div>
              )}
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-heading text-base font-extrabold text-royal-900 dark:border-slate-700 dark:text-blue-300">
                <span>Total payable in cash</span>
                <span>{selectedService ? formatNpr(totalPrice) : '—'}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Final price is calculated and locked by the server when you confirm this booking.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Confirming booking...' : `Confirm Booking — ${selectedService ? formatNpr(totalPrice) : 'Cash'}`}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
