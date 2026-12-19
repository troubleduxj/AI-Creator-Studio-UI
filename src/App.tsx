import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bot,
  CalendarDays,
  Clapperboard,
  FileText,
  Film,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Menu,
  Mic,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Subtitles,
  Sun,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import type {
  AutoReplyRule,
  CreatorSettings,
  MultiPlatformScripts,
  NavSection,
  PlatformAccount,
  PlatformKey,
  PublishPost,
  ScheduleItem,
  TopicItem,
  TopicStatus,
  VideoProject,
  WorkbenchState,
} from './types/workbench';
import type {
  AgentRoleId,
  AspectRatio,
  ContentLanguage,
  CreativeStyle,
  EditProposal,
  StudioAgent,
  StudioAsset,
  StudioProject,
  StudioRuntimeSettings,
  StudioState,
  StudioTask,
  StudioTaskStatus,
  TimelineData,
  TimelineHistory,
  VideoGenre,
} from './types/studio';
import { INITIAL_WORKBENCH_STATE } from './data/seedData';
import { INITIAL_STUDIO_STATE } from './data/studioSeedData';
import {
  applyAiEditProposal,
  createStudioProjectFromPrompt,
  proposeAiEdit,
  pushHistory,
  runVideoQualityCheck,
  toPublishableVideoProject,
} from './lib/studioEngine';
import { Button, SafeImage, Select } from './components/ui/primitives';
import { AiAssistantPanel } from './components/studio/AiAssistantPanel';
import { StudioHomeView } from './components/studio/StudioHomeView';
import { ProjectsTemplatesView } from './components/studio/ProjectsTemplatesView';
import { DirectorStudioView } from './components/studio/DirectorStudioView';
import { ScriptStudioView } from './components/studio/ScriptStudioView';
import { StoryboardStudioView } from './components/studio/StoryboardStudioView';
import { StudioAssetsView } from './components/studio/StudioAssetsView';
import { VoiceStudioView } from './components/studio/VoiceStudioView';
import { VideoEditorView } from './components/studio/VideoEditorView';
import { MotionStudioView } from './components/studio/MotionStudioView';
import { SubtitleStudioView } from './components/studio/SubtitleStudioView';
import { QcExportView } from './components/studio/QcExportView';
import { AgentManagementView } from './components/studio/AgentManagementView';
import { TaskCenterView } from './components/studio/TaskCenterView';
import { StudioSettingsView } from './components/studio/StudioSettingsView';
import { TopicsView } from './components/views/TopicsView';
import { PublishView } from './components/views/PublishView';
import type { PublishPrepPayload } from './components/views/PublishPrepDialog';
import { AccountsView } from './components/views/AccountsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { ScheduleView } from './components/views/ScheduleView';

const WORKBENCH_STORAGE_KEY = 'moliu_creator_workbench_v1';
const STUDIO_STORAGE_KEY = 'ai_video_studio_state_v1';

