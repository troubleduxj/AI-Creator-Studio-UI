import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AutoReplyRule,
  PlatformKey,
  PlatformPublishPackage,
  PublishPost,
  PublishReviewState,
  PublishStatus,
  ReviewRiskItem,
  VideoProject,
} from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import {
  buildDefaultPlatformPackages,
  createEmptyReviewState,
  evaluatePrePublishReadiness,
  runLocalComplianceScan,
  validateSchedulePost,
} from '../../lib/workbenchLogic';
import { ASSET_IMAGES } from '../../data/seedData';
import {
  Button,
  Dialog,
  Input,
  SafeImage,
  SegmentedTabs,
  Select,
  Switch,
  Textarea,
} from '../ui/primitives';

export interface PublishPrepPayload {
  id?: string;
  title: string;
  summary: string;
  platforms: PlatformKey[];
  status: PublishStatus;
  scheduledAt: string;
  autoPublish: boolean;
  coverUrl: string;
  linkedVideoId?: string;
  platformPackages: Partial<Record<PlatformKey, PlatformPublishPackage>>;
  review: PublishReviewState;
}

interface PublishPrepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPost?: PublishPost | null;
  prefillVideo?: VideoProject | null;
  videos: VideoProject[];
  autoReplyRules: AutoReplyRule[];
  creatorTone: string;
  defaultAutoPublish: boolean;
  onSave: (payload: PublishPrepPayload) => void;
}

const COVER_CHOICES = [
  { label: 'AI 工作流俯拍', url: ASSET_IMAGES.aiWorkflow },
  { label: '极简创作书桌', url: ASSET_IMAGES.workspaceVlog },
  { label: '上海黄金时刻街景', url: ASSET_IMAGES.cityWalk },
];

const FIELD_LABELS: Record<ReviewRiskItem['field'], string> = {
  title: '标题',
  description: '简介/正文',
  tags: '标签',
  cover: '封面花字',
  pinnedComment: '置顶首评',
};

const PLATFORM_TITLE_LIMITS: Record<PlatformKey, number> = {
  xiaohongshu: 20,
  douyin: 30,
  bilibili: 80,
  wechat: 64,
  zhihu: 50,
};

