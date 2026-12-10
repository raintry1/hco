import Link from 'next/link';
import {
  Users,
  Eye,
  CalendarDays,
  Clock,
  FileText,
  PlusCircle,
  Activity,
  BarChart3,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getAnalyticsOverview, formatDuration } from '@/lib/analytics';
import { listPosts, type AdminPost } from '@/lib/admin-posts';
import { formatDate } from '@/lib/utils';
import { StatCard } from '@/components/admin/stat-card';
import { TrafficChart } from '@/components/admin/traffic-chart';
import { TopPages } from '@/components/admin/top-pages';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const supabase = createClient();

  const [postsResult, analytics] = await Promise.all([
    listPosts(supabase)
      .then((posts) => posts)
      .catch(() => [] as AdminPost[]),
    getAnalyticsOverview(30),
  ]);

  const posts = postsResult;
  const published = posts.filter((p) => p.status === 'published').length;
  const drafts = posts.length - published;
  const recent = posts.slice(0, 5);
  const hasTraffic = analytics ? analytics.pageViews30d > 0 : false;

  return (
    <div className="py-8 lg:py-10">
      <div className="container-narrow">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold">Dashboard</h1>
              <p className="text-muted-foreground mt-1">
                Site analytics and content, updated live.
              </p>
            </div>
            <Button asChild className="gap-2">
              <Link href="/admin/posts/new">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                New Post
              </Link>
            </Button>
          </div>

          {analytics === null && (
            <Card className="mb-6 border-amber-500/30">
              <CardContent className="p-4 text-sm text-muted-foreground">
                Analytics storage is not reachable right now, so metrics are
                hidden. Content management below still works.
              </CardContent>
            </Card>
          )}

          {analytics && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total users"
                  value={analytics.totalUsers.toLocaleString()}
                  hint="Registered accounts"
                  icon={Users}
                />
                <StatCard
                  label="Visitors today"
                  value={analytics.visitorsToday.toLocaleString()}
                  hint={`${analytics.visitors7d.toLocaleString()} in the last 7 days`}
                  icon={Activity}
                />
                <StatCard
                  label="Visitors (30 days)"
                  value={analytics.visitors30d.toLocaleString()}
                  hint={`${analytics.pageViews30d.toLocaleString()} page views`}
                  icon={Eye}
                />
                <StatCard
                  label="Avg. session"
                  value={formatDuration(analytics.avgSessionSeconds)}
                  hint={`${formatDuration(analytics.totalTimeSeconds)} total active time`}
                  icon={Clock}
                />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Page views
                    </CardTitle>
                    <CardDescription>Daily views over the last 30 days.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {hasTraffic ? (
                      <TrafficChart data={analytics.daily} />
                    ) : (
                      <p className="text-sm text-muted-foreground py-8 text-center">
                        No page views recorded yet. Data appears here as visitors
                        browse the site.
                      </p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Top pages</CardTitle>
                    <CardDescription>Most viewed paths (30 days).</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <TopPages pages={analytics.topPages} />
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Recent posts</CardTitle>
                <CardDescription>
                  {published} published · {drafts} draft{drafts === 1 ? '' : 's'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recent.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No posts yet. Create your first article to get started.
                  </p>
                ) : (
                  <ul className="divide-y divide-border" role="list">
                    {recent.map((post) => (
                      <li
                        key={post.id}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/admin/posts/${post.id}/edit`}
                            className="font-medium hover:text-primary transition-colors line-clamp-1"
                          >
                            {post.title}
                          </Link>
                          <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                            {post.status === 'published' ? (
                              <Badge variant="success">Published</Badge>
                            ) : (
                              <Badge variant="secondary">Draft</Badge>
                            )}
                            <span className="flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                              {post.publishedAt
                                ? formatDate(post.publishedAt)
                                : 'Not published'}
                            </span>
                          </div>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/posts/${post.id}/edit`}>Edit</Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Manage</CardTitle>
                <CardDescription>Content actions.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link href="/admin/posts">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    All posts ({posts.length})
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link href="/admin/posts/new">
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    Write a new post
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
