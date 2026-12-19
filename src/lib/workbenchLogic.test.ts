import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalyticsCsv,
  buildDefaultPlatformPackages,
  calculateDashboardMetrics,
  calculateStoryboardDuration,
  evaluatePrePublishReadiness,
  filterAndSortPosts,
  formatCompactNumber,
  formatDuration,
  matchAutoReplyRule,
  runLocalComplianceScan,
  validateSchedulePost,
} from './workbenchLogic';
import type {
  AutoReplyRule,
  PlatformAccount,
  PublishPost,
  RevenueEntry,
  TrafficPoint,
  VideoScene,
} from '../types/workbench';

test('calculateDashboardMetrics aggregates only connected accounts and last 7d views', () => {
  const accounts: PlatformAccount[] = [
    {
      id: '1',
      platform: 'xiaohongshu',
      handle: '@a',
      followers: 50000,
      monthlyGrowth: 3200,
      engagementRate: 6.4,
      avgViews: 12000,
      connected: true,
      autoSync: true,
      autoReplyEnabled: true,
      lastSyncedAt: '2026-12-18 09:00',
    },
    {
      id: '2',
      platform: 'douyin',
      handle: '@b',
      followers: 30000,
      monthlyGrowth: 1800,
      engagementRate: 4.2,
      avgViews: 9000,
      connected: true,
      autoSync: true,
      autoReplyEnabled: false,
      lastSyncedAt: '2026-12-18 09:00',
    },
    {
      id: '3',
      platform: 'zhihu',
      handle: '@c',
      followers: 99999,
      monthlyGrowth: 500,
      engagementRate: 1.0,
      avgViews: 2000,
      connected: false,
      autoSync: false,
      autoReplyEnabled: false,
      lastSyncedAt: '未同步',
    },
  ];

  const traffic: TrafficPoint[] = Array.from({ length: 10 }, (_, idx) => ({
    date: `12-${String(idx + 1).padStart(2, '0')}`,
    views: idx >= 3 ? 10000 : 5000,
    followersDelta: 100,
    revenue: 500,
  }));

  const revenue: RevenueEntry[] = [
    { id: 'r1', source: '商单合作', title: 'A', platform: 'xiaohongshu', amount: 8000, date: '2026-12-10', status: '已结算' },
    { id: 'r2', source: '平台流量分成', title: 'B', platform: 'bilibili', amount: 2500, date: '2026-12-15', status: '待结算' },
  ];

  const posts: PublishPost[] = [
    { id: 'p1', title: '定时内容', summary: '', platforms: ['douyin'], status: 'scheduled', scheduledAt: '2026-12-20 18:00', autoPublish: true, views: 0, likes: 0, comments: 0, revenue: 0 },
    { id: 'p2', title: '已发内容', summary: '', platforms: ['xiaohongshu'], status: 'published', scheduledAt: '2026-12-15 18:00', autoPublish: true, views: 12000, likes: 800, comments: 50, revenue: 1200 },
  ];

  const metrics = calculateDashboardMetrics(accounts, traffic, revenue, posts);
  assert.equal(metrics.totalFollowers, 80000);
  assert.equal(metrics.monthlyFollowerGrowth, 5000);
  assert.equal(metrics.views7d, 70000);
  assert.equal(metrics.monthlyRevenue, 10500);
  assert.equal(metrics.settledRevenue, 8000);
  assert.equal(metrics.pendingScheduledCount, 1);
  assert.equal(metrics.avgEngagementRate, 5.3);
});

test('calculateStoryboardDuration and formatDuration compute MM:SS accurately', () => {
  const scenes: VideoScene[] = [
    { id: 's1', order: 1, shotType: '近景', visualNote: '', narration: '', subtitle: '', durationSec: 15 },
    { id: 's2', order: 2, shotType: '特写', visualNote: '', narration: '', subtitle: '', durationSec: 65 },
    { id: 's3', order: 3, shotType: '空镜', visualNote: '', narration: '', subtitle: '', durationSec: -5 },
  ];
  const total = calculateStoryboardDuration(scenes);
  assert.equal(total, 80);
  assert.equal(formatDuration(total), '01:20');
  assert.equal(formatCompactNumber(124500), '12.5万');
  assert.equal(formatCompactNumber(8420), '8,420');
});

test('filterAndSortPosts filters by platform, status, query and sorts by views', () => {
  const posts: PublishPost[] = [
    { id: '1', title: '极简桌面改造', summary: '效率好物', platforms: ['xiaohongshu', 'bilibili'], status: 'published', scheduledAt: '2026-12-10 12:00', autoPublish: true, views: 42000, likes: 2100, comments: 140, revenue: 3200 },
    { id: '2', title: 'AI 写作工作流', summary: '自媒体提效', platforms: ['douyin'], status: 'published', scheduledAt: '2026-12-12 18:00', autoPublish: true, views: 88000, likes: 4300, comments: 280, revenue: 5100 },
    { id: '3', title: '桌面灯光草稿', summary: '未发布', platforms: ['xiaohongshu'], status: 'draft', scheduledAt: '2026-12-19 20:00', autoPublish: false, views: 0, likes: 0, comments: 0, revenue: 0 },
  ];

  const byQuery = filterAndSortPosts(posts, { query: '桌面', status: 'published' });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, '1');

  const byViews = filterAndSortPosts(posts, { status: 'published', sortBy: 'views' });
  assert.deepEqual(
    byViews.map((p) => p.id),
    ['2', '1']
  );
});

