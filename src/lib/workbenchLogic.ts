import type {
  AutoReplyRule,
  PlatformAccount,
  PlatformKey,
  PlatformPublishPackage,
  PublishChecklist,
  PublishPost,
  PublishReviewState,
  PublishStatus,
  RevenueEntry,
  ReviewRiskItem,
  ReviewStatus,
  TrafficPoint,
  VideoScene,
} from '../types/workbench';

export interface DashboardMetrics {
  totalFollowers: number;
  monthlyFollowerGrowth: number;
  views7d: number;
  monthlyRevenue: number;
  settledRevenue: number;
  pendingScheduledCount: number;
  avgEngagementRate: number;
}

export function calculateDashboardMetrics(
  accounts: PlatformAccount[],
  trafficSeries: TrafficPoint[],
  revenueEntries: RevenueEntry[],
  posts: PublishPost[]
): DashboardMetrics {
  const connected = accounts.filter((a) => a.connected);
  const totalFollowers = connected.reduce((sum, a) => sum + a.followers, 0);
  const monthlyFollowerGrowth = connected.reduce((sum, a) => sum + a.monthlyGrowth, 0);

  const last7 = trafficSeries.slice(-7);
  const views7d = last7.reduce((sum, pt) => sum + pt.views, 0);

  const monthlyRevenue = revenueEntries.reduce((sum, r) => sum + r.amount, 0);
  const settledRevenue = revenueEntries
    .filter((r) => r.status === '已结算')
    .reduce((sum, r) => sum + r.amount, 0);

  const pendingScheduledCount = posts.filter((p) => p.status === 'scheduled').length;

  const avgEngagementRate =
    connected.length > 0
      ? Number(
          (
            connected.reduce((sum, a) => sum + a.engagementRate, 0) / connected.length
          ).toFixed(2)
        )
      : 0;

  return {
    totalFollowers,
    monthlyFollowerGrowth,
    views7d,
    monthlyRevenue,
    settledRevenue,
    pendingScheduledCount,
    avgEngagementRate,
  };
}

export function calculateStoryboardDuration(scenes: VideoScene[]): number {
  return scenes.reduce((sum, scene) => sum + Math.max(0, Number(scene.durationSec) || 0), 0);
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCompactNumber(value: number): string {
  if (Math.abs(value) >= 10000) {
    return `${(Math.round(value / 1000) / 10).toFixed(1)}万`;
  }
  return value.toLocaleString('zh-CN');
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export interface ContentFilterOptions {
  query?: string;
  platform?: PlatformKey | 'all';
  status?: PublishStatus | 'all';
  sortBy?: 'scheduledAt' | 'views' | 'revenue' | 'likes';
}

export function filterAndSortPosts(
  posts: PublishPost[],
  options: ContentFilterOptions
): PublishPost[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  const filtered = posts.filter((post) => {
    if (options.status && options.status !== 'all' && post.status !== options.status) {
      return false;
    }
    if (
      options.platform &&
      options.platform !== 'all' &&
      !post.platforms.includes(options.platform)
    ) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${post.title} ${post.summary}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = options.sortBy ?? 'scheduledAt';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'views') return b.views - a.views;
    if (sortBy === 'revenue') return b.revenue - a.revenue;
    if (sortBy === 'likes') return b.likes - a.likes;
    return b.scheduledAt.localeCompare(a.scheduledAt);
  });
}

export function matchAutoReplyRule(
  messageText: string,
  platform: PlatformKey,
  rules: AutoReplyRule[]
): AutoReplyRule | null {
  const normalized = messageText.trim().toLowerCase();
  if (!normalized) return null;

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (rule.platform !== 'all' && rule.platform !== platform) continue;
    const hit = rule.keywords.some((kw) => {
      const cleanKw = kw.trim().toLowerCase();
      return cleanKw.length > 0 && normalized.includes(cleanKw);
    });
    if (hit) return rule;
  }
  return null;
}

