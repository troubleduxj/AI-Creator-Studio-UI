import React, { useMemo, useState } from 'react';
import { Film, Layers, Plus, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type {
  MotionCategory,
  MotionOverlayItem,
  MotionTemplate,
  StudioProject,
  TimelineClip,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { MOTION_TEMPLATES } from '../../data/studioSeedData';
import { computeTimelineDuration } from '../../lib/studioEngine';
import { Button, Card, Input, SegmentedTabs } from '../ui/primitives';

interface MotionStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

export function MotionStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogTask,
}: MotionStudioViewProps) {
  const [category, setCategory] = useState<MotionCategory | '全部'>('全部');
  const [customTitle, setCustomTitle] = useState(project.name.slice(0, 16));

  const filteredTemplates = useMemo(
    () =>
      category === '全部'
        ? MOTION_TEMPLATES
        : MOTION_TEMPLATES.filter((t) => t.category === category),
    [category]
  );

  function handleUseTemplate(tpl: MotionTemplate) {
    const startSec = Math.round(project.timeline.playheadPosition * 10) / 10;
    const titleText = customTitle.trim() || tpl.previewLabel;

    const motionItem: MotionOverlayItem = {
      id: `mot-${Date.now()}`,
      templateId: tpl.id,
      name: tpl.name,
      kind: tpl.kind,
      category: tpl.category,
      titleText,
      subtitleText: tpl.previewMetric || tpl.kind,
      startTime: startSec,
      durationSec: tpl.durationSec,
    };

    const clip: TimelineClip = {
      id: `clip-v2-${motionItem.id}`,
      name: `${tpl.kind} · ${tpl.name}`,
      startTime: startSec,
      duration: tpl.durationSec,
      sourceStart: 0,
      sourceEnd: tpl.durationSec,
      trackId: 'track-v2',
      type: 'motion',
      overlayText: titleText,
    };

    const nextClips = [...project.timeline.clips, clip];
    onUpdateProject({
      ...project,
      motions: [...project.motions, motionItem],
      timeline: {
        ...project.timeline,
        clips: nextClips,
        duration: computeTimelineDuration(nextClips),
      },
      updatedAt: '刚刚',
    });
    onLogTask(`插入动态视觉模板：${tpl.name}`, '动画 Agent');
    toast.success(`已将「${tpl.name}」插入当前项目 V2 动画轨道`);
  }

  function handleRemoveMotion(id: string) {
    const nextClips = project.timeline.clips.filter((c) => c.id !== `clip-v2-${id}`);
    onUpdateProject({
      ...project,
      motions: project.motions.filter((m) => m.id !== id),
      timeline: {
        ...project.timeline,
        clips: nextClips,
        duration: computeTimelineDuration(nextClips),
      },
      updatedAt: '刚刚',
    });
    toast.success('已移除该动态视觉元素');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            动画工作室 · Motion Studio
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            动态标题、信息图表、数据可视化、关键帧与片头片尾模板，一键写入时间线 V2 轨道
          </p>
        </div>

        <Button size="sm" onClick={() => onNavigate('editor')}>
          <Film className="h-3.5 w-3.5" />
          前往时间线预览 V2 轨
        </Button>
      </div>

      {/* Filter & Custom Overlay Copy Bar */}
      <Card className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          ariaLabel="按风格筛选动画模板"
          value={category}
          onChange={setCategory}
          className="flex-nowrap overflow-x-auto"
          items={[
            { value: '全部', label: '全部', count: MOTION_TEMPLATES.length },
            { value: '科技感', label: '科技感' },
            { value: '商务', label: '商务' },
            { value: '新闻', label: '新闻' },
            { value: '科普', label: '科普' },
            { value: '极简', label: '极简' },
            { value: '电影感', label: '电影感' },
          ]}
        />

        <div className="flex items-center gap-2">
          <label htmlFor="motion-custom-text" className="text-xs text-muted-foreground whitespace-nowrap">
            自定义标题文字
          </label>
          <Input
            id="motion-custom-text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="输入动态图层文案..."
            className="h-8 w-52 text-xs"
          />
        </div>
      </Card>

      {/* Motion Templates Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredTemplates.map((tpl) => (
          <Card key={tpl.id} className="overflow-hidden flex flex-col">
            {/* Motion Live Graphic Preview Stage */}
            <div className="relative h-36 bg-slate-950 flex flex-col items-center justify-center p-4 overflow-hidden">
              <div
                className={`absolute inset-0 bg-gradient-to-br ${tpl.accentStyle} pointer-events-none`}
              />
              <div className="relative z-10 text-center space-y-1">
                <p className="font-mono text-[10px] tracking-wider text-cyan-300/90">
                  {tpl.kind} · {tpl.category}
                </p>
                <p className="text-base font-semibold tracking-tight text-white">
                  {tpl.previewLabel}
                </p>
                {tpl.previewMetric && (
                  <p className="font-mono text-lg font-bold tabular-nums text-cyan-300">
                    {tpl.previewMetric}
                  </p>
                )}
              </div>
              <span className="absolute bottom-2 right-2.5 font-mono text-[10px] tabular-nums text-slate-300">
                {tpl.durationSec}s
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{tpl.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {tpl.description}
                </p>
              </div>
              <div className="flex justify-end border-t border-border pt-2.5">
                <Button size="sm" onClick={() => handleUseTemplate(tpl)}>
                  <Plus className="h-3.5 w-3.5" />
                  使用模板
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Currently Applied Motion Layers in Active Project */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
            当前项目已应用动态图层 ({project.motions.length})
          </h3>
          <span className="text-xs text-muted-foreground">同步挂载在 V2 文字与动画轨道</span>
        </div>

        {project.motions.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3">
            尚未添加动态图层，点击上方任意模板的「使用模板」即可添加到当前播放头位置。
          </p>
        ) : (
          <div className="divide-y divide-border">
            {project.motions.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {m.name} · <span className="text-primary">{m.titleText}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {m.kind} · {m.category} · 起点{' '}
                    <span className="font-mono tabular-nums">{m.startTime}s</span> · 时长{' '}
                    <span className="font-mono tabular-nums">{m.durationSec}s</span>
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 hover:text-destructive"
                  aria-label={`删除动态图层 ${m.name}`}
                  onClick={() => handleRemoveMotion(m.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