test('matchAutoReplyRule matches enabled platform rules and ignores disabled ones', () => {
  const rules: AutoReplyRule[] = [
    { id: 'r1', name: '禁用规则', keywords: ['模板'], platform: 'all', replyTemplate: 'disabled', enabled: false, triggeredCount: 0 },
    { id: 'r2', name: '资料领取', keywords: ['模板', '清单'], platform: 'xiaohongshu', replyTemplate: '已发你整理好的效率模板链接', enabled: true, triggeredCount: 12 },
  ];

  const matched = matchAutoReplyRule('博主可以分享一下清单吗？', 'xiaohongshu', rules);
  assert.equal(matched?.id, 'r2');

  const wrongPlatform = matchAutoReplyRule('想要清单', 'douyin', rules);
  assert.equal(wrongPlatform, null);
});

test('validateSchedulePost rejects invalid inputs and accepts valid scheduled post', () => {
  assert.equal(
    validateSchedulePost({ title: '', platforms: ['douyin'], status: 'scheduled', scheduledAt: '2026-12-20T18:00' }),
    '请填写内容标题'
  );
  assert.equal(
    validateSchedulePost({ title: '测试标题', platforms: [], status: 'draft', scheduledAt: '' }),
    '请至少选择一个发布平台'
  );
  assert.equal(
    validateSchedulePost({ title: '测试标题', platforms: ['xiaohongshu'], status: 'scheduled', scheduledAt: '' }),
    '定时发布必须设置发布时间'
  );
  assert.equal(
    validateSchedulePost({ title: '周日更新：自媒体年度复盘', platforms: ['xiaohongshu', 'wechat'], status: 'scheduled', scheduledAt: '2026-12-20T20:00' }),
    null
  );
});

test('buildAnalyticsCsv exports valid CSV header and escaped rows', () => {
  const csv = buildAnalyticsCsv([
    {
      id: '1',
      title: '测试"引号"标题',
      summary: '',
      platforms: ['xiaohongshu', 'douyin'],
      status: 'published',
      scheduledAt: '2026-12-16 19:00',
      autoPublish: true,
      views: 15200,
      likes: 820,
      comments: 46,
      revenue: 1600,
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('变现收益'));
  assert.ok(lines[1].includes('"测试""引号""标题"'));
});

test('evaluatePrePublishReadiness blocks auto-publish on unresolved risks or incomplete checks', () => {
  const flagged = evaluatePrePublishReadiness({
    status: 'pending',
    checkedAt: '2026-12-18 10:00',
    aiRisks: [
      {
        id: 'r1',
        level: 'high',
        platform: 'xiaohongshu',
        field: 'title',
        snippet: '全网第一',
        reason: '极限词',
        suggestion: '实测好用',
        resolved: false,
      },
    ],
    checklist: { ratioOk: true, copyrightOk: true, subtitleOk: true, privacyOk: true },
  });
  assert.equal(flagged.status, 'flagged');
  assert.equal(flagged.canAutoPublish, false);
  assert.equal(flagged.unresolvedHighCount, 1);

  const approved = evaluatePrePublishReadiness({
    status: 'flagged',
    checkedAt: '2026-12-18 10:05',
    aiRisks: [
      {
        id: 'r1',
        level: 'high',
        platform: 'xiaohongshu',
        field: 'title',
        snippet: '全网第一',
        reason: '极限词',
        suggestion: '实测好用',
        resolved: true,
      },
    ],
    checklist: { ratioOk: true, copyrightOk: true, subtitleOk: true, privacyOk: true },
  });
  assert.equal(approved.status, 'approved');
  assert.equal(approved.canAutoPublish, true);
});

test('runLocalComplianceScan flags diversion words on Xiaohongshu and superlatives globally', () => {
  const risks = runLocalComplianceScan(
    {
      xiaohongshu: {
        title: '全网第一好用的极简效率书桌改造年度终极清单分享给你看',
        description: '想要完整工具清单可以直接加微信私信领哦',
        tags: ['桌搭'],
        coverUrl: '',
        coverRatio: '3:4',
        coverHeadline: '极简书桌',
        coverSubline: '实用清单',
        pinnedComment: '欢迎留言',
      },
    },
    ['xiaohongshu']
  );

  assert.ok(risks.some((r) => r.snippet === '全网第一' && r.level === 'high'));
  assert.ok(risks.some((r) => r.snippet === '微信' && r.level === 'high'));
  assert.ok(risks.some((r) => r.field === 'title' && r.reason.includes('20 字')));
});

test('buildDefaultPlatformPackages builds Bilibili chapter timestamps and tailored aspect ratios', () => {
  const pkgs = buildDefaultPlatformPackages(
    '极简效率工作流复盘',
    '三步搭建个人自媒体流水线',
    ['bilibili', 'xiaohongshu', 'douyin'],
    '/cover.jpg',
    [
      { id: 's1', order: 1, shotType: '开场', visualNote: '桌面全景', narration: '开场白', subtitle: '开场引入', durationSec: 15 },
      { id: 's2', order: 2, shotType: '实操', visualNote: '屏幕演示', narration: '演示流程', subtitle: '三步流程', durationSec: 45 },
    ]
  );

  assert.equal(pkgs.bilibili?.coverRatio, '16:9');
  assert.equal(pkgs.xiaohongshu?.coverRatio, '3:4');
  assert.equal(pkgs.douyin?.coverRatio, '9:16');
  assert.ok(pkgs.bilibili?.description.includes('00:00 开场'));
  assert.ok(pkgs.bilibili?.description.includes('00:15 实操'));
});

