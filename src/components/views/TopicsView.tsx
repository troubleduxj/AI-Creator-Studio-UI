import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Flame,
  Lightbulb,
  Loader2,
  Mic,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  HotTrend,
  MultiPlatformScripts,
  PlatformKey,
  TitleSuggestion,
  TopicItem,
  TopicStatus,
} from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import { Button, Card, Input, SegmentedTabs, Select, Textarea } from '../ui/primitives';

interface TopicsViewProps {
  topics: TopicItem[];
  hotTrends: HotTrend[];
  defaultTone: string;
  targetAudience: string;
  onAddTopic: (topic: Omit<TopicItem, 'id' | 'createdAt'>) => void;
  onUpdateTopicStatus: (id: string, status: TopicStatus) => void;
  onDeleteTopic: (id: string) => void;
  onSaveTopicScripts: (id: string, scripts: MultiPlatformScripts) => void;
  onSendScriptToVoiceover: (title: string, scriptText: string) => void;
  onSendScriptToPublish: (title: string, summary: string, platforms: PlatformKey[]) => void;
}

const STATUS_LABELS: Record<TopicStatus, string> = {
  idea: '灵感待定',
  scripting: '脚本撰写中',
  producing: '拍摄制作中',
  ready: '已就绪',
};

export function TopicsView({
  topics,
  hotTrends,
  defaultTone,
  targetAudience,
  onAddTopic,
  onUpdateTopicStatus,
  onDeleteTopic,
  onSaveTopicScripts,
  onSendScriptToVoiceover,
  onSendScriptToPublish,
}: TopicsViewProps) {
  const [activeTab, setActiveTab] = useState<'ai-studio' | 'ideas' | 'trends'>('ai-studio');

  // New inspiration form state
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newCategory, setNewCategory] = useState('效率方法');
  const [newPlatforms, setNewPlatforms] = useState<PlatformKey[]>(['xiaohongshu', 'douyin']);
  const [formError, setFormError] = useState('');
  const [statusFilter, setStatusFilter] = useState<TopicStatus | 'all'>('all');

  // Trend filter
  const [trendPlatform, setTrendPlatform] = useState<PlatformKey | 'all'>('all');

  // AI Workbench state
  const [selectedTopicId, setSelectedTopicId] = useState<string>(topics[0]?.id ?? '');
  const [aiTopicInput, setAiTopicInput] = useState(
    topics[0]?.title ?? '一个人做全平台自媒体，我如何把每周创作时间压缩到 8 小时'
  );
  const [aiKeyPoints, setAiKeyPoints] = useState(
    topics[0]?.notes ?? '拆解周一选题、周三批量录屏与口播、周五定时分发的真实时间表'
  );
  const [aiPlatformTarget, setAiPlatformTarget] = useState('全平台通用');
  const [aiTone, setAiTone] = useState(defaultTone);

  // Title optimizer state
  const [titleLoading, setTitleLoading] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [titleSuggestions, setTitleSuggestions] = useState<TitleSuggestion[]>([]);
  const [titleSummaryTip, setTitleSummaryTip] = useState('');

  // Multi-platform script generator state
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState('');
  const [generatedScripts, setGeneratedScripts] = useState<MultiPlatformScripts | null>(
    topics[0]?.scripts ?? null
  );
  const [scriptPlatformTab, setScriptPlatformTab] = useState<
    'xiaohongshu' | 'douyin' | 'bilibili' | 'wechat'
  >('xiaohongshu');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredTopics = useMemo(() => {
    if (statusFilter === 'all') return topics;
    return topics.filter((t) => t.status === statusFilter);
  }, [topics, statusFilter]);

  const filteredTrends = useMemo(() => {
    if (trendPlatform === 'all') return hotTrends;
    return hotTrends.filter((t) => t.platform === trendPlatform);
  }, [hotTrends, trendPlatform]);

  const platformLabel = (key: PlatformKey) =>
    PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  function toggleNewPlatform(key: PlatformKey) {
    setNewPlatforms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  }

  function handleCreateInspiration(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || newTitle.trim().length < 3) {
      setFormError('请输入至少 3 个字的灵感标题');
      return;
    }
    if (newPlatforms.length === 0) {
      setFormError('请至少选择一个目标发布平台');
      return;
    }
    setFormError('');
    onAddTopic({
      title: newTitle.trim(),
      notes: newNotes.trim() || '待补充核心要点与案例拆解',
      category: newCategory,
      targetPlatforms: newPlatforms,
      status: 'idea',
      priority: 'normal',
    });
    setNewTitle('');
    setNewNotes('');
    toast.success('灵感已收入选题池');
  }

  function loadTopicIntoStudio(topic: TopicItem) {
    setSelectedTopicId(topic.id);
    setAiTopicInput(topic.title);
    setAiKeyPoints(topic.notes);
    if (topic.scripts) {
      setGeneratedScripts(topic.scripts);
    }
    setActiveTab('ai-studio');
  }

  async function handleOptimizeTitles() {
    if (!aiTopicInput.trim()) {
      setTitleError('请先输入选题主题或原标题');
      return;
    }
    setTitleError('');
    setTitleLoading(true);
    try {
      const res = await fetch('/api/ai/optimize-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopicInput.trim(),
          platform: aiPlatformTarget,
          tone: aiTone,
          targetAudience,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTitleError(data.error || '标题优化失败，请稍后重试。');
        return;
      }
      setTitleSuggestions(Array.isArray(data.titles) ? data.titles : []);
      setTitleSummaryTip(data.summaryTip || '');
      toast.success('已生成 5 组优化标题方案');
    } catch {
      setTitleError('无法连接 AI 服务，请检查网络或服务状态。');
    } finally {
      setTitleLoading(false);
    }
  }

  async function handleGenerateMultiScripts() {
    if (!aiTopicInput.trim()) {
      setScriptError('请先输入核心选题标题');
      return;
    }
    setScriptError('');
    setScriptLoading(true);
    try {
      const res = await fetch('/api/ai/generate-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopicInput.trim(),
          keyPoints: aiKeyPoints.trim(),
          tone: aiTone,
          targetAudience,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScriptError(data.error || '多平台脚本生成失败，请稍后重试。');
        return;
      }
      setGeneratedScripts(data as MultiPlatformScripts);
      if (selectedTopicId) {
        onSaveTopicScripts(selectedTopicId, data as MultiPlatformScripts);
      }
      toast.success('四平台适配图文与视频脚本已生成');
    } catch {
      setScriptError('无法连接 AI 服务，请检查网络或服务状态。');
    } finally {
      setScriptLoading(false);
    }
  }

  function handleCopyText(key: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    toast.success('已复制到剪贴板');
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Top Module Switch */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            选题与 AI 内容工坊
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            捕获灵感、追踪全网热点，并用 AI 完成标题优化与四平台图文/视频脚本一键适配
          </p>
        </div>
        <SegmentedTabs
          ariaLabel="选题模块切换"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { value: 'ai-studio', label: 'AI 标题与多平台脚本' },
            { value: 'ideas', label: '灵感选题池', count: topics.length },
            { value: 'trends', label: '全网热点榜', count: hotTrends.length },
          ]}
        />
      </div>

      {/* TAB 1: AI Title Optimizer + Multi-Platform Script Adaptation */}
      {activeTab === 'ai-studio' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Prompt Configuration & Title Optimizer */}
          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">创作主题设定</h3>
                <Select
                  aria-label="从选题库快速载入"
                  value={selectedTopicId}
                  onChange={(e) => {
                    const found = topics.find((t) => t.id === e.target.value);
                    setSelectedTopicId(e.target.value);
                    if (found) {
                      setAiTopicInput(found.title);
                      setAiKeyPoints(found.notes);
                      if (found.scripts) setGeneratedScripts(found.scripts);
                    }
                  }}
                  className="h-8 max-w-[190px] text-xs"
                >
                  <option value="">自定义新主题</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title.slice(0, 18)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="ai-topic-input" className="block text-xs font-medium text-foreground">
                    核心选题 / 原标题
                  </label>
                  <Input
                    id="ai-topic-input"
                    value={aiTopicInput}
                    onChange={(e) => setAiTopicInput(e.target.value)}
                    placeholder="例如：一个人做全平台自媒体，如何保持稳定周更？"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <label htmlFor="ai-keypoints-input" className="block text-xs font-medium text-foreground">
                    补充要点 / 真实案例
                  </label>
                  <Textarea
                    id="ai-keypoints-input"
                    value={aiKeyPoints}
                    onChange={(e) => setAiKeyPoints(e.target.value)}
                    placeholder="列出你想讲的 2-3 个实操步骤、数据对比或观点"
                    className="mt-1.5 min-h-[82px]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ai-platform-select" className="block text-xs font-medium text-foreground">
                      标题优先平台
                    </label>
                    <Select
                      id="ai-platform-select"
                      value={aiPlatformTarget}
                      onChange={(e) => setAiPlatformTarget(e.target.value)}
                      className="mt-1.5 w-full"
                    >
                      <option value="全平台通用">全平台通用</option>
                      <option value="小红书图文">小红书图文</option>
                      <option value="抖音短视频">抖音短视频</option>
                      <option value="B站中视频">B站中视频</option>
                      <option value="微信公众号">微信公众号</option>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="ai-tone-input" className="block text-xs font-medium text-foreground">
                      表达风格
                    </label>
                    <Input
                      id="ai-tone-input"
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Button
                    onClick={handleGenerateMultiScripts}
                    disabled={scriptLoading}
                    className="flex-1"
                  >
                    {scriptLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {scriptLoading ? '正在适配四平台...' : '一键多平台脚本适配'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleOptimizeTitles}
                    disabled={titleLoading}
                  >
                    {titleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="h-4 w-4" />
                    )}
                    AI 标题优化
                  </Button>
                </div>
              </div>
            </Card>

            {/* Title Optimization Output */}
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">标题优化建议</h3>
                <span className="text-xs text-muted-foreground">点击标题可直接应用</span>
              </div>

              {titleError && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{titleError}</span>
                </div>
              )}

              {titleLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
                  ))}
                </div>
              ) : titleSuggestions.length === 0 ? (
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  点击「AI 标题优化」，系统将结合目标平台点击规律，输出 5 组差异化高转化标题及首图配合建议。
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {titleSummaryTip && (
                    <p className="pb-2 text-xs text-primary">{titleSummaryTip}</p>
                  )}
                  <ul className="divide-y divide-border">
                    {titleSuggestions.map((item, idx) => (
                      <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAiTopicInput(item.title);
                              toast.success('已采用该标题');
                            }}
                            className="text-left text-sm font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                          >
                            {item.title}
                          </button>
                          <button
                            type="button"
                            aria-label={`复制标题 ${idx + 1}`}
                            onClick={() => handleCopyText(`t-${idx}`, item.title)}
                            className="shrink-0 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            {copiedKey === `t-${idx}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span>{item.hookAngle}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.platformTip}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>

          {/* Right: Multi-Platform Script Adaptation Output */}
          <Card className="p-5 xl:col-span-7 flex flex-col">
            <div className="space-y-3 border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  多平台适配图文 & 视频脚本
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  同一选题按平台语境自动拆分为图文笔记、60秒口播、B站分镜与公众号长文
                </p>
              </div>
              <SegmentedTabs
                ariaLabel="切换适配平台脚本"
                value={scriptPlatformTab}
                onChange={setScriptPlatformTab}
                className="flex-nowrap overflow-x-auto max-w-full"
                items={[
                  { value: 'xiaohongshu', label: '小红书图文' },
                  { value: 'douyin', label: '抖音口播' },
                  { value: 'bilibili', label: 'B站视频' },
                  { value: 'wechat', label: '公众号长文' },
                ]}
              />
            </div>

            {scriptError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{scriptError}</span>
              </div>
            )}

            {scriptLoading ? (
              <div className="mt-6 space-y-3">
                <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
                <div className="h-24 w-full animate-pulse rounded bg-muted" />
                <div className="h-36 w-full animate-pulse rounded bg-muted" />
              </div>
            ) : !generatedScripts ? (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <Sparkles className="h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  尚未生成多平台脚本
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  在左侧确认选题标题与核心要点后，点击「一键多平台脚本适配」，即可同步生成 4 个平台的定制内容。
                </p>
                <Button className="mt-4" size="sm" onClick={handleGenerateMultiScripts}>
                  立即生成四平台脚本
                </Button>
              </div>
            ) : (
              <div className="mt-4 flex-1 space-y-4">
                {scriptPlatformTab === 'xiaohongshu' && (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">小红书笔记标题</p>
                        <h4 className="mt-1 text-base font-semibold text-foreground">
                          {generatedScripts.xiaohongshu.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleCopyText(
                              'xhs',
                              `${generatedScripts.xiaohongshu.title}\n\n${generatedScripts.xiaohongshu.body}\n\n${generatedScripts.xiaohongshu.hashtags.join(' ')}`
                            )
                          }
                        >
                          <Copy className="h-3.5 w-3.5" />
                          复制全文
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            onSendScriptToPublish(
                              generatedScripts.xiaohongshu.title,
                              generatedScripts.xiaohongshu.body.slice(0, 90),
                              ['xiaohongshu']
                            )
                          }
                        >
                          <Send className="h-3.5 w-3.5" />
                          排入发布
                        </Button>
                      </div>
                    </div>

                    <div className="border-t border-border pt-3 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">首图大字建议：</span>
                      {generatedScripts.xiaohongshu.coverCopy}
                      <span aria-hidden="true"> · </span>
                      <span className="font-medium text-foreground">构图提示：</span>
                      {generatedScripts.xiaohongshu.visualGuide}
                    </div>

                    <div className="rounded-lg bg-muted/50 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {generatedScripts.xiaohongshu.body}
                    </div>

                    <p className="text-xs text-primary">
                      {generatedScripts.xiaohongshu.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join('  ')}
                    </p>
                  </div>
                )}

                {scriptPlatformTab === 'douyin' && (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          抖音短视频口播 · 预计时长{' '}
                          <span className="font-mono tabular-nums">
                            {generatedScripts.douyin.estimatedDurationSec}s
                          </span>
                        </p>
                        <h4 className="mt-1 text-base font-semibold text-foreground">
                          {generatedScripts.douyin.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            onSendScriptToVoiceover(
                              generatedScripts.douyin.title,
                              `${generatedScripts.douyin.hook3s}\n${generatedScripts.douyin.spokenScript}`
                            )
                          }
                        >
                          <Mic className="h-3.5 w-3.5" />
                          送去配音
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            onSendScriptToPublish(
                              generatedScripts.douyin.title,
                              generatedScripts.douyin.hook3s,
                              ['douyin']
                            )
                          }
                        >
                          <Send className="h-3.5 w-3.5" />
                          排入发布
                        </Button>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-background p-3.5">
                      <p className="text-xs font-medium text-primary">黄金前 3 秒开场</p>
                      <p className="mt-1 text-sm font-medium text-foreground">
                        {generatedScripts.douyin.hook3s}
                      </p>
                    </div>

                    <div className="rounded-lg bg-muted/50 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {generatedScripts.douyin.spokenScript}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">剪辑与节奏提示：</span>
                      {generatedScripts.douyin.pacingNotes}
                    </p>
                  </div>
                )}

                {scriptPlatformTab === 'bilibili' && (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">B站横屏中视频分镜大纲</p>
                        <h4 className="mt-1 text-base font-semibold text-foreground">
                          {generatedScripts.bilibili.title}
                        </h4>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleCopyText(
                            'bili',
                            `${generatedScripts.bilibili.title}\n\n${generatedScripts.bilibili.intro}\n\n${generatedScripts.bilibili.chapters
                              .map((c, i) => `${i + 1}. ${c.heading}\n${c.talkingPoints}\n[画面] ${c.bRollHint}`)
                              .join('\n\n')}\n\n${generatedScripts.bilibili.cta}`
                          )
                        }
                      >
                        <Copy className="h-3.5 w-3.5" />
                        复制大纲
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      <span className="font-medium text-foreground">开篇引入：</span>
                      {generatedScripts.bilibili.intro}
                    </p>
                    <ol className="divide-y divide-border border-y border-border">
                      {generatedScripts.bilibili.chapters.map((ch, idx) => (
                        <li key={idx} className="py-3">
                          <p className="text-sm font-medium text-foreground">
                            0{idx + 1}. {ch.heading}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {ch.talkingPoints}
                          </p>
                          <p className="mt-1 text-xs text-primary">
                            画面 / B-Roll：{ch.bRollHint}
                          </p>
                        </li>
                      ))}
                    </ol>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">结尾引导：</span>
                      {generatedScripts.bilibili.cta}
                    </p>
                  </div>
                )}

                {scriptPlatformTab === 'wechat' && (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-semibold text-foreground">
                          {generatedScripts.wechat.title}
                        </h4>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {generatedScripts.wechat.subtitle}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleCopyText(
                            'wx',
                            `${generatedScripts.wechat.title}\n${generatedScripts.wechat.subtitle}\n\n${generatedScripts.wechat.lead}\n\n${generatedScripts.wechat.sections
                              .map((s) => `## ${s.heading}\n${s.content}`)
                              .join('\n\n')}\n\n${generatedScripts.wechat.takeaway}`
                          )
                        }
                      >
                        <Copy className="h-3.5 w-3.5" />
                        复制长文
                      </Button>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {generatedScripts.wechat.lead}
                    </p>
                    <div className="space-y-3 border-t border-border pt-3">
                      {generatedScripts.wechat.sections.map((sec, idx) => (
                        <div key={idx}>
                          <h5 className="text-sm font-semibold text-foreground">{sec.heading}</h5>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            {sec.content}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="border-t border-border pt-3 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">文末收束：</span>
                      {generatedScripts.wechat.takeaway}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: Inspiration Pool */}
      {activeTab === 'ideas' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-4 h-fit">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-primary" aria-hidden="true" />
              快速记录灵感
            </h3>
            <form onSubmit={handleCreateInspiration} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="idea-title" className="block text-xs font-medium text-foreground">
                  灵感标题
                </label>
                <Input
                  id="idea-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="记下突然想到的内容角度或金句"
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="idea-category" className="block text-xs font-medium text-foreground">
                  内容栏目
                </label>
                <Select
                  id="idea-category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="mt-1.5 w-full"
                >
                  <option value="效率方法">效率方法</option>
                  <option value="桌面与器材">桌面与器材</option>
                  <option value="商业变现">商业变现</option>
                  <option value="生活方式">生活方式</option>
                  <option value="AI 工具实测">AI 工具实测</option>
                </Select>
              </div>

              <div>
                <span className="block text-xs font-medium text-foreground">适配平台</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PLATFORM_LIST.map((p) => {
                    const selected = newPlatforms.includes(p.key);
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => toggleNewPlatform(p.key)}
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
              </div>

              <div>
                <label htmlFor="idea-notes" className="block text-xs font-medium text-foreground">
                  要点备注
                </label>
                <Textarea
                  id="idea-notes"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="记录核心案例、画面构思或数据来源"
                  className="mt-1.5 min-h-[76px]"
                />
              </div>

              {formError && <p className="text-xs text-destructive">{formError}</p>}

              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                收入选题池
              </Button>
            </form>
          </Card>

          <Card className="p-5 lg:col-span-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3.5">
              <h3 className="text-sm font-semibold text-foreground">
                我的选题库 ({filteredTopics.length})
              </h3>
              <SegmentedTabs
                ariaLabel="按状态筛选选题"
                value={statusFilter}
                onChange={setStatusFilter}
                items={[
                  { value: 'all', label: '全部' },
                  { value: 'idea', label: '灵感' },
                  { value: 'scripting', label: '写稿中' },
                  { value: 'producing', label: '制作中' },
                  { value: 'ready', label: '已就绪' },
                ]}
              />
            </div>

            {filteredTopics.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                当前状态下暂无选题，请在左侧添加灵感或切换筛选条件。
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filteredTopics.map((topic) => (
                  <li key={topic.id} className="py-4 first:pt-3 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-foreground">{topic.title}</h4>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {topic.notes}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          <span>{topic.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{topic.targetPlatforms.map(platformLabel).join(' / ')}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{topic.createdAt}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Select
                          aria-label={`更新「${topic.title}」状态`}
                          value={topic.status}
                          onChange={(e) =>
                            onUpdateTopicStatus(topic.id, e.target.value as TopicStatus)
                          }
                          className="h-8 text-xs"
                        >
                          {Object.entries(STATUS_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </Select>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => loadTopicIntoStudio(topic)}
                        >
                          AI 写脚本
                        </Button>
                        <button
                          type="button"
                          aria-label={`删除选题「${topic.title}」`}
                          onClick={() => onDeleteTopic(topic.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: Hot Trends */}
      {activeTab === 'trends' && (
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
                全网垂类热点雷达
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                按平台筛选近期飙升议题，一键转化为选题并直接启动多平台脚本创作
              </p>
            </div>
            <SegmentedTabs
              ariaLabel="按平台筛选热点"
              value={trendPlatform}
              onChange={setTrendPlatform}
              items={[
                { value: 'all', label: '全平台' },
                { value: 'xiaohongshu', label: '小红书' },
                { value: 'douyin', label: '抖音' },
                { value: 'bilibili', label: 'B站' },
                { value: 'wechat', label: '公众号' },
              ]}
            />
          </div>

          <ul className="divide-y divide-border">
            {filteredTrends.map((trend, idx) => (
              <li
                key={trend.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-muted-foreground">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-foreground">{trend.title}</h4>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span>{platformLabel(trend.platform)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{trend.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{trend.heatScore}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {trend.velocity}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      切入建议：{trend.angleHint}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onAddTopic({
                        title: trend.title,
                        notes: trend.angleHint,
                        category: trend.category,
                        targetPlatforms: [trend.platform],
                        status: 'idea',
                        priority: 'high',
                      });
                      toast.success('已加入选题池');
                    }}
                  >
                    收入选题池
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedTopicId('');
                      setAiTopicInput(trend.title);
                      setAiKeyPoints(trend.angleHint);
                      setActiveTab('ai-studio');
                    }}
                  >
                    AI 生成脚本
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