interface NavGroup {
  title: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: '创作中心',
    items: [
      { id: 'dashboard', label: '创作首页', icon: LayoutDashboard },
      { id: 'projects', label: '项目与模板', icon: FolderOpen },
    ],
  },
  {
    title: 'AI 创作',
    items: [
      { id: 'director', label: 'AI 导演', icon: Sparkles },
      { id: 'script', label: '脚本工作室', icon: FileText },
      { id: 'storyboard', label: '分镜工作室', icon: Clapperboard },
      { id: 'assets', label: '素材中心', icon: FolderKanban },
      { id: 'voiceover', label: '配音工作室', icon: Mic },
    ],
  },
  {
    title: '视频制作',
    items: [
      { id: 'editor', label: '视频剪辑', icon: Film },
      { id: 'motion', label: '动画设计', icon: Wand2 },
      { id: 'subtitle', label: '字幕编辑', icon: Subtitles },
      { id: 'qc_export', label: '质检与导出', icon: ShieldCheck },
    ],
  },
  {
    title: '运营分发',
    items: [
      { id: 'topics', label: '选题与热点', icon: Lightbulb },
      { id: 'publish', label: '发布管理', icon: Send },
      { id: 'accounts', label: '账号管理', icon: Users },
      { id: 'analytics', label: '数据分析', icon: BarChart3 },
      { id: 'schedule', label: '日程规划', icon: CalendarDays },
    ],
  },
  {
    title: '管理中心',
    items: [
      { id: 'agents', label: 'Agent 管理', icon: Bot },
      { id: 'tasks', label: '任务中心', icon: ListChecks },
      { id: 'settings', label: '系统设置', icon: Settings },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

function loadWorkbenchState(): WorkbenchState {
  try {
    const raw = localStorage.getItem(WORKBENCH_STORAGE_KEY);
    if (!raw) return INITIAL_WORKBENCH_STATE;
    const parsed = JSON.parse(raw) as Partial<WorkbenchState>;
    return {
      ...INITIAL_WORKBENCH_STATE,
      ...parsed,
      settings: {
        ...INITIAL_WORKBENCH_STATE.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return INITIAL_WORKBENCH_STATE;
  }
}

function loadStudioState(): StudioState {
  try {
    const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return INITIAL_STUDIO_STATE;
    const parsed = JSON.parse(raw) as Partial<StudioState>;
    if (!parsed.projects || parsed.projects.length === 0) return INITIAL_STUDIO_STATE;
    return {
      ...INITIAL_STUDIO_STATE,
      ...parsed,
      studioSettings: {
        ...INITIAL_STUDIO_STATE.studioSettings,
        ...(parsed.studioSettings ?? {}),
      },
    };
  } catch {
    return INITIAL_STUDIO_STATE;
  }
}

function nowTimeStr() {
  return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [workbench, setWorkbench] = useState<WorkbenchState>(loadWorkbenchState);
  const [studio, setStudio] = useState<StudioState>(loadStudioState);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [homeSessionKey, setHomeSessionKey] = useState(0);
  const [pendingVideoExport, setPendingVideoExport] = useState<VideoProject | null>(null);

  // Per-session Undo/Redo stack for active project's timeline
  const [historyMap, setHistoryMap] = useState<Record<string, TimelineHistory>>({});

  // Persist Workbench State
  useEffect(() => {
    try {
      localStorage.setItem(WORKBENCH_STORAGE_KEY, JSON.stringify(workbench));
    } catch {
      // Ignore storage quota gracefully
    }
  }, [workbench]);

  // Persist Studio State
  useEffect(() => {
    if (!studio.studioSettings.autoSave) return;
    try {
      localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(studio));
    } catch {
      // Strip inline audio data URLs if quota exceeded
      try {
        const compact: StudioState = {
          ...studio,
          projects: studio.projects.map((p) => ({
            ...p,
            voiceovers: p.voiceovers.map(({ audioDataUrl: _a, ...rest }) => rest),
          })),
        };
        localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // Ignore gracefully
      }
    }
  }, [studio]);

  // Dual Light / Dark Theme handling (keeps both crisp Light and Dark styles!)
  const [resolvedDark, setResolvedDark] = useState(false);
  useEffect(() => {
    const mode = workbench.settings.theme;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = mode === 'dark' || (mode === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
      setResolvedDark(isDark);
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [workbench.settings.theme]);

  const activeProject = useMemo(
    () => studio.projects.find((p) => p.id === studio.activeProjectId) ?? studio.projects[0],
    [studio.projects, studio.activeProjectId]
  );

  const activeNavMeta = FLAT_NAV.find((item) => item.id === activeNav) ?? FLAT_NAV[0];
  const unreadMsgCount = workbench.messages.filter((m) => m.status === 'unread').length;
  const waitingTaskCount = studio.tasks.filter((t) => t.status === 'waiting_approval').length;

  const currentHistory = historyMap[activeProject.id] ?? { past: [], future: [] };

  // Combined videos list for PublishView Pre-Publish Studio
  const publishableVideos = useMemo(() => {
    const adapted = studio.projects.map(toPublishableVideoProject);
    return [...adapted, ...workbench.videos];
  }, [studio.projects, workbench.videos]);

  function toggleThemeQuick() {
    const nextTheme = resolvedDark ? 'light' : 'dark';
    setWorkbench((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme: nextTheme },
    }));
  }

  function handleNavigate(section: NavSection) {
    setActiveNav(section);
    setMobileNavOpen(false);
  }

  const appendTaskLog = useCallback(
    (name: string, agentName: string, type: StudioTask['type'] = '视频剪辑') => {
      const stamp = new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setStudio((prev) => {
        const proj = prev.projects.find((p) => p.id === prev.activeProjectId) ?? prev.projects[0];
        const newTask: StudioTask = {
          id: `task-${Date.now()}`,
          name,
          type,
          projectId: proj.id,
          projectName: proj.name,
          agentId: 'director',
          agentName,
          status: 'completed',
          progress: 100,
          startedAt: stamp,
          elapsedSec: 2,
          mode: 'simulation',
          logs: [`[${stamp}] ${agentName} 接收指令：${name}`, `[${stamp}] 已完成并写入当前统一工程`],
        };
        return {
          ...prev,
          tasks: [newTask, ...prev.tasks.slice(0, 29)],
        };
      });
    },
    []
  );

  // Unified Studio Project Mutation
  const handleUpdateProject = useCallback((updated: StudioProject) => {
    setStudio((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  }, []);

  // Timeline change with optional Undo stack recording
  const handleChangeTimeline = useCallback(
    (nextTimeline: TimelineData, recordHistory = false) => {
      setStudio((prev) => {
        const current = prev.projects.find((p) => p.id === prev.activeProjectId);
        if (!current) return prev;
        if (recordHistory) {
          setHistoryMap((hPrev) => ({
            ...hPrev,
            [current.id]: pushHistory(hPrev[current.id] ?? { past: [], future: [] }, current.timeline),
          }));
        }
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === current.id ? { ...p, timeline: nextTimeline, updatedAt: '刚刚' } : p
          ),
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    const hist = historyMap[activeProject.id];
    if (!hist || hist.past.length === 0) return;
    const previous = hist.past[hist.past.length - 1];
    setHistoryMap((prev) => ({
      ...prev,
      [activeProject.id]: {
        past: hist.past.slice(0, -1),
        future: [activeProject.timeline, ...hist.future.slice(0, 29)],
      },
    }));
    handleUpdateProject({ ...activeProject, timeline: previous, updatedAt: '刚刚' });
    toast.info('已撤销上一步时间线操作');
  }, [activeProject, historyMap, handleUpdateProject]);

  const handleRedo = useCallback(() => {
    const hist = historyMap[activeProject.id];
    if (!hist || hist.future.length === 0) return;
    const next = hist.future[0];
    setHistoryMap((prev) => ({
      ...prev,
      [activeProject.id]: {
        past: [...hist.past, activeProject.timeline],
        future: hist.future.slice(1),
      },
    }));
    handleUpdateProject({ ...activeProject, timeline: next, updatedAt: '刚刚' });
    toast.info('已重做时间线操作');
  }, [activeProject, historyMap, handleUpdateProject]);

  // Core Flow: Create a StudioProject in state (used by Home Agent Dialogue and Templates)
  function createProjectInStudio(params: {
    prompt: string;
    genre: VideoGenre;
    aspectRatio: AspectRatio;
    durationSec: number;
    language: ContentLanguage;
    style: CreativeStyle;
  }): StudioProject {
    const created = createStudioProjectFromPrompt(params);
    const stamp = nowTimeStr();
    setStudio((prev) => ({
      ...prev,
      projects: [created, ...prev.projects],
      activeProjectId: created.id,
      agents: prev.agents.map((a) =>
        a.id === 'director'
          ? {
              ...a,
              status: 'waiting_approval',
              currentTask: `《${created.name}》第 1 阶段创意策划待确认`,
              progress: 35,
              lastRunAt: `今天 ${stamp}`,
            }
          : a
      ),
      assistantMessages: [
        ...prev.assistantMessages,
        {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          agentName: '导演 Agent',
          content: `已根据你的主题创建新工程《${created.name}》（${created.aspectRatio} · ${created.targetDurationSec}s）。我已生成第 1 阶段创意策划、5 段脚本、6 个分镜以及初始时间线。请在 AI 导演工作室逐步确认通过。`,
          timestamp: stamp,
          mode: 'simulation',
        },
      ],
    }));
    appendTaskLog(`AI 导演初始化工程：${created.name}`, '导演 Agent', '脚本生成');
    return created;
  }

  function handleStartAiCreation(params: {
    prompt: string;
    genre: VideoGenre;
    aspectRatio: AspectRatio;
    durationSec: number;
    language: ContentLanguage;
    style: CreativeStyle;
  }) {
    const created = createProjectInStudio(params);
    setActiveNav('director');
    toast.success(`已创建工程《${created.name}》，进入 AI 导演工作室`);
  }

  function handleOpenProject(projectId: string, targetNav: NavSection = 'editor') {
    setStudio((prev) => ({ ...prev, activeProjectId: projectId }));
    setActiveNav(targetNav);
  }

  function handleDuplicateProject(projectId: string) {
    const source = studio.projects.find((p) => p.id === projectId);
    if (!source) return;
    const copy: StudioProject = {
      ...source,
      id: `proj-${Date.now()}`,
      name: `${source.name}（副本）`,
      updatedAt: '刚刚',
    };
    setStudio((prev) => ({
      ...prev,
      projects: [copy, ...prev.projects],
      activeProjectId: copy.id,
    }));
    toast.success(`已复制项目「${copy.name}」`);
  }

  function handleDeleteProject(projectId: string) {
    if (studio.projects.length <= 1) {
      toast.error('至少需要保留 1 个视频项目');
      return;
    }
    setStudio((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== projectId);
      return {
        ...prev,
        projects: remaining,
        activeProjectId:
          prev.activeProjectId === projectId ? remaining[0].id : prev.activeProjectId,
      };
    });
    toast.success('项目已删除');
  }

  // Contextual AI Assistant & Natural Language Edit Flow
  function handleSendAssistantMessage(text: string) {
    const stamp = nowTimeStr();
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user' as const,
      content: text,
      timestamp: stamp,
    };

    const isTimelineCommand =
      activeNav === 'editor' ||
      /删除第|缩短|淡入|背景音乐|BGM|中文字幕|字幕|静音|同步|对齐|剪辑/i.test(text);

    if (isTimelineCommand) {
      const proposal = proposeAiEdit(text, activeProject);
      const replyMsg = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant' as const,
        agentName: '剪辑 Agent',
        content: `${proposal.summary}。请查看下方操作预览，确认后立即作用到当前时间线。`,
        timestamp: stamp,
        mode: 'simulation' as const,
        proposal,
      };
      setStudio((prev) => ({
        ...prev,
        assistantMessages: [...prev.assistantMessages, userMsg, replyMsg],
      }));
      if (!assistantOpen) setAssistantOpen(true);
      return;
    }

    // General contextual advice across pages
    let replyText = `已读取当前工程《${activeProject.name}》（${activeProject.aspectRatio} · ${activeProject.timeline.duration.toFixed(0)}s）。`;
    if (/质检|审核|导出/i.test(text)) {
      const rep = runVideoQualityCheck(activeProject);
      replyText += `\n当前 9 项工程质检结果：${rep.passCount} 通过，${rep.warningCount} 警告，${rep.errorCount} 错误。建议前往「质检与导出」页面一键修复警告后封装导出。`;
    } else if (/任务|待审核|状态/i.test(text)) {
      const waiting = studio.agents.filter((a) => a.status === 'waiting_approval');
      replyText += `\n当前共有 ${waiting.length} 个 Agent 等待你确认：${
        waiting.map((w) => w.name).join('、') || '无待确认项'
      }。`;
    } else if (/模拟|真实|模型/i.test(text)) {
      replyText +=
        '\n当前工作台明确区分「模拟执行」与「真实 AI」：脚本/分镜/时间线剪辑与质检均内置零门槛模拟执行器，服务端配置密钥后也可在配音、选题脚本与发布合规审核中使用真实 Gemini 接口。';
    } else {
      replyText +=
        '\n你可以直接下达具体剪辑指令（如“将开场缩短 2 秒”“删除第 3 个镜头”“自动匹配背景音乐”），我会先展示变更预览再由你确认执行。';
    }

    setStudio((prev) => ({
      ...prev,
      assistantMessages: [
        ...prev.assistantMessages,
        userMsg,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          agentName: '导演 Agent',
          content: replyText,
          timestamp: stamp,
          mode: 'simulation',
        },
      ],
    }));
  }

  function handleConfirmProposal(messageId: string, proposal: EditProposal) {
    // Push current timeline into Undo stack before applying AI edit
    setHistoryMap((prev) => ({
      ...prev,
      [activeProject.id]: pushHistory(
        prev[activeProject.id] ?? { past: [], future: [] },
        activeProject.timeline
      ),
    }));

    const nextProject = applyAiEditProposal(activeProject, proposal);
    nextProject.qcReport = runVideoQualityCheck(nextProject);
    const stamp = nowTimeStr();

    setStudio((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === nextProject.id ? nextProject : p)),
      assistantMessages: [
        ...prev.assistantMessages.map((m) =>
          m.id === messageId && m.proposal
            ? { ...m, proposal: { ...m.proposal, applied: true } }
            : m
        ),
        {
          id: `a-done-${Date.now()}`,
          role: 'assistant',
          agentName: '剪辑 Agent',
          content: `执行完成：${proposal.summary}。当前工程总时长 ${nextProject.timeline.duration.toFixed(1)}s，如需回退可随时点击工具栏「撤销」。`,
          timestamp: stamp,
          mode: 'simulation',
        },
      ],
    }));
    appendTaskLog(`AI 剪辑执行：${proposal.command}`, '剪辑 Agent', '视频剪辑');
    toast.success('AI 剪辑操作已应用至时间线');
  }

  function handleRejectProposal(messageId: string) {
    setStudio((prev) => ({
      ...prev,
      assistantMessages: prev.assistantMessages.map((m) =>
        m.id === messageId && m.proposal
          ? { ...m, proposal: { ...m.proposal, rejected: true } }
          : m
      ),
    }));
    toast.info('已取消该 AI 操作');
  }

  // Asset Library handlers
  function handleAddStudioAsset(asset: Omit<StudioAsset, 'id' | 'createdAt'>) {
    setStudio((prev) => ({
      ...prev,
      assets: [{ ...asset, id: `sast-${Date.now()}`, createdAt: '刚刚' }, ...prev.assets],
    }));
  }

  function handleToggleAssetFavorite(id: string) {
    setStudio((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, favorite: !a.favorite } : a)),
    }));
  }

  function handleDeleteStudioAsset(id: string) {
    setStudio((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== id),
    }));
    toast.success('素材已移除');
  }

  // Agent & Task handlers
  function handleUpdateAgent(id: AgentRoleId, patch: Partial<StudioAgent>) {
    setStudio((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }

  function handleTriggerAgentRun(id: AgentRoleId) {
    const target = studio.agents.find((a) => a.id === id);
    if (!target) return;
    const stamp = nowTimeStr();
    handleUpdateAgent(id, {
      status: 'running',
      progress: 45,
      lastRunAt: `今天 ${stamp}`,
    });
    setTimeout(() => {
      setStudio((prev) => ({
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === id
            ? {
                ...a,
                status: 'completed',
                progress: 100,
                logs: [
                  {
                    id: `log-${Date.now()}`,
                    time: stamp,
                    message: `完成对《${activeProject.name}》的自动化检查与更新（模拟执行）`,
                    level: 'success',
                  },
                  ...a.logs,
                ],
              }
            : a
        ),
      }));
      appendTaskLog(`${target.name} 执行巡检任务`, target.name);
      toast.success(`${target.name} 已完成执行`);
    }, 550);
  }

  function handleUpdateTaskStatus(id: string, status: StudioTaskStatus, progress?: number) {
    setStudio((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, status, progress: progress ?? t.progress } : t
      ),
    }));
  }

  // Preserved Plan A Operations Domain Handlers (Topics, Publish, Accounts, Schedule)
  function handleAddTopic(topic: Omit<TopicItem, 'id' | 'createdAt'>) {
    const now = new Date().toISOString().slice(0, 10);
    setWorkbench((prev) => ({
      ...prev,
      topics: [{ ...topic, id: `top-${Date.now()}`, createdAt: now }, ...prev.topics],
    }));
  }

  function handleUpdateTopicStatus(id: string, status: TopicStatus) {
    setWorkbench((prev) => ({
      ...prev,
      topics: prev.topics.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  }

  function handleDeleteTopic(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== id),
    }));
    toast.success('选题已删除');
  }

  function handleSaveTopicScripts(id: string, scripts: MultiPlatformScripts) {
    setWorkbench((prev) => ({
      ...prev,
      topics: prev.topics.map((t) =>
        t.id === id ? { ...t, scripts, status: t.status === 'idea' ? 'scripting' : t.status } : t
      ),
    }));
  }

  function handleAddPost(post: Omit<PublishPost, 'id' | 'views' | 'likes' | 'comments' | 'revenue'>) {
    const newPost: PublishPost = {
      ...post,
      id: `post-${Date.now()}`,
      views: 0,
      likes: 0,
      comments: 0,
      revenue: 0,
    };
    setWorkbench((prev) => ({ ...prev, posts: [newPost, ...prev.posts] }));
  }

  function handleSavePrepPost(payload: PublishPrepPayload) {
    setWorkbench((prev) => {
      if (payload.id) {
        return {
          ...prev,
          posts: prev.posts.map((p) =>
            p.id === payload.id ? { ...p, ...payload } : p
          ),
        };
      }
      const created: PublishPost = {
        id: `post-${Date.now()}`,
        title: payload.title,
        summary: payload.summary,
        platforms: payload.platforms,
        status: payload.status,
        scheduledAt: payload.scheduledAt,
        autoPublish: payload.autoPublish,
        coverUrl: payload.coverUrl,
        linkedVideoId: payload.linkedVideoId,
        platformPackages: payload.platformPackages,
        review: payload.review,
        views: 0,
        likes: 0,
        comments: 0,
        revenue: 0,
      };
      const [datePart, timePart] = payload.scheduledAt.split(' ');
      const nextSchedules =
        payload.status === 'scheduled' && datePart
          ? [
              ...prev.schedules,
              {
                id: `sch-pub-${Date.now()}`,
                title: `定时发布：${payload.title}`,
                date: datePart,
                time: timePart || '19:30',
                category: '发布' as const,
                platform: payload.platforms[0],
                completed: false,
              },
            ]
          : prev.schedules;
      return {
        ...prev,
        posts: [created, ...prev.posts],
        schedules: nextSchedules,
      };
    });
  }

  function handlePublishNow(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      posts: prev.posts.map((p) =>
        p.id === id
          ? { ...p, status: 'published', views: p.views || 1280, likes: p.likes || 96 }
          : p
      ),
    }));
  }

  function handleDeletePost(id: string) {
    setWorkbench((prev) => ({ ...prev, posts: prev.posts.filter((p) => p.id !== id) }));
    toast.success('排期记录已删除');
  }

  function handleReplyMessage(id: string, replyText: string, mode: 'replied' | 'auto_replied') {
    setWorkbench((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === id ? { ...m, status: mode, replyText } : m)),
    }));
  }

  function handleToggleRule(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      autoReplyRules: prev.autoReplyRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  }

  function handleAddRule(rule: Omit<AutoReplyRule, 'id' | 'triggeredCount'>) {
    setWorkbench((prev) => ({
      ...prev,
      autoReplyRules: [
        { ...rule, id: `rule-${Date.now()}`, triggeredCount: 0 },
        ...prev.autoReplyRules,
      ],
    }));
  }

  function handleToggleAccountConnect(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === id
          ? { ...a, connected: !a.connected, lastSyncedAt: !a.connected ? '刚刚同步' : '已断开' }
          : a
      ),
    }));
  }

  function handleToggleAccountAutoSync(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, autoSync: !a.autoSync } : a)),
    }));
  }

  function handleToggleAccountAutoReply(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === id ? { ...a, autoReplyEnabled: !a.autoReplyEnabled } : a
      ),
    }));
  }

  function handleSyncAllAccounts() {
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setWorkbench((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.connected ? { ...a, followers: a.followers + 24, lastSyncedAt: stamp } : a
      ),
    }));
  }

  function handleAddAccount(acc: Omit<PlatformAccount, 'id' | 'lastSyncedAt'>) {
    setWorkbench((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...acc, id: `acc-${Date.now()}`, lastSyncedAt: '刚刚同步' }],
    }));
  }

  function handleAddSchedule(item: Omit<ScheduleItem, 'id' | 'completed'>) {
    setWorkbench((prev) => ({
      ...prev,
      schedules: [...prev.schedules, { ...item, id: `sch-${Date.now()}`, completed: false }],
    }));
  }

  function handleToggleSchedule(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s
      ),
    }));
  }

  function handleDeleteSchedule(id: string) {
    setWorkbench((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
    toast.success('日程已删除');
  }

  function handleResetAllDemoData() {
    localStorage.removeItem(WORKBENCH_STORAGE_KEY);
    localStorage.removeItem(STUDIO_STORAGE_KEY);
    setWorkbench(INITIAL_WORKBENCH_STATE);
    setStudio(INITIAL_STUDIO_STATE);
    setHistoryMap({});
    toast.success('已重置为初始演示工程与数据');
  }

  function renderSidebarNav(isMobile = false) {
    return (
      <div className="flex h-full flex-col justify-between bg-card text-card-foreground">
        {/* Brand Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Film className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-foreground leading-none">
                AI Video Studio
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                墨流个人工作空间
              </p>
            </div>
          </div>
          {isMobile && (
            <button
              type="button"
              aria-label="关闭侧边导航"
              onClick={() => setMobileNavOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="主功能导航"
          className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-0.5">
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold text-muted-foreground">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                const badgeCount =
                  item.id === 'publish'
                    ? unreadMsgCount
                    : item.id === 'tasks'
                      ? waitingTaskCount
                      : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-primary shrink-0">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Status & Creator Entry */}
        <div className="shrink-0 border-t border-border p-2.5 space-y-2">
          <div className="rounded-lg bg-muted/50 px-2.5 py-1.5 text-[10.5px] space-y-0.5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>AI 引擎</span>
              <span className="font-medium text-foreground">
                {studio.studioSettings.aiEngineMode === 'simulation' ? '本地模拟' : '混合模式'}
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>本地资源</span>
              <span className="font-mono tabular-nums text-foreground">
                {studio.projects.length} 工程 · {studio.studioSettings.cacheSizeMB}MB
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="flex w-full items-center gap-2 rounded-lg p-1 text-left hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <SafeImage
              src={workbench.settings.avatarUrl}
              alt={workbench.settings.displayName}
              className="h-7 w-7 shrink-0 rounded-full object-cover border border-border"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground leading-tight">
                {workbench.settings.displayName}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                偏好设置与主题切换
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Toaster position="top-center" richColors theme={resolvedDark ? 'dark' : 'light'} />

      {/* Left Pane: Fixed 220px Navigation Sidebar */}
      <aside className="hidden lg:block lg:w-[220px] lg:shrink-0 border-r border-border sticky top-0 h-screen">
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-950/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-64 max-w-[82vw] h-full border-r border-border shadow-xl animate-view-enter">
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      {/* Center Pane: Main Studio Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/95 backdrop-blur-xs px-4 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="打开导航菜单"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <h1 className="truncate text-sm font-semibold text-foreground whitespace-nowrap">
              {activeNavMeta.label}
            </h1>

            <span className="hidden md:inline text-muted-foreground" aria-hidden="true">
              /
            </span>

            <div className="hidden md:block">
              <Select
                aria-label="切换当前激活视频工程"
                value={activeProject.id}
                onChange={(e) =>
                  setStudio((prev) => ({ ...prev, activeProjectId: e.target.value }))
                }
                className="h-8 max-w-[230px] text-xs"
              >
                {studio.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    工程：{p.name} ({p.aspectRatio})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleThemeQuick}
              aria-label={resolvedDark ? '切换至明亮模式' : '切换至暗黑模式'}
              title={resolvedDark ? '切换至明亮模式' : '切换至暗黑模式'}
              className="h-8 w-8"
            >
              {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {activeNav !== 'dashboard' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAssistantOpen((v) => !v)}
                aria-label={assistantOpen ? '折叠 AI 助手面板' : '展开 AI 助手面板'}
                className="h-8 px-2.5 text-xs"
              >
                {assistantOpen ? (
                  <PanelRightClose className="h-3.5 w-3.5" />
                ) : (
                  <PanelRightOpen className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">AI 助手</span>
              </Button>
            )}

            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setHomeSessionKey((k) => k + 1);
                handleNavigate('dashboard');
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              新建视频
            </Button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-5 lg:p-6 min-w-0">
          {activeNav === 'dashboard' && (
            <StudioHomeView
              projects={studio.projects}
              activeProjectId={activeProject.id}
              sessionResetKey={homeSessionKey}
              onCreateProjectInHome={(params) => {
                const created = createProjectInStudio(params);
                toast.success(`已创建工程《${created.name}》`);
                return created;
              }}
              onOpenProject={handleOpenProject}
              onNavigate={handleNavigate}
            />
          )}

          {activeNav === 'projects' && (
            <ProjectsTemplatesView
              projects={studio.projects}
              activeProjectId={activeProject.id}
              onOpenProject={handleOpenProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onCreateFromTemplate={handleStartAiCreation}
            />
          )}

          {activeNav === 'director' && (
            <DirectorStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogAgentStep={(title, detail) =>
                appendTaskLog(`${title} · ${detail.slice(0, 20)}`, '导演 Agent', '脚本生成')
              }
            />
          )}

          {activeNav === 'script' && (
            <ScriptStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '脚本生成')}
            />
          )}

          {activeNav === 'storyboard' && (
            <StoryboardStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '图片生成')}
            />
          )}

          {activeNav === 'assets' && (
            <StudioAssetsView
              assets={studio.assets}
              project={activeProject}
              onAddAsset={handleAddStudioAsset}
              onToggleFavorite={handleToggleAssetFavorite}
              onDeleteAsset={handleDeleteStudioAsset}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '素材分析')}
            />
          )}

          {activeNav === 'voiceover' && (
            <VoiceStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '配音生成')}
            />
          )}

          {activeNav === 'editor' && (
            <VideoEditorView
              project={activeProject}
              assets={studio.assets}
              canUndo={currentHistory.past.length > 0}
              canRedo={currentHistory.future.length > 0}
              onChangeTimeline={handleChangeTimeline}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSendAiEditCommand={handleSendAssistantMessage}
              onNavigate={handleNavigate}
            />
          )}

          {activeNav === 'motion' && (
            <MotionStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '视频剪辑')}
            />
          )}

          {activeNav === 'subtitle' && (
            <SubtitleStudioView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={handleNavigate}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '字幕生成')}
            />
          )}

          {activeNav === 'qc_export' && (
            <QcExportView
              project={activeProject}
              exportDir={studio.studioSettings.exportDir}
              onUpdateProject={handleUpdateProject}
              onExportToPublishPrep={(proj) => {
                setPendingVideoExport(toPublishableVideoProject(proj));
                handleNavigate('publish');
                toast.info('已将导出成片同步至多平台发布准备台');
              }}
              onLogTask={(title, agent) => appendTaskLog(title, agent, '质量检测')}
            />
          )}

          {/* Preserved Plan A Operations Modules */}
          {activeNav === 'topics' && (
            <TopicsView
              topics={workbench.topics}
              hotTrends={workbench.hotTrends}
              defaultTone={workbench.settings.defaultTone}
              targetAudience={workbench.settings.targetAudience}
              onAddTopic={handleAddTopic}
              onUpdateTopicStatus={handleUpdateTopicStatus}
              onDeleteTopic={handleDeleteTopic}
              onSaveTopicScripts={handleSaveTopicScripts}
              onSendScriptToVoiceover={(title, scriptText) => {
                handleUpdateProject({
                  ...activeProject,
                  script: activeProject.script.map((s, idx) =>
                    idx === 2 ? { ...s, content: scriptText, narration: scriptText } : s
                  ),
                  updatedAt: '刚刚',
                });
                handleNavigate('voiceover');
                toast.success(`已将「${title}」导入当前工程配音工作室`);
              }}
              onSendScriptToPublish={(title, summary, platforms) => {
                handleAddPost({
                  title,
                  summary,
                  platforms,
                  status: 'scheduled',
                  scheduledAt: '2026-12-20 19:30',
                  autoPublish: workbench.settings.autoPublishDefault,
                });
                handleNavigate('publish');
                toast.success('已加入多平台定时发布队列');
              }}
            />
          )}

          {activeNav === 'publish' && (
            <PublishView
              posts={workbench.posts}
              videos={publishableVideos}
              messages={workbench.messages}
              autoReplyRules={workbench.autoReplyRules}
              creatorTone={workbench.settings.defaultTone}
              defaultAutoPublish={workbench.settings.autoPublishDefault}
              prefillVideo={pendingVideoExport}
              onClearPrefillVideo={() => setPendingVideoExport(null)}
              onSavePost={handleSavePrepPost}
              onPublishNow={handlePublishNow}
              onDeletePost={handleDeletePost}
              onReplyMessage={handleReplyMessage}
              onToggleRule={handleToggleRule}
              onAddRule={handleAddRule}
            />
          )}

          {activeNav === 'accounts' && (
            <AccountsView
              accounts={workbench.accounts}
              onToggleConnect={handleToggleAccountConnect}
              onToggleAutoSync={handleToggleAccountAutoSync}
              onToggleAutoReply={handleToggleAccountAutoReply}
              onSyncAll={handleSyncAllAccounts}
              onAddAccount={handleAddAccount}
            />
          )}

          {activeNav === 'analytics' && (
            <AnalyticsView
              accounts={workbench.accounts}
              posts={workbench.posts}
              revenueEntries={workbench.revenueEntries}
            />
          )}

          {activeNav === 'schedule' && (
            <ScheduleView
              schedules={workbench.schedules}
              onAddSchedule={handleAddSchedule}
              onToggleSchedule={handleToggleSchedule}
              onDeleteSchedule={handleDeleteSchedule}
            />
          )}

          {/* Management Center */}
          {activeNav === 'agents' && (
            <AgentManagementView
              agents={studio.agents}
              onUpdateAgent={handleUpdateAgent}
              onTriggerAgentRun={handleTriggerAgentRun}
            />
          )}

          {activeNav === 'tasks' && (
            <TaskCenterView
              tasks={studio.tasks}
              onUpdateTaskStatus={handleUpdateTaskStatus}
            />
          )}

          {activeNav === 'settings' && (
            <StudioSettingsView
              studioSettings={studio.studioSettings}
              creatorSettings={workbench.settings}
              onUpdateStudioSettings={(next: StudioRuntimeSettings) =>
                setStudio((prev) => ({ ...prev, studioSettings: next }))
              }
              onUpdateCreatorSettings={(next: CreatorSettings) =>
                setWorkbench((prev) => ({ ...prev, settings: next }))
              }
              onResetAllData={handleResetAllDemoData}
            />
          )}
        </main>
      </div>

      {/* Right Pane: Collapsible 320px Contextual AI Agent Assistant (hidden on Agent-first Home) */}
      {assistantOpen && activeNav !== 'dashboard' && (
        <div className="hidden xl:block xl:w-[320px] xl:shrink-0 sticky top-0 h-screen">
          <AiAssistantPanel
            activeNav={activeNav}
            activeProject={activeProject}
            agents={studio.agents}
            messages={studio.assistantMessages}
            onSendMessage={handleSendAssistantMessage}
            onConfirmProposal={handleConfirmProposal}
            onRejectProposal={handleRejectProposal}
            onNewConversation={() => {
              setStudio((prev) => ({
                ...prev,
                assistantMessages: [
                  {
                    id: `msg-reset-${Date.now()}`,
                    role: 'assistant',
                    agentName: '导演 Agent',
                    content: `已开启新对话，当前已绑定工程《${activeProject.name}》。请直接告诉我你想优化的环节。`,
                    timestamp: nowTimeStr(),
                    mode: 'simulation',
                  },
                ],
              }));
              toast.info('已开启新对话');
            }}
            onCollapse={() => setAssistantOpen(false)}
            onQuickNavigate={handleNavigate}
          />
        </div>
      )}
    </div>
  );
}
