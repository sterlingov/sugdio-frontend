import { FormEvent, useEffect, useMemo, useState } from 'react';
import { authRegister, deleteUser, getUsers, patchUser } from './api/client';
import type { User, UserList, UserPatch } from './api/client/types.gen';
import { translateStatus, useI18n } from './i18n';

type UserDraft = {
  email: string;
  password: string;
  role: string;
};

type UserPatchDraft = {
  email: string;
  password: string;
  role: string;
};

const initialDraft: UserDraft = {
  email: '',
  password: '',
  role: 'manager',
};

const roleOptions = ['admin', 'manager', 'employee'];

function UserManagementPage() {
  const { t } = useI18n();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<UserDraft>(initialDraft);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editDraft, setEditDraft] = useState<UserPatchDraft | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getUsers({ responseStyle: 'data' } as any);
      const data: UserList = 'data' in (response as any) ? (response as any).data : response;
      setUsers(data?.items ?? []);
    } catch (err) {
      setError(t('Unable to load users.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const searchValue = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch = !searchValue || user.email.toLowerCase().includes(searchValue);
      const matchesRole = !roleFilter || user.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [roleFilter, search, users]);

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setEditDraft({
      email: user.email,
      password: '',
      role: user.role,
    });
  };

  const closeEditModal = () => {
    setEditingUser(null);
    setEditDraft(null);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await authRegister({
        body: draft,
        responseStyle: 'data',
      } as any);
      setDraft(initialDraft);
      await loadUsers();
    } catch (err) {
      setError(t('Unable to create user.'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser || !editDraft) return;

    setSaving(true);
    setError(null);

    try {
      const body: Record<string, string> = {
        email: editDraft.email,
        role: editDraft.role,
      };
      if (editDraft.password.trim()) {
        body.password = editDraft.password;
      }

      await patchUser({ path: { userID: editingUser.id }, body: body as UserPatch });
      closeEditModal();
      await loadUsers();
    } catch (err) {
      setError(t('Unable to update user.'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!window.confirm(`${t('Delete')} "${user.email}"?`)) return;

    setLoading(true);
    setError(null);

    try {
      await deleteUser({ path: { userID: user.id } });
      await loadUsers();
    } catch (err) {
      setError(t('Unable to delete user.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="employee-page">
      <div className="page-title-bar">
        <div>
          <p className="eyebrow">{t('User Management')}</p>
          <h2>{t('System users')}</h2>
          <p className="page-description">{t('Create accounts, review roles, and keep access tidy.')}</p>
        </div>
        <div className="status-chip">{t('Total: {{count}}', { count: users.length })}</div>
      </div>

      <div className="employee-grid">
        <div className="employee-panel employee-list-panel">
          <div className="panel-header">
            <div>
              <h3>{t('User list')}</h3>
              <p>{t('Search users by email and filter by role.')}</p>
            </div>
            <div className="search-filter-row search-filter-row--compact">
              <div className="search-control">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('Search users...')}
                  aria-label={t('Search users...')}
                />
              </div>
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                <option value="">{t('All roles')}</option>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {translateStatus(role, t)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">{t('Loading users...')}</div>
          ) : error ? (
            <div className="empty-state empty-state--error">{error}</div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state">{t('No users match your filters.')}</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t('Email')}</th>
                    <th>{t('Role')}</th>
                    <th>{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="employee-name">
                          <span className="employee-avatar">{user.email[0]?.toUpperCase() ?? 'U'}</span>
                          <div>
                            <strong>{user.email}</strong>
                            <p>ID {user.id}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="status-pill status-pill--active">{translateStatus(user.role, t)}</span>
                      </td>
                      <td className="row-actions">
                        <button type="button" className="row-button" onClick={() => openEditModal(user)}>
                          {t('Edit')}
                        </button>
                        <button type="button" className="row-button row-button--danger" onClick={() => handleDelete(user)}>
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
              <h3>{t('Create user')}</h3>
              <p>{t('Add a user account with an initial password and role.')}</p>
            </div>
          </div>

          <form className="employee-form" onSubmit={handleCreate}>
            <label>
              {t('Email')}
              <input
                type="email"
                value={draft.email}
                onChange={(event) => setDraft((prev) => ({ ...prev, email: event.target.value }))}
                required
              />
            </label>
            <label>
              {t('Password')}
              <input
                type="password"
                value={draft.password}
                onChange={(event) => setDraft((prev) => ({ ...prev, password: event.target.value }))}
                required
              />
            </label>
            <label>
              {t('Role')}
              <select
                value={draft.role}
                onChange={(event) => setDraft((prev) => ({ ...prev, role: event.target.value }))}
                required
              >
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {translateStatus(role, t)}
                  </option>
                ))}
              </select>
            </label>

            <div className="form-actions">
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? `${t('Saving')}...` : t('Create user')}
              </button>
            </div>
          </form>
        </aside>
      </div>

      {editingUser && editDraft && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>{t('Edit user')}</h3>
            <form className="employee-form" onSubmit={handleEdit}>
              <label>
                {t('Email')}
                <input
                  type="email"
                  value={editDraft.email}
                  onChange={(event) => setEditDraft((prev) => (prev ? { ...prev, email: event.target.value } : prev))}
                  required
                />
              </label>
              <label>
                {t('New password')}
                <input
                  type="password"
                  value={editDraft.password}
                  onChange={(event) => setEditDraft((prev) => (prev ? { ...prev, password: event.target.value } : prev))}
                  placeholder={t('Leave blank to keep current password')}
                />
              </label>
              <label>
                {t('Role')}
                <select
                  value={editDraft.role}
                  onChange={(event) => setEditDraft((prev) => (prev ? { ...prev, role: event.target.value } : prev))}
                  required
                >
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {translateStatus(role, t)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? `${t('Saving')}...` : t('Update user')}
                </button>
                <button type="button" className="secondary-button" onClick={closeEditModal} disabled={saving}>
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

export default UserManagementPage;
