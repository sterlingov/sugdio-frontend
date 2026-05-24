import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createEmployee, deleteEmployee, getDepartments, getEmployees, getPositions, patchEmployee } from './api/client';
import { useI18n } from './i18n';
import type {
  DepartmentShort,
  Employee,
  EmployeeList,
  EmployeePatch,
  PositionShort,
} from './api/client/types.gen';

type DepartmentOption = NonNullable<DepartmentShort>;
type PositionOption = NonNullable<PositionShort>;

type EmployeeFormDraft = {
  first_name: string;
  second_name: string;
  middle_name?: string | null;
  department_id?: number | null;
  position_id?: number | null;
  active: boolean;
};

const initialDraft: EmployeeFormDraft = {
  first_name: '',
  second_name: '',
  middle_name: null,
  active: true,
};

function EmployeeManagementPage() {
  const { t } = useI18n();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [positions, setPositions] = useState<PositionOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterDepartmentId, setFilterDepartmentId] = useState<number | null>(null);
  const [filterActive, setFilterActive] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<EmployeeFormDraft>(initialDraft);
  const [saving, setSaving] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editDraft, setEditDraft] = useState<EmployeeFormDraft | null>(null);
  const [editOriginal, setEditOriginal] = useState<Employee | null>(null);

  

  const loadAuxData = async () => {
    try {
      const deptResp = await getDepartments({ responseStyle: 'data' } as any);
      const deptData = 'data' in (deptResp as any) ? (deptResp as any).data : deptResp;
      setDepartments(deptData?.items ?? []);

      const posResp = await getPositions({ responseStyle: 'data' } as any);
      const posData = 'data' in (posResp as any) ? (posResp as any).data : posResp;
      setPositions(posData?.items ?? []);
    } catch (err) {
      console.warn('Department or position endpoints not available from SDK', err);
    }
  };

  const loadEmployees = async () => {
    setLoading(true);
    setError(null);

    try {
      const query: Record<string, unknown> = {};
      const searchValue = search.trim();
      if (searchValue) {
        query.first_name = searchValue;
        query.second_name = searchValue;
      }
      if (filterDepartmentId !== null) {
        query.department_id = filterDepartmentId;
      }
      if (filterActive !== null) {
        query.active = filterActive;
      }

      const response = await getEmployees({ query, responseStyle: 'data' } as any);
      const data: EmployeeList = 'data' in (response as any) ? (response as any).data : response;
      setEmployees(data?.items ?? []);
    } catch (err) {
      setError(t('Unable to load employees.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuxData();
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [search, filterDepartmentId, filterActive]);

  const filteredEmployees = useMemo(
    () =>
      employees.filter((employee) => {
        const name = `${employee.first_name} ${employee.middle_name ?? ''} ${employee.second_name}`.toLowerCase();
        return name.includes(search.toLowerCase().trim());
      }),
    [employees, search]
  );

  const departmentOptions = useMemo(() => {
    if (departments.length) {
      return departments;
    }

    return employees
      .map((employee) => employee.department)
      .filter((item): item is DepartmentOption => item != null)
      .reduce<DepartmentOption[]>((acc, item) => {
        if (!acc.some((existing) => existing.id === item.id)) {
          acc.push(item);
        }
        return acc;
      }, []);
  }, [departments, employees]);

  const positionOptions = useMemo(() => {
    if (positions.length) {
      return positions;
    }

    return employees
      .map((employee) => employee.position)
      .filter((item): item is PositionOption => item != null)
      .reduce<PositionOption[]>((acc, item) => {
        if (!acc.some((existing) => existing.id === item.id)) {
          acc.push(item);
        }
        return acc;
      }, []);
  }, [positions, employees]);

  const resetForm = () => {
    setDraft(initialDraft);
    setEditingEmployeeId(null);
  };

  const startEditing = (employee: Employee) => {
    setEditingEmployeeId(employee.id);
    setEditDraft({
      first_name: employee.first_name,
      second_name: employee.second_name,
      middle_name: employee.middle_name ?? null,
      department_id: employee.department?.id ?? null,
      position_id: employee.position?.id ?? null,
      active: employee.active ?? true,
    });
    setEditOriginal(employee);
    setIsEditModalOpen(true);
  };

  const handleDelete = async (employeeId: number) => {
    if (!window.confirm(t('Delete this employee?'))) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await deleteEmployee({ path: { employeeID: employeeId } });
      await loadEmployees();
    } catch (err) {
      setError(t('Unable to delete the employee.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    field: keyof EmployeeFormDraft,
    value: string | boolean | number | null,
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleEditChange = (field: keyof EmployeeFormDraft, value: string | boolean | number | null) => {
    setEditDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      // Create only (editing happens in modal)
      await createEmployee({ body: draft });

      resetForm();
      await loadEmployees();
    } catch (err) {
      setError(
        t('Unable to create employee. Please verify the employee details.'),
      );
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    if (event) event.preventDefault();
    if (editingEmployeeId === null || !editDraft) return;

    setSaving(true);
    setError(null);

    try {
      const orig = editOriginal;
      if (!orig) {
        setError(t('Original employee not available.'));
        setSaving(false);
        return;
      }

      const updateData: Partial<EmployeePatch> = {};

      if (editDraft.first_name !== orig.first_name) updateData.first_name = editDraft.first_name;
      if (editDraft.second_name !== orig.second_name) updateData.second_name = editDraft.second_name;

      const origMiddle = orig.middle_name ?? null;
      const draftMiddle = editDraft.middle_name ?? null;
      if (draftMiddle !== origMiddle) updateData.middle_name = editDraft.middle_name ?? undefined;

      const origDept = orig.department?.id ?? null;
      if ((editDraft.department_id ?? null) !== origDept) updateData.department_id = editDraft.department_id ?? null;

      const origPos = orig.position?.id ?? null;
      if ((editDraft.position_id ?? null) !== origPos) updateData.position_id = editDraft.position_id ?? null;

      if (editDraft.active !== (orig.active ?? true)) updateData.active = editDraft.active;

      if (Object.keys(updateData).length === 0) {
        // nothing changed
        setIsEditModalOpen(false);
        setEditDraft(null);
        setEditingEmployeeId(null);
        setEditOriginal(null);
        setSaving(false);
        return;
      }

      await patchEmployee({ path: { employeeID: editingEmployeeId }, body: updateData as any });

      setIsEditModalOpen(false);
      setEditDraft(null);
      setEditingEmployeeId(null);
      setEditOriginal(null);
      await loadEmployees();
    } catch (err) {
      setError(t('Unable to update employee. Please verify the data.'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="employee-page">
      {isEditModalOpen && editDraft && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{t('Edit employee')}</h3>
            <form className="employee-form" onSubmit={handleEditSubmit}>
              <label>
                {t('First name')}
                <input
                  value={editDraft.first_name}
                  onChange={(e) => handleEditChange('first_name', e.target.value)}
                  required
                />
              </label>
              <label>
                {t('Last name')}
                <input
                  value={editDraft.second_name}
                  onChange={(e) => handleEditChange('second_name', e.target.value)}
                  required
                />
              </label>
              <label>
                {t('Middle name')}
                <input
                  value={editDraft.middle_name ?? ''}
                  onChange={(e) => handleEditChange('middle_name', e.target.value || null)}
                />
              </label>
              <label>
                {t('Department')}
                <select
                  value={editDraft.department_id ?? ''}
                  onChange={(event) => handleEditChange('department_id', event.target.value ? Number(event.target.value) : null)}
                >
                  <option value="">{t('No department')}</option>
                  {departmentOptions.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Position')}
                <select
                  value={editDraft.position_id ?? ''}
                  onChange={(event) => handleEditChange('position_id', event.target.value ? Number(event.target.value) : null)}
                >
                  <option value="">{t('No position')}</option>
                  {positionOptions.map((position) => (
                    <option key={position.id} value={position.id}>
                      {position.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={editDraft.active}
                  onChange={(event) => handleEditChange('active', event.target.checked)}
                />
                {t('Active employee')}
              </label>

              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Update employee'}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => { setIsEditModalOpen(false); setEditDraft(null); setEditingEmployeeId(null); setEditOriginal(null); }}
                  disabled={saving}
                >
                  {t('Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="page-title-bar">
        <div>
          <p className="eyebrow">{t('Employee Management')}</p>
          <h2>{t('All employees')}</h2>
          <p className="page-description">
            {t('Manage your workforce from one Jira-inspired dashboard. Search, review active status, and add new team members.')}
          </p>
        </div>
        <div className="status-chip">{t('Total: {{count}}', { count: employees.length })}</div>
      </div>

      <div className="employee-grid">
        <div className="employee-panel employee-list-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Employee list')}</h3>
              <p>{t('Search and filter employees by name, status, or department.')}</p>
            </div>
            <div className="search-filter-row">
              <div className="search-control">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('Search employees...')}
                  aria-label={t('Search employees...')}
                />
              </div>
              <select
                value={filterActive === null ? '' : filterActive ? 'active' : 'inactive'}
                onChange={(event) => {
                  const value = event.target.value;
                  setFilterActive(value === '' ? null : value === 'active');
                }}
              >
                <option value="">{t('All status')}</option>
                <option value="active">{t('Active')}</option>
                <option value="inactive">{t('Inactive')}</option>
              </select>
              <select
                value={filterDepartmentId ?? ''}
                onChange={(event) => setFilterDepartmentId(event.target.value ? Number(event.target.value) : null)}
              >
                <option value="">{t('All departments')}</option>
                {departmentOptions.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">Loading employees…</div>
          ) : error ? (
            <div className="empty-state empty-state--error">{error}</div>
          ) : filteredEmployees.length === 0 ? (
            <div className="empty-state">{t('No employees match your search.')}</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t('Name')}</th>
                    <th>{t('Department')}</th>
                    <th>{t('Position')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((employee) => (
                    <tr key={employee.id}>
                      <td>
                        <div className="employee-name">
                          <span className="employee-avatar">{employee.first_name[0] ?? 'E'}</span>
                          <div>
                            <strong>{`${employee.first_name} ${employee.middle_name ? `${employee.middle_name} ` : ''}${employee.second_name}`}</strong>
                            <p>{employee.user?.email ?? `ID ${employee.id}`}</p>
                          </div>
                        </div>
                      </td>
                      <td>{employee.department?.name ?? t('Unassigned')}</td>
                      <td>{employee.position?.name ?? t('Unknown')}</td>
                      <td>
                        <span className={`status-pill ${employee.active ? 'status-pill--active' : 'status-pill--inactive'}`}>
                          {employee.active ? t('Active') : t('Inactive')}
                        </span>
                      </td>
                      <td className="row-actions">
                        <button type="button" className="row-button" onClick={() => startEditing(employee)}>
                          {t('Edit')}
                        </button>
                        <button type="button" className="row-button row-button--danger" onClick={() => handleDelete(employee.id)}>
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

        <aside className="employee-panel employee-form-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Add new employee')}</h3>
              <p>{t('Quickly add your next team member and keep the roster up to date.')}</p>
            </div>
          </div>

          <form className="employee-form" onSubmit={handleSubmit}>
            <label>
              {t('First name')}
              <input
                value={draft.first_name}
                onChange={(event) => handleChange('first_name', event.target.value)}
                required
              />
            </label>
            <label>
              {t('Last name')}
              <input
                value={draft.second_name}
                onChange={(event) => handleChange('second_name', event.target.value)}
                required
              />
            </label>
            <label>
              {t('Middle name')}
              <input
                value={draft.middle_name ?? ''}
                onChange={(event) => handleChange('middle_name', event.target.value || null)}
              />
            </label>
            <label>
              {t('Department')}
              <select
                value={draft.department_id ?? ''}
                onChange={(event) => handleChange('department_id', event.target.value ? Number(event.target.value) : null)}
              >
                <option value="">{t('No department')}</option>
                {departmentOptions.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Position')}
              <select
                value={draft.position_id ?? ''}
                onChange={(event) => handleChange('position_id', event.target.value ? Number(event.target.value) : null)}
              >
                <option value="">{t('No position')}</option>
                {positionOptions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => handleChange('active', event.target.checked)}
              />
              {t('Active employee')}
            </label>

            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Create employee'}
              </button>
            </div>
          </form>
        </aside>
        {isEditModalOpen && editDraft && (
          <div className="modal-backdrop">
            <div className="modal">
              <h3>{t('Edit employee')}</h3>
              <form className="employee-form" onSubmit={handleEditSubmit}>
                <label>
                  {t('First name')}
                  <input
                    autoFocus
                    value={editDraft.first_name}
                    onChange={(e) => handleEditChange('first_name', e.target.value)}
                    required
                  />
                </label>
                <label>
                  {t('Last name')}
                  <input
                    value={editDraft.second_name}
                    onChange={(e) => handleEditChange('second_name', e.target.value)}
                    required
                  />
                </label>
                <label>
                  {t('Middle name')}
                  <input
                    value={editDraft.middle_name ?? ''}
                    onChange={(e) => handleEditChange('middle_name', e.target.value || null)}
                  />
                </label>
                <label>
                  {t('Department')}
                  <select
                    value={editDraft.department_id ?? ''}
                    onChange={(event) => handleEditChange('department_id', event.target.value ? Number(event.target.value) : null)}
                  >
                    <option value="">{t('No department')}</option>
                    {departmentOptions.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Position')}
                  <select
                    value={editDraft.position_id ?? ''}
                    onChange={(event) => handleEditChange('position_id', event.target.value ? Number(event.target.value) : null)}
                  >
                    <option value="">{t('No position')}</option>
                    {positionOptions.map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={editDraft.active}
                    onChange={(event) => handleEditChange('active', event.target.checked)}
                  />
                  {t('Active employee')}
                </label>

                <div className="form-actions">
                  <button className="primary-button" type="submit" disabled={saving}>
                    {saving ? 'Saving…' : 'Update employee'}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => { setIsEditModalOpen(false); setEditDraft(null); setEditingEmployeeId(null); }}
                    disabled={saving}
                  >
                    {t('Cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default EmployeeManagementPage;
