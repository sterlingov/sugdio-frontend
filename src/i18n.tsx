import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

type Language = 'en' | 'ru';

type I18nContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};

const languageKey = 'sugdio.language';

const ru: Record<string, string> = {
  'Sugdio HR Hub': 'Sugdio HR Hub',
  'Employee directory, shift planning, and vacation management.': 'Справочник сотрудников, планирование смен и управление отпусками.',
  Statistics: 'Статистика',
  Employees: 'Сотрудники',
  Shifts: 'Смены',
  Vacations: 'Отпуска',
  Users: 'Пользователи',
  Logout: 'Выйти',
  Language: 'Язык',
  English: 'English',
  Russian: 'Русский',
  'Welcome back': 'С возвращением',
  'Sign in to manage employees, shifts, and planning data.': 'Войдите, чтобы управлять сотрудниками, сменами и планированием.',
  Email: 'Email',
  Password: 'Пароль',
  'Invalid email or password.': 'Неверный email или пароль.',
  'Signing in...': 'Вход...',
  'Sign in': 'Войти',
  Analytics: 'Аналитика',
  'Current workforce totals, monthly workload, and vacation trends.': 'Общие показатели команды, нагрузка за месяц и динамика отпусков.',
  Refresh: 'Обновить',
  'Unable to load statistics.': 'Не удалось загрузить статистику.',
  'Total employees in directory': 'Всего сотрудников в справочнике',
  'Shifts this month': 'Смены в этом месяце',
  'Active vacations': 'Активные отпуска',
  'Approved vacations active today': 'Одобренные отпуска, активные сегодня',
  'Employee workload': 'Нагрузка сотрудников',
  'Shift count in {{month}}.': 'Количество смен за {{month}}.',
  'Loading workload...': 'Загрузка нагрузки...',
  'No employee workload data yet.': 'Данных по нагрузке пока нет.',
  'Vacations per month': 'Отпуска по месяцам',
  'Approved vacations over the last 12 months.': 'Одобренные отпуска за последние 12 месяцев.',
  'Loading vacation trend...': 'Загрузка динамики отпусков...',
  'Employee Management': 'Управление сотрудниками',
  'Manage your workforce from one Jira-inspired dashboard. Search, review active status, and add new team members.': 'Управляйте командой из единой панели: ищите, проверяйте статус и добавляйте сотрудников.',
  'Total: {{count}}': 'Всего: {{count}}',
  'Employee list': 'Список сотрудников',
  'Search and filter employees by name, status, or department.': 'Ищите и фильтруйте сотрудников по имени, статусу или отделу.',
  'Search employees...': 'Поиск сотрудников...',
  'All status': 'Все статусы',
  Active: 'Активен',
  Inactive: 'Неактивен',
  'All departments': 'Все отделы',
  'Loading employees...': 'Загрузка сотрудников...',
  'No employees match your search.': 'Нет сотрудников по вашему запросу.',
  Name: 'Имя',
  Department: 'Отдел',
  Position: 'Должность',
  Status: 'Статус',
  Actions: 'Действия',
  Unassigned: 'Не назначен',
  Unknown: 'Не указано',
  Edit: 'Изменить',
  Delete: 'Удалить',
  'Add new employee': 'Добавить сотрудника',
  'Quickly add your next team member and keep the roster up to date.': 'Быстро добавьте сотрудника и поддерживайте список в актуальном состоянии.',
  'First name': 'Имя',
  'Last name': 'Фамилия',
  'Middle name': 'Отчество',
  'No department': 'Без отдела',
  'No position': 'Без должности',
  'Active employee': 'Активный сотрудник',
  'Create employee': 'Создать сотрудника',
  'Edit employee': 'Изменить сотрудника',
  'Update employee': 'Обновить сотрудника',
  Cancel: 'Отмена',
  Close: 'Закрыть',
  'Unable to load users.': 'Не удалось загрузить пользователей.',
  'Unable to create user.': 'Не удалось создать пользователя.',
  'Unable to update user.': 'Не удалось обновить пользователя.',
  'Unable to delete user.': 'Не удалось удалить пользователя.',
  'Unable to load employees.': 'Не удалось загрузить сотрудников.',
  'Unable to delete the employee.': 'Не удалось удалить сотрудника.',
  'Unable to create employee. Please verify the employee details.': 'Не удалось создать сотрудника. Проверьте данные.',
  'Original employee not available.': 'Исходные данные сотрудника недоступны.',
  'Unable to update employee. Please verify the data.': 'Не удалось обновить сотрудника. Проверьте данные.',
  'Delete this employee?': 'Удалить этого сотрудника?',
  'Shift planning': 'Планирование смен',
  'Shift calendar': 'Календарь смен',
  'View, edit, and delete scheduled shifts for your team.': 'Просматривайте, изменяйте и удаляйте смены команды.',
  'Shift types': 'Типы смен',
  Add: 'Добавить',
  'No shift types yet.': 'Типов смен пока нет.',
  'Add shift': 'Добавить смену',
  'Shift list': 'Список смен',
  'Showing {{shown}} of {{total}} scheduled shifts.': 'Показано {{shown}} из {{total}} запланированных смен.',
  Employee: 'Сотрудник',
  'All employees': 'Все сотрудники',
  'Loading shifts...': 'Загрузка смен...',
  'No shifts scheduled.': 'Смены не запланированы.',
  'No shifts match this employee filter.': 'Нет смен для выбранного сотрудника.',
  Date: 'Дата',
  'Shift type': 'Тип смены',
  'Create shift': 'Создать смену',
  'Edit shift': 'Изменить смену',
  'Create shift type': 'Создать тип смены',
  'Edit shift type': 'Изменить тип смены',
  'Morning shift': 'Утренняя смена',
  'Save changes': 'Сохранить изменения',
  'Select employee': 'Выберите сотрудника',
  'Select shift type': 'Выберите тип смены',
  Planned: 'Запланировано',
  Completed: 'Завершено',
  Cancelled: 'Отменено',
  Saving: 'Сохранение',
  'Unable to load shifts.': 'Не удалось загрузить смены.',
  'Unable to update shift.': 'Не удалось обновить смену.',
  'Unable to create shift.': 'Не удалось создать смену.',
  'Unable to delete shift.': 'Не удалось удалить смену.',
  'Unable to update shift type.': 'Не удалось обновить тип смены.',
  'Unable to create shift type.': 'Не удалось создать тип смены.',
  'Unable to delete shift type.': 'Не удалось удалить тип смены.',
  'Delete this shift?': 'Удалить эту смену?',
  'Vacation planning': 'Планирование отпусков',
  'Vacation calendar': 'Календарь отпусков',
  'Track confirmed time off and review pending vacation requests.': 'Отслеживайте одобренные отпуска и заявки на рассмотрении.',
  'Add vacation': 'Добавить отпуск',
  'Vacation list': 'Список отпусков',
  '{{count}} approved on calendar, {{pending}} pending review.': '{{count}} одобренных в календаре, {{pending}} на рассмотрении.',
  'Pending': 'На рассмотрении',
  'Approved': 'Одобрен',
  'Rejected': 'Отклонен',
  'Confirm or reject vacation requests before they appear on the calendar.': 'Подтвердите или отклоните заявки до появления в календаре.',
  'Loading vacations...': 'Загрузка отпусков...',
  'No vacations match these filters.': 'Нет отпусков по выбранным фильтрам.',
  Dates: 'Даты',
  Comment: 'Комментарий',
  Confirm: 'Подтвердить',
  Reject: 'Отклонить',
  'Create vacation': 'Создать отпуск',
  'Edit vacation': 'Изменить отпуск',
  'Unable to load vacations.': 'Не удалось загрузить отпуска.',
  'Unable to update vacation.': 'Не удалось обновить отпуск.',
  'Unable to create vacation.': 'Не удалось создать отпуск.',
  'Unable to delete vacation.': 'Не удалось удалить отпуск.',
  'Unable to confirm vacation.': 'Не удалось подтвердить отпуск.',
  'Unable to reject vacation.': 'Не удалось отклонить отпуск.',
  'Delete this vacation?': 'Удалить этот отпуск?',
  'Start date': 'Дата начала',
  'End date': 'Дата окончания',
  'Optional note': 'Необязательная заметка',
  'User Management': 'Управление пользователями',
  'System users': 'Системные пользователи',
  'Create accounts, review roles, and keep access tidy.': 'Создавайте учетные записи, проверяйте роли и поддерживайте порядок доступа.',
  'User list': 'Список пользователей',
  'Search users by email and filter by role.': 'Ищите пользователей по email и фильтруйте по роли.',
  'Search users...': 'Поиск пользователей...',
  'All roles': 'Все роли',
  Role: 'Роль',
  'Loading users...': 'Загрузка пользователей...',
  'No users match your filters.': 'Нет пользователей по выбранным фильтрам.',
  'Create user': 'Создать пользователя',
  'Add a user account with an initial password and role.': 'Добавьте учетную запись с начальным паролем и ролью.',
  'Edit user': 'Изменить пользователя',
  'New password': 'Новый пароль',
  'Leave blank to keep current password': 'Оставьте пустым, чтобы сохранить текущий пароль',
  'Update user': 'Обновить пользователя',
};

