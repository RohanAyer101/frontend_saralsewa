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
import { CATEGORY_ICON_OPTIONS, CategoryIcon, categoryIconKey } from '../../components/ui/icons.jsx';
import { RiFolderOpenLine, RiToolsLine } from 'react-icons/ri';

const emptyCategory = { code: '', name: '', icon: 'tools', description: '', sortOrder: 0 };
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
      icon: categoryIconKey(category),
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
            <RiToolsLine className="inline-icon" aria-hidden="true" /> Services ({services.length})
          </button>
          <button type="button" className={`tab-btn ${section === 'categories' ? 'active' : ''}`} onClick={() => setSection('categories')}>
            <RiFolderOpenLine className="inline-icon" aria-hidden="true" /> Categories ({categories.length})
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
                <th>Duration</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id}>
                  <td className="font-mono text-xs">{service.code}</td>
                  <td>
                    <div className="font-bold text-slate-800 dark:text-slate-100">{service.name}</div>
                    <div className="max-w-xs truncate text-xs text-slate-400">{service.description}</div>
                  </td>
                  <td className="text-xs">
                    <span className="inline-flex items-center gap-1">
                      <CategoryIcon category={service.category} className="inline-icon" /> {service.category?.name}
                    </span>
                  </td>
                  <td className="whitespace-nowrap font-bold">{formatNpr(service.basePrice)}</td>
                  <td className="whitespace-nowrap text-xs">{service.estimatedMinutes} mins</td>
                  <td>
                    <span className={`badge ${service.isActive ? 'badge-success' : 'badge-danger'}`}>
                      {service.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditService(service)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busyId === service.id}
                        onClick={() => toggleServiceActive(service)}
                      >
                        {service.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === service.id}
                        onClick={() => removeService(service)}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {services.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-xs text-slate-500">
                    No services yet. Add your first service.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {section === 'categories' && !categoriesQuery.isLoading && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {categories.map((category) => (
            <article
              key={category.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="text-3xl text-royal-900 dark:text-blue-400">
                    <CategoryIcon category={category} className="inline-icon" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">{category.name}</h3>
                      <span className={`badge ${category.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {category.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">{category.code}</div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{category.description}</p>
                    <div className="mt-2 text-[11px] text-slate-400">
                      {category.serviceCount} services • {category.providerCount} providers • sort #{category.sortOrder}
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-1.5">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditCategory(category)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={busyId === category.id}
                  onClick={() => toggleCategoryActive(category)}
                >
                  {category.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busyId === category.id}
                  onClick={() => removeCategory(category)}
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
          {categories.length === 0 && <div className="text-xs text-slate-500">No categories yet.</div>}
        </div>
      )}

      {/* Category modal */}
      <Modal
        open={Boolean(categoryModal)}
        onClose={() => setCategoryModal(null)}
        title={categoryModal?.mode === 'edit' ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={submitCategory}>
          {formError && <div className="form-error-banner">{formError}</div>}
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="Code" htmlFor="cat-code" hint={categoryModal?.mode === 'edit' ? 'Code cannot be changed' : 'e.g. PAINTING'} required={categoryModal?.mode === 'create'}>
              <input
                id="cat-code"
                type="text"
                className="form-control uppercase"
                value={categoryForm.code}
                disabled={categoryModal?.mode === 'edit'}
                onChange={(event) => setCategoryForm((prev) => ({ ...prev, code: event.target.value }))}
              />
            </FormField>
            <FormField label="Icon" htmlFor="cat-icon">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-blue-50 text-lg text-royal-900 dark:bg-royal-950/60 dark:text-blue-400">
                  <CategoryIcon icon={categoryForm.icon} className="inline-icon" />
                </span>
                <select
                  id="cat-icon"
                  className="form-control"
                  value={categoryForm.icon}
                  onChange={(event) => setCategoryForm((prev) => ({ ...prev, icon: event.target.value }))}
                >
                  {CATEGORY_ICON_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>
          </div>
          <FormField label="Name" htmlFor="cat-name" required>
            <input
              id="cat-name"
              type="text"
              className="form-control"
              value={categoryForm.name}
              onChange={(event) => setCategoryForm((prev) => ({ ...prev, name: event.target.value }))}
            />
          </FormField>
          <FormField label="Description" htmlFor="cat-desc">
            <textarea
              id="cat-desc"
              rows="2"
              className="form-control"
              value={categoryForm.description}
              onChange={(event) => setCategoryForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </FormField>
          <FormField label="Sort Order" htmlFor="cat-sort">
            <input
              id="cat-sort"
              type="number"
              min="0"
              max="999"
              className="form-control"
              value={categoryForm.sortOrder}
              onChange={(event) => setCategoryForm((prev) => ({ ...prev, sortOrder: event.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCategoryModal(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {categoryModal?.mode === 'edit' ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Service modal */}
      <Modal
        open={Boolean(serviceModal)}
        onClose={() => setServiceModal(null)}
        title={serviceModal?.mode === 'edit' ? 'Edit Service' : 'Add Service'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={submitService}>
          {formError && <div className="form-error-banner">{formError}</div>}
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="Category" htmlFor="svc-category" required>
              <select
                id="svc-category"
                className="form-control"
                value={serviceForm.categoryId}
                onChange={(event) => setServiceForm((prev) => ({ ...prev, categoryId: event.target.value }))}
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Code" htmlFor="svc-code" hint={serviceModal?.mode === 'edit' ? 'Code cannot be changed' : 'e.g. SRV-PLUMB-04'} required={serviceModal?.mode === 'create'}>
              <input
                id="svc-code"
                type="text"
                className="form-control uppercase"
                value={serviceForm.code}
                disabled={serviceModal?.mode === 'edit'}
                onChange={(event) => setServiceForm((prev) => ({ ...prev, code: event.target.value }))}
              />
            </FormField>
          </div>
          <FormField label="Service Name" htmlFor="svc-name" required>
            <input
              id="svc-name"
              type="text"
              className="form-control"
              value={serviceForm.name}
              onChange={(event) => setServiceForm((prev) => ({ ...prev, name: event.target.value }))}
            />
          </FormField>
          <FormField label="Description" htmlFor="svc-desc">
            <textarea
              id="svc-desc"
              rows="2"
              className="form-control"
              value={serviceForm.description}
              onChange={(event) => setServiceForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Base Price (NPR)" htmlFor="svc-price" required>
              <input
                id="svc-price"
                type="number"
                min="0"
                max="100000"
                className="form-control"
                value={serviceForm.basePrice}
                onChange={(event) => setServiceForm((prev) => ({ ...prev, basePrice: event.target.value }))}
              />
            </FormField>
            <FormField label="Estimated Minutes" htmlFor="svc-mins">
              <input
                id="svc-mins"
                type="number"
                min="15"
                max="600"
                className="form-control"
                value={serviceForm.estimatedMinutes}
                onChange={(event) => setServiceForm((prev) => ({ ...prev, estimatedMinutes: event.target.value }))}
              />
            </FormField>
          </div>
          <p className="mb-3 text-[11px] text-slate-400">
            Standard visit fee (NPR 150) and emergency fee (NPR 100) are added automatically at booking time.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setServiceModal(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {serviceModal?.mode === 'edit' ? 'Save Changes' : 'Create Service'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
