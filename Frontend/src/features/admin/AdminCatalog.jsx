import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  createCategory,
  createService,
  deleteCategory,
  deleteService,
  fetchAdminCategories,
  fetchAdminServices,
  updateCategory,
  updateService
} from './adminApi.js';
import { formatNpr } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

const emptyCategory = { code: '', name: '', icon: '🛠️', description: '', sortOrder: 0 };
const emptyService = { categoryId: '', code: '', name: '', description: '', basePrice: 500, estimatedMinutes: 60 };

export default function AdminCatalog() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [section, setSection] = useState('services');
  const [categoryModal, setCategoryModal] = useState(null);
  const [serviceModal, setServiceModal] = useState(null);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [serviceForm, setServiceForm] = useState(emptyService);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const categoriesQuery = useQuery({ queryKey: queryKeys.adminCategories, queryFn: fetchAdminCategories });
  const servicesQuery = useQuery({ queryKey: queryKeys.adminServices, queryFn: fetchAdminServices });

  const categories = categoriesQuery.data || [];
  const services = servicesQuery.data || [];

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.adminCategories });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminServices });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
    queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    queryClient.invalidateQueries({ queryKey: ['services'] });
    queryClient.invalidateQueries({ queryKey: ['providers'] });
  };

  // ----- Category actions -----
  const openCreateCategory = () => {
    setCategoryForm(emptyCategory);
    setFormError('');
    setCategoryModal({ mode: 'create' });
  };
  const openEditCategory = (category) => {
    setCategoryForm({
      code: category.code,
      name: category.name,
      icon: category.icon || '🛠️',
      description: category.description || '',
      sortOrder: category.sortOrder ?? 0
    });
    setFormError('');
    setCategoryModal({ mode: 'edit', id: category.id });
  };
  const submitCategory = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!categoryForm.name.trim() || (categoryModal.mode === 'create' && !categoryForm.code.trim())) {
      setFormError('Category name and code are required.');
      return;
    }
    setSaving(true);
    try {
      if (categoryModal.mode === 'create') {
        await createCategory({
          code: categoryForm.code.trim(),
          name: categoryForm.name.trim(),
          icon: categoryForm.icon.trim(),
          description: categoryForm.description.trim(),
          sortOrder: Number(categoryForm.sortOrder) || 0
        });
        showToast('Category created.', 'success');
      } else {
        await updateCategory({
          id: categoryModal.id,
          name: categoryForm.name.trim(),
          icon: categoryForm.icon.trim(),
          description: categoryForm.description.trim(),
          sortOrder: Number(categoryForm.sortOrder) || 0
        });
        showToast('Category updated.', 'success');
      }
      await refreshAll();
      setCategoryModal(null);
    } catch (err) {
      setFormError(getApiError(err, 'Unable to save category'));
    } finally {
      setSaving(false);
    }
  };
  const toggleCategoryActive = async (category) => {
    setBusyId(category.id);
    try {
      await updateCategory({ id: category.id, isActive: !category.isActive });
      await refreshAll();
      showToast(category.isActive ? 'Category deactivated.' : 'Category activated.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update category'), 'danger');
    } finally {
      setBusyId(null);
    }
  };
  const removeCategory = async (category) => {
    const ok = await confirm({
      title: `Remove "${category.name}"?`,
      message:
        category.serviceCount > 0 || category.providerCount > 0
          ? 'This category has services or providers, so it will be deactivated (hidden from the marketplace) instead of deleted.'
          : 'This category will be permanently deleted.',
      confirmLabel: 'Remove Category',
      danger: true
    });
    if (!ok) return;
    setBusyId(category.id);
    try {
      await deleteCategory(category.id);
      await refreshAll();
      showToast('Category removed.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to remove category'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  // ----- Service actions -----
  const openCreateService = () => {
    setServiceForm({ ...emptyService, categoryId: categories[0]?.id || '' });
    setFormError('');
    setServiceModal({ mode: 'create' });
  };
  const openEditService = (service) => {
    setServiceForm({
      categoryId: service.categoryId,
      code: service.code,
      name: service.name,
      description: service.description || '',
      basePrice: service.basePrice,
      estimatedMinutes: service.estimatedMinutes ?? 60
    });
    setFormError('');
    setServiceModal({ mode: 'edit', id: service.id });
  };
  const submitService = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!serviceForm.name.trim() || !serviceForm.categoryId) {
      setFormError('Service name and category are required.');
      return;
    }
    if (serviceModal.mode === 'create' && !serviceForm.code.trim()) {
      setFormError('Service code is required.');
      return;
    }
    if (Number(serviceForm.basePrice) < 0 || Number.isNaN(Number(serviceForm.basePrice))) {
      setFormError('Base price must be a non-negative number.');
      return;
    }
    setSaving(true);
    try {
      if (serviceModal.mode === 'create') {
        await createService({
          categoryId: serviceForm.categoryId,
          code: serviceForm.code.trim(),
          name: serviceForm.name.trim(),
          description: serviceForm.description.trim(),
          basePrice: Number(serviceForm.basePrice),
          estimatedMinutes: Number(serviceForm.estimatedMinutes) || 60
        });
        showToast('Service created.', 'success');
      } else {
        await updateService({
          id: serviceModal.id,
          categoryId: serviceForm.categoryId,
          name: serviceForm.name.trim(),
          description: serviceForm.description.trim(),
          basePrice: Number(serviceForm.basePrice),
          estimatedMinutes: Number(serviceForm.estimatedMinutes) || 60
        });
        showToast('Service updated.', 'success');
      }
      await refreshAll();
      setServiceModal(null);
    } catch (err) {
      setFormError(getApiError(err, 'Unable to save service'));
    } finally {
      setSaving(false);
    }
  };
  const toggleServiceActive = async (service) => {
    setBusyId(service.id);
    try {
      await updateService({ id: service.id, isActive: !service.isActive });
      await refreshAll();
      showToast(service.isActive ? 'Service deactivated.' : 'Service activated.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to update service'), 'danger');
    } finally {
      setBusyId(null);
    }
  };
  const removeService = async (service) => {
    const ok = await confirm({
      title: `Remove "${service.name}"?`,
      message: 'Services with existing bookings are deactivated instead of deleted to preserve booking history.',
      confirmLabel: 'Remove Service',
      danger: true
    });
    if (!ok) return;
    setBusyId(service.id);
    try {
      await deleteService(service.id);
      await refreshAll();
      showToast('Service removed.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to remove service'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="tab-scroll mb-0 border-b-0">
          <button type="button" className={`tab-btn ${section === 'services' ? 'active' : ''}`} onClick={() => setSection('services')}>
            🛠️ Services ({services.length})
          </button>
          <button type="button" className={`tab-btn ${section === 'categories' ? 'active' : ''}`} onClick={() => setSection('categories')}>
            🗂️ Categories ({categories.length})
          </button>
        </div>
        {section === 'services' ? (
          <Button size="sm" onClick={openCreateService} disabled={categories.length === 0}>
            + Add Service
          </Button>
        ) : (
          <Button size="sm" onClick={openCreateCategory}>
            + Add Category
          </Button>
        )}
      </div>

      {(categoriesQuery.isLoading || servicesQuery.isLoading) && <Spinner label="Loading catalog..." />}
      {(categoriesQuery.isError || servicesQuery.isError) && (
        <div className="form-error-banner">
          {getApiError(categoriesQuery.error || servicesQuery.error, 'Unable to load catalog')}
        </div>
      )}

      {section === 'services' && !servicesQuery.isLoading && (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Service</th>
                <th>Category</th>
                <th>Base Price</th>
