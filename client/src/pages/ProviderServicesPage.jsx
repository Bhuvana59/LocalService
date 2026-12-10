import { useEffect, useState } from 'react';
import api from '../services/api';

const DAYS_OF_WEEK = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

/**
 * Provider Services Page
 * Reference: stitch_localfix_design_system_ui/provider_services/code.html
 */
export default function ProviderServicesPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Provider services & catalog options
  const [services, setServices] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catalogServices, setCatalogServices] = useState([]);

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState({
    category_id: '',
    service_id: '',
    custom_price: '',
    price_type: '',
    available_days: [],
    start_time: '',
    end_time: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Feedback banner
  const [statusMsg, setStatusMsg] = useState('');

  async function fetchAll() {
    setLoading(true);
    setLoadError('');
    try {
      const [myRes, catRes] = await Promise.all([
        api.get('/provider/services'),
        api.get('/services/catalog'),
      ]);

      setServices(myRes.data?.services || []);
      setAvailability(myRes.data?.availability || []);
      setCategories(catRes.data?.categories || []);
      setCatalogServices(catRes.data?.services || []);
    } catch (err) {
      setLoadError(
        err.response?.data?.message ||
          'Unable to load your services. Please check your connection.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAll();
  }, []);

  function getSavedScheduleDefaults() {
    if (availability.length === 0) {
      return { days: [], start: '', end: '' };
    }
    return {
      days: availability.map((a) => Number(a.day_of_week)),
      start: availability[0].start_time
        ? String(availability[0].start_time).slice(0, 5)
        : '',
      end: availability[0].end_time
        ? String(availability[0].end_time).slice(0, 5)
        : '',
    };
  }

  function openAddModal() {
    const firstCatId = categories[0]?.id ? String(categories[0].id) : '';
    const firstSvc = catalogServices.find(
      (s) => String(s.category_id) === firstCatId
    );
    const schedule = getSavedScheduleDefaults();

    setEditingItem(null);
    setFormError('');
    setFormState({
      category_id: firstCatId,
      service_id: firstSvc ? String(firstSvc.id) : '',
      custom_price:
        firstSvc?.base_price == null ? '' : String(Number(firstSvc.base_price)),
      price_type: '',
      available_days: schedule.days,
      start_time: schedule.start,
      end_time: schedule.end,
    });
    setModalOpen(true);
  }

  function openEditModal(item) {
    const schedule = getSavedScheduleDefaults();

    setEditingItem(item);
    setFormError('');
    setFormState({
      category_id: String(item.category_id),
      service_id: String(item.service_id),
      custom_price: item.custom_price == null ? '' : String(Number(item.custom_price)),
      price_type: item.price_type || '',
      available_days: schedule.days,
      start_time: schedule.start,
      end_time: schedule.end,
    });
    setModalOpen(true);
  }

  function handleCategoryChange(nextCategoryId) {
    const matching = catalogServices.filter(
      (s) => String(s.category_id) === String(nextCategoryId)
    );
    const first = matching[0];
    setFormState((prev) => ({
      ...prev,
      category_id: nextCategoryId,
      service_id: first ? String(first.id) : '',
      custom_price:
        first?.base_price == null ? '' : String(Number(first.base_price)),
    }));
  }

  function toggleDay(dayValue) {
    setFormState((prev) => {
      const exists = prev.available_days.includes(dayValue);
      return {
        ...prev,
        available_days: exists
          ? prev.available_days.filter((d) => d !== dayValue)
          : [...prev.available_days, dayValue],
      };
    });
  }

  async function handleSaveService(e) {
    e.preventDefault();
    setFormError('');
    setStatusMsg('');

    const priceNum = Number(formState.custom_price);
    if (!formState.service_id) {
      setFormError('Please select a service.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError('Please enter a valid price greater than 0.');
      return;
    }
    if (!['fixed', 'hourly'].includes(formState.price_type)) {
      setFormError('Choose a price type.');
      return;
    }
    if (formState.available_days.length === 0) {
      setFormError('Select at least one available day.');
      return;
    }
    if (!formState.start_time || !formState.end_time) {
      setFormError('Enter your working hours.');
      return;
    }
    if (formState.start_time >= formState.end_time) {
      setFormError('End time must be after start time.');
      return;
    }

    const payload = {
      service_id: Number(formState.service_id),
      custom_price: priceNum,
      price_type: formState.price_type,
      available_days: formState.available_days,
      start_time: formState.start_time,
      end_time: formState.end_time,
    };

    setSaving(true);
    try {
      if (editingItem) {
        await api.put(`/provider/services/${editingItem.id}`, payload);
        setStatusMsg('Service updated.');
      } else {
        await api.post('/provider/services', payload);
        setStatusMsg('Service added.');
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Could not save service. Please check your inputs.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setStatusMsg('');
    try {
      await api.delete(`/provider/services/${deleteTarget.id}`);
      setDeleteTarget(null);
      setStatusMsg('Service deleted.');
      await fetchAll();
    } catch (err) {
      setLoadError(err.response?.data?.message || 'Could not delete service.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const servicesForSelectedCategory = catalogServices.filter(
    (s) => String(s.category_id) === String(formState.category_id)
  );

  const scheduleSummary =
    availability.length > 0
      ? `${availability
          .map((a) => DAYS_OF_WEEK.find((d) => d.value === a.day_of_week)?.label)
          .filter(Boolean)
          .join(', ')} · ${String(availability[0].start_time).slice(0, 5)}–${String(
          availability[0].end_time
        ).slice(0, 5)}`
      : 'Not set yet';

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-blue">
            My Services
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage the services you offer, set fixed or hourly rates, and update your working hours.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="self-start sm:self-auto inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover transition-colors duration-150 shadow-sm font-label text-label-lg"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add
          </span>
          <span>Add service</span>
        </button>
      </div>

      {/* Availability Summary Strip */}
      {!loading && services.length > 0 && (
        <div className="rounded-md bg-light-surface-card border border-light-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-deep-blue">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              schedule
            </span>
            <span className="font-label text-label-md">
              Weekly availability: <span className="text-light-on-surface">{scheduleSummary}</span>
            </span>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Edited inside any service modal
          </span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-md p-gutter-md bg-status-completed text-on-status-completed flex items-center gap-gutter-sm font-label text-label-md"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            check_circle
          </span>
          <span>{statusMsg}</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-md p-gutter-md bg-status-cancelled text-on-status-cancelled flex items-center gap-gutter-sm font-label text-label-md"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            error
          </span>
          <span>{loadError}</span>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="h-64 rounded-md bg-light-surface-card border border-light-outline-variant animate-pulse" />
      ) : services.length === 0 ? (
        /* Empty State */
        <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-xl shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col items-center text-center gap-gutter-md">
          <img
            src="/images/empty-services.png"
            alt="No services listed yet"
            className="w-44 h-44 object-contain"
          />
          <div className="max-w-md flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-deep-blue">
              No services listed yet
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Add your first service with clear fixed or hourly pricing so nearby homeowners can book you right away.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover transition-colors duration-150 shadow-sm font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              add
            </span>
            <span>Add service</span>
          </button>
        </section>
      ) : (
        /* Services Table Card */
        <section className="bg-light-surface-card rounded-md border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface">
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    Service name
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    Category
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    Price
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant">
                    Price type
                  </th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {services.map((item) => (
                  <tr key={item.id}>
                    <td className="px-gutter-lg py-gutter-md font-title text-title-md text-light-on-surface">
                      {item.service_name}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-deep-blue-tint text-on-deep-blue-tint font-label text-label-sm">
                        {item.category_name}
                      </span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-title text-title-md text-deep-blue tabular-nums">
                      ₹{Number(item.custom_price).toFixed(2)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface-variant capitalize">
                      {item.price_type}
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-right">
                      <div className="inline-flex items-center justify-end gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Edit ${item.service_name}`}
                          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:bg-deep-blue-tint hover:text-deep-blue"
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete ${item.service_name}`}
                          className="w-10 h-10 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:bg-status-cancelled hover:text-error"
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add / Edit Service Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 bg-light-on-surface/40 p-gutter-md flex items-center justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            className="w-full max-w-lg bg-light-surface-card rounded-md border border-light-outline-variant shadow-xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <h2 id="service-modal-title" className="font-headline text-headline-md text-deep-blue">
                {editingItem ? 'Edit service' : 'Add service'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-subtle hover:text-deep-blue"
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded p-gutter-md bg-status-cancelled text-on-status-cancelled font-label text-label-md"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveService} className="flex flex-col gap-gutter-md">
              {/* Category Dropdown */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Category
                </span>
                <select
                  value={formState.category_id}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* Service Dropdown */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Service
                </span>
                <select
                  value={formState.service_id}
                  onChange={(e) => {
                    const chosen = servicesForSelectedCategory.find(
                      (s) => String(s.id) === e.target.value
                    );
                    setFormState({
                      ...formState,
                      service_id: e.target.value,
                      custom_price:
                        !editingItem && chosen?.base_price != null
                          ? String(Number(chosen.base_price))
                          : formState.custom_price,
                    });
                  }}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                >
                  {servicesForSelectedCategory.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* Price & Price Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-end">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Price (₹)
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={formState.custom_price}
                    onChange={(e) =>
                      setFormState({ ...formState, custom_price: e.target.value })
                    }
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface tabular-nums focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Price type
                  </span>
                  <div className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-subtle gap-gutter-xs">
                    {['fixed', 'hourly'].map((type) => {
                      const active = formState.price_type === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setFormState({ ...formState, price_type: type })
                          }
                          className={`min-h-[36px] rounded px-gutter-sm font-label text-label-md capitalize ${
                            active
                              ? 'bg-light-surface-card text-deep-blue shadow-sm'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Available Days */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Available days
                </span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {DAYS_OF_WEEK.map((day) => {
                    const checked = formState.available_days.includes(day.value);
                    return (
                      <label
                        key={day.value}
                        className="inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDay(day.value)}
                          className="rounded text-deep-blue focus:ring-deep-blue"
                        />
                        <span className="font-label text-label-sm">{day.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Working Hours */}
              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Start time
                  </span>
                  <input
                    type="time"
                    value={formState.start_time}
                    onChange={(e) =>
                      setFormState({ ...formState, start_time: e.target.value })
                    }
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    End time
                  </span>
                  <input
                    type="time"
                    value={formState.end_time}
                    onChange={(e) =>
                      setFormState({ ...formState, end_time: e.target.value })
                    }
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-gutter-lg py-gutter-sm rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-subtle font-label text-label-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 font-label text-label-lg shadow-sm"
                >
                  {saving ? 'Saving...' : 'Save service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 p-gutter-md flex items-center justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-light-surface-card rounded-md border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Delete service?
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Are you sure you want to remove <strong>{deleteTarget.service_name}</strong> from your offered services?
            </p>
            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant text-light-on-surface font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-gutter-md rounded bg-error text-on-error disabled:opacity-60 font-label text-label-md"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
