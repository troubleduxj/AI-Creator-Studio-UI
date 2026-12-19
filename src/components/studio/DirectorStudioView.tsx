import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clapperboard,
  Film,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ProjectStage, StudioProject } from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import {
  buildSubtitlesFromStoryboard,
  buildTimelineFromStoryboard,
  runVideoQualityCheck,
} from '../../lib/studioEngine';
import { Button, Card, Input, SafeImage, Textarea } from '../ui/primitives';

interface DirectorStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject, logMessage?: string) => void;
  onNavigate: (nav: NavSection) => void;
  onLogAgentStep: (stageName: string, detail: string) => void;
}

const STAGES: Array<{ id: Exclude<ProjectStage, 'exported'>; order: string; label: string; agent: string }> = [
  { id: 'brief', order: '01', label: '创意策划', agent: '导演 Agent' },
  { id: 'script', order: '02', label: '脚本生成', agent: '编剧 Agent' },
  { id: 'storyboard', order: '03', label: '分镜规划', agent: '分镜 Agent' },
  { id: 'production', order: '04', label: '视频制作', agent: '素材/配音/剪辑 Agent' },
];

export function DirectorStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogAgentStep,
}: DirectorStudioViewProps) {
  const initialStage: Exclude<ProjectStage, 'exported'> =
    project.stage === 'exported' ? 'production' : project.stage;
  const [activeStage, setActiveStage] = useState<Exclude<ProjectStage, 'exported'>>(initialStage);
  const [simulating, setSimulating] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<number>(project.stageApprovals.production ? 4 : 0);

  const stageIndex = STAGES.findIndex((s) => s.id === activeStage);

  function handleRegenerateStage() {
    setSimulating(true);
    setTimeout(() => {
      if (activeStage === 'brief') {
        const next: StudioProject = {
          ...project,
          brief: {
            ...project.brief,
            coreThesis: `${project.brief.coreThesis.replace(/（已优化版本）$/, '')}（已优化版本）`,
            viralAngles: [
              '首帧抛出反常识对比：“90% 的创作者还在手动剪辑，其实 AI 已经能串联全流程”',
              ...project.brief.viralAngles.slice(0, 1),
            ],
          },
          updatedAt: '刚刚',
        };
        onUpdateProject(next);
        onLogAgentStep('创意策划重新生成', '导演 Agent 已更新传播切入点与核心论点（模拟执行）');
      } else if (activeStage === 'script') {
        const nextScript = project.script.map((sec, idx) =>
          idx === 1
            ? {
                ...sec,
                narration: `别再把 AI 当成普通搜索引擎了。接下来 ${project.targetDurationSec} 秒，带你拆解真正改变创作效率的三大跃迁。`,
                content: `别再把 AI 当成普通搜索引擎了。接下来 ${project.targetDurationSec} 秒，带你拆解真正改变创作效率的三大跃迁。`,
              }
            : sec
        );
        onUpdateProject({ ...project, script: nextScript, updatedAt: '刚刚' });
        onLogAgentStep('脚本重新生成', '编剧 Agent 已重写高留存开场 Hook（模拟执行）');
      } else if (activeStage === 'storyboard') {
        const nextShots = project.storyboard.map((s) => ({
          ...s,
          assetStatus: 'ready' as const,
        }));
        const nextTimeline = buildTimelineFromStoryboard(nextShots, project.timeline.tracks);
        onUpdateProject({
          ...project,
          storyboard: nextShots,
          timeline: nextTimeline,
          subtitles: buildSubtitlesFromStoryboard(nextShots),
          updatedAt: '刚刚',
        });
        onLogAgentStep('分镜重新规划', `分镜 Agent 已校准 ${nextShots.length} 个镜头与时间线对齐（模拟执行）`);
      } else {
        handleRunProductionPipeline();
        return;
      }
      setSimulating(false);
      toast.success('已完成当前阶段 AI 重新生成（模拟执行）');
    }, 350);
  }

  function handleRunProductionPipeline() {
    setSimulating(true);
    setPipelineStep(1);
    setTimeout(() => setPipelineStep(2), 250);
    setTimeout(() => setPipelineStep(3), 500);
    setTimeout(() => {
      setPipelineStep(4);
      const nextTimeline = buildTimelineFromStoryboard(project.storyboard, project.timeline.tracks);
      const nextSubtitles = buildSubtitlesFromStoryboard(project.storyboard);
      const updated: StudioProject = {
        ...project,
        status: '可导出',
        stage: 'production',
        stageApprovals: { ...project.stageApprovals, production: true },
        timeline: nextTimeline,
        subtitles: nextSubtitles,
        updatedAt: '刚刚',
      };
      updated.qcReport = runVideoQualityCheck(updated);
      onUpdateProject(updated);
      onLogAgentStep(
        '视频制作流水线完成',
        '素材/配音/字幕/剪辑 Agent 已协同生成 5 轨时间线与 9 项质检报告（模拟执行）'
      );
      setSimulating(false);
      toast.success('素材、旁白、字幕与五轨时间线已自动装配完成');
    }, 750);
  }

  function handleApproveAndNext() {
    const nextApprovals = {
      ...project.stageApprovals,
      [activeStage]: true,
    };
    const nextStage: Exclude<ProjectStage, 'exported'> =
      stageIndex < STAGES.length - 1 ? STAGES[stageIndex + 1].id : 'production';

    let nextProject: StudioProject = {
      ...project,
      stage: nextStage,
      status: nextStage === 'production' ? '制作中' : '策划中',
      brief: activeStage === 'brief' ? { ...project.brief, approved: true } : project.brief,
      stageApprovals: nextApprovals,
      updatedAt: '刚刚',
    };

    if (activeStage === 'storyboard') {
      nextProject = {
        ...nextProject,
        timeline: buildTimelineFromStoryboard(nextProject.storyboard, nextProject.timeline.tracks),
        subtitles: buildSubtitlesFromStoryboard(nextProject.storyboard),
      };
    }

    onUpdateProject(nextProject);
    onLogAgentStep(
      `确认通过：${STAGES[stageIndex].label}`,
      `已确认第 ${stageIndex + 1} 阶段，推进至 ${STAGES[Math.min(stageIndex + 1, 3)].label}`
    );

    if (stageIndex < STAGES.length - 1) {
      setActiveStage(nextStage);
      toast.success(`已确认「${STAGES[stageIndex].label}」，进入「${STAGES[stageIndex + 1].label}」`);
    } else {
      toast.success('全部制作阶段已确认，可进入多轨剪辑或导出');
    }
  }

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Top Project Metadata Header */}
      <Card className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-foreground">{project.name}</h2>
            <span className="text-xs text-muted-foreground">
              {project.genre} · {project.aspectRatio} ·{' '}
              <span className="font-mono tabular-nums">{project.targetDurationSec}s</span> ·{' '}
              {project.style} · 已自动保存
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            导演 Agent 按四阶段串联全流程：每一阶段均支持 AI 自动生成、人工微调与确认通过
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => onNavigate('script')}>
            脚本工作室
          </Button>
          <Button variant="outline" size="sm" onClick={() => onNavigate('storyboard')}>
            分镜工作室
          </Button>
          <Button size="sm" onClick={() => onNavigate('editor')}>
            <Film className="h-3.5 w-3.5" />
            进入视频剪辑
          </Button>
        </div>
      </Card>

      {/* 4-Stage Stepper Bar */}
      <div
        role="tablist"
        aria-label="AI 导演四阶段进度"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        {STAGES.map((stage) => {
          const isActive = activeStage === stage.id;
          const approved = project.stageApprovals[stage.id];
          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveStage(stage.id)}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border-primary bg-accent/60'
                  : 'border-border bg-card hover:bg-muted/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-primary">{stage.order}</span>
                <span
                  className={
                    approved
                      ? 'flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400'
                      : 'text-[11px] text-muted-foreground'
                  }
                >
                  {approved && <Check className="h-3 w-3" aria-hidden="true" />}
                  {approved ? '已确认' : '待确认'}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-foreground">{stage.label}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{stage.agent}</p>
            </button>
          );
        })}
      </div>

      {/* Active Stage Workspace */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              第 {stageIndex + 1} 阶段：{STAGES[stageIndex].label}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              执行角色：{STAGES[stageIndex].agent} · 模式：模拟执行器（可直接手动编辑所有字段）
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={simulating}
              onClick={handleRegenerateStage}
            >
              {simulating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {activeStage === 'production' ? 'AI 自动装配时间线' : 'AI 重新生成'}
            </Button>
          </div>
        </div>

        {/* Stage 1: Creative Brief */}
        {activeStage === 'brief' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label htmlFor="brief-thesis" className="block text-xs font-medium text-foreground">
                  视频核心观点
                </label>
                <Textarea
                  id="brief-thesis"
                  value={project.brief.coreThesis}
                  onChange={(e) =>
                    onUpdateProject({
                      ...project,
                      brief: { ...project.brief, coreThesis: e.target.value },
                      updatedAt: '刚刚',
                    })
                  }
                  className="mt-1.5 text-xs"
                  rows={3}
                />
              </div>

              <div>
                <label htmlFor="brief-audience" className="block text-xs font-medium text-foreground">
                  目标受众
                </label>
                <Input
                  id="brief-audience"
                  value={project.brief.targetAudience}
                  onChange={(e) =>
                    onUpdateProject({
                      ...project,
                      brief: { ...project.brief, targetAudience: e.target.value },
                      updatedAt: '刚刚',
                    })
                  }
                  className="mt-1.5 text-xs"
                />
              </div>

              <div>
                <label htmlFor="brief-style" className="block text-xs font-medium text-foreground">
                  创作风格定位
                </label>
                <Input
                  id="brief-style"
                  value={project.brief.creativeStyle}
                  onChange={(e) =>
                    onUpdateProject({
                      ...project,
                      brief: { ...project.brief, creativeStyle: e.target.value },
                      updatedAt: '刚刚',
                    })
                  }
                  className="mt-1.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-foreground">内容节奏结构</p>
                <ul className="mt-2 space-y-2">
                  {project.brief.contentStructure.map((line, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-medium text-foreground">高传播切入角度</p>
                <ul className="mt-2 space-y-2">
                  {project.brief.viralAngles.map((angle, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground"
                    >
                      {angle}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Stage 2: Script Preview & Quick Edit */}
        {activeStage === 'script' && (
          <div className="space-y-3">
            {project.script.map((sec) => (
              <div
                key={sec.id}
                className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{sec.heading}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    预计 {sec.estimatedSec}s
                  </span>
                </div>
                <Textarea
                  aria-label={`编辑${sec.heading}`}
                  value={sec.narration}
                  onChange={(e) =>
                    onUpdateProject({
                      ...project,
                      script: project.script.map((item) =>
                        item.id === sec.id
                          ? { ...item, narration: e.target.value, content: e.target.value }
                          : item
                      ),
                      updatedAt: '刚刚',
                    })
                  }
                  rows={2}
                  className="min-h-[64px] text-xs"
                />
              </div>
            ))}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => onNavigate('script')}>
                在完整脚本工作室中精修
              </Button>
            </div>
          </div>
        )}

        {/* Stage 3: Storyboard Grid */}
        {activeStage === 'storyboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {project.storyboard.map((shot) => (
                <div
                  key={shot.id}
                  className="overflow-hidden rounded-lg border border-border bg-background flex flex-col"
                >
                  <div className="relative h-36 bg-slate-950">
                    <SafeImage
                      src={shot.thumbnailUrl}
                      alt={shot.sceneName}
                      fallbackTitle={shot.sceneName}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-white">
                      <span className="font-mono tabular-nums">
                        镜头 {String(shot.order).padStart(2, '0')} · {shot.shotType}
                      </span>
                      <span className="font-mono tabular-nums">{shot.durationSec}s</span>
                    </div>
                  </div>
                  <div className="p-3 space-y-1.5 text-xs flex-1">
                    <p className="font-semibold text-foreground">{shot.sceneName}</p>
                    <p className="text-muted-foreground line-clamp-2">{shot.visualDescription}</p>
                    <p className="text-foreground line-clamp-2 border-t border-border pt-1.5">
                      旁白：{shot.narration}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      素材：{shot.requiredAsset} · 提示词：{shot.imagePrompt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => onNavigate('storyboard')}>
                <Clapperboard className="h-3.5 w-3.5" />
                进入分镜工作室拖拽编排
              </Button>
            </div>
          </div>
        )}

        {/* Stage 4: Automated Video Production Pipeline */}
        {activeStage === 'production' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              {[
                { idx: 1, title: '素材准备与匹配', desc: `${project.storyboard.length} 个分镜素材就绪`, agent: '素材 Agent' },
                { idx: 2, title: '模拟旁白合成', desc: `${project.voiceovers.length} 条口播音轨已挂载`, agent: '配音 Agent' },
                { idx: 3, title: '字幕时间轴对齐', desc: `${project.subtitles.length} 条字幕同步生成`, agent: '字幕 Agent' },
                { idx: 4, title: '五轨时间线装配', desc: `${project.timeline.clips.length} 个片段 · ${project.timeline.duration.toFixed(0)}s`, agent: '剪辑 Agent' },
              ].map((step) => {
                const done = pipelineStep >= step.idx || project.stageApprovals.production;
                const active = simulating && pipelineStep === step.idx;
                return (
                  <div
                    key={step.idx}
                    className={`rounded-lg border p-3.5 space-y-1.5 ${
                      done ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-border bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">{step.agent}</span>
                      {active ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      ) : done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <span className="font-mono text-[11px] text-muted-foreground">待执行</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-foreground">{step.title}</p>
                    <p className="text-xs text-muted-foreground">{step.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  多轨工程已准备就绪，随时进入专业剪辑与质量检测
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  你可以先执行一次自动装配刷新时间线，再进入剪辑器微调镜头或直接前往导出质检。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleRunProductionPipeline}>
                  <Sparkles className="h-3.5 w-3.5" />
                  一键自动装配时间线
                </Button>
                <Button size="sm" onClick={() => onNavigate('editor')}>
                  <Film className="h-3.5 w-3.5" />
                  进入视频剪辑工作台
                </Button>
                <Button variant="outline" size="sm" onClick={() => onNavigate('qc_export')}>
                  质检与导出
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Footer Stage Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            variant="outline"
            disabled={stageIndex === 0}
            onClick={() => setActiveStage(STAGES[Math.max(0, stageIndex - 1)].id)}
          >
            <ArrowLeft className="h-4 w-4" />
            返回上一步
          </Button>

          <div className="flex items-center gap-2">
            {stageIndex < STAGES.length - 1 ? (
              <Button onClick={handleApproveAndNext}>
                确认通过并继续下一阶段
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => onNavigate('editor')}>
                确认成片结构并进入视频剪辑
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
