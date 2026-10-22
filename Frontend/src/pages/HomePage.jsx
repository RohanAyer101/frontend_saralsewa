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

  const categoryOptions = [{ id: 'ALL', name: 'All Services', icon: '✨' }, ...categories];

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
              <div className="cat-icon-lg">{category.icon}</div>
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
                      {service.category?.icon} {service.category?.name}
                    </span>
                    <span className="text-xs font-medium text-slate-400">⏱️ ~{service.estimatedMinutes} mins</span>
                  </div>
                  <h4 className="mb-2 text-lg font-bold text-slate-900 dark:text-white">{service.name}</h4>
                  <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{service.description}</p>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-700/60">
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-400">Base Price</span>
                    <div className="font-heading text-xl font-black text-royal-900 dark:text-blue-400">
