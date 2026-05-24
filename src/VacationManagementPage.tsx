import { FormEvent, useEffect, useMemo, useState } from 'react';
// @ts-ignore: react-big-calendar types may not be resolved in this workspace yet
import { Calendar, dateFnsLocalizer, Event, EventPropGetter } from 'react-big-calendar';
import addDays from 'date-fns/addDays';
import format from 'date-fns/format';
import getDay from 'date-fns/getDay';
import parse from 'date-fns/parse';
import parseISO from 'date-fns/parseISO';
import startOfWeek from 'date-fns/startOfWeek';
import enUS from 'date-fns/locale/en-US';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import {
  createVacation,
  deleteVacation,
  getEmployees,
  getVacations,
  patchVacation,
} from './api/client';
import type {
  EmployeeShort,
  Vacation,
  VacationCreate,
  VacationList,
  VacationPatch,
} from './api/client/types.gen';
import { translateStatus, useI18n } from './i18n';

type EmployeeOption = Exclude<EmployeeShort, null>;

type VacationDraft = {
  employee_id: number | null;
  start_date: string;
  end_date: string;
  status: string;
  comment: string;
};

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (date: number | Date) => startOfWeek(date, { weekStartsOn: 1 }), getDay, locales });

const initialDraft: VacationDraft = {
  employee_id: null,
  start_date: '',
  end_date: '',
  status: 'pending',
  comment: '',
};

const statusOptions = ['pending', 'approved', 'rejected'];
const pendingStatuses = new Set(['pending']);
const confirmedStatuses = new Set(['approved']);
type VacationStatusTab = (typeof statusOptions)[number];

