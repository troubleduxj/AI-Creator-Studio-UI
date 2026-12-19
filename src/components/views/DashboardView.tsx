import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Flame,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { NavSection, WorkbenchState } from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import {
  calculateDashboardMetrics,
  formatCompactNumber,
  formatCurrency,
} from '../../lib/workbenchLogic';
import { Button, Card, SegmentedTabs } from '../ui/primitives';

interface DashboardViewProps {
  state: WorkbenchState;
  onNavigate: (section: NavSection) => void;
  onToggleSchedule: (id: string) => void;
  onAdoptTrend: (trendTitle: string, platform: WorkbenchState['hotTrends'][number]['platform']) => void;
}

export function DashboardView({
  state,
  onNavigate,
  onToggleSchedule,
  onAdoptTrend,
}: DashboardViewProps) {
  const [chartMetric, setChartMetric] = useState<'views' | 'revenue'>('views');
  const [rangeDays, setRangeDays] = useState<'7d' | '14d'>('14d');

  const metrics = useMemo(
    () =>
      calculateDashboardMetrics(
        state.accounts,
        state.trafficSeries,
        state.revenueEntries,
        state.posts
      ),
    [state.accounts, state.trafficSeries, state.revenueEntries, state.posts]
  );

  const chartData = useMemo(() => {
    return rangeDays === '7d' ? state.trafficSeries.slice(-7) : state.trafficSeries;
  }, [state.trafficSeries, rangeDays]);

  const unreadMessages = useMemo(
    () => state.messages.filter((m) => m.status === 'unread'),
    [state.messages]
  );

  const upcomingSchedules = useMemo(
    () => state.schedules.slice(0, 4),
    [state.schedules]
  );

  const scheduledPosts = useMemo(
    () => state.posts.filter((p) => p.status === 'scheduled').slice(0, 3),
    [state.posts]
  );

  const platformLabel = (key: string) =>
    PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  return (
    <div className="space-y-6 animate-view-enter">
      {/* KPI Strip: 4-column single-elevation row */}
      <section aria-label="核心运营指标" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>全网总粉丝</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              +{formatCompactNumber(metrics.monthlyFollowerGrowth)} / 30天
            </span>
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatCompactNumber(metrics.totalFollowers)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            已连接 {state.accounts.filter((a) => a.connected).length} 个平台 · 均互动率{' '}
            <span className="font-mono tabular-nums">{metrics.avgEngagementRate}%</span>
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>近 7 日全网流量</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              +18.4% 环比
            </span>
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatCompactNumber(metrics.views7d)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            含图文阅读与视频播放 · 实时聚合
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>本月累计变现</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              已结算 {formatCurrency(metrics.settledRevenue)}
            </span>
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatCurrency(metrics.monthlyRevenue)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            商单 · 流量分成 · 专栏 · 橱窗
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>自动化待办队列</span>
            <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {unreadMessages.length} 条待回复
            </span>
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {metrics.pendingScheduledCount} 篇待发
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            自动定时发布已开启 · {state.autoReplyRules.filter((r) => r.enabled).length} 条回复规则运行中
          </p>
        </Card>
      </section>

      {/* Main Focal Anchor: Real-Time Traffic & Monetization Trend + Today's Action Stack */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                全网流量与变现监控
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                汇总小红书、抖音、B站、公众号每日曝光趋势与变现进账
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                ariaLabel="切换监控指标"
                value={chartMetric}
                onChange={setChartMetric}
                items={[
                  { value: 'views', label: '曝光流量' },
                  { value: 'revenue', label: '变现收益' },
                ]}
              />
              <SegmentedTabs
                ariaLabel="切换时间区间"
                value={rangeDays}
                onChange={setRangeDays}
                items={[
                  { value: '7d', label: '近7天' },
                  { value: '14d', label: '近14天' },
                ]}
              />
            </div>
          </div>

          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="creatorMetricFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                  tickFormatter={(val: number) =>
                    chartMetric === 'revenue' ? `¥${val}` : formatCompactNumber(val)
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: 'hsl(var(--foreground))',
                  }}
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [
                      chartMetric === 'revenue'
                        ? formatCurrency(num)
                        : `${num.toLocaleString('zh-CN')} 次曝光`,
                      chartMetric === 'revenue' ? '当日变现' : '全网曝光',
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#0D9488"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#creatorMetricFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-4">
              {state.accounts
                .filter((a) => a.connected)
                .map((acc) => (
                  <span key={acc.id} className="inline-flex items-center gap-1.5">
                    <span className="font-medium text-foreground">{platformLabel(acc.platform)}</span>
                    <span className="font-mono tabular-nums">{formatCompactNumber(acc.followers)}</span>
                  </span>
                ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline cursor-pointer"
            >
              查看深度报表
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>

        {/* Right column: Quick AI Launch & Today's Schedule */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">AI 创作快捷入口</h2>
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              输入一个选题灵感，AI 帮你优化高点击标题，并一键适配小红书、抖音、B站与公众号四套脚本。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onNavigate('topics')}>
                一键多平台脚本
              </Button>
              <Button size="sm" variant="outline" onClick={() => onNavigate('voiceover')}>
                AI 语音配音
              </Button>
            </div>
          </Card>

          <Card className="flex-1 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">近期创作日程</h2>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                全部日程
              </button>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {upcomingSchedules.map((item) => (
                <li key={item.id} className="flex items-start gap-2.5 py-2.5 first:pt-1 last:pb-0">
                  <button
                    type="button"
                    aria-label={item.completed ? `取消完成「${item.title}」` : `标记完成「${item.title}」`}
                    onClick={() => onToggleSchedule(item.id)}
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                      item.completed
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-background hover:border-primary'
                    }`}
                  >
                    {item.completed && <Check className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm ${
                        item.completed ? 'line-through text-muted-foreground' : 'text-foreground'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono tabular-nums">
                        {item.date.slice(5)} {item.time}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.category}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Bottom 3-column summary: Hot Trends, Scheduled Queue, Fan Messages */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
              全网实时热点追踪
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('topics')}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              进入选题库
            </button>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {state.hotTrends.slice(0, 3).map((trend) => (
              <li key={trend.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium leading-snug text-foreground">
                    {trend.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAdoptTrend(trend.title, trend.platform)}
                    className="shrink-0 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    加入选题
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  <span>{platformLabel(trend.platform)}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{trend.heatScore}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {trend.velocity}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              即将定时发布
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('publish')}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              管理排期
            </button>
          </div>
          {scheduledPosts.length === 0 ? (
            <div className="mt-6 text-center text-xs text-muted-foreground">
              暂无定时发布任务，点击管理排期添加。
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {scheduledPosts.map((post) => (
                <li key={post.id} className="py-3 first:pt-1 last:pb-0">
                  <p className="truncate text-sm font-medium text-foreground">{post.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">{post.scheduledAt}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{post.platforms.map(platformLabel).join(' / ')}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {post.autoPublish ? '自动发布' : '人工确认'}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              待处理粉丝互动
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('publish')}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              去回复 ({unreadMessages.length})
            </button>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {state.messages.slice(0, 3).map((msg) => (
              <li key={msg.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{msg.author}</span>
                  <span>
                    {platformLabel(msg.platform)} · {msg.receivedAt}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {msg.message}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              自动回复累计响应{' '}
              <strong className="font-mono tabular-nums text-foreground">
                {state.autoReplyRules.reduce((s, r) => s + r.triggeredCount, 0)}
              </strong>{' '}
              次
            </span>
          </div>
        </Card>
      </section>
    </div>
  );
}
