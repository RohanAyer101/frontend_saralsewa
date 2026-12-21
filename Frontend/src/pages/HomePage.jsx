import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Hero from '../features/marketplace/Hero.jsx';
import ProviderDetailsModal from '../features/marketplace/ProviderDetailsModal.jsx';
import BookingModal from '../features/bookings/BookingModal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { fetchCategories, fetchServices } from '../features/catalog/catalogApi.js';
import { fetchProviders } from '../features/providers/providersApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useModal } from '../context/ModalContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatNpr, initials } from '../lib/formatters.js';
import { queryKeys } from '../lib/queryKeys.js';
import { CategoryIcon } from '../components/ui/icons.jsx';
import {
  RiApps2Line,
  RiMapPinLine,
  RiSearchLine,
  RiShieldCheckLine,
  RiStarFill,
  RiTimeLine,
  RiUserStarLine
} from 'react-icons/ri';

export default function HomePage() {
  const { user } = useAuth();
  const { openAuth } = useModal();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [detailsProviderId, setDetailsProviderId] = useState(null);
  const [bookingState, setBookingState] = useState({ open: false, service: null, provider: null, slot: null });

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories
  });
  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: queryKeys.services(),
    queryFn: fetchServices
  });
  const { data: providers = [], isLoading: providersLoading } = useQuery({
    queryKey: queryKeys.providers({ categoryId: activeCategory, city: selectedCity, search: searchQuery }),
    queryFn: () =>
      fetchProviders({
        categoryId: activeCategory === 'ALL' ? undefined : activeCategory,
        city: selectedCity,
        search: searchQuery
      })
  });

  const filteredServices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return services.filter((service) => {
      if (activeCategory !== 'ALL' && service.categoryId !== activeCategory) return false;
      if (!query) return true;
      return (
        service.name.toLowerCase().includes(query) ||
        (service.description || '').toLowerCase().includes(query) ||
        (service.category?.name || '').toLowerCase().includes(query)
      );
    });
  }, [services, activeCategory, searchQuery]);

  const filteredProviders = useMemo(() => {
    if (selectedCity === 'ALL') return providers;
    return providers.filter((provider) => provider.city === selectedCity);
  }, [providers, selectedCity]);

  const ensureCanBook = () => {
    if (!user) {
      openAuth('LOGIN');
      showToast('Please sign in as a customer to book a service.', 'info');
      return false;
    }
    if (user.role !== 'CUSTOMER') {
      showToast('Only customer accounts can create bookings.', 'info');
      return false;
    }
    return true;
  };

  const openBookingForService = (service) => {
    if (!ensureCanBook()) return;
    setBookingState({ open: true, service, provider: null, slot: null });
  };

  const openBookingForProvider = (provider, slot = null) => {
    setDetailsProviderId(null);
    if (!ensureCanBook()) return;
    setBookingState({ open: true, service: null, provider, slot });
  };

  const closeBooking = () => setBookingState({ open: false, service: null, provider: null, slot: null });

  const handleCityChange = (city) => {
    setSelectedCity(city);
    showToast(`Filtered services for: ${city === 'ALL' ? 'All Locations (Nepal)' : city}`, 'info');
  };

  const categoryOptions = [{ id: 'ALL', name: 'All Services', isAll: true }, ...categories];

  return (
    <>
      <Hero
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCity={selectedCity}
        onCityChange={handleCityChange}
      />

      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Categories */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white">Service Categories</h2>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-royal-900 dark:bg-blue-950/60 dark:text-blue-400">
            Verified Home Maintenance Hub
          </span>
        </div>
        <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {categoryOptions.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.id)}
              className={`cat-card-simple ${activeCategory === category.id ? 'active' : ''}`}
              aria-pressed={activeCategory === category.id}
            >
              <div className="cat-icon-lg">
                {category.isAll ? <RiApps2Line aria-hidden="true" /> : <CategoryIcon category={category} />}
              </div>
              <div className="cat-name-sm">{category.name}</div>
            </button>
          ))}
          {categoriesLoading && [1, 2, 3].map((item) => <div key={item} className="skeleton h-24 w-full" />)}
        </div>

        {/* Services */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Standard Repair Catalog</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fixed standardized rates with guaranteed technician visit.
            </p>
          </div>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-royal-900 dark:bg-blue-950/60 dark:text-blue-300">
            {filteredServices.length} Services Listed
          </span>
        </div>
        <div className="mb-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {servicesLoading &&
            [1, 2, 3, 4, 5, 6].map((item) => <div key={item} className="skeleton h-52 w-full" />)}
          {!servicesLoading &&
            filteredServices.map((service) => (
              <article
                key={service.id}
                className="card flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-xl dark:border-slate-700 dark:bg-slate-800/90"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge badge-info">
                      <CategoryIcon category={service.category} className="inline-icon" /> {service.category?.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                      <RiTimeLine className="inline-icon" aria-hidden="true" /> ~{service.estimatedMinutes} mins
                    </span>
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-slate-900 dark:text-white">{service.name}</h4>
                  <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{service.description}</p>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-700/60">
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-400">Base Price</span>
                    <div className="font-heading text-xl font-black text-royal-900 dark:text-blue-400">
                      {formatNpr(service.basePrice)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary rounded-xl bg-royal-900 px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:bg-royal-800"
                    onClick={() => openBookingForService(service)}
                  >
                    Book Now →
                  </button>
                </div>
              </article>
            ))}
          {!servicesLoading && filteredServices.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon={<RiSearchLine />}
                title="No services found matching your search."
                description='Try searching for "leak", "pipe", "wiring", "mcb", "ac" or switch the category.'
              />
            </div>
          )}
        </div>

        {/* Providers */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
              Verified CTEVT Technicians Near You
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Government license checked, background verified master technicians.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            ✓ Admin Approved Profiles
          </span>
        </div>
        <div className="mb-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {providersLoading &&
            [1, 2, 3].map((item) => <div key={item} className="skeleton h-56 w-full" />)}
          {!providersLoading &&
            filteredProviders.map((provider) => (
              <article
                key={provider.id}
                className="card flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-xl dark:border-slate-700 dark:bg-slate-800/90"
              >
                <div>
                  <div className="mb-3 flex items-center gap-3.5">
                    <div className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-royal-900 text-lg font-black text-white">
                      {initials(provider.fullName)}
                    </div>
                    <div className="flex-grow">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">{provider.fullName}</h4>
                        <span className="flex items-center gap-0.5 text-xs font-bold text-amber-500">
                          <RiStarFill className="h-3.5 w-3.5" aria-hidden="true" /> {provider.averageRating || 'New'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-royal-900 dark:text-blue-400">
                        <CategoryIcon category={provider.category} className="inline-icon" /> {provider.category?.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                        <RiMapPinLine className="inline-icon" aria-hidden="true" /> {provider.city || 'Nepal'} •{' '}
                        {provider.experienceYears} yrs exp
                      </div>
                    </div>
                  </div>
                  <div className="mb-3">
                    {provider.isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <RiShieldCheckLine className="inline-icon" aria-hidden="true" /> CTEVT Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <RiTimeLine className="inline-icon" aria-hidden="true" /> Verification in progress
                      </span>
                    )}
                    <span className="ml-2 text-[11px] text-slate-400">{provider.completedJobs} jobs done</span>
                  </div>
                  <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{provider.bio}</p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-700/60">
                  <div>
                    <span className="block text-[10px] text-slate-400">Customer Rating</span>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {provider.averageRating ? `${provider.averageRating} / 5` : 'No reviews yet'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="btn btn-outline rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      onClick={() => setDetailsProviderId(provider.id)}
                    >
                      View Profile
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary rounded-xl bg-royal-900 px-3 py-1.5 text-xs font-bold text-white shadow transition-all hover:bg-royal-800"
                      onClick={() => openBookingForProvider(provider)}
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </article>
            ))}
          {!providersLoading && filteredProviders.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon={<RiUserStarLine />}
                title="No verified technicians available for this filter."
                description="Try another category or city, or clear the search."
              />
            </div>
          )}
        </div>

        {/* How it works */}
        <div className="mb-10 rounded-3xl border border-slate-200 bg-slate-100/90 p-8 dark:border-slate-700/80 dark:bg-slate-800/60">
          <h3 className="mb-2 text-center font-heading text-2xl font-black text-slate-900 dark:text-white">
            How Saral Sewa Works Across Nepal
          </h3>
          <p className="mx-auto mb-8 max-w-lg text-center text-sm text-slate-500 dark:text-slate-400">
            Simple, transparent, and certified home repairs in 3 quick steps.
          </p>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {[
              ['1', 'Select Service & Slot', 'Pick a required repair or hire a verified technician at transparent NPR rates.'],
              ['2', 'Technician Dispatched', 'A CTEVT licensed technician reaches your home equipped with tools and spares.'],
              ['3', 'Inspect, Pay Cash & Warranty', 'Pay cash after satisfaction, with 7-day re-service warranty protection.']
            ].map(([step, title, text]) => (
              <div key={step} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-lg font-black text-royal-900">
                  {step}
                </div>
                <h4 className="mb-1 text-base font-bold text-slate-900 dark:text-white">{title}</h4>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ProviderDetailsModal
        providerId={detailsProviderId}
        open={Boolean(detailsProviderId)}
        onClose={() => setDetailsProviderId(null)}
        onBook={openBookingForProvider}
        canBook={user?.role === 'CUSTOMER'}
      />

      <BookingModal
        open={bookingState.open}
        onClose={closeBooking}
        initialService={bookingState.service}
        initialProvider={bookingState.provider}
        initialSlot={bookingState.slot}
      />
    </>
  );
}
