import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import { fetchProvider, fetchProviderSlots } from '../providers/providersApi.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { formatDate, formatTime, initials } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';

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
      title={provider ? `👷 ${provider.fullName}` : 'Technician Profile'}
      subtitle={provider ? `${provider.category?.icon || '🛠️'} ${provider.category?.name || ''}` : undefined}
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
              <div className="mt-1 text-xs font-semibold text-royal-900 dark:text-blue-400">
                {provider.category?.icon} {provider.category?.name}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>📍 {provider.city || 'Nepal'}</span>
                <span>🧰 {provider.experienceYears} yrs experience</span>
                <span>✅ {provider.completedJobs} jobs completed</span>
                <span className="font-bold text-amber-500">
                  ⭐ {provider.averageRating || 'New'} {provider.reviewCount ? `(${provider.reviewCount} reviews)` : ''}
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
