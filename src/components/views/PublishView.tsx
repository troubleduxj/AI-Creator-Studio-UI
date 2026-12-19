import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AutoReplyRule,
  FanMessage,
  PlatformKey,
  PublishPost,
  PublishStatus,
  VideoProject,
} from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import {
  evaluatePrePublishReadiness,
  filterAndSortPosts,
  formatCompactNumber,
  matchAutoReplyRule,
} from '../../lib/workbenchLogic';
import {
  Button,
  Card,
  Input,
  SafeImage,
  SegmentedTabs,
  Select,
  Switch,
  Textarea,
} from '../ui/primitives';
import { PublishPrepDialog, type PublishPrepPayload } from './PublishPrepDialog';

interface PublishViewProps {
  posts: PublishPost[];
  videos: VideoProject[];
  messages: FanMessage[];
  autoReplyRules: AutoReplyRule[];
  creatorTone: string;
  defaultAutoPublish: boolean;
  prefillVideo?: VideoProject | null;
  onClearPrefillVideo: () => void;
  onSavePost: (payload: PublishPrepPayload) => void;
  onPublishNow: (id: string) => void;
  onDeletePost: (id: string) => void;
  onReplyMessage: (id: string, replyText: string, mode: 'replied' | 'auto_replied') => void;
  onToggleRule: (id: string) => void;
  onAddRule: (rule: Omit<AutoReplyRule, 'id' | 'triggeredCount'>) => void;
}

const POST_STATUS_META: Record<PublishStatus, { label: string; className: string }> = {
  scheduled: { label: '定时待发', className: 'text-amber-600 dark:text-amber-400' },
  published: { label: '已发布', className: 'text-emerald-600 dark:text-emerald-400' },
  draft: { label: '草稿', className: 'text-muted-foreground' },
};

