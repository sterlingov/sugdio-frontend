import { useEffect, useMemo, useState } from 'react';
import addMonths from 'date-fns/addMonths';
import endOfMonth from 'date-fns/endOfMonth';
import format from 'date-fns/format';
import isWithinInterval from 'date-fns/isWithinInterval';
import parseISO from 'date-fns/parseISO';
import startOfMonth from 'date-fns/startOfMonth';
import ruLocale from 'date-fns/locale/ru';
import { getEmployees, getShifts, getVacations } from './api/client';
import type { Employee, EmployeeList, Shift, ShiftList, Vacation, VacationList } from './api/client/types.gen';
import { useI18n } from './i18n';

type WorkloadItem = {
  employeeId: number;
  name: string;
  shifts: number;
};

type VacationTrendItem = {
  month: string;
  label: string;
  count: number;
};

const chartWidth = 760;
const chartHeight = 260;
const chartPadding = 34;

function employeeName(employee: Employee) {
  const first = employee.first_name?.trim();
  const second = employee.second_name?.trim();
  if (second || first) {
    return `${second || ''}${second && first ? ' ' : ''}${first || ''}`.trim();
  }
  return `Employee #${employee.id}`;
}

function vacationOverlapsRange(vacation: Vacation, start: Date, end: Date) {
  if (!vacation.start_date) return false;
  const vacationStart = parseISO(vacation.start_date);
  const vacationEnd = vacation.end_date ? parseISO(vacation.end_date) : vacationStart;
  return vacationStart <= end && vacationEnd >= start;
}

