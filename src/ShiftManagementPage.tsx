import { FormEvent, useEffect, useMemo, useState } from 'react';
// @ts-ignore: react-big-calendar types may not be resolved in this workspace yet
import { Calendar, dateFnsLocalizer, Event, EventPropGetter } from 'react-big-calendar';
import format from 'date-fns/format';
import parse from 'date-fns/parse';
import parseISO from 'date-fns/parseISO';
import startOfWeek from 'date-fns/startOfWeek';
import getDay from 'date-fns/getDay';
import addDays from 'date-fns/addDays';
import enUS from 'date-fns/locale/en-US';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import {
  createShift,
  createShiftType,
  deleteShift,
  deleteShiftType,
  getEmployees,
  getShiftTypes,
  getShifts,
  patchShift,
  patchShiftType,
} from './api/client';
import type {
  EmployeeShort,
  Shift,
  ShiftCreate,
  ShiftPatch,
  ShiftType,
} from './api/client/types.gen';
import { translateStatus, useI18n } from './i18n';

type ShiftFormDraft = {
  date: string;
  employee_id: number | null;
  shift_type_id: number | null;
  status: string;
};

type ShiftDayBucket = {
  date: string;
  shifts: Shift[];
};

type ShiftTypeModalMode = 'create' | 'edit';

const initialShiftDraft: ShiftFormDraft = {
  date: '',
  employee_id: null,
  shift_type_id: null,
  status: 'planned',
};

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (date: number | Date) => startOfWeek(date, { weekStartsOn: 1 }), getDay, locales });

