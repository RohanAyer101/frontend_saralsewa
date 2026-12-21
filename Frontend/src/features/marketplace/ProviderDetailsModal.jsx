import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import { fetchProvider, fetchProviderSlots } from '../providers/providersApi.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { formatDate, formatTime, initials } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { CategoryIcon, RatingStars } from '../../components/ui/icons.jsx';
import {
  RiBriefcase4Line,
  RiCheckboxCircleLine,
  RiMapPinLine,
  RiStarFill,
  RiUserStarLine
} from 'react-icons/ri';

export default function ProviderDetailsModal({ providerId, open, onClose, onBook, canBook }) {
  const [selectedSlot, setSelectedSlot] = useState(null);

  const { data: provider, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.provider(providerId),
    queryFn: () => fetchProvider(providerId),
    enabled: open && Boolean(providerId)
  });

  const { data: slots = [] } = useQuery({
    queryKey: queryKeys.providerSlots(providerId, 'all'),
    queryFn: () => fetchProviderSlots(providerId),
    enabled: open && Boolean(providerId) && Boolean(provider?.isVerified || provider)
  });

  const handleBook = (slot = null) => {
    onBook(provider, slot || selectedSlot);
    setSelectedSlot(null);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        provider ? (
          <span className="inline-flex items-center gap-2">
            <RiUserStarLine className="h-5 w-5 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            {provider.fullName}
          </span>
        ) : (
          'Technician Profile'
        )
      }
      subtitle={provider ? provider.category?.name : undefined}
      maxWidth="max-w-2xl"
    >
      {isLoading && (
        <div className="space-y-3">
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-24 w-full" />
          <div className="skeleton h-16 w-full" />
        </div>
      )}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load technician profile')}</div>}
      {provider && (
        <div className="fade-in">
          <div className="mb-4 flex items-start gap-4">
            <div className="flex h-16 w-16 flex-none items-center justify-center rounded-2xl bg-royal-900 text-xl font-black text-white">
              {initials(provider.fullName)}
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white">{provider.fullName}</h4>
                {provider.isVerified && (
                  <span className="badge badge-success">✓ CTEVT Verified</span>
                )}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-royal-900 dark:text-blue-400">
                <CategoryIcon category={provider.category} className="inline-icon" /> {provider.category?.name}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <RiMapPinLine className="inline-icon" aria-hidden="true" /> {provider.city || 'Nepal'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <RiBriefcase4Line className="inline-icon" aria-hidden="true" /> {provider.experienceYears} yrs experience
                </span>
                <span className="inline-flex items-center gap-1">
                  <RiCheckboxCircleLine className="inline-icon text-emerald-500" aria-hidden="true" /> {provider.completedJobs} jobs completed
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                  <RiStarFill className="inline-icon" aria-hidden="true" /> {provider.averageRating || 'New'}{' '}
                  {provider.reviewCount ? `(${provider.reviewCount} reviews)` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">About the technician</div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {provider.bio || 'Experienced home service specialist.'}
            </p>
          </div>

          {provider.reviews?.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Customer Reviews ({provider.reviewCount})
              </div>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {provider.reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/70"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-200">{review.customerName}</span>
                      <RatingStars rating={review.rating} starClassName="h-3.5 w-3.5" />
                    </div>
                    {review.comment && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{review.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mb-4">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Available Slots — pick one or book with your own time
            </div>
            {slots.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No published slots right now. You can still request this technician and choose a preferred date and time.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.slice(0, 8).map((slot) => {
                  const isSelected = selectedSlot?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlot(isSelected ? null : slot)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                        isSelected
                          ? 'border-royal-900 bg-blue-50 font-bold dark:bg-royal-950/60'
                          : 'border-slate-200 bg-white hover:border-royal-900 dark:border-slate-700 dark:bg-slate-800'
                      }`}
                    >
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{formatDate(slot.date)}</div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {canBook ? (
              <Button onClick={() => handleBook(selectedSlot)}>
                {selectedSlot ? `Book for ${formatDate(selectedSlot.date)} →` : 'Book This Technician →'}
              </Button>
            ) : (
              <div className="text-center text-xs text-slate-500 dark:text-slate-400 sm:text-right">
                Sign in as a customer to book this technician.
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