function VacationManagementPage() {
  const { t } = useI18n();
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [activeStatusTab, setActiveStatusTab] = useState<VacationStatusTab>('pending');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVacationId, setEditingVacationId] = useState<number | null>(null);
  const [draft, setDraft] = useState<VacationDraft>(initialDraft);

  const formatEmployeeLabel = (employee: EmployeeOption) => {
    const first = employee.first_name?.trim();
    const second = employee.second_name?.trim();
    if (second || first) {
      return `${second || ''}${second && first ? ' ' : ''}${first || ''}`.trim();
    }
    return `Employee #${employee.id}`;
  };

  const formatVacationEmployee = (vacation: Vacation) =>
    vacation.employee ? formatEmployeeLabel(vacation.employee) : 'Unassigned';

  const loadEmployees = async () => {
    try {
      const response = await getEmployees({ query: { limit: 200 }, responseStyle: 'data' } as any);
      const data = 'data' in (response as any) ? (response as any).data : response;
      const items = Array.isArray(data?.items) ? (data.items as EmployeeShort[]) : [];
      setEmployees(
        items.filter((employee): employee is EmployeeOption => !!employee && typeof employee.id === 'number')
      );
    } catch (err) {
      console.error('Unable to load employees', err);
    }
  };

  const loadVacations = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getVacations({ responseStyle: 'data' } as any);
      const data: VacationList = 'data' in (response as any) ? (response as any).data : response;
      setVacations(data?.items ?? []);
    } catch (err) {
      setError(t('Unable to load vacations.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    loadVacations();
  }, []);

  const employeeFilteredVacations = useMemo(() => {
    if (!employeeFilter) return vacations;
    const employeeId = Number(employeeFilter);
    return vacations.filter((vacation) => vacation.employee?.id === employeeId);
  }, [employeeFilter, vacations]);

  const sortedVacations = useMemo(
    () =>
      [...employeeFilteredVacations].sort((a, b) =>
        `${a.start_date ?? ''}${a.end_date ?? ''}`.localeCompare(`${b.start_date ?? ''}${b.end_date ?? ''}`)
      ),
    [employeeFilteredVacations]
  );

  const pendingVacations = useMemo(
    () => sortedVacations.filter((vacation) => pendingStatuses.has(vacation.status)),
    [sortedVacations]
  );

  const calendarVacations = useMemo(
    () => sortedVacations.filter((vacation) => confirmedStatuses.has(vacation.status)),
    [sortedVacations]
  );

  const tabVacations = useMemo(
    () => sortedVacations.filter((vacation) => vacation.status === activeStatusTab),
    [activeStatusTab, sortedVacations]
  );

  const statusCounts = useMemo(
    () =>
      statusOptions.reduce<Record<string, number>>((acc, status) => {
        acc[status] = sortedVacations.filter((vacation) => vacation.status === status).length;
        return acc;
      }, {}),
    [sortedVacations]
  );

  const events = useMemo(
    () =>
      calendarVacations
        .filter((vacation) => vacation.start_date)
        .map((vacation) => {
          const start = parseISO(vacation.start_date as string);
          const end = vacation.end_date ? addDays(parseISO(vacation.end_date), 1) : addDays(start, 1);
          return {
            title: formatVacationEmployee(vacation),
            start,
            end,
            allDay: true,
            resource: vacation,
          } as Event & { resource: Vacation };
        }),
    [calendarVacations]
  );

  const openCreateModal = (date?: string) => {
    setEditingVacationId(null);
    setDraft({
      ...initialDraft,
      start_date: date ?? '',
      end_date: date ?? '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (vacation: Vacation) => {
    setEditingVacationId(vacation.id);
    setDraft({
      employee_id: vacation.employee?.id ?? null,
      start_date: vacation.start_date ?? '',
      end_date: vacation.end_date ?? vacation.start_date ?? '',
      status: vacation.status ?? 'pending',
      comment: vacation.comment ?? '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingVacationId(null);
    setDraft(initialDraft);
    setIsModalOpen(false);
  };

  const handleDraftChange = (field: keyof VacationDraft, value: string | number | null) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (editingVacationId !== null) {
        const body: VacationPatch = {
          start_date: draft.start_date,
          end_date: draft.end_date,
          status: draft.status,
          comment: draft.comment || null,
        };
        await patchVacation({ path: { vacationID: editingVacationId }, body });
      } else {
        const body: VacationCreate = {
          employee_id: draft.employee_id ?? 0,
          start_date: draft.start_date,
          end_date: draft.end_date,
          status: draft.status,
          comment: draft.comment || null,
        } as VacationCreate;
        await createVacation({ body });
      }
      closeModal();
      await loadVacations();
    } catch (err) {
      setError(editingVacationId !== null ? t('Unable to update vacation.') : t('Unable to create vacation.'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (vacationId: number) => {
    if (!window.confirm(t('Delete this vacation?'))) return;
    setLoading(true);
    setError(null);

    try {
      await deleteVacation({ path: { vacationID: vacationId } });
      await loadVacations();
    } catch (err) {
      setError(t('Unable to delete vacation.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (vacation: Vacation, status: 'approved' | 'rejected') => {
    setLoading(true);
    setError(null);

    try {
      await patchVacation({ path: { vacationID: vacation.id }, body: { status } });
      await loadVacations();
    } catch (err) {
      setError(status === 'approved' ? t('Unable to confirm vacation.') : t('Unable to reject vacation.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const eventStyleGetter: EventPropGetter = (event: any) => {
    const status = event.resource?.status;
    const backgroundColor =
      status === 'approved'
        ? '#22a78f'
        : status === 'rejected'
          ? '#c94250'
          : '#1d6cff';

    return {
      style: {
        backgroundColor,
        color: '#fff',
        borderRadius: '8px',
        border: 'none',
        opacity: 0.95,
      },
    };
  };

  const CalendarEvent = ({ event }: { event: { title: string; resource?: Vacation } }) => (
    <div className="vacation-calendar-event">
      {event.title}
    </div>
  );

  return (
    <section className="shift-page">
      <div className="page-title-bar">
        <div>
          <p className="eyebrow">{t('Vacation planning')}</p>
          <h2>{t('Vacation calendar')}</h2>
          <p className="page-description">{t('Track confirmed time off and review pending vacation requests.')}</p>
        </div>
        <button className="primary-button" type="button" onClick={() => openCreateModal()}>
          {t('Add vacation')}
        </button>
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
            popup
            showAllEvents
            onSelectEvent={(event: any) => openEditModal(event.resource)}
            onSelectSlot={(slotInfo: any) => openCreateModal(format(slotInfo.start, 'yyyy-MM-dd'))}
            eventPropGetter={eventStyleGetter}
            components={{ event: CalendarEvent }}
          />
        </div>

        <div className="shift-panel shift-list-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Vacation list')}</h3>
              <p>
                {t('{{count}} approved on calendar, {{pending}} pending review.', { count: events.length, pending: pendingVacations.length })}
              </p>
            </div>
            <div className="vacation-filter-row">
              <label className="shift-filter-control">
                {t('Employee')}
                <select value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)}>
                  <option value="">{t('All employees')}</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {formatEmployeeLabel(employee)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="status-tabs" role="tablist" aria-label={t('Status')}>
            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                className={activeStatusTab === status ? 'active' : ''}
                onClick={() => setActiveStatusTab(status)}
                role="tab"
                aria-selected={activeStatusTab === status}
              >
                {translateStatus(status, t)}
                <span>{statusCounts[status] ?? 0}</span>
              </button>
            ))}
          </div>

          {activeStatusTab === 'pending' ? (
            <div className="review-block">
              <p>{t('Confirm or reject vacation requests before they appear on the calendar.')}</p>
            </div>
          ) : null}

          {loading ? (
            <div className="empty-state">{t('Loading vacations...')}</div>
          ) : error ? (
            <div className="empty-state empty-state--error">{error}</div>
          ) : tabVacations.length === 0 ? (
            <div className="empty-state">{t('No vacations match these filters.')}</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t('Dates')}</th>
                    <th>{t('Employee')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Comment')}</th>
                    <th>{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {tabVacations.map((vacation) => (
                    <tr key={vacation.id}>
                      <td>
                        {vacation.start_date ?? '#N/A'} - {vacation.end_date ?? vacation.start_date ?? '#N/A'}
                      </td>
                      <td>{formatVacationEmployee(vacation)}</td>
                      <td>
                        <span className={`status-pill ${vacation.status === 'approved' ? 'status-pill--active' : vacation.status === 'rejected' ? 'status-pill--inactive' : ''}`}>
                          {translateStatus(vacation.status, t)}
                        </span>
                      </td>
                      <td>{vacation.comment || '-'}</td>
                      <td className="row-actions">
                        {vacation.status === 'pending' ? (
                          <>
                            <button type="button" className="row-button" onClick={() => handleDecision(vacation, 'approved')}>
                              {t('Confirm')}
                            </button>
                            <button type="button" className="row-button row-button--danger" onClick={() => handleDecision(vacation, 'rejected')}>
                              {t('Reject')}
                            </button>
                          </>
                        ) : null}
                        <button type="button" className="row-button" onClick={() => openEditModal(vacation)}>
                          {t('Edit')}
                        </button>
                        <button type="button" className="row-button row-button--danger" onClick={() => handleDelete(vacation.id)}>
                          {t('Delete')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{editingVacationId !== null ? t('Edit vacation') : t('Create vacation')}</h3>
            <form className="employee-form" onSubmit={handleSave}>
              <label>
                {t('Employee')}
                <select
                  value={draft.employee_id ?? ''}
                  onChange={(event) => handleDraftChange('employee_id', event.target.value ? Number(event.target.value) : null)}
                  disabled={editingVacationId !== null}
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
                {t('Start date')}
                <input
                  type="date"
                  value={draft.start_date}
                  onChange={(event) => handleDraftChange('start_date', event.target.value)}
                  required
                />
              </label>
              <label>
                {t('End date')}
                <input
                  type="date"
                  value={draft.end_date}
                  onChange={(event) => handleDraftChange('end_date', event.target.value)}
                  required
                />
              </label>
              <label>
                {t('Status')}
                <select value={draft.status} onChange={(event) => handleDraftChange('status', event.target.value)}>
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {translateStatus(status, t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Comment')}
                <input
                  value={draft.comment}
                  onChange={(event) => handleDraftChange('comment', event.target.value)}
                  placeholder={t('Optional note')}
                />
              </label>

              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? `${t('Saving')}...` : editingVacationId !== null ? t('Save changes') : t('Create vacation')}
                </button>
                <button type="button" className="secondary-button" onClick={closeModal} disabled={saving}>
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

export default VacationManagementPage;
