import { Icon, type IconName } from "./icons";

function Sparkline({ values }: { values: number[] }) {
  const minimum = Math.min(...values);
  const range = Math.max(...values) - minimum || 1;
  const points = values.map((value, index) => `${2 + index * 96 / (values.length - 1)},${32 - (value - minimum) * 28 / range}`).join(" ");
  return <svg className="sparkline" aria-hidden="true" viewBox="0 0 100 36">
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

export function DashboardKpi({ label, value, detail, icon, trend, values = [], forecast }: {
  label: string; value: string; detail?: string; icon: IconName;
  trend?: string; values?: number[]; forecast?: boolean;
}) {
  return <div className="panel kpi-card" data-forecast={forecast || undefined}>
    <div className="kpi-label"><span className="metric-icon"><Icon name={icon} size={17}/></span><dt>{label}</dt></div>
    <dd className="kpi-value">{value}</dd>
    <dd className="kpi-detail">{detail}{trend && <span className="trend-pill">{trend}</span>}</dd>
    {values.length > 1 && <Sparkline values={values}/>}
  </div>;
}