function StatisticsPage() {
  const { language, t } = useI18n();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = useMemo(() => new Date(), []);
  const currentMonthStart = useMemo(() => startOfMonth(today), [today]);
  const currentMonthEnd = useMemo(() => endOfMonth(today), [today]);

  const loadStats = async () => {
    setLoading(true);
    setError(null);

    try {
      const [employeeResp, shiftResp, vacationResp] = await Promise.all([
        getEmployees({ query: { limit: 500 }, responseStyle: 'data' } as any),
        getShifts({ responseStyle: 'data' } as any),
        getVacations({ responseStyle: 'data' } as any),
      ]);

      const employeeData: EmployeeList = 'data' in (employeeResp as any) ? (employeeResp as any).data : employeeResp;
      const shiftData: ShiftList = 'data' in (shiftResp as any) ? (shiftResp as any).data : shiftResp;
      const vacationData: VacationList = 'data' in (vacationResp as any) ? (vacationResp as any).data : vacationResp;

      setEmployees(employeeData?.items ?? []);
      setShifts(shiftData?.items ?? []);
      setVacations(vacationData?.items ?? []);
    } catch (err) {
      setError(t('Unable to load statistics.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const currentMonthShifts = useMemo(
    () =>
      shifts.filter((shift) => {
        const date = parseISO(shift.date);
        return isWithinInterval(date, { start: currentMonthStart, end: currentMonthEnd });
      }),
    [currentMonthEnd, currentMonthStart, shifts]
  );

  const activeVacations = useMemo(
    () =>
      vacations.filter(
        (vacation) => vacation.status === 'approved' && vacationOverlapsRange(vacation, today, today)
      ),
    [today, vacations]
  );

  const workloadData = useMemo<WorkloadItem[]>(() => {
    const counts = new Map<number, number>();
    currentMonthShifts.forEach((shift) => {
      const employeeId = shift.employee?.id;
      if (employeeId === undefined) return;
      counts.set(employeeId, (counts.get(employeeId) ?? 0) + 1);
    });

    return employees
      .map((employee) => ({
        employeeId: employee.id,
        name: employeeName(employee),
        shifts: counts.get(employee.id) ?? 0,
      }))
      .sort((a, b) => b.shifts - a.shifts || a.name.localeCompare(b.name))
      .slice(0, 12);
  }, [currentMonthShifts, employees]);

  const vacationTrend = useMemo<VacationTrendItem[]>(() => {
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = startOfMonth(addMonths(currentMonthStart, index - 11));
      return {
        month: format(date, 'yyyy-MM'),
        label: format(date, 'MMM', { locale: language === 'ru' ? ruLocale : undefined }),
        start: date,
        end: endOfMonth(date),
      };
    });

    return months.map((month) => ({
      month: month.month,
      label: month.label,
      count: vacations.filter(
        (vacation) => vacation.status === 'approved' && vacationOverlapsRange(vacation, month.start, month.end)
      ).length,
    }));
  }, [currentMonthStart, language, vacations]);

  const maxWorkload = Math.max(1, ...workloadData.map((item) => item.shifts));
  const maxVacationTrend = Math.max(1, ...vacationTrend.map((item) => item.count));

  const trendPoints = vacationTrend.map((item, index) => {
    const x =
      chartPadding +
      (index * (chartWidth - chartPadding * 2)) / Math.max(1, vacationTrend.length - 1);
    const y =
      chartHeight -
      chartPadding -
      (item.count / maxVacationTrend) * (chartHeight - chartPadding * 2);
    return { ...item, x, y };
  });

  const trendPath = trendPoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

  return (
    <section className="stats-page">
      <div className="page-title-bar">
        <div>
          <p className="eyebrow">{t('Analytics')}</p>
          <h2>{t('Statistics')}</h2>
          <p className="page-description">{t('Current workforce totals, monthly workload, and vacation trends.')}</p>
        </div>
        <button className="secondary-button" type="button" onClick={loadStats} disabled={loading}>
          {t('Refresh')}
        </button>
      </div>

      {error ? <div className="empty-state empty-state--error">{error}</div> : null}

      <div className="stats-summary-grid">
        <div className="stats-card">
          <span>{t('Employees')}</span>
          <strong>{employees.length}</strong>
          <p>{t('Total employees in directory')}</p>
        </div>
        <div className="stats-card">
          <span>{t('Shifts this month')}</span>
          <strong>{currentMonthShifts.length}</strong>
          <p>{format(currentMonthStart, 'MMMM yyyy', { locale: language === 'ru' ? ruLocale : undefined })}</p>
        </div>
        <div className="stats-card">
          <span>{t('Active vacations')}</span>
          <strong>{activeVacations.length}</strong>
          <p>{t('Approved vacations active today')}</p>
        </div>
      </div>

      <div className="stats-chart-grid">
        <section className="stats-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Employee workload')}</h3>
              <p>{t('Shift count in {{month}}.', { month: format(currentMonthStart, 'MMMM yyyy', { locale: language === 'ru' ? ruLocale : undefined }) })}</p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">{t('Loading workload...')}</div>
          ) : workloadData.length === 0 ? (
            <div className="empty-state">{t('No employee workload data yet.')}</div>
          ) : (
            <div className="bar-chart" aria-label={t('Employee workload')}>
              {workloadData.map((item) => (
                <div className="bar-row" key={item.employeeId}>
                  <span>{item.name}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(item.shifts / maxWorkload) * 100}%` }} />
                  </div>
                  <strong>{item.shifts}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="stats-panel">
          <div className="panel-header">
            <div>
              <h3>{t('Vacations per month')}</h3>
              <p>{t('Approved vacations over the last 12 months.')}</p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">{t('Loading vacation trend...')}</div>
          ) : (
            <div className="line-chart">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label={t('Vacations per month')}>
                <line x1={chartPadding} y1={chartHeight - chartPadding} x2={chartWidth - chartPadding} y2={chartHeight - chartPadding} />
                <line x1={chartPadding} y1={chartPadding} x2={chartPadding} y2={chartHeight - chartPadding} />
                <path d={trendPath} />
                {trendPoints.map((point) => (
                  <g key={point.month}>
                    <circle cx={point.x} cy={point.y} r="5" />
                    <text x={point.x} y={chartHeight - 10} textAnchor="middle">
                      {point.label}
                    </text>
                    <text x={point.x} y={point.y - 12} textAnchor="middle" className="line-value">
                      {point.count}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

export default StatisticsPage;
