import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Clapperboard,
  FileText,
  Film,
  LayoutTemplate,
  Plus,
  Sparkles,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  ContentLanguage,
  CreativeStyle,
  ProjectTemplate,
  StudioProject,
  VideoGenre,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { PROJECT_TEMPLATES } from '../../data/studioSeedData';
import { Button, SafeImage } from '../ui/primitives';

interface StudioHomeViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  sessionResetKey: number;
  onCreateProjectInHome: (params: {
    prompt: string;
    genre: VideoGenre;
    aspectRatio: AspectRatio;
    durationSec: number;
    language: ContentLanguage;
    style: CreativeStyle;
  }) => StudioProject;
  onOpenProject: (projectId: string, targetNav?: NavSection) => void;
  onNavigate: (nav: NavSection) => void;
}

interface HomeChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  projectSnapshot?: StudioProject;
}

interface StarterPrompt {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  prompt: string;
  genre: VideoGenre;
  aspectRatio: AspectRatio;
  durationSec: '30' | '60' | '90';
  style: CreativeStyle;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'starter-ai-sci',
    label: '制作 60 秒 AI 科普',
    icon: Sparkles,
    prompt: '制作一个关于人工智能未来发展的 60 秒知识科普短视频，节奏紧凑、观点清晰。',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: '60',
    style: '专业',
  },
  {
    id: 'starter-product',
    label: '产品 30 秒卖点速览',
    icon: Film,
    prompt: '制作一个 30 秒电影感智能硬件产品介绍短视频，突出核心卖点与使用前后对比。',
    genre: '产品介绍',
    aspectRatio: '9:16',
    durationSec: '30',
    style: '电影感',
  },
  {
    id: 'starter-vlog',
    label: '效率工作流 Vlog',
    icon: Video,
    prompt: '制作一个 90 秒横屏 Vlog，分享个人自媒体创作者如何用 AI 完成全流程内容生产。',
    genre: 'vlog',
    aspectRatio: '16:9',
    durationSec: '90',
    style: '极简',
  },
  {
    id: 'starter-story',
    label: '城市随笔观点短片',
    icon: Clapperboard,
    prompt: '制作一个 60 秒轻松叙事短片，聊聊数字时代创作者如何保持长期专注力。',
    genre: '故事',
    aspectRatio: '1:1',
    durationSec: '60',
    style: '轻松',
  },
];

const GENRES: VideoGenre[] = ['知识科普', '产品介绍', '故事', 'vlog', '其他'];
const RATIOS: AspectRatio[] = ['9:16', '16:9', '1:1'];
const STYLES: CreativeStyle[] = ['专业', '轻松', '电影感', '极简', '卡通'];
const LANGUAGES: ContentLanguage[] = ['中文', '英文'];

