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
      title={confirmedBooking ? '✅ Booking Confirmed' : '📅 Book a Home Service'}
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
