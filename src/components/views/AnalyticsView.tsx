import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import type {
  PlatformAccount,
  PlatformKey,
  PublishPost,
  RevenueEntry,
} from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import {
  buildAnalyticsCsv,
  filterAndSortPosts,
  formatCompactNumber,
  formatCurrency,
} from '../../lib/workbenchLogic';
import { Button, Card, SegmentedTabs } from '../ui/primitives';

interface AnalyticsViewProps {
  accounts: PlatformAccount[];
  posts: PublishPost[];
  revenueEntries: RevenueEntry[];
}

export function AnalyticsView({
  accounts,
  posts,
  revenueEntries,
}: AnalyticsViewProps) {
  const [sortBy, setSortBy] = useState<'views' | 'revenue' | 'likes'>('views');
  const [platformFilter, setPlatformFilter] = useState<PlatformKey | 'all'>('all');

  const platformLabel = (key: PlatformKey) =>
    PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  const platformComparison = useMemo(
    () =>
      accounts
        .filter((a) => a.connected)
        .map((a) => ({
          name: platformLabel(a.platform),
          followers: a.followers,
          avgViews: a.avgViews,
          monthlyGrowth: a.monthlyGrowth,
        })),
    [accounts]
  );

  const revenueBySource = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of revenueEntries) {
      map.set(r.source, (map.get(r.source) ?? 0) + r.amount);
    }
    const total = revenueEntries.reduce((s, r) => s + r.amount, 0) || 1;
    return Array.from(map.entries())
      .map(([source, amount]) => ({
        source,
        amount,
        share: Math.round((amount / total) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [revenueEntries]);

  const rankedPosts = useMemo(
    () =>
      filterAndSortPosts(posts, {
        status: 'published',
        platform: platformFilter,
        sortBy,
      }),
    [posts, platformFilter, sortBy]
  );

  const totalRevenue = revenueEntries.reduce((s, r) => s + r.amount, 0);

  function handleExportCsv() {
    const csv = buildAnalyticsCsv(rankedPosts);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'creatorflow-analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('已导出作品数据 CSV 报表');
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            全网数据与变现分析
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            跨平台粉丝增长效率对比、变现渠道拆解与单篇内容 ROI 排行
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCsv}>
          <Download className="h-4 w-4" />
          导出数据 CSV
        </Button>
      </div>

      {/* Charts & Revenue Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h3 className="text-sm font-semibold text-foreground">各平台篇均曝光与月增粉丝</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            直观对比主阵地内容穿透力，辅助优化分发重心
          </p>
          <div className="mt-5 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformComparison} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                  tickFormatter={(val: number) => formatCompactNumber(val)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: 'hsl(var(--foreground))',
                  }}
                  formatter={(value, name) => [
                    Number(value ?? 0).toLocaleString('zh-CN'),
                    name === 'avgViews' ? '篇均曝光' : '近30天涨粉',
                  ]}
                />
                <Bar dataKey="avgViews" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={38} />
                <Bar dataKey="monthlyGrowth" fill="#64748B" radius={[5, 5, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-foreground">本月变现渠道拆解</h3>
              <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {formatCurrency(totalRevenue)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              商单、订阅、分成与橱窗四维度实时结算追踪
            </p>

            <div className="mt-5 space-y-3.5">
              {revenueBySource.map((item) => (
                <div key={item.source}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{item.source}</span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        {formatCurrency(item.amount)}
                      </strong>{' '}
                      · {item.share}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${item.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <p className="text-xs font-medium text-muted-foreground mb-2">最近入账明细</p>
            <ul className="divide-y divide-border text-xs">
              {revenueEntries.slice(0, 3).map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-medium text-foreground">{r.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.source} · {platformLabel(r.platform)} · {r.date}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold tabular-nums text-foreground">
                      {formatCurrency(r.amount)}
                    </p>
                    <p
                      className={
                        r.status === '已结算'
                          ? 'text-[11px] text-emerald-600 dark:text-emerald-400'
                          : 'text-[11px] text-amber-600 dark:text-amber-400'
                      }
                    >
                      {r.status}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      {/* High-density Content Leaderboard Table */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <h3 className="text-sm font-semibold text-foreground">已发布内容表现排行</h3>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              ariaLabel="按平台筛选数据"
              value={platformFilter}
              onChange={setPlatformFilter}
              items={[
                { value: 'all', label: '全平台' },
                { value: 'xiaohongshu', label: '小红书' },
                { value: 'douyin', label: '抖音' },
                { value: 'bilibili', label: 'B站' },
                { value: 'wechat', label: '公众号' },
              ]}
            />
            <SegmentedTabs
              ariaLabel="排序指标"
              value={sortBy}
              onChange={setSortBy}
              items={[
                { value: 'views', label: '按曝光' },
                { value: 'likes', label: '按点赞' },
                { value: 'revenue', label: '按变现' },
              ]}
            />
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2.5 pr-4 font-medium">内容标题</th>
                <th className="py-2.5 pr-4 font-medium">分发平台</th>
                <th className="py-2.5 pr-4 font-medium">发布时间</th>
                <th className="py-2.5 pr-4 text-right font-medium">全网曝光</th>
                <th className="py-2.5 pr-4 text-right font-medium">点赞数</th>
                <th className="py-2.5 pr-4 text-right font-medium">评论数</th>
                <th className="py-2.5 text-right font-medium">直接变现</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rankedPosts.map((post) => (
                <tr key={post.id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground max-w-[300px] truncate">
                    {post.title}
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground whitespace-nowrap">
                    {post.platforms.map(platformLabel).join(' / ')}
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                    {post.scheduledAt}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium text-foreground">
                    {post.views.toLocaleString('zh-CN')}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-foreground">
                    {post.likes.toLocaleString('zh-CN')}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-muted-foreground">
                    {post.comments.toLocaleString('zh-CN')}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(post.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