export interface SchedulePostInput {
  title: string;
  platforms: PlatformKey[];
  status: PublishStatus;
  scheduledAt: string;
}

export function validateSchedulePost(input: SchedulePostInput): string | null {
  if (!input.title.trim()) {
    return '请填写内容标题';
  }
  if (input.title.trim().length < 3) {
    return '内容标题至少需要 3 个字符';
  }
  if (!input.platforms || input.platforms.length === 0) {
    return '请至少选择一个发布平台';
  }
  if (input.status === 'scheduled' && !input.scheduledAt.trim()) {
    return '定时发布必须设置发布时间';
  }
  return null;
}

export function buildAnalyticsCsv(posts: PublishPost[]): string {
  const header = ['标题', '状态', '平台', '发布时间', '曝光/播放', '点赞数', '评论数', '变现收益(元)'];
  const statusMap: Record<PublishStatus, string> = {
    published: '已发布',
    scheduled: '定时排期',
    draft: '草稿',
  };
  const rows = posts.map((p) => [
    `"${p.title.replace(/"/g, '""')}"`,
    statusMap[p.status],
    `"${p.platforms.join('/')}"`,
    p.scheduledAt,
    String(p.views),
    String(p.likes),
    String(p.comments),
    String(p.revenue),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const DEFAULT_CHECKLIST: PublishChecklist = {
  ratioOk: false,
  copyrightOk: false,
  subtitleOk: false,
  privacyOk: false,
};

export function createEmptyReviewState(): PublishReviewState {
  return {
    status: 'pending',
    aiRisks: [],
    checklist: { ...DEFAULT_CHECKLIST },
  };
}

export function evaluatePrePublishReadiness(review: PublishReviewState): {
  status: ReviewStatus;
  unresolvedHighCount: number;
  unresolvedTotalCount: number;
  checklistDoneCount: number;
  checklistTotalCount: number;
  canAutoPublish: boolean;
} {
  const unresolved = review.aiRisks.filter((r) => !r.resolved);
  const unresolvedHighCount = unresolved.filter((r) => r.level === 'high').length;
  const unresolvedTotalCount = unresolved.length;

  const checks = [
    review.checklist.ratioOk,
    review.checklist.copyrightOk,
    review.checklist.subtitleOk,
    review.checklist.privacyOk,
  ];
  const checklistDoneCount = checks.filter(Boolean).length;
  const checklistTotalCount = checks.length;
  const allChecked = checklistDoneCount === checklistTotalCount;

  let status: ReviewStatus = 'pending';
  if (unresolvedHighCount > 0) {
    status = 'flagged';
  } else if (allChecked && Boolean(review.checkedAt)) {
    status = 'approved';
  } else if (unresolvedTotalCount > 0) {
    status = 'flagged';
  }

  return {
    status,
    unresolvedHighCount,
    unresolvedTotalCount,
    checklistDoneCount,
    checklistTotalCount,
    canAutoPublish: status === 'approved',
  };
}

interface CompliancePatternRule {
  regex: RegExp;
  level: 'high' | 'medium';
  platforms: PlatformKey[] | 'all';
  reason: string;
  suggestion: string;
}

const LOCAL_COMPLIANCE_RULES: CompliancePatternRule[] = [
  {
    regex: /微信|VX|vx|加群|私信领|威信/g,
    level: 'high',
    platforms: ['xiaohongshu', 'douyin'],
    reason: '小红书与抖音对站外引流词高度敏感，易触发限流或折叠评论',
    suggestion: '评论区留言关键词或查看主页置顶合集',
  },
  {
    regex: /全网第一|绝对有效|国家级|100%有效|根治|最强/g,
    level: 'high',
    platforms: 'all',
    reason: '涉嫌广告法极限用语，易触发机审拦截或下架复审',
    suggestion: '高实用性 / 个人实测表现优秀',
  },
  {
    regex: /躺赚|稳赚不赔|一夜暴富/g,
    level: 'medium',
    platforms: 'all',
    reason: '夸大收益承诺表述容易触发内容风控降权',
    suggestion: '建立更稳定的长期收益结构',
  },
];

export function runLocalComplianceScan(
  packages: Partial<Record<PlatformKey, PlatformPublishPackage>>,
  platforms: PlatformKey[]
): ReviewRiskItem[] {
  const risks: ReviewRiskItem[] = [];
  let seq = 1;

  for (const platform of platforms) {
    const pkg = packages[platform];
    if (!pkg) continue;

    const fields: Array<{ key: ReviewRiskItem['field']; text: string }> = [
      { key: 'title', text: pkg.title },
      { key: 'description', text: pkg.description },
      { key: 'cover', text: `${pkg.coverHeadline} ${pkg.coverSubline}` },
      { key: 'pinnedComment', text: pkg.pinnedComment },
    ];

    for (const f of fields) {
      if (!f.text) continue;
      for (const rule of LOCAL_COMPLIANCE_RULES) {
        if (rule.platforms !== 'all' && !rule.platforms.includes(platform)) continue;
        const matches = f.text.match(rule.regex);
        if (!matches) continue;
        const unique = Array.from(new Set(matches));
        for (const hit of unique) {
          risks.push({
            id: `local-risk-${seq++}`,
            level: rule.level,
            platform,
            field: f.key,
            snippet: hit,
            reason: rule.reason,
            suggestion: rule.suggestion,
            resolved: false,
          });
        }
      }
    }

    if (platform === 'xiaohongshu' && pkg.title.trim().length > 20) {
      risks.push({
        id: `local-risk-${seq++}`,
        level: 'medium',
        platform,
        field: 'title',
        snippet: pkg.title,
        reason: `小红书标题当前 ${pkg.title.trim().length} 字，超出 20 字上限会被平台截断`,
        suggestion: pkg.title.trim().slice(0, 19),
        resolved: false,
      });
    }
  }

  return risks;
}

export function buildDefaultPlatformPackages(
  title: string,
  summary: string,
  platforms: PlatformKey[],
  coverUrl: string,
  scenes?: VideoScene[]
): Partial<Record<PlatformKey, PlatformPublishPackage>> {
  const result: Partial<Record<PlatformKey, PlatformPublishPackage>> = {};
  const cleanTitle = title.trim() || '未命名内容';

  // Compute Bilibili chapter timestamps when scenes exist
  let chapterBlock = '';
  if (scenes && scenes.length > 0) {
    let cursor = 0;
    const lines = scenes.map((sc) => {
      const stamp = formatDuration(cursor);
      cursor += Math.max(0, sc.durationSec);
      return `${stamp} ${sc.shotType} · ${sc.subtitle || sc.visualNote.slice(0, 16)}`;
    });
    chapterBlock = `\n\n章节时间轴：\n${lines.join('\n')}`;
  }

  for (const p of platforms) {
    const ratio: PlatformPublishPackage['coverRatio'] =
      p === 'bilibili' || p === 'wechat' ? '16:9' : p === 'xiaohongshu' ? '3:4' : '9:16';

    result[p] = {
      title: p === 'xiaohongshu' ? cleanTitle.slice(0, 20) : cleanTitle,
      description:
        p === 'bilibili'
          ? `${summary || cleanTitle}${chapterBlock}`
          : summary || `${cleanTitle}\n欢迎在评论区交流你的实操经验。`,
      tags:
        p === 'xiaohongshu'
          ? ['效率工作流', '个人成长', '自媒体干货', '极简生活']
          : p === 'douyin'
          ? ['自媒体创作', '效率工具', '一人公司']
          : ['创作复盘', '数字效率', '工作台'],
      coverUrl,
      coverRatio: ratio,
      coverHeadline: cleanTitle.slice(0, 12),
      coverSubline: (summary || '全流程实操拆解').slice(0, 16),
      pinnedComment: '本期提到的清单与工具结构已整理好，大家最关心哪一步可以在评论区告诉我～',
    };
  }

  return result;
}

