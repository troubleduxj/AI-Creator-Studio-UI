import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Paperclip,
  PanelRightClose,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AssistantMessage,
  EditProposal,
  StudioAgent,
  StudioProject,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { Button, Input } from '../ui/primitives';

interface AiAssistantPanelProps {
  activeNav: NavSection;
  activeProject: StudioProject;
  agents: StudioAgent[];
  messages: AssistantMessage[];
  onSendMessage: (text: string) => void;
  onConfirmProposal: (messageId: string, proposal: EditProposal) => void;
  onRejectProposal: (messageId: string) => void;
  onNewConversation: () => void;
  onCollapse: () => void;
  onQuickNavigate: (nav: NavSection) => void;
}

const CONTEXT_LABEL: Record<NavSection, { title: string; agent: string; suggestions: string[] }> = {
  dashboard: {
    title: '创作首页 · 全局工作台',
    agent: '导演 Agent',
    suggestions: ['查看待审核任务', '为当前项目运行质检', '帮我优化开场节奏'],
  },
  projects: {
    title: '项目管理与模板库',
    agent: '导演 Agent',
    suggestions: ['推荐适合 9:16 的科普结构', '当前项目还缺哪些步骤'],
  },
  director: {
    title: 'AI 导演工作室 · 四阶段编排',
    agent: '导演 Agent',
    suggestions: ['自动生成 6 镜分镜', '检查脚本完整性', '自动装配五轨时间线'],
  },
  script: {
    title: '脚本工作室 · 5 段脚本上下文',
    agent: '编剧 Agent',
    suggestions: ['优化开场 3 秒 Hook', '检查语速与时长匹配', '自动生成中文字幕'],
  },
  storyboard: {
    title: '分镜工作室 · 镜头上下文',
    agent: '分镜 Agent',
    suggestions: ['给所有镜头添加淡入效果', '优化镜头衔接节奏', '自动匹配背景音乐'],
  },
  assets: {
    title: '素材中心 · 项目素材缺口分析',
    agent: '素材 Agent',
    suggestions: ['分析当前分镜缺少哪些素材', '自动匹配背景音乐'],
  },
  voiceover: {
    title: '配音工作室 · 旁白与音轨同步',
    agent: '配音 Agent',
    suggestions: ['调整旁白与画面同步', '自动消除静音片段'],
  },
  editor: {
    title: '视频剪辑 · 五轨时间线上下文',
    agent: '剪辑 Agent',
    suggestions: [
      '将开场缩短 2 秒',
      '删除第 3 个镜头',
      '给所有镜头添加淡入效果',
      '自动匹配背景音乐',
      '为视频添加中文字幕',
      '自动消除静音片段',
    ],
  },
  motion: {
    title: '动画工作室 · 动态图形上下文',
    agent: '动画 Agent',
    suggestions: ['给所有镜头添加淡入效果', '推荐科普开场主标题动效'],
  },
  subtitle: {
    title: '字幕工作室 · 时间轴字幕上下文',
    agent: '字幕 Agent',
    suggestions: ['为视频添加中文字幕', '检查 9:16 字幕越界风险'],
  },
  qc_export: {
    title: '质检与导出 · 成片检测上下文',
    agent: '质检 Agent',
    suggestions: ['自动消除静音片段', '调整旁白与画面同步', '检查导出参数建议'],
  },
  topics: {
    title: '选题与热点追踪',
    agent: '编剧 Agent',
    suggestions: ['提炼当前项目的短视频切入点', '检查脚本完整性'],
  },
  publish: {
    title: '发布管理 · 多平台分发',
    agent: '导演 Agent',
    suggestions: ['检查当前视频是否达到导出标准', '查看待审核任务'],
  },
  accounts: {
    title: '多平台账号矩阵',
    agent: '导演 Agent',
    suggestions: ['分析当前视频适配的发布平台'],
  },
  analytics: {
    title: '全网流量与收益复盘',
    agent: '导演 Agent',
    suggestions: ['结合完播率优化开场 3 秒'],
  },
  schedule: {
    title: '创作与发布日程规划',
    agent: '导演 Agent',
    suggestions: ['查看待审核任务'],
  },
  agents: {
    title: 'Agent 管理中心 · 9 角色协作',
    agent: '导演 Agent',
    suggestions: ['汇报当前所有 Agent 执行状态'],
  },
  tasks: {
    title: '任务中心 · 执行队列',
    agent: '导演 Agent',
    suggestions: ['汇总待确认任务清单'],
  },
  settings: {
    title: '系统与模型配置',
    agent: '导演 Agent',
    suggestions: ['说明模拟执行与服务端 AI 的区别'],
  },
};

