import { DASHBOARD_PERIODS, DEFAULT_PERIOD, PERIOD_INFO, type DashboardPeriod } from "@/lib/dashboard";

// Okres trzymamy w adresie (/dashboard?okres=30-dni), żeby przetrwał odświeżenie i dało się go wysłać linkiem.

export function periodFromParam(param: string | string[] | undefined): DashboardPeriod {
  return DASHBOARD_PERIODS.find((period) => PERIOD_INFO[period].param === param) ?? DEFAULT_PERIOD;
}

/** Adres dashboardu z danym okresem. Domyślny okres nie trafia do adresu. */
export function periodHref(period: DashboardPeriod) {
  return period === DEFAULT_PERIOD ? "/dashboard" : `/dashboard?okres=${PERIOD_INFO[period].param}`;
}
