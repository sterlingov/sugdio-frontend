import { MouseEvent, useEffect, useMemo, useState } from 'react';
import { client } from './api/client/client.gen';
import EmployeeManagementPage from './EmployeeManagementPage';
import { useI18n } from './i18n';
import LoginPage from './LoginPage';
import ShiftManagementPage from './ShiftManagementPage';
import StatisticsPage from './StatisticsPage';
import UserManagementPage from './UserManagementPage';
import VacationManagementPage from './VacationManagementPage';

type AppRoute = 'employees' | 'shifts' | 'users' | 'vacations' | 'statistics';

const authTokenKey = 'sugdio.authToken';

const routes: Record<AppRoute, string> = {
  employees: '/employees',
  shifts: '/shifts',
  users: '/users',
  vacations: '/vacations',
  statistics: '/statistics',
};

const getRouteFromPath = (path: string): AppRoute => {
  if (path === routes.statistics) return 'statistics';
  if (path === routes.shifts) return 'shifts';
  if (path === routes.users) return 'users';
  if (path === routes.vacations) return 'vacations';
  return 'employees';
};

function App() {
  const { language, setLanguage, t } = useI18n();
  const [path, setPath] = useState(() => window.location.pathname);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(authTokenKey));

  const page = useMemo(() => getRouteFromPath(path), [path]);

  useEffect(() => {
    if (authToken) {
      client.setConfig({ auth: authToken });
    }
  }, [authToken]);

  useEffect(() => {
    if (!authToken) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState({}, '', '/login');
        setPath('/login');
      }
      return;
    }

    if (window.location.pathname === '/') {
      window.history.replaceState({}, '', routes.employees);
      setPath(routes.employees);
    }

    const handlePopState = () => {
      setPath(window.location.pathname);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authToken]);

  const handleLogin = (token: string) => {
    localStorage.setItem(authTokenKey, token);
    client.setConfig({ auth: token });
    setAuthToken(token);

    const nextPath = path === '/login' || path === '/' ? routes.employees : path;
    window.history.replaceState({}, '', nextPath);
    setPath(nextPath);
  };

  const handleLogout = () => {
    localStorage.removeItem(authTokenKey);
    client.setConfig({ auth: undefined });
    setAuthToken(null);
    window.history.replaceState({}, '', '/login');
    setPath('/login');
  };

  const navigate = (event: MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    event.preventDefault();
    const nextPath = routes[route];
    if (window.location.pathname === nextPath) return;

    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  };

  if (!authToken) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-row">
          <div className="brand-mark">S</div>
          <div>
            <h1>SUGDiO Hub</h1>
            <p>{t('Employee directory, shift planning, and vacation management.')}</p>
          </div>
        </div>
        <div className="app-nav">
          <a className={page === 'statistics' ? 'active' : ''} href={routes.statistics} onClick={(event) => navigate(event, 'statistics')}>
            {t('Statistics')}
          </a>
          <a className={page === 'employees' ? 'active' : ''} href={routes.employees} onClick={(event) => navigate(event, 'employees')}>
            {t('Employees')}
          </a>
          <a className={page === 'shifts' ? 'active' : ''} href={routes.shifts} onClick={(event) => navigate(event, 'shifts')}>
            {t('Shifts')}
          </a>
          <a className={page === 'vacations' ? 'active' : ''} href={routes.vacations} onClick={(event) => navigate(event, 'vacations')}>
            {t('Vacations')}
          </a>
          <a className={page === 'users' ? 'active' : ''} href={routes.users} onClick={(event) => navigate(event, 'users')}>
            {t('Users')}
          </a>
          <label className="language-control">
            <span>{t('Language')}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value as 'en' | 'ru')}>
              <option value="ru">{t('Russian')}</option>
              <option value="en">{t('English')}</option>
            </select>
          </label>
          <button type="button" onClick={handleLogout}>
            {t('Logout')}
          </button>
        </div>
      </header>
      <main className="page-content">
        {page === 'statistics' ? (
          <StatisticsPage />
        ) : page === 'employees' ? (
          <EmployeeManagementPage />
        ) : page === 'shifts' ? (
          <ShiftManagementPage />
        ) : page === 'vacations' ? (
          <VacationManagementPage />
        ) : (
          <UserManagementPage />
        )}
      </main>
    </div>
  );
}

export default App;
