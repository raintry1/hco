import { createAdminClient } from '@/lib/supabase/server';

/**
 * Server-only reader for the aggregated first-party analytics.
 *
 * Calls the `analytics_overview` SQL function (service-role only) so the whole
 * dashboard is a single round trip. Returns null when analytics is
 * unavailable (missing service-role key, function not migrated yet, DB error)
 * so the dashboard can render an honest empty state instead of failing.
 */

export interface AnalyticsTopPage {
  path: string;
  views: number;
}

export interface AnalyticsDailyPoint {
  date: string;
  views: number;
}

export interface AnalyticsOverview {
  totalUsers: number;
  visitorsToday: number;
  visitors7d: number;
  visitors30d: number;
  pageViews30d: number;
  avgSessionSeconds: number;
  totalTimeSeconds: number;
  topPages: AnalyticsTopPage[];
  daily: AnalyticsDailyPoint[];
}

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? (value as unknown[]).filter(
        (v): v is Record<string, unknown> => typeof v === 'object' && v !== null
      )
    : [];
}

/** Human-readable duration, e.g. 3725 -> "1h 2m", 95 -> "1m 35s", 8 -> "8s". */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export async function getAnalyticsOverview(
  days = 30
): Promise<AnalyticsOverview | null> {
  try {
    const admin = createAdminClient();
    const result = (await admin.rpc('analytics_overview', { days })) as {
      data: unknown;
      error: { message?: string } | null;
    };
    if (result.error || !result.data) return null;

    const raw = result.data as Record<string, unknown>;

    return {
      totalUsers: num(raw.total_users),
      visitorsToday: num(raw.visitors_today),
      visitors7d: num(raw.visitors_7d),
      visitors30d: num(raw.visitors_30d),
      pageViews30d: num(raw.page_views_30d),
      avgSessionSeconds: num(raw.avg_session_seconds),
      totalTimeSeconds: num(raw.total_time_seconds),
      topPages: asRecordArray(raw.top_pages).map((p) => ({
        path: typeof p.path === 'string' ? p.path : '',
        views: num(p.views),
      })),
      daily: asRecordArray(raw.daily).map((d) => ({
        date: typeof d.date === 'string' ? d.date : '',
        views: num(d.views),
      })),
    };
  } catch {
    return null;
  }
}
