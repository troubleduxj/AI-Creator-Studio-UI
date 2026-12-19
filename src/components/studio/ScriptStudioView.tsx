import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Expand,
  FileText,
  Mic,
  Minimize2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ScriptSection, StudioProject } from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import {
  analyzeScript,
  buildSubtitlesFromStoryboard,
  buildTimelineFromStoryboard,
} from '../../lib/studioEngine';
import { Button, Card, Input, Textarea } from '../ui/primitives';

interface ScriptStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

export function ScriptStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogTask,
}: ScriptStudioViewProps) {
  const [activeSecId, setActiveSecId] = useState<string>(project.script[0]?.id ?? '');
  const [toneMode, setToneMode] = useState<'专业克制' | '口语亲切' | '强节奏冲击'>('专业克制');

  const activeSection = useMemo(
    () => project.script.find((s) => s.id === activeSecId) ?? project.script[0],
    [project.script, activeSecId]
  );

  const analysis = useMemo(
    () => analyzeScript(project.script, project.targetDurationSec),
    [project.script, project.targetDurationSec]
  );

  function updateSection(id: string, patch: Partial<ScriptSection>) {
    const nextScript = project.script.map((s) => (s.id === id ? { ...s, ...patch } : s));
    onUpdateProject({
      ...project,
      script: nextScript,
      updatedAt: '刚刚',
    });
  }

  function applySectionAiAction(
    action: 'rewrite' | 'expand' | 'shorten' | 'tone' | 'narration' | 'visual'
  ) {
    if (!activeSection) return;
    const base = activeSection.content.trim();

    if (action === 'rewrite') {
      const next = `换个更抓人的表达：${base.replace(/^换个更抓人的表达：/, '')}`;
      updateSection(activeSection.id, { content: next, narration: next });
      toast.success('已完成 AI 改写（模拟执行）');
    } else if (action === 'expand') {
      const extra = ' 结合真实创作者的桌面场景来看，这种变化能在 1 周内带来肉眼可见的交付提速。';
      const next = base.includes(extra.trim()) ? base : `${base}${extra}`;
      updateSection(activeSection.id, {
        content: next,
        narration: next,
        estimatedSec: activeSection.estimatedSec + 4,
      });
      toast.success('已扩写细节案例（模拟执行）');
    } else if (action === 'shorten') {
      const next = base.length > 26 ? `${base.slice(0, Math.max(22, Math.floor(base.length * 0.7)))}。` : base;
      updateSection(activeSection.id, {
        content: next,
        narration: next,
        estimatedSec: Math.max(3, activeSection.estimatedSec - 2),
      });
      toast.success('已精简口播节奏（模拟执行）');
    } else if (action === 'tone') {
      const nextTone =
        toneMode === '专业克制'
          ? '口语亲切'
          : toneMode === '口语亲切'
            ? '强节奏冲击'
            : '专业克制';
      setToneMode(nextTone);
      const prefix =
        nextTone === '口语亲切'
          ? '跟大家聊个实在的：'
          : nextTone === '强节奏冲击'
            ? '注意看这个关键转折：'
            : '';
      const cleaned = base.replace(/^(跟大家聊个实在的：|注意看这个关键转折：)/, '');
      updateSection(activeSection.id, {
        content: `${prefix}${cleaned}`,
        narration: `${prefix}${cleaned}`,
      });
      toast.success(`已调整语气为「${nextTone}」（模拟执行）`);
    } else if (action === 'narration') {
      updateSection(activeSection.id, {
        narration: `（停顿 0.3 秒，语速平稳）${base.replace(/^（[^）]+）/, '')}`,
      });
      toast.success('已生成带节奏提示的旁白词（模拟执行）');
    } else if (action === 'visual') {
      updateSection(activeSection.id, {
        visualCue: `主镜头微距缓慢推进，右下角叠加简洁关键数字标注，配合「${activeSection.heading}」重点字幕。`,
      });
      toast.success('已生成对应画面与运镜描述（模拟执行）');
    }

    onLogTask(`脚本段落处理：${activeSection.heading}`, '编剧 Agent');
  }

  function handleSyncToStoryboard() {
    // Propagate script narration into storyboard shots cleanly
    const bodyParts = project.script
      .filter((s) => s.type !== 'title')
      .map((s) => s.narration.replace(/^（[^）]+）/, '').trim())
      .filter(Boolean);

    const updatedShots = project.storyboard.map((shot, idx) => ({
      ...shot,
      narration: bodyParts[idx % bodyParts.length] || shot.narration,
      subtitleText: (bodyParts[idx % bodyParts.length] || shot.subtitleText).slice(0, 18),
    }));

    const nextTimeline = buildTimelineFromStoryboard(updatedShots, project.timeline.tracks);
    const nextSubtitles = buildSubtitlesFromStoryboard(updatedShots);

    onUpdateProject({
      ...project,
      stage: 'storyboard',
      stageApprovals: { ...project.stageApprovals, script: true },
      storyboard: updatedShots,
      timeline: nextTimeline,
      subtitles: nextSubtitles,
      updatedAt: '刚刚',
    });
    onLogTask('从脚本自动同步生成分镜', '分镜 Agent');
    toast.success('已根据最新脚本同步更新分镜与字幕');
    onNavigate('storyboard');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            脚本工作室 · Script Studio
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            当前工程：{project.name} · 逐段精修标题、Hook、正文与 CTA，一键同步分镜与旁白
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onNavigate('voiceover')}>
            <Mic className="h-3.5 w-3.5" />
            导入配音工作室
          </Button>
          <Button size="sm" onClick={handleSyncToStoryboard}>
            <Clapperboard className="h-3.5 w-3.5" />
            生成分镜
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* 3-Column Script Studio Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Left: Section Outline Navigation */}
        <Card className="p-3.5 xl:col-span-3 space-y-2">
          <div className="flex items-center justify-between px-1.5">
            <h3 className="text-xs font-semibold text-muted-foreground">脚本章节结构</h3>
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {project.script.length} 段
            </span>
          </div>

          <nav aria-label="脚本章节导航" className="space-y-1">
            {project.script.map((sec, idx) => {
              const selected = sec.id === activeSection?.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSecId(sec.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground hover:bg-muted/60'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {idx + 1}. {sec.heading}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {sec.content.slice(0, 20)}...
                    </p>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
                    {sec.estimatedSec}s
                  </span>
                </button>
              );
            })}
          </nav>
        </Card>

        {/* Center: Section Rich Editor + AI Section Toolbar */}
        {activeSection && (
          <Card className="p-5 xl:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                <Input
                  aria-label="章节名称"
                  value={activeSection.heading}
                  onChange={(e) => updateSection(activeSection.id, { heading: e.target.value })}
                  className="h-8 w-56 text-sm font-semibold"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>语气：{toneMode}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeSection.content.length} 字</span>
              </div>
            </div>

            {/* AI Section Editing Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('rewrite')}
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                AI 改写
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('expand')}
              >
                <Expand className="h-3.5 w-3.5" />
                扩写
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('shorten')}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                缩写
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('tone')}
              >
                <Wand2 className="h-3.5 w-3.5" />
                调整语气
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('narration')}
              >
                生成旁白
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applySectionAiAction('visual')}
              >
                生成画面描述
              </Button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="script-content-input" className="block text-xs font-medium text-foreground">
                  脚本正文
                </label>
                <Textarea
                  id="script-content-input"
                  value={activeSection.content}
                  onChange={(e) =>
                    updateSection(activeSection.id, {
                      content: e.target.value,
                      narration: e.target.value,
                    })
                  }
                  rows={5}
                  className="mt-1.5 text-sm leading-relaxed"
                />
              </div>

              <div>
                <label htmlFor="script-narration-input" className="block text-xs font-medium text-foreground">
                  口播旁白词（供配音与字幕同步）
                </label>
                <Textarea
                  id="script-narration-input"
                  value={activeSection.narration}
                  onChange={(e) => updateSection(activeSection.id, { narration: e.target.value })}
                  rows={3}
                  className="mt-1.5 text-xs leading-relaxed"
                />
              </div>

              <div>
                <label htmlFor="script-visual-input" className="block text-xs font-medium text-foreground">
                  对应画面与镜头提示
                </label>
                <Textarea
                  id="script-visual-input"
                  value={activeSection.visualCue}
                  onChange={(e) => updateSection(activeSection.id, { visualCue: e.target.value })}
                  rows={2}
                  className="mt-1.5 text-xs leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="script-sec-est" className="block text-xs font-medium text-foreground">
                    预计时长（秒）
                  </label>
                  <Input
                    id="script-sec-est"
                    type="number"
                    min={2}
                    max={120}
                    value={activeSection.estimatedSec}
                    onChange={(e) =>
                      updateSection(activeSection.id, {
                        estimatedSec: Math.max(2, Number(e.target.value) || 5),
                      })
                    }
                    className="mt-1 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="script-emotion" className="block text-xs font-medium text-foreground">
                    情绪张力 ({activeSection.emotion}/100)
                  </label>
                  <input
                    id="script-emotion"
                    type="range"
                    min={20}
                    max={100}
                    value={activeSection.emotion}
                    onChange={(e) =>
                      updateSection(activeSection.id, { emotion: Number(e.target.value) })
                    }
                    className="mt-3 w-full accent-primary cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Right: Script Content Analytics */}
        <Card className="p-4 xl:col-span-3 space-y-4">
          <h3 className="text-sm font-semibold text-foreground">内容与节奏分析</h3>

          <div className="grid grid-cols-2 gap-3 border-y border-border py-3 text-xs">
            <div>
              <p className="text-muted-foreground">预计视频时长</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
                {analysis.estimatedDurationSec}s
              </p>
              <p className="text-[11px] text-muted-foreground">目标 {project.targetDurationSec}s</p>
            </div>
            <div>
              <p className="text-muted-foreground">文字数量</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
                {analysis.wordCount} 字
              </p>
              <p className="text-[11px] text-muted-foreground">语速 {analysis.paceLabel}</p>
            </div>
            <div>
              <p className="text-muted-foreground">平均语速</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                {analysis.paceWpm} 字/分
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">内容完整度</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {analysis.completenessPercent}%
              </p>
            </div>
          </div>

          {/* Emotion Curve Bar Chart */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">情绪变化曲线</p>
            <div className="flex h-20 items-end gap-2 rounded-lg border border-border bg-muted/30 p-3">
              {analysis.emotionCurve.map((pt, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-sm bg-primary/80 transition-all duration-200"
                    style={{ height: `${Math.max(18, pt.emotion)}%` }}
                    title={`${pt.heading}: ${pt.emotion}`}
                  />
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Viewer Attention Tips */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">观众注意力建议</p>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              {analysis.retentionTips.map((tip, i) => (
                <li key={i} className="rounded-lg bg-muted/40 p-2.5 text-foreground">
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}