export function AiAssistantPanel({
  activeNav,
  activeProject,
  agents,
  messages,
  onSendMessage,
  onConfirmProposal,
  onRejectProposal,
  onNewConversation,
  onCollapse,
  onQuickNavigate,
}: AiAssistantPanelProps) {
  const [input, setInput] = useState('');
  const [attachedRef, setAttachedRef] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ctx = CONTEXT_LABEL[activeNav] ?? CONTEXT_LABEL.dashboard;
  const activeAgentCount = useMemo(
    () => agents.filter((a) => a.status === 'running' || a.status === 'waiting_approval').length,
    [agents]
  );
  const waitingAgents = useMemo(
    () => agents.filter((a) => a.status === 'waiting_approval'),
    [agents]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const payload = attachedRef ? `[引用：${attachedRef}] ${trimmed}` : trimmed;
    onSendMessage(payload);
    setInput('');
    setAttachedRef(null);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    });
  }

  function handleQuickPrompt(prompt: string) {
    onSendMessage(prompt);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    });
  }

  return (
    <aside
      aria-label="AI Agent 助手面板"
      className="flex h-full w-full flex-col border-l border-border bg-card text-card-foreground"
    >
      {/* Top Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground whitespace-nowrap">
              AI Assistant
            </span>
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {ctx.agent} · {activeAgentCount > 0 ? `${activeAgentCount} 项协同中` : '全部就绪'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={onNewConversation}
            aria-label="新建 AI 对话"
            title="新建对话"
            className="h-8 w-8"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onCollapse}
            aria-label="折叠 AI 助手面板"
            title="折叠面板"
            className="h-8 w-8"
          >
            <PanelRightClose className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Current Project Context Strip */}
      <div className="shrink-0 border-b border-border bg-muted/40 px-4 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground truncate">{ctx.title}</span>
          <span className="font-mono tabular-nums shrink-0">{activeProject.aspectRatio}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-medium text-foreground">{activeProject.name}</span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
            {activeProject.timeline.duration.toFixed(0)}s · {activeProject.storyboard.length} 镜
          </span>
        </div>
        {waitingAgents.length > 0 && (
          <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-2 text-[11px]">
            <span className="truncate text-amber-600 dark:text-amber-400">
              待确认：{waitingAgents[0].name}（{waitingAgents[0].currentTask.slice(0, 14)}…）
            </span>
            <button
              type="button"
              onClick={() => onQuickNavigate(activeNav === 'qc_export' ? 'agents' : 'qc_export')}
              className="shrink-0 font-medium text-primary hover:underline cursor-pointer"
            >
              去处理
            </button>
          </div>
        )}
      </div>

      {/* Conversation History */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span>{msg.role === 'user' ? '你' : msg.agentName || 'AI 导演'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{msg.timestamp}</span>
              {msg.mode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{msg.mode === 'gemini' ? '真实 AI' : '模拟执行'}</span>
                </>
              )}
            </div>

            <div
              className={`max-w-[95%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-muted/40 text-foreground'
              }`}
            >
              <p className="whitespace-pre-line">{msg.content}</p>

              {/* Action Preview & Confirmation Block */}
              {msg.proposal && (
                <div className="mt-2.5 border-t border-border pt-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-foreground">操作预览</span>
                    <span
                      className={
                        msg.proposal.impactLevel === 'high'
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : 'text-primary font-medium'
                      }
                    >
                      {msg.proposal.impactLevel === 'high' ? '高影响 · 需确认' : '低风险 · 可直接应用'}
                    </span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-muted-foreground list-disc pl-4">
                    {msg.proposal.previewSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>

                  {msg.proposal.applied ? (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      已执行并写入当前工程时间线（支持撤销）
                    </p>
                  ) : msg.proposal.rejected ? (
                    <p className="text-[11px] text-muted-foreground">已取消该操作</p>
                  ) : (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => onConfirmProposal(msg.id, msg.proposal!)}
                        className="h-7 px-2.5 text-xs"
                      >
                        确认执行
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onRejectProposal(msg.id)}
                        className="h-7 px-2.5 text-xs"
                      >
                        取消
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Contextual Suggestion Actions */}
      <div className="shrink-0 border-t border-border px-4 py-2.5 space-y-2">
        <p className="text-[11px] font-medium text-muted-foreground">
          快捷指令（理解当前页面）
        </p>
        <div className="flex flex-wrap gap-1.5">
          {ctx.suggestions.slice(0, 4).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleQuickPrompt(item)}
              className="rounded-md border border-border bg-background px-2 py-1 text-[11px] text-foreground hover:bg-muted/80 transition-colors cursor-pointer text-left"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Input Area */}
      <form onSubmit={handleSubmit} className="shrink-0 border-t border-border p-3 space-y-2">
        {attachedRef && (
          <div className="flex items-center justify-between rounded-md bg-muted px-2.5 py-1 text-[11px] text-foreground">
            <span className="truncate">已附加：{attachedRef}</span>
            <button
              type="button"
              aria-label="移除附件引用"
              onClick={() => setAttachedRef(null)}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            aria-label="附加当前工程上下文"
            title="附加当前项目/时间线快照"
            onClick={() =>
              setAttachedRef(
                `${activeProject.name} (${activeProject.timeline.clips.length} 片段)`
              )
            }
          >
            <Paperclip className="h-4 w-4" />
          </Button>
          <Input
            aria-label="向 AI 助手发送指令"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeNav === 'editor'
                ? '输入剪辑指令，如：删除第 3 个镜头...'
                : '输入创作或优化指令...'
            }
            className="h-9 text-xs"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="发送指令"
            className="h-9 w-9 shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </aside>
  );
}