const I18nContext = createContext<I18nContextValue | null>(null);

function interpolate(text: string, values?: Record<string, string | number>) {
  if (!values) return text;
  return Object.entries(values).reduce(
    (result, [key, value]) => result.split(`{{${key}}}`).join(String(value)),
    text
  );
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const stored = localStorage.getItem(languageKey);
    return stored === 'ru' || stored === 'en' ? stored : 'ru';
  });

  const value = useMemo<I18nContextValue>(() => {
    const setLanguage = (nextLanguage: Language) => {
      localStorage.setItem(languageKey, nextLanguage);
      setLanguageState(nextLanguage);
    };

    const t = (key: string, values?: Record<string, string | number>) => {
      const translated = language === 'ru' ? ru[key] ?? key : key;
      return interpolate(translated, values);
    };

    return { language, setLanguage, t };
  }, [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return context;
}

export function translateStatus(status: string, t: I18nContextValue['t']) {
  const statusMap: Record<string, string> = {
    active: t('Active'),
    inactive: t('Inactive'),
    planned: t('Planned'),
    completed: t('Completed'),
    cancelled: t('Cancelled'),
    pending: t('Pending'),
    approved: t('Approved'),
    rejected: t('Rejected'),
    admin: 'admin',
    manager: 'manager',
    employee: 'employee',
  };

  return statusMap[status] ?? status;
}