export function PublishPrepDialog({
  open,
  onOpenChange,
  initialPost,
  prefillVideo,
  videos,
  autoReplyRules,
  creatorTone,
  defaultAutoPublish,
  onSave,
}: PublishPrepDialogProps) {
  const [step, setStep] = useState<'kit' | 'review' | 'schedule'>('kit');

  const [linkedVideoId, setLinkedVideoId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [platforms, setPlatforms] = useState<PlatformKey[]>(['xiaohongshu', 'douyin', 'bilibili']);
  const [activePlatform, setActivePlatform] = useState<PlatformKey>('xiaohongshu');
  const [packages, setPackages] = useState<Partial<Record<PlatformKey, PlatformPublishPackage>>>({});
  const [review, setReview] = useState<PublishReviewState>(createEmptyReviewState());
  const [status, setStatus] = useState<PublishStatus>('scheduled');
  const [scheduledAt, setScheduledAt] = useState('2026-12-20T19:30');
  const [autoPublish, setAutoPublish] = useState(defaultAutoPublish);

  const [generatingKit, setGeneratingKit] = useState(false);
  const [kitError, setKitError] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [saveError, setSaveError] = useState('');

  // Hydrate modal whenever opened with an existing post or a video export
  useEffect(() => {
    if (!open) return;
    setKitError('');
    setReviewError('');
    setSaveError('');

    if (initialPost) {
      setStep(initialPost.review?.status === 'flagged' ? 'review' : 'kit');
      setLinkedVideoId(initialPost.linkedVideoId ?? '');
      setTitle(initialPost.title);
      setSummary(initialPost.summary);
      const plats: PlatformKey[] =
        initialPost.platforms.length > 0 ? initialPost.platforms : ['xiaohongshu'];
      setPlatforms(plats);
      setActivePlatform(plats[0]);
      const fallbackCover = initialPost.coverUrl || ASSET_IMAGES.aiWorkflow;
      const basePkgs = buildDefaultPlatformPackages(
        initialPost.title,
        initialPost.summary,
        plats,
        fallbackCover
      );
      setPackages({
        ...basePkgs,
        ...(initialPost.platformPackages ?? {}),
      });
      setReview(initialPost.review ?? createEmptyReviewState());
      setStatus(initialPost.status);
      setScheduledAt(
        initialPost.scheduledAt.includes('T')
          ? initialPost.scheduledAt
          : initialPost.scheduledAt.replace(' ', 'T')
      );
      setAutoPublish(initialPost.autoPublish);
      return;
    }

    if (prefillVideo) {
      setStep('kit');
      setLinkedVideoId(prefillVideo.id);
      setTitle(prefillVideo.title);
      const vidSummary = `共 ${prefillVideo.scenes.length} 个分镜镜头，核心内容围绕「${prefillVideo.title}」展开。`;
      setSummary(vidSummary);
      const plats: PlatformKey[] =
        prefillVideo.targetPlatforms.length > 0
          ? prefillVideo.targetPlatforms
          : ['bilibili', 'xiaohongshu'];
      setPlatforms(plats);
      setActivePlatform(plats[0]);
      setPackages(
        buildDefaultPlatformPackages(
          prefillVideo.title,
          vidSummary,
          plats,
          prefillVideo.coverUrl || ASSET_IMAGES.workspaceVlog,
          prefillVideo.scenes
        )
      );
      setReview(createEmptyReviewState());
      setStatus('scheduled');
      setScheduledAt('2026-12-22T19:30');
      setAutoPublish(defaultAutoPublish);
      return;
    }

    // Blank new post
    setStep('kit');
    setLinkedVideoId('');
    setTitle('');
    setSummary('');
    const defaultPlats: PlatformKey[] = ['xiaohongshu', 'douyin'];
    setPlatforms(defaultPlats);
    setActivePlatform('xiaohongshu');
    setPackages(
      buildDefaultPlatformPackages('新发布内容', '', defaultPlats, ASSET_IMAGES.aiWorkflow)
    );
    setReview(createEmptyReviewState());
    setStatus('scheduled');
    setScheduledAt('2026-12-21T19:30');
    setAutoPublish(defaultAutoPublish);
  }, [open, initialPost, prefillVideo, defaultAutoPublish]);

  const readiness = useMemo(() => evaluatePrePublishReadiness(review), [review]);

  const platformLabel = (key: PlatformKey | 'all') =>
    key === 'all' ? '全平台' : PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  const activePackage: PlatformPublishPackage = useMemo(() => {
    const existing = packages[activePlatform];
    if (existing) return existing;
    return (
      buildDefaultPlatformPackages(
        title || '新内容',
        summary,
        [activePlatform],
        ASSET_IMAGES.aiWorkflow
      )[activePlatform] as PlatformPublishPackage
    );
  }, [packages, activePlatform, title, summary]);

  function updateActivePackage(patch: Partial<PlatformPublishPackage>) {
    setPackages((prev) => ({
      ...prev,
      [activePlatform]: {
        ...activePackage,
        ...patch,
      },
    }));
  }

  function handleSelectVideoSource(vidId: string) {
    setLinkedVideoId(vidId);
    const vid = videos.find((v) => v.id === vidId);
    if (!vid) return;
    setTitle(vid.title);
    const vidSummary = `关联成片「${vid.title}」，共 ${vid.scenes.length} 个镜头。`;
    setSummary(vidSummary);
    const plats = vid.targetPlatforms.length > 0 ? vid.targetPlatforms : platforms;
    setPlatforms(plats);
    setActivePlatform(plats[0]);
    setPackages(
      buildDefaultPlatformPackages(vid.title, vidSummary, plats, vid.coverUrl, vid.scenes)
    );
    toast.success('已载入视频分镜与时间轴，可继续 AI 润色多平台物料包');
  }

  function toggleTargetPlatform(key: PlatformKey) {
    setPlatforms((prev) => {
      const exists = prev.includes(key);
      if (exists) {
        const next = prev.filter((p) => p !== key);
        if (next.length > 0 && activePlatform === key) {
          setActivePlatform(next[0]);
        }
        return next;
      }
      const next = [...prev, key];
      setPackages((pkgPrev) => {
        if (pkgPrev[key]) return pkgPrev;
        const vid = videos.find((v) => v.id === linkedVideoId);
        const generated = buildDefaultPlatformPackages(
          title || '未命名内容',
          summary,
          [key],
          vid?.coverUrl || ASSET_IMAGES.aiWorkflow,
          vid?.scenes
        );
        return { ...pkgPrev, ...generated };
      });
      setActivePlatform(key);
      return next;
    });
  }

  async function handleAiGeneratePublishKit() {
    if (!title.trim()) {
      setKitError('请先填写内容主标题或选择关联视频项目');
      return;
    }
    if (platforms.length === 0) {
      setKitError('请至少选择一个目标发布平台');
      return;
    }
    setKitError('');
    setGeneratingKit(true);

    const linkedVid = videos.find((v) => v.id === linkedVideoId);
    const sceneTranscript = linkedVid
      ? linkedVid.scenes
          .map((s) => `镜头${s.order}(${s.durationSec}s, ${s.shotType}): ${s.narration} [字幕:${s.subtitle}]`)
          .join('\n')
      : '';

    try {
      const res = await fetch('/api/ai/generate-publish-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim(),
          platforms,
          sceneTranscript,
          creatorTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKitError(data.error || 'AI 生成多平台发布物料包失败');
        return;
      }
      const list = Array.isArray(data.packages) ? data.packages : [];
      setPackages((prev) => {
        const next = { ...prev };
        for (const item of list) {
          const pKey = item.platform as PlatformKey;
          if (!platforms.includes(pKey)) continue;
          const prevPkg = next[pKey];
          const defaultRatio: PlatformPublishPackage['coverRatio'] =
            pKey === 'bilibili' || pKey === 'wechat'
              ? '16:9'
              : pKey === 'xiaohongshu'
              ? '3:4'
              : '9:16';
          next[pKey] = {
            title: item.title || title,
            description: item.description || summary,
            tags: Array.isArray(item.tags) ? item.tags : [],
            coverUrl: prevPkg?.coverUrl || linkedVid?.coverUrl || ASSET_IMAGES.aiWorkflow,
            coverRatio: prevPkg?.coverRatio || defaultRatio,
            coverHeadline: item.coverHeadline || title.slice(0, 12),
            coverSubline: item.coverSubline || '',
            pinnedComment: item.pinnedComment || '',
          };
        }
        return next;
      });
      toast.success(`已为 ${platforms.length} 个平台生成差异化标题、简介、标签与首评`);
    } catch {
      setKitError('无法连接 AI 服务，请检查网络或服务状态。');
    } finally {
      setGeneratingKit(false);
    }
  }

  function handleLocalRuleScan() {
    setReviewError('');
    const localRisks = runLocalComplianceScan(packages, platforms);
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const nextReview: PublishReviewState = {
      ...review,
      checkedAt: stamp,
      summary:
        localRisks.length === 0
          ? '本地风控词库扫描通过：未发现广告法极限词、站外引流词或小红书标题超长问题。'
          : `本地规则扫描检出 ${localRisks.length} 项待处理风险，请逐项修正或一键替换。`,
      aiRisks: localRisks,
      status: 'pending',
    };
    const nextReady = evaluatePrePublishReadiness(nextReview);
    setReview({ ...nextReview, status: nextReady.status });
    toast.success(
      localRisks.length === 0 ? '敏感词与字数规范扫描通过' : `检出 ${localRisks.length} 项潜在风险`
    );
  }

  async function handleAiComplianceReview() {
    setReviewError('');
    setReviewLoading(true);
    const scopedPackages: Partial<Record<PlatformKey, PlatformPublishPackage>> = {};
    for (const p of platforms) {
      if (packages[p]) scopedPackages[p] = packages[p];
    }

    try {
      const res = await fetch('/api/ai/review-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packages: scopedPackages }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'AI 合规预审失败');
        return;
      }
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const aiRisks: ReviewRiskItem[] = (Array.isArray(data.risks) ? data.risks : []).map(
        (r: Omit<ReviewRiskItem, 'id' | 'resolved'>, idx: number) => ({
          ...r,
          id: `ai-risk-${Date.now()}-${idx}`,
          resolved: false,
        })
      );
      const nextReview: PublishReviewState = {
        ...review,
        checkedAt: stamp,
        summary: data.summary || 'AI 深度合规审核已完成。',
        aiRisks,
        status: 'pending',
      };
      const nextReady = evaluatePrePublishReadiness(nextReview);
      setReview({ ...nextReview, status: nextReady.status });
      toast.success(aiRisks.length === 0 ? 'AI 预审通过，未检出风险项' : `AI 预审发现 ${aiRisks.length} 项建议修正`);
    } catch {
      setReviewError('无法连接 AI 预审服务，可先使用「本地风控词库扫描」。');
    } finally {
      setReviewLoading(false);
    }
  }

  function handleApplyRiskSuggestion(risk: ReviewRiskItem) {
    const targetPlats: PlatformKey[] =
      risk.platform === 'all' ? platforms : [risk.platform];

    setPackages((prev) => {
      const next = { ...prev };
      for (const p of targetPlats) {
        const pkg = next[p];
        if (!pkg) continue;
        const updated = { ...pkg };
        if (risk.field === 'title') {
          updated.title = updated.title.includes(risk.snippet)
            ? updated.title.replace(risk.snippet, risk.suggestion)
            : risk.suggestion;
        } else if (risk.field === 'description') {
          updated.description = updated.description.includes(risk.snippet)
            ? updated.description.replace(risk.snippet, risk.suggestion)
            : updated.description;
        } else if (risk.field === 'pinnedComment') {
          updated.pinnedComment = updated.pinnedComment.includes(risk.snippet)
            ? updated.pinnedComment.replace(risk.snippet, risk.suggestion)
            : risk.suggestion;
        } else if (risk.field === 'cover') {
          updated.coverHeadline = updated.coverHeadline.replace(risk.snippet, risk.suggestion);
          updated.coverSubline = updated.coverSubline.replace(risk.snippet, risk.suggestion);
        }
        next[p] = updated;
      }
      return next;
    });

    setReview((prev) => {
      const nextRisks = prev.aiRisks.map((item) =>
        item.id === risk.id ? { ...item, resolved: true } : item
      );
      const candidate: PublishReviewState = {
        ...prev,
        checkedAt: prev.checkedAt || new Date().toISOString().slice(0, 16).replace('T', ' '),
        aiRisks: nextRisks,
      };
      const evalRes = evaluatePrePublishReadiness(candidate);
      return { ...candidate, status: evalRes.status };
    });

    toast.success('已按合规建议一键替换并标记修复');
  }

  function toggleChecklistItem(key: keyof PublishReviewState['checklist']) {
    setReview((prev) => {
      const candidate: PublishReviewState = {
        ...prev,
        checkedAt: prev.checkedAt || new Date().toISOString().slice(0, 16).replace('T', ' '),
        checklist: {
          ...prev.checklist,
          [key]: !prev.checklist[key],
        },
      };
      const evalRes = evaluatePrePublishReadiness(candidate);
      return { ...candidate, status: evalRes.status };
    });
  }

  function handleConfirmSave(forceDraft = false) {
    const finalStatus: PublishStatus = forceDraft ? 'draft' : status;
    const finalAutoPublish = forceDraft ? false : autoPublish;

    const validationErr = validateSchedulePost({
      title,
      platforms,
      status: finalStatus,
      scheduledAt,
    });
    if (validationErr) {
      setSaveError(validationErr);
      return;
    }

    if (finalStatus === 'scheduled' && finalAutoPublish && !readiness.canAutoPublish) {
      setSaveError(
        '开启「到点全自动分发」前需先完成发布前审核与 4 项质检，请先前往「步骤 2」完成核查，或先存为草稿。'
      );
      return;
    }

    setSaveError('');
    const evaluated = evaluatePrePublishReadiness(review);
    const primaryCover =
      packages[platforms[0]]?.coverUrl || initialPost?.coverUrl || ASSET_IMAGES.aiWorkflow;

    onSave({
      id: initialPost?.id,
      title: title.trim(),
      summary: summary.trim() || packages[platforms[0]]?.description.slice(0, 72) || '多平台排期内容',
      platforms,
      status: finalStatus,
      scheduledAt: scheduledAt.replace('T', ' '),
      autoPublish: finalAutoPublish,
      coverUrl: primaryCover,
      linkedVideoId: linkedVideoId || undefined,
      platformPackages: packages,
      review: {
        ...review,
        status: evaluated.status,
      },
    });
    onOpenChange(false);
  }

  const matchedRulesCount = autoReplyRules.filter(
    (r) => r.enabled && (r.platform === 'all' || platforms.includes(r.platform))
  ).length;

  const titleCharLimit = PLATFORM_TITLE_LIMITS[activePlatform];
  const titleOverLimit = activePackage.title.trim().length > titleCharLimit;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={initialPost ? '发布前准备与审核台' : '新建多平台发布准备台'}
      description="步骤 1 生成分平台标题/简介/标签/封面/首评 · 步骤 2 风险预审与质检 · 步骤 3 确认定时排期"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-5">
        {/* 3-Step Header Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <SegmentedTabs
            ariaLabel="发布准备步骤切换"
            value={step}
            onChange={setStep}
            className="flex-nowrap overflow-x-auto max-w-full"
            items={[
              { value: 'kit', label: '1. 多平台发布物料包', count: platforms.length },
              {
                value: 'review',
                label: '2. 发布前审核质检',
                count: readiness.unresolvedTotalCount > 0 ? readiness.unresolvedTotalCount : undefined,
              },
              { value: 'schedule', label: '3. 定时排期与发布' },
            ]}
          />

          <div className="flex items-center gap-2 text-xs shrink-0">
            {readiness.status === 'approved' ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                审核通过 · 可自动分发
              </span>
            ) : readiness.status === 'flagged' ? (
              <span className="inline-flex items-center gap-1 font-medium text-destructive">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                存在 {readiness.unresolvedTotalCount} 项风险待修
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                待审核 · 质检 {readiness.checklistDoneCount}/{readiness.checklistTotalCount}
              </span>
            )}
          </div>
        </div>

        {/* STEP 1: Multi-Platform Publish Kit */}
        {step === 'kit' && (
          <div className="space-y-4">
            {/* Source Video + Base Title + Target Platforms */}
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
              <div className="md:col-span-5">
                <label htmlFor="prep-video-src" className="block text-xs font-medium text-foreground">
                  关联视频成片（可选）
                </label>
                <Select
                  id="prep-video-src"
                  value={linkedVideoId}
                  onChange={(e) => handleSelectVideoSource(e.target.value)}
                  className="mt-1.5 w-full text-xs"
                >
                  <option value="">不关联视频（手动或图文发布）</option>
                  {videos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title}（{v.aspectRatio}）
                    </option>
                  ))}
                </Select>
              </div>
              <div className="md:col-span-7">
                <label htmlFor="prep-main-title" className="block text-xs font-medium text-foreground">
                  内容主标题
                </label>
                <Input
                  id="prep-main-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="输入核心发布标题，AI 将按各平台字数和语境自动适配"
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-border bg-muted/35 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-foreground">分发平台：</span>
                {PLATFORM_LIST.map((p) => {
                  const selected = platforms.includes(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => toggleTargetPlatform(p.key)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {p.shortLabel}
                    </button>
                  );
                })}
              </div>

              <Button
                size="sm"
                onClick={handleAiGeneratePublishKit}
                disabled={generatingKit}
                className="shrink-0"
              >
                {generatingKit ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {generatingKit ? '正在生成多平台物料...' : 'AI 一键生成多平台发布包'}
              </Button>
            </div>

            {kitError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{kitError}</span>
              </div>
            )}

            {/* Per-Platform Editor Tabs */}
            {platforms.length > 0 && (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <SegmentedTabs
                    ariaLabel="编辑各平台发布物料"
                    value={activePlatform}
                    onChange={setActivePlatform}
                    className="flex-nowrap overflow-x-auto max-w-full"
                    items={platforms.map((p) => ({
                      value: p,
                      label: platformLabel(p),
                    }))}
                  />
                  <span className="hidden sm:inline text-xs text-muted-foreground">
                    按平台差异化微调标题、简介、标签与封面安全区
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left: Text Fields */}
                  <div className="space-y-3.5 lg:col-span-7">
                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="pkg-title"
                          className="block text-xs font-medium text-foreground"
                        >
                          {platformLabel(activePlatform)} 专属标题
                        </label>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            titleOverLimit ? 'text-destructive font-medium' : 'text-muted-foreground'
                          }`}
                        >
                          {activePackage.title.trim().length} / {titleCharLimit} 字
                        </span>
                      </div>
                      <Input
                        id="pkg-title"
                        value={activePackage.title}
                        onChange={(e) => updateActivePackage({ title: e.target.value })}
                        className="mt-1"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pkg-desc"
                        className="block text-xs font-medium text-foreground"
                      >
                        简介 / 正文摘要（支持章节时间戳）
                      </label>
                      <Textarea
                        id="pkg-desc"
                        value={activePackage.description}
                        onChange={(e) => updateActivePackage({ description: e.target.value })}
                        className="mt-1 min-h-[104px] text-xs leading-relaxed"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pkg-tags"
                        className="block text-xs font-medium text-foreground"
                      >
                        精准话题标签（逗号分隔）
                      </label>
                      <Input
                        id="pkg-tags"
                        value={activePackage.tags.join(', ')}
                        onChange={(e) =>
                          updateActivePackage({
                            tags: e.target.value
                              .split(/[,，]+/)
                              .map((s) => s.trim().replace(/^#/, ''))
                              .filter(Boolean),
                          })
                        }
                        placeholder="效率工作流, 自媒体干货, 桌面改造"
                        className="mt-1 text-xs"
                      />
                      <p className="mt-1 text-[11px] text-primary">
                        {activePackage.tags.map((t) => `#${t}`).join('  ')}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="pkg-pinned"
                        className="block text-xs font-medium text-foreground"
                      >
                        评论区置顶首评（引导互动 / 触发自动回复）
                      </label>
                      <Input
                        id="pkg-pinned"
                        value={activePackage.pinnedComment}
                        onChange={(e) => updateActivePackage({ pinnedComment: e.target.value })}
                        placeholder="提前写好发布后置顶的第一条互动评论..."
                        className="mt-1 text-xs"
                      />
                    </div>
                  </div>

                  {/* Right: Cover Ratio & Safe-Zone Preview */}
                  <div className="space-y-3 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">
                        封面与安全区预览
                      </span>
                      <SegmentedTabs
                        ariaLabel="切换封面画幅比例"
                        value={activePackage.coverRatio}
                        onChange={(ratio) => updateActivePackage({ coverRatio: ratio })}
                        items={[
                          { value: '16:9', label: '16:9' },
                          { value: '3:4', label: '3:4' },
                          { value: '9:16', label: '9:16' },
                        ]}
                      />
                    </div>

                    <div className="flex justify-center rounded-lg border border-border bg-muted/40 p-3">
                      <div
                        className={`relative overflow-hidden rounded-md bg-slate-950 border border-border ${
                          activePackage.coverRatio === '16:9'
                            ? 'w-full aspect-video'
                            : activePackage.coverRatio === '3:4'
                            ? 'w-44 aspect-[3/4]'
                            : 'w-36 aspect-[9/16]'
                        }`}
                      >
                        <SafeImage
                          src={activePackage.coverUrl}
                          alt="封面预览"
                          className="h-full w-full object-cover opacity-85"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
                        {/* Safe-zone guide */}
                        <div
                          className="pointer-events-none absolute inset-3 rounded border border-dashed border-white/40"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-4 bottom-4 text-left">
                          <p className="text-sm font-bold leading-snug text-white drop-shadow-xs">
                            {activePackage.coverHeadline || '封面主花字'}
                          </p>
                          {activePackage.coverSubline && (
                            <p className="mt-1 text-[11px] text-white/85">
                              {activePackage.coverSubline}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <Input
                        aria-label="封面主花字"
                        value={activePackage.coverHeadline}
                        onChange={(e) => updateActivePackage({ coverHeadline: e.target.value })}
                        placeholder="封面主花字（6-12字）"
                        className="text-xs"
                      />
                      <Input
                        aria-label="封面副花字"
                        value={activePackage.coverSubline}
                        onChange={(e) => updateActivePackage({ coverSubline: e.target.value })}
                        placeholder="封面副花字（补充利益点）"
                        className="text-xs"
                      />
                      <Select
                        aria-label="从素材库选择底图"
                        value={activePackage.coverUrl}
                        onChange={(e) => updateActivePackage({ coverUrl: e.target.value })}
                        className="text-xs"
                      >
                        {COVER_CHOICES.map((c) => (
                          <option key={c.url} value={c.url}>
                            封面底图：{c.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button onClick={() => setStep('review')}>下一步：发布前审核质检</Button>
            </div>
          </div>
        )}

        {/* STEP 2: Pre-Publish Compliance Review & Technical Checklist */}
        {step === 'review' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-border bg-muted/35 p-3.5">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  合规风控预审与平台规范扫描
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  检测广告法极限词、跨平台引流词、字数截断与语义风控风险
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={handleLocalRuleScan}>
                  <Wand2 className="h-3.5 w-3.5" />
                  快速敏感词扫描
                </Button>
                <Button
                  size="sm"
                  onClick={handleAiComplianceReview}
                  disabled={reviewLoading}
                >
                  {reviewLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {reviewLoading ? 'AI 预审中...' : 'AI 深度合规预审'}
                </Button>
              </div>
            </div>

            {reviewError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            {review.summary && (
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">预审结论：</span>
                {review.summary}
                {review.checkedAt && (
                  <span className="ml-2 font-mono tabular-nums">({review.checkedAt})</span>
                )}
              </div>
            )}

            {/* Risk Findings List */}
            {review.aiRisks.length === 0 ? (
              <div className="rounded-lg border border-border bg-background p-4 text-xs text-muted-foreground flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {review.checkedAt
                    ? '未检出高危敏感词或违规引流项，请完成下方 4 项人工技术质检即可放行。'
                    : '尚未执行预审扫描，建议点击上方「快速敏感词扫描」或「AI 深度合规预审」。'}
                </span>
              </div>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border bg-background px-4">
                {review.aiRisks.map((risk) => (
                  <li
                    key={risk.id}
                    className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs">
                        <span
                          className={
                            risk.resolved
                              ? 'font-medium text-emerald-600 dark:text-emerald-400'
                              : risk.level === 'high'
                              ? 'font-semibold text-destructive'
                              : 'font-medium text-amber-600 dark:text-amber-400'
                          }
                        >
                          {risk.resolved
                            ? '已修正'
                            : risk.level === 'high'
                            ? '高风险'
                            : risk.level === 'medium'
                            ? '中风险'
                            : '建议优化'}
                        </span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          {' '}
                          ·{' '}
                        </span>
                        <span className="text-muted-foreground">
                          {platformLabel(risk.platform)} · {FIELD_LABELS[risk.field]}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-foreground">
                        原文片段：「<span className="font-medium">{risk.snippet}</span>」 —{' '}
                        {risk.reason}
                      </p>
                      <p className="mt-0.5 text-xs text-primary">
                        合规替换建议：{risk.suggestion}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {risk.resolved ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                          已应用
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleApplyRiskSuggestion(risk)}
                        >
                          一键替换
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* 4-Item Technical Pre-flight Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-foreground">
                  视频发布前 4 项人工技术质检清单
                </h4>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {readiness.checklistDoneCount} / {readiness.checklistTotalCount} 已确认
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      key: 'ratioOk',
                      title: '画幅与分辨率匹配',
                      desc: '横屏 16:9 与竖屏 9:16 封面及成片未错配',
                    },
                    {
                      key: 'copyrightOk',
                      title: 'BGM 与素材版权无虞',
                      desc: '已确认配乐为无版权商用或已获平台授权',
                    },
                    {
                      key: 'subtitleOk',
                      title: '口播字幕与响度校对',
                      desc: '核心字幕无错别字，人声清晰无爆音底噪',
                    },
                    {
                      key: 'privacyOk',
                      title: '录屏与环境隐私核查',
                      desc: '画面未误露出手机号、家庭地址或私密窗口',
                    },
                  ] as const
                ).map((item) => {
                  const checked = review.checklist[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleChecklistItem(item.key)}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                        checked
                          ? 'border-primary/50 bg-accent/45'
                          : 'border-border bg-background hover:bg-muted/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-card'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{item.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3">
              <Button variant="outline" onClick={() => setStep('kit')}>
                上一步：物料包
              </Button>
              <Button onClick={() => setStep('schedule')}>下一步：设定排期</Button>
            </div>
          </div>
        )}

        {/* STEP 3: Schedule & Auto-Publish Gate */}
        {step === 'schedule' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prep-status" className="block text-xs font-medium text-foreground">
                  入队状态
                </label>
                <Select
                  id="prep-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PublishStatus)}
                  className="mt-1.5 w-full"
                >
                  <option value="scheduled">定时发布队列</option>
                  <option value="draft">保存为草稿箱</option>
                </Select>
              </div>
              <div>
                <label htmlFor="prep-time" className="block text-xs font-medium text-foreground">
                  定时发布时间
                </label>
                <Input
                  id="prep-time"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="mt-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs">
                <CalendarClock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium text-foreground">到点全自动多平台分发</p>
                  <p className="text-muted-foreground">
                    将同步发布 {platforms.length} 个平台专属物料，并自动联动 {matchedRulesCount}{' '}
                    条关键词自动回复规则
                  </p>
                </div>
              </div>
              <Switch
                checked={autoPublish}
                onCheckedChange={setAutoPublish}
                ariaLabel="到点全自动多平台分发"
              />
            </div>

            {!readiness.canAutoPublish && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/8 p-3.5 text-xs">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    当前尚未通过发布前审核门禁（质检 {readiness.checklistDoneCount}/4，未修风险{' '}
                    {readiness.unresolvedTotalCount} 项）
                  </p>
                  <p className="text-muted-foreground">
                    为防止内容限流或错发，开启「到点全自动分发」前需先在步骤 2 完成审核；如暂未就绪，可先保存至草稿箱。
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('review')}
                    className="font-medium text-primary hover:underline cursor-pointer"
                  >
                    返回步骤 2 完成审核质检
                  </button>
                </div>
              </div>
            )}

            {saveError && <p className="text-xs text-destructive">{saveError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Button variant="outline" onClick={() => setStep('review')}>
                上一步：审核质检
              </Button>
              <div className="flex items-center gap-2">
                {!readiness.canAutoPublish && status === 'scheduled' && (
                  <Button variant="outline" onClick={() => handleConfirmSave(true)}>
                    先存为草稿
                  </Button>
                )}
                <Button onClick={() => handleConfirmSave(false)}>
                  {initialPost ? '保存准备与排期' : '确认入队排期'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