export function PublishView({
  posts,
  videos,
  messages,
  autoReplyRules,
  creatorTone,
  defaultAutoPublish,
  prefillVideo,
  onClearPrefillVideo,
  onSavePost,
  onPublishNow,
  onDeletePost,
  onReplyMessage,
  onToggleRule,
  onAddRule,
}: PublishViewProps) {
  const [sectionTab, setSectionTab] = useState<'queue' | 'messages' | 'automation'>('queue');

  // Queue filters
  const [statusFilter, setStatusFilter] = useState<PublishStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Pre-Publish Studio dialog state
  const [prepOpen, setPrepOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<PublishPost | null>(null);

  // Auto-open Pre-Publish Studio when exported from VideoStudioView
  useEffect(() => {
    if (prefillVideo) {
      setSectionTab('queue');
      setEditingPost(null);
      setPrepOpen(true);
    }
  }, [prefillVideo]);

  // Message reply state
  const [selectedMsgId, setSelectedMsgId] = useState<string>(messages[0]?.id ?? '');
  const [replyDraft, setReplyDraft] = useState('');
  const [aiReplying, setAiReplying] = useState(false);
  const [aiReplyError, setAiReplyError] = useState('');
  const [aiCandidates, setAiCandidates] = useState<Array<{ style: string; text: string }>>([]);

  // New auto-reply rule form
  const [ruleName, setRuleName] = useState('');
  const [ruleKeywords, setRuleKeywords] = useState('');
  const [rulePlatform, setRulePlatform] = useState<PlatformKey | 'all'>('all');
  const [ruleTemplate, setRuleTemplate] = useState('');
  const [ruleError, setRuleError] = useState('');

  const filteredPosts = useMemo(
    () =>
      filterAndSortPosts(posts, {
        query: searchQuery,
        status: statusFilter,
        sortBy: 'scheduledAt',
      }),
    [posts, searchQuery, statusFilter]
  );

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMsgId) ?? messages[0],
    [messages, selectedMsgId]
  );

  const unreadCount = messages.filter((m) => m.status === 'unread').length;

  const platformLabel = (key: PlatformKey) =>
    PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  function openNewPrep() {
    onClearPrefillVideo();
    setEditingPost(null);
    setPrepOpen(true);
  }

  function openEditPrep(post: PublishPost) {
    onClearPrefillVideo();
    setEditingPost(post);
    setPrepOpen(true);
  }

  function handleSaveFromPrep(payload: PublishPrepPayload) {
    onSavePost(payload);
    onClearPrefillVideo();
    setEditingPost(null);
    toast.success(
      payload.id
        ? '发布物料与审核状态已更新'
        : payload.status === 'scheduled'
        ? '已加入定时发布队列'
        : '已保存为内容草稿'
    );
  }

  function handleTryPublishNow(post: PublishPost) {
    const readiness = post.review ? evaluatePrePublishReadiness(post.review) : null;
    if (!readiness || !readiness.canAutoPublish) {
      toast.info('该内容尚未通过发布前审核，已为你打开审核质检台');
      openEditPrep(post);
      return;
    }
    onPublishNow(post.id);
    toast.success('审核通过，内容已立即分发至选定平台');
  }

  async function handleGenerateAiReplies() {
    if (!selectedMessage) return;
    setAiReplyError('');
    setAiReplying(true);
    try {
      const res = await fetch('/api/ai/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentText: selectedMessage.message,
          platform: platformLabel(selectedMessage.platform),
          authorName: selectedMessage.author,
          contentTitle: selectedMessage.contentTitle,
          creatorTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiReplyError(data.error || 'AI 智能回复生成失败');
        return;
      }
      setAiCandidates(Array.isArray(data.replies) ? data.replies : []);
    } catch {
      setAiReplyError('无法连接 AI 回复服务，请稍后重试。');
    } finally {
      setAiReplying(false);
    }
  }

  function handleRunRuleMatch(msg: FanMessage) {
    const matched = matchAutoReplyRule(msg.message, msg.platform, autoReplyRules);
    if (!matched) {
      toast.info('当前消息未命中关键词规则，可使用 AI 智能拟稿回复');
      return;
    }
    onReplyMessage(msg.id, matched.replyTemplate, 'auto_replied');
    toast.success(`已命中规则「${matched.name}」并自动回复`);
  }

  function handleSubmitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMessage) return;
    if (!replyDraft.trim()) {
      toast.error('请输入回复内容');
      return;
    }
    onReplyMessage(selectedMessage.id, replyDraft.trim(), 'replied');
    setReplyDraft('');
    setAiCandidates([]);
    toast.success('回复已发送');
  }

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    const kws = ruleKeywords
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!ruleName.trim() || kws.length === 0 || !ruleTemplate.trim()) {
      setRuleError('请填写规则名称、至少一个触发关键词和自动回复话术');
      return;
    }
    setRuleError('');
    onAddRule({
      name: ruleName.trim(),
      keywords: kws,
      platform: rulePlatform,
      replyTemplate: ruleTemplate.trim(),
      enabled: true,
    });
    setRuleName('');
    setRuleKeywords('');
    setRuleTemplate('');
    toast.success('自动回复规则已启用');
  }

  function renderReviewSummaryText(post: PublishPost) {
    if (post.status === 'published') return null;
    const review = post.review;
    if (!review) {
      return <span className="text-muted-foreground">待审核</span>;
    }
    const evalRes = evaluatePrePublishReadiness(review);
    if (evalRes.status === 'approved') {
      return (
        <span className="font-medium text-emerald-600 dark:text-emerald-400">
          审核通过
        </span>
      );
    }
    if (evalRes.status === 'flagged') {
      return (
        <span className="font-medium text-destructive">
          存在 {evalRes.unresolvedTotalCount} 项风险待修
        </span>
      );
    }
    return (
      <span className="text-amber-600 dark:text-amber-400">
        待审核 ({evalRes.checklistDoneCount}/4)
      </span>
    );
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            多平台发布与互动回复中心
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            发布前一键生成分平台标题/简介/标签/封面/首评并完成合规预审，统一编排定时分发与粉丝互动回复
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs
            ariaLabel="发布管理视图切换"
            value={sectionTab}
            onChange={setSectionTab}
            items={[
              { value: 'queue', label: '发布排期', count: posts.length },
              { value: 'messages', label: '粉丝互动', count: unreadCount },
              { value: 'automation', label: '自动回复规则', count: autoReplyRules.length },
            ]}
          />
          <Button onClick={openNewPrep}>
            <Plus className="h-4 w-4" />
            新建发布准备
          </Button>
        </div>
      </div>

      {/* TAB 1: Multi-Platform Queue */}
      {sectionTab === 'queue' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedTabs
              ariaLabel="筛选发布状态"
              value={statusFilter}
              onChange={setStatusFilter}
              items={[
                { value: 'all', label: '全部', count: posts.length },
                {
                  value: 'scheduled',
                  label: '定时待发',
                  count: posts.filter((p) => p.status === 'scheduled').length,
                },
                {
                  value: 'published',
                  label: '已发布',
                  count: posts.filter((p) => p.status === 'published').length,
                },
                {
                  value: 'draft',
                  label: '草稿箱',
                  count: posts.filter((p) => p.status === 'draft').length,
                },
              ]}
            />
            <Input
              aria-label="搜索发布内容"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索标题或摘要..."
              className="sm:max-w-[240px]"
            />
          </div>

          {filteredPosts.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              没有找到匹配的内容记录，可调整筛选条件或新建发布准备。
            </div>
          ) : (
            <ul className="divide-y divide-border" data-testid="publish-post-list">
              {filteredPosts.map((post) => {
                const statusInfo = POST_STATUS_META[post.status];
                const kitCount = post.platformPackages
                  ? Object.keys(post.platformPackages).length
                  : 0;
                return (
                  <li
                    key={post.id}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <SafeImage
                        src={post.coverUrl}
                        alt={post.title}
                        className="h-14 w-24 shrink-0 rounded-md object-cover hidden sm:block"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {post.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {post.summary}
                        </p>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          <span className={`font-medium ${statusInfo.className}`}>
                            {statusInfo.label}
                          </span>
                          {post.status !== 'published' && (
                            <>
                              <span aria-hidden="true"> · </span>
                              {renderReviewSummaryText(post)}
                            </>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{post.scheduledAt}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{post.platforms.map(platformLabel).join(' / ')}</span>
                          {kitCount > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">
                                {kitCount} 平台物料就绪
                              </span>
                            </>
                          )}
                          {post.status === 'published' && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">
                                {formatCompactNumber(post.views)} 曝光
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {post.status !== 'published' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditPrep(post)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            物料与审核
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTryPublishNow(post)}
                          >
                            <Send className="h-3.5 w-3.5" />
                            立即发布
                          </Button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={`删除内容「${post.title}」`}
                        onClick={() => onDeletePost(post.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {/* TAB 2: Fan Messages & AI Reply */}
      {sectionTab === 'messages' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-4 lg:col-span-5">
            <h3 className="px-1 text-xs font-semibold text-muted-foreground mb-2">
              全平台互动收件箱 ({messages.length})
            </h3>
            <ul className="divide-y divide-border">
              {messages.map((msg) => {
                const active = msg.id === selectedMessage?.id;
                return (
                  <li key={msg.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMsgId(msg.id);
                        setAiCandidates([]);
                        setAiReplyError('');
                        setReplyDraft(msg.replyText || '');
                      }}
                      className={`w-full rounded-lg p-3 text-left transition-colors cursor-pointer ${
                        active ? 'bg-accent/60' : 'hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-foreground">{msg.author}</span>
                        <span
                          className={
                            msg.status === 'unread'
                              ? 'font-medium text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {msg.status === 'unread'
                            ? '待回复'
                            : msg.status === 'auto_replied'
                            ? '已自动回复'
                            : '已回复'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {msg.message}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {platformLabel(msg.platform)} · {msg.receivedAt}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {selectedMessage && (
            <Card className="p-5 lg:col-span-7 space-y-4">
              <div className="border-b border-border pb-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {selectedMessage.author}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {platformLabel(selectedMessage.platform)} · {selectedMessage.receivedAt}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  来源作品：{selectedMessage.contentTitle}
                </p>
              </div>

              <div className="rounded-lg bg-muted/50 p-4 text-sm leading-relaxed text-foreground">
                {selectedMessage.message}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleGenerateAiReplies}
                  disabled={aiReplying}
                >
                  {aiReplying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  AI 智能拟稿
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRunRuleMatch(selectedMessage)}
                >
                  <Bot className="h-3.5 w-3.5" />
                  匹配关键词规则回复
                </Button>
              </div>

              {aiReplyError && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{aiReplyError}</span>
                </div>
              )}

              {aiCandidates.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    AI 候选回复（点击填入）
                  </p>
                  <div className="space-y-2">
                    {aiCandidates.map((cand, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setReplyDraft(cand.text)}
                        className="w-full rounded-lg border border-border bg-background p-3 text-left text-xs hover:border-primary transition-colors cursor-pointer"
                      >
                        <p className="font-medium text-primary">{cand.style}</p>
                        <p className="mt-1 text-foreground">{cand.text}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitReply} className="space-y-3 border-t border-border pt-3">
                <label htmlFor="fan-reply-box" className="block text-xs font-medium text-foreground">
                  回复正文
                </label>
                <Textarea
                  id="fan-reply-box"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="输入你的回复，或点击上方 AI 智能拟稿一键生成..."
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    <MessageSquare className="h-3.5 w-3.5" />
                    发送回复
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: Auto-Reply Rules */}
      {sectionTab === 'automation' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-7">
            <h3 className="text-sm font-semibold text-foreground border-b border-border pb-3">
              关键词自动回复策略
            </h3>
            <ul className="divide-y divide-border">
              {autoReplyRules.map((rule) => (
                <li key={rule.id} className="py-4 first:pt-3 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">{rule.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span>
                          范围：{rule.platform === 'all' ? '全平台' : platformLabel(rule.platform)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>关键词：{rule.keywords.join(' / ')}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          已触发 {rule.triggeredCount} 次
                        </span>
                      </p>
                      <p className="mt-2 rounded-md bg-muted/50 p-2.5 text-xs leading-relaxed text-foreground">
                        {rule.replyTemplate}
                      </p>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={() => onToggleRule(rule.id)}
                      ariaLabel={`开关自动回复规则「${rule.name}」`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5 lg:col-span-5 h-fit">
            <h3 className="text-sm font-semibold text-foreground">新建自动回复规则</h3>
            <form onSubmit={handleCreateRule} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="rule-name" className="block text-xs font-medium text-foreground">
                  规则名称
                </label>
                <Input
                  id="rule-name"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="例如：年终模板自动发放"
                  className="mt-1.5"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rule-kw" className="block text-xs font-medium text-foreground">
                    触发关键词（逗号分隔）
                  </label>
                  <Input
                    id="rule-kw"
                    value={ruleKeywords}
                    onChange={(e) => setRuleKeywords(e.target.value)}
                    placeholder="复盘, 模板, 资料"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <label htmlFor="rule-plat" className="block text-xs font-medium text-foreground">
                    生效平台
                  </label>
                  <Select
                    id="rule-plat"
                    value={rulePlatform}
                    onChange={(e) => setRulePlatform(e.target.value as PlatformKey | 'all')}
                    className="mt-1.5 w-full"
                  >
                    <option value="all">全平台通用</option>
                    {PLATFORM_LIST.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <label htmlFor="rule-tpl" className="block text-xs font-medium text-foreground">
                  自动回复话术
                </label>
                <Textarea
                  id="rule-tpl"
                  value={ruleTemplate}
                  onChange={(e) => setRuleTemplate(e.target.value)}
                  placeholder="命中关键词后自动发出的回复文案..."
                  className="mt-1.5"
                />
              </div>
              {ruleError && <p className="text-xs text-destructive">{ruleError}</p>}
              <Button type="submit" className="w-full">
                <Check className="h-4 w-4" />
                保存并启用规则
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* 3-Step Pre-Publish Studio Modal */}
      <PublishPrepDialog
        open={prepOpen}
        onOpenChange={(nextOpen) => {
          setPrepOpen(nextOpen);
          if (!nextOpen) {
            setEditingPost(null);
            onClearPrefillVideo();
          }
        }}
        initialPost={editingPost}
        prefillVideo={prefillVideo}
        videos={videos}
        autoReplyRules={autoReplyRules}
        creatorTone={creatorTone}
        defaultAutoPublish={defaultAutoPublish}
        onSave={handleSaveFromPrep}
      />
    </div>
  );
}