function getTimeStr() {
  return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export function StudioHomeView({
  projects,
  activeProjectId,
  sessionResetKey,
  onCreateProjectInHome,
  onOpenProject,
  onNavigate,
}: StudioHomeViewProps) {
  const [prompt, setPrompt] = useState('');
  const [genre, setGenre] = useState<VideoGenre>('知识科普');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [durationSec, setDurationSec] = useState<'30' | '60' | '90'>('60');
  const [style, setStyle] = useState<CreativeStyle>('专业');
  const [language, setLanguage] = useState<ContentLanguage>('中文');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [turns, setTurns] = useState<HomeChatTurn[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Reset conversation when user clicks top-bar "新建视频"
  useEffect(() => {
    if (sessionResetKey > 0) {
      setTurns([]);
      setPrompt('');
      setTemplatesOpen(false);
      setErrorMsg('');
      inputRef.current?.focus();
    }
  }, [sessionResetKey]);

  useEffect(() => {
    if (turns.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [turns.length]);

  function applyStarter(item: StarterPrompt) {
    setPrompt(item.prompt);
    setGenre(item.genre);
    setAspectRatio(item.aspectRatio);
    setDurationSec(item.durationSec);
    setStyle(item.style);
    setTemplatesOpen(false);
    setErrorMsg('');
    inputRef.current?.focus();
  }

  function applyTemplate(tpl: ProjectTemplate, launchImmediately: boolean) {
    const durKey = (
      tpl.durationSec <= 30 ? '30' : tpl.durationSec >= 90 ? '90' : '60'
    ) as '30' | '60' | '90';
    setGenre(tpl.genre);
    setAspectRatio(tpl.aspectRatio);
    setDurationSec(durKey);
    setStyle(tpl.style);
    setTemplatesOpen(false);
    setErrorMsg('');

    if (launchImmediately) {
      launchCreation(tpl.promptPreset, {
        genre: tpl.genre,
        aspectRatio: tpl.aspectRatio,
        durationSec: tpl.durationSec,
        language,
        style: tpl.style,
      });
    } else {
      setPrompt(tpl.promptPreset);
      inputRef.current?.focus();
    }
  }

  function launchCreation(
    text: string,
    override?: {
      genre: VideoGenre;
      aspectRatio: AspectRatio;
      durationSec: number;
      language: ContentLanguage;
      style: CreativeStyle;
    }
  ) {
    const clean = text.trim();
    if (clean.length < 4) {
      setErrorMsg('请简单描述你想制作的视频主题（至少 4 个字）');
      return;
    }

    const params = override ?? {
      genre,
      aspectRatio,
      durationSec: Number(durationSec),
      language,
      style,
    };
    const stamp = getTimeStr();
    const userTurn: HomeChatTurn = {
      id: `home-u-${Date.now()}`,
      role: 'user',
      content: clean,
      timestamp: stamp,
    };

    const created = onCreateProjectInHome({
      prompt: clean,
      ...params,
    });

    const assistantTurn: HomeChatTurn = {
      id: `home-a-${Date.now() + 1}`,
      role: 'assistant',
      content: `已为你创建视频工程《${created.name}》（${created.aspectRatio} · ${created.targetDurationSec}秒 · ${created.style}风格）。导演 Agent 已自动生成 5 段口播脚本、${created.storyboard.length} 个分镜和初始五轨时间线，你可以直接进入任意环节审阅或继续告诉我修改要求。`,
      timestamp: stamp,
      projectSnapshot: created,
    };

    setTurns((prev) => [...prev, userTurn, assistantTurn]);
    setPrompt('');
    setTemplatesOpen(false);
    setErrorMsg('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    launchCreation(prompt);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (prompt.trim()) {
        launchCreation(prompt);
      }
    }
  }

  function renderComposer(compact = false) {
    return (
      <form
        onSubmit={handleSubmit}
        className="w-full rounded-2xl border border-border bg-card shadow-sm transition-all duration-150 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15"
      >
        <label htmlFor="agent-home-prompt" className="sr-only">
          描述你想制作的视频创意
        </label>
        <textarea
          ref={inputRef}
          id="agent-home-prompt"
          rows={compact ? 2 : 3}
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            compact
              ? '继续描述新的视频想法，或调整比例、时长与风格...'
              : '描述你想制作的视频，例如：“制作一个关于人工智能发展趋势的 60 秒科普短视频”'
          }
          className={`w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none ${
            compact ? 'min-h-[60px]' : 'min-h-[96px]'
          }`}
        />

        {/* Inline Parameter Controls + Primary Send Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="视频类型"
              value={genre}
              onChange={(e) => setGenre(e.target.value as VideoGenre)}
              className="h-7 rounded-lg border border-transparent bg-muted/70 px-2 text-xs font-medium text-foreground hover:bg-muted focus:border-primary focus:outline-none cursor-pointer"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="视频比例"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="h-7 rounded-lg border border-transparent bg-muted/70 px-2 font-mono text-xs font-medium text-foreground hover:bg-muted focus:border-primary focus:outline-none cursor-pointer"
            >
              {RATIOS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              aria-label="视频时长"
              value={durationSec}
              onChange={(e) => setDurationSec(e.target.value as '30' | '60' | '90')}
              className="h-7 rounded-lg border border-transparent bg-muted/70 px-2 text-xs font-medium text-foreground hover:bg-muted focus:border-primary focus:outline-none cursor-pointer"
            >
              <option value="30">30 秒</option>
              <option value="60">60 秒</option>
              <option value="90">90 秒</option>
            </select>

            <select
              aria-label="创作风格"
              value={style}
              onChange={(e) => setStyle(e.target.value as CreativeStyle)}
              className="h-7 rounded-lg border border-transparent bg-muted/70 px-2 text-xs font-medium text-foreground hover:bg-muted focus:border-primary focus:outline-none cursor-pointer"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="内容语言"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ContentLanguage)}
              className="h-7 rounded-lg border border-transparent bg-muted/70 px-2 text-xs font-medium text-foreground hover:bg-muted focus:border-primary focus:outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="hidden sm:inline text-[11px] text-muted-foreground">
              Enter 发送
            </span>
            <Button
              type="submit"
              size="sm"
              aria-label="发送创作指令"
              className="h-8 rounded-lg px-3.5 text-xs font-medium"
            >
              <span>开始创作</span>
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>
    );
  }

  // Mode B: Active Agent Conversation View
  if (turns.length > 0) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-104px)] max-w-3xl flex-col justify-between animate-view-enter">
        {/* Minimal Conversation Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="font-medium text-foreground">AI 导演创作对话</span>
            <span aria-hidden="true">·</span>
            <span>模拟执行器已就绪</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => {
              setTurns([]);
              setPrompt('');
              setTemplatesOpen(false);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            新建对话
          </Button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 space-y-5 py-5 overflow-y-auto">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${
                turn.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {turn.role === 'user' ? (
                <div className="max-w-[82%] rounded-2xl bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
                  {turn.content}
                </div>
              ) : (
                <div className="w-full space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">导演 Agent</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{turn.timestamp}</span>
                    <span aria-hidden="true">·</span>
                    <span>模拟执行</span>
                  </div>

                  <p className="text-sm leading-relaxed text-foreground">{turn.content}</p>

                  {turn.projectSnapshot && (
                    <div className="rounded-xl border border-border bg-card p-4 space-y-3.5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-slate-950">
                          <SafeImage
                            src={turn.projectSnapshot.coverUrl}
                            alt={turn.projectSnapshot.name}
                            fallbackTitle={turn.projectSnapshot.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {turn.projectSnapshot.name}
                          </h3>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {turn.projectSnapshot.genre}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {turn.projectSnapshot.aspectRatio}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {turn.projectSnapshot.timeline.duration.toFixed(0)}s
                            </span>
                            <span aria-hidden="true"> · </span>
                            {turn.projectSnapshot.storyboard.length} 个分镜已同步至五轨时间线
                          </p>
                          <p className="mt-1.5 line-clamp-1 text-xs text-muted-foreground">
                            分镜预览：
                            {turn.projectSnapshot.storyboard
                              .slice(0, 3)
                              .map((s) => s.sceneName)
                              .join(' → ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <Button
                          size="sm"
                          onClick={() =>
                            onOpenProject(turn.projectSnapshot!.id, 'director')
                          }
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                          进入 AI 导演审核
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            onOpenProject(turn.projectSnapshot!.id, 'editor')
                          }
                        >
                          <Film className="h-3.5 w-3.5" aria-hidden="true" />
                          进入视频剪辑
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onOpenProject(turn.projectSnapshot!.id, 'script')
                          }
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          编辑脚本
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onOpenProject(turn.projectSnapshot!.id, 'storyboard')
                          }
                        >
                          <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                          查看分镜
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          <div ref={threadEndRef} />
        </div>

        {/* Bottom Sticky Composer */}
        <div className="pt-2 space-y-2">
          {errorMsg && <p className="text-xs text-destructive px-1">{errorMsg}</p>}
          {renderComposer(true)}
        </div>
      </div>
    );
  }

  // Mode A: Minimalist Centered Agent Start Screen
  return (
    <div className="mx-auto flex min-h-[calc(100vh-104px)] max-w-3xl flex-col justify-between animate-view-enter">
      {/* Main Centered Agent Composer Area */}
      <div className="my-auto py-8 sm:py-12 space-y-5">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground text-balance">
            今天想创作什么视频？
          </h2>
          <p className="text-sm text-muted-foreground">
            输入一句想法或选择下方场景，AI 导演将协同完成脚本、分镜、配音与多轨剪辑
          </p>
        </div>

        {/* Hero Agent Dialogue Input */}
        <div className="space-y-2">
          {renderComposer(false)}
          {errorMsg && (
            <p className="text-center text-xs text-destructive">{errorMsg}</p>
          )}
        </div>

        {/* Interactive Starter Prompt Tags & Template Trigger */}
        <div
          aria-label="快捷创作提示标签"
          className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2 pt-1"
        >
          {STARTER_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyStarter(item)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-muted/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Icon className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            aria-expanded={templatesOpen}
            onClick={() => setTemplatesOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              templatesOpen
                ? 'border-primary bg-accent text-accent-foreground'
                : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/70'
            }`}
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
            从模板创建
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assets')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:bg-muted/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            导入素材剪辑
          </button>
        </div>

        {/* Expandable Inline Template Picker */}
        {templatesOpen && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3 animate-view-enter">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-foreground">选择视频模板</h3>
                <span className="text-[11px] text-muted-foreground">
                  一键填入提示词或直接生成工程
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  全部模板
                </button>
                <button
                  type="button"
                  aria-label="收起模板选择"
                  onClick={() => setTemplatesOpen(false)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PROJECT_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center gap-3 rounded-lg border border-border/80 bg-background/70 p-2.5 hover:border-primary/50 transition-colors"
                >
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-slate-950">
                    <SafeImage
                      src={tpl.coverUrl}
                      alt={tpl.name}
                      fallbackTitle={tpl.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {tpl.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground font-mono tabular-nums">
                      {tpl.aspectRatio} · {tpl.durationSec}s · {tpl.style}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => applyTemplate(tpl, false)}
                        className="text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        填入提示词
                      </button>
                      <span className="text-border" aria-hidden="true">
                        |
                      </span>
                      <button
                        type="button"
                        onClick={() => applyTemplate(tpl, true)}
                        className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                      >
                        立即创建
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quiet Compact Recent Projects Strip */}
      {projects.length > 0 && (
        <section
          aria-label="最近视频项目"
          className="border-t border-border/70 pt-4 pb-2 space-y-2.5"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">继续最近项目</span>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              全部项目 ({projects.length})
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {projects.slice(0, 3).map((proj) => {
              const isCurrent = proj.id === activeProjectId;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj.id, 'editor')}
                  className={`flex items-center gap-2.5 rounded-xl border bg-card p-2 text-left transition-colors hover:bg-muted/60 cursor-pointer ${
                    isCurrent ? 'border-primary/50' : 'border-border'
                  }`}
                >
                  <div className="h-11 w-16 shrink-0 overflow-hidden rounded-md bg-slate-950">
                    <SafeImage
                      src={proj.coverUrl}
                      alt={proj.name}
                      fallbackTitle={proj.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">
                      {proj.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground font-mono tabular-nums">
                      {proj.aspectRatio} · {proj.timeline.duration.toFixed(0)}s · {proj.status}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