function ShiftManagementPage() {
  const { t } = useI18n();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employees, setEmployees] = useState<Exclude<EmployeeShort, null>[]>([]);
  const [shiftTypes, setShiftTypes] = useState<ShiftType[]>([]);
  const [selectedDay, setSelectedDay] = useState<ShiftDayBucket | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ShiftFormDraft>(initialShiftDraft);
  const [saving, setSaving] = useState(false);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [isShiftTypeMenuOpen, setIsShiftTypeMenuOpen] = useState(false);
  const [shiftTypeModalMode, setShiftTypeModalMode] = useState<ShiftTypeModalMode | null>(null);
  const [editingShiftTypeId, setEditingShiftTypeId] = useState<number | null>(null);
  const [shiftTypeNameDraft, setShiftTypeNameDraft] = useState('');
  const [shiftTypeSaving, setShiftTypeSaving] = useState(false);

  const formatEmployeeLabel = (employee: Exclude<EmployeeShort, null>) => {
    const first = employee.first_name?.trim();
    const second = employee.second_name?.trim();
    if (second || first) {
      return `${second || ''}${second && first ? ' ' : ''}${first || ''}`.trim();
    }
    return `Employee #${employee.id}`;
  };

  const loadShiftTypes = async () => {
    const response = await getShiftTypes({ responseStyle: 'data' } as any);
    const data = 'data' in (response as any) ? (response as any).data : response;
    const shiftTypeItems = Array.isArray(data?.items) ? (data.items as ShiftType[]) : [];
    setShiftTypes(shiftTypeItems.filter((item): item is ShiftType => !!item && item.id !== undefined));
  };

  const loadAuxData = async () => {
    try {
      const [employeeResp, shiftTypeResp] = await Promise.all([
        getEmployees({ query: { limit: 200 }, responseStyle: 'data' } as any),
        getShiftTypes({ responseStyle: 'data' } as any),
      ]);

      const employeeData = 'data' in (employeeResp as any) ? (employeeResp as any).data : employeeResp;
      const shiftTypeData = 'data' in (shiftTypeResp as any) ? (shiftTypeResp as any).data : shiftTypeResp;

      const employeeItems = Array.isArray(employeeData?.items) ? (employeeData.items as EmployeeShort[]) : [];
      const shiftTypeItems = Array.isArray(shiftTypeData?.items) ? (shiftTypeData.items as ShiftType[]) : [];

      setEmployees(
        employeeItems.filter(
          (employee): employee is Exclude<EmployeeShort, null> => !!employee && typeof employee.id === 'number'
        )
      );
      setShiftTypes(shiftTypeItems.filter((item): item is ShiftType => !!item && item.id !== undefined));
    } catch (err) {
      console.error('Unable to load employees or shift types', err);
    }
  };

  const loadShifts = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getShifts({ responseStyle: 'data' } as any);
      const data = 'data' in (response as any) ? (response as any).data : response;
      setShifts(data?.items ?? []);
    } catch (err) {
      setError(t('Unable to load shifts.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuxData();
    loadShifts();
  }, []);

  const filteredShifts = useMemo(() => {
    if (!employeeFilter) return shifts;
    const employeeId = Number(employeeFilter);
    return shifts.filter((shift) => shift.employee?.id === employeeId);
  }, [employeeFilter, shifts]);

  const sortedShifts = useMemo(
    () => [...filteredShifts].sort((a, b) => a.date.localeCompare(b.date)),
    [filteredShifts]
  );

  const dailyBuckets = useMemo(() => {
    const bucketMap = new Map<string, ShiftDayBucket>();
    sortedShifts.forEach((shift) => {
      const date = shift.date;
      const existing = bucketMap.get(date);
      if (existing) {
        existing.shifts.push(shift);
      } else {
        bucketMap.set(date, { date, shifts: [shift] });
      }
    });
    return Array.from(bucketMap.values());
  }, [sortedShifts]);

  const events = useMemo(
    () =>
      dailyBuckets.map((bucket) => {
        const date = parseISO(bucket.date);
        return {
          title: `${bucket.shifts.length} shift${bucket.shifts.length === 1 ? '' : 's'}`,
          start: date,
          end: addDays(date, 1),
          allDay: true,
          resource: bucket,
        } as Event & { resource: ShiftDayBucket };
      }),
    [dailyBuckets]
  );

  const openCreateModal = (date?: string) => {
    setSelectedDay(null);
    setDraft({
      ...initialShiftDraft,
      date: date ?? '',
    });
    setEditingShiftId(null);
    setIsModalOpen(true);
  };

  const openDayDetails = (bucket: ShiftDayBucket) => {
    setSelectedDay(bucket);
  };

  const closeDayDetails = () => {
    setSelectedDay(null);
  };

  const openCreateShiftTypeModal = () => {
    setIsShiftTypeMenuOpen(false);
    setShiftTypeModalMode('create');
    setEditingShiftTypeId(null);
    setShiftTypeNameDraft('');
  };

  const openEditShiftTypeModal = (type: ShiftType) => {
    if (type.id === undefined) return;
    setIsShiftTypeMenuOpen(false);
    setShiftTypeModalMode('edit');
    setEditingShiftTypeId(type.id);
    setShiftTypeNameDraft(type.name ?? '');
  };

  const closeShiftTypeModal = () => {
    setShiftTypeModalMode(null);
    setEditingShiftTypeId(null);
    setShiftTypeNameDraft('');
  };

  const handleEmployeeFilterChange = (value: string) => {
    setEmployeeFilter(value);
    setSelectedDay(null);
  };

  const openEditModal = (shift: Shift) => {
    setSelectedDay(null);
    setEditingShiftId(shift.id);
    setDraft({
      date: shift.date,
      employee_id: shift.employee?.id ?? null,
      shift_type_id: shift.shift_type?.id ?? null,
      status: shift.status ?? 'planned',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingShiftId(null);
    setDraft(initialShiftDraft);
  };

  const handleDraftChange = (field: keyof ShiftFormDraft, value: string | number | null) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (editingShiftId !== null) {
        const update: ShiftPatch = {
          date: draft.date,
          employee_id: draft.employee_id ?? null,
          shift_type_id: draft.shift_type_id ?? null,
          status: draft.status,
        };
        await patchShift({ path: { shiftID: editingShiftId }, body: update });
      } else {
        const body: ShiftCreate = {
          date: draft.date,
          employee_id: draft.employee_id ?? 0,
          shift_type_id: draft.shift_type_id ?? 0,
          status: draft.status,
        };
        await createShift({ body });
      }
      closeModal();
      await loadShifts();
    } catch (err) {
      setError(editingShiftId !== null ? t('Unable to update shift.') : t('Unable to create shift.'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (shiftId: number) => {
    if (!window.confirm(t('Delete this shift?'))) return;
    setLoading(true);
    setError(null);

    try {
      await deleteShift({ path: { shiftID: shiftId } });
      if (selectedDay?.shifts.some((shift) => shift.id === shiftId)) {
        closeDayDetails();
      }
      await loadShifts();
    } catch (err) {
      setError(t('Unable to delete shift.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleShiftTypeSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = shiftTypeNameDraft.trim();
    if (!name) return;

    setShiftTypeSaving(true);
    setError(null);

    try {
      if (shiftTypeModalMode === 'edit' && editingShiftTypeId !== null) {
        await patchShiftType({ path: { shiftTypeID: editingShiftTypeId }, body: { name } });
      } else {
        await createShiftType({ body: { name } });
      }
      closeShiftTypeModal();
      await Promise.all([loadShiftTypes(), loadShifts()]);
    } catch (err) {
      setError(shiftTypeModalMode === 'edit' ? t('Unable to update shift type.') : t('Unable to create shift type.'));
      console.error(err);
    } finally {
      setShiftTypeSaving(false);
    }
  };

  const handleShiftTypeDelete = async (type: ShiftType) => {
    if (type.id === undefined) return;
    if (!window.confirm(`Delete shift type "${type.name ?? `#${type.id}`}"?`)) return;

    setShiftTypeSaving(true);
    setError(null);

    try {
      await deleteShiftType({ path: { shiftTypeID: type.id } });
      setIsShiftTypeMenuOpen(false);
      await Promise.all([loadShiftTypes(), loadShifts()]);
    } catch (err) {
      setError(t('Unable to delete shift type.'));
      console.error(err);
    } finally {
      setShiftTypeSaving(false);
    }
  };

  const eventStyleGetter: EventPropGetter = () => ({
    style: {
      backgroundColor: '#1d6cff',
      color: '#fff',
      borderRadius: '8px',
      border: 'none',
      opacity: 0.95,
    },
  });

  const CalendarEvent = ({ event }: { event: { title: string } }) => (
    <div className="shift-count-event">{event.title}</div>
  );

  return (
    <section className="shift-page">
      <div className="page-title-bar">
        <div>
          <p className="eyebrow">{t('Shift planning')}</p>
          <h2>{t('Shift calendar')}</h2>
          <p className="page-description">{t('View, edit, and delete scheduled shifts for your team.')}</p>
        </div>
        <div className="shift-page-actions">
          <div className="dropdown">
            <button
              className="secondary-button"
              type="button"
              onClick={() => setIsShiftTypeMenuOpen((prev) => !prev)}
              aria-expanded={isShiftTypeMenuOpen}
            >
              {t('Shift types')}
            </button>
            {isShiftTypeMenuOpen && (
              <div className="dropdown-menu dropdown-menu--wide">
                <div className="dropdown-header">
                  <div>
                    <strong>{t('Shift types')}</strong>
                    <span>{shiftTypes.length} available</span>
                  </div>
                  <button type="button" className="row-button" onClick={openCreateShiftTypeModal}>
                    {t('Add')}
                  </button>
                </div>
                {shiftTypes.length === 0 ? (
                  <div className="dropdown-empty">{t('No shift types yet.')}</div>
                ) : (
                  <div className="dropdown-list">
                    {shiftTypes.map((type) => (
                      <div className="dropdown-list-item" key={type.id}>
                        <span>{type.name ?? `Shift type #${type.id}`}</span>
                        <div className="row-actions">
                          <button type="button" className="row-button" onClick={() => openEditShiftTypeModal(type)}>
                            {t('Edit')}
                          </button>
                          <button
                            type="button"
                            className="row-button row-button--danger"
                            onClick={() => handleShiftTypeDelete(type)}
                            disabled={shiftTypeSaving}
                          >
                            {t('Delete')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button className="primary-button" type="button" onClick={() => openCreateModal()}>
            {t('Add shift')}
          </button>
        </div>
      </div>

      <div className="shift-grid">
        <div className="shift-panel shift-calendar-panel">
          <Calendar
            localizer={localizer}
            events={events}
            startAccessor="start"
            endAccessor="end"
            defaultView="month"
            views={['month']}
            style={{ height: 760 }}
            selectable
            onSelectEvent={(event: any) => {
              const resource = (event as any).resource;
              if (resource && Array.isArray(resource.shifts)) {
                if (resource.shifts.length === 1) {
                  openEditModal(resource.shifts[0]);
                } else {
                  openDayDetails(resource);
                }
              }
            }}
            onSelectSlot={(slotInfo: any) => {
              const date = format(slotInfo.start, 'yyyy-MM-dd');
              openCreateModal(date);
            }}
            eventPropGetter={eventStyleGetter}
            components={{ event: CalendarEvent }}
          />
        </div>

        <div className="shift-panel shift-list-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Shift list')}</h3>
              <p>
                {t('Showing {{shown}} of {{total}} scheduled shifts.', { shown: sortedShifts.length, total: shifts.length })}
              </p>
            </div>
            <label className="shift-filter-control">
              {t('Employee')}
              <select value={employeeFilter} onChange={(event) => handleEmployeeFilterChange(event.target.value)}>
                <option value="">{t('All employees')}</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {formatEmployeeLabel(employee)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loading ? (
            <div className="empty-state">Loading shifts…</div>
          ) : error ? (
            <div className="empty-state empty-state--error">{error}</div>
          ) : shifts.length === 0 ? (
            <div className="empty-state">{t('No shifts scheduled.')}</div>
          ) : sortedShifts.length === 0 ? (
            <div className="empty-state">{t('No shifts match this employee filter.')}</div>
          ) : (
            <>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>{t('Date')}</th>
                      <th>{t('Employee')}</th>
                      <th>{t('Shift type')}</th>
                      <th>{t('Status')}</th>
                      <th>{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedShifts.map((shift) => (
                      <tr key={shift.id}>
                        <td>{shift.date}</td>
                        <td>{shift.employee ? formatEmployeeLabel(shift.employee) : '#N/A'}</td>
                        <td>{shift.shift_type?.name ?? 'Unknown'}</td>
                        <td>
                          <span className={`status-pill ${shift.status === 'completed' ? 'status-pill--active' : shift.status === 'cancelled' ? 'status-pill--inactive' : ''}`}>
                            {translateStatus(shift.status ?? 'planned', t)}
                          </span>
                        </td>
                        <td className="row-actions">
                          <button type="button" className="row-button" onClick={() => openEditModal(shift)}>
                            {t('Edit')}
                          </button>
                          <button type="button" className="row-button row-button--danger" onClick={() => handleDelete(shift.id)}>
                            {t('Delete')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {selectedDay && (
        <div className="modal-backdrop">
          <div className="modal modal--wide">
            <div className="modal-header">
              <div>
                <h3>{t('Shifts')} {format(parseISO(selectedDay.date), 'PPP')}</h3>
                <p>{selectedDay.shifts.length} scheduled</p>
              </div>
              <button type="button" className="secondary-button" onClick={closeDayDetails}>
                {t('Close')}
              </button>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t('Employee')}</th>
                    <th>{t('Shift type')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDay.shifts.map((shift) => (
                    <tr key={shift.id}>
                      <td>{shift.employee ? formatEmployeeLabel(shift.employee) : `Employee #${shift.id}`}</td>
                      <td>{shift.shift_type?.name ?? 'Unknown'}</td>
                      <td>
                        <span className={`status-pill ${shift.status === 'completed' ? 'status-pill--active' : shift.status === 'cancelled' ? 'status-pill--inactive' : ''}`}>
                          {translateStatus(shift.status ?? 'planned', t)}
                        </span>
                      </td>
                      <td className="row-actions">
                        <button type="button" className="row-button" onClick={() => openEditModal(shift)}>
                          {t('Edit')}
                        </button>
                        <button type="button" className="row-button row-button--danger" onClick={() => handleDelete(shift.id)}>
                          {t('Delete')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{editingShiftId !== null ? t('Edit shift') : t('Create shift')}</h3>
            <form className="employee-form" onSubmit={handleSave}>
              <label>
                {t('Date')}
                <input
                  type="date"
                  value={draft.date}
                  onChange={(event) => handleDraftChange('date', event.target.value)}
                  required
                />
              </label>
              <label>
                {t('Employee')}
                <select
                  value={draft.employee_id ?? ''}
                  onChange={(event) => handleDraftChange('employee_id', event.target.value ? Number(event.target.value) : null)}
                  required
                >
                  <option value="">{t('Select employee')}</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {formatEmployeeLabel(employee)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Shift type')}
                <select
                  value={draft.shift_type_id ?? ''}
                  onChange={(event) => handleDraftChange('shift_type_id', event.target.value ? Number(event.target.value) : null)}
                  required
                >
                  <option value="">{t('Select shift type')}</option>
                  {shiftTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Status')}
                <select value={draft.status} onChange={(event) => handleDraftChange('status', event.target.value)}>
                  <option value="planned">{t('Planned')}</option>
                  <option value="completed">{t('Completed')}</option>
                  <option value="cancelled">{t('Cancelled')}</option>
                </select>
              </label>

              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? 'Saving…' : editingShiftId !== null ? 'Save changes' : 'Create shift'}
                </button>
                <button type="button" className="secondary-button" onClick={closeModal} disabled={saving}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shiftTypeModalMode && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{shiftTypeModalMode === 'edit' ? 'Edit shift type' : 'Create shift type'}</h3>
            <form className="employee-form" onSubmit={handleShiftTypeSave}>
              <label>
                Name
                <input
                  type="text"
                  value={shiftTypeNameDraft}
                  onChange={(event) => setShiftTypeNameDraft(event.target.value)}
                  placeholder={t('Morning shift')}
                  required
                />
              </label>

              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={shiftTypeSaving}>
                  {shiftTypeSaving ? 'SavingвЂ¦' : shiftTypeModalMode === 'edit' ? 'Save changes' : 'Create shift type'}
                </button>
                <button type="button" className="secondary-button" onClick={closeShiftTypeModal} disabled={shiftTypeSaving}>
                  {t('Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default ShiftManagementPage;
