import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  GitMerge,
  GripVertical,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { StoryboardShot, StudioProject } from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import {
  buildSubtitlesFromStoryboard,
  buildTimelineFromStoryboard,
  STUDIO_VISUALS,
} from '../../lib/studioEngine';
import { Button, Card, Dialog, Input, SafeImage, Select, Textarea } from '../ui/primitives';

interface StoryboardStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

const IMAGE_POOL = [
  STUDIO_VISUALS.neuralFuture,
  STUDIO_VISUALS.aiWorkflow,
  STUDIO_VISUALS.creatorDesk,
  STUDIO_VISUALS.roboticsLab,
  STUDIO_VISUALS.workspaceVlog,
  STUDIO_VISUALS.cityWalk,
];

export function StoryboardStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogTask,
}: StoryboardStudioViewProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [editingShot, setEditingShot] = useState<StoryboardShot | null>(null);

  const totalDuration = useMemo(
    () => project.storyboard.reduce((sum, s) => sum + s.durationSec, 0),
    [project.storyboard]
  );
  const readyCount = useMemo(
    () => project.storyboard.filter((s) => s.assetStatus === 'ready').length,
    [project.storyboard]
  );
  const assetPercent =
    project.storyboard.length > 0 ? Math.round((readyCount / project.storyboard.length) * 100) : 0;

  function commitStoryboard(nextShots: StoryboardShot[], syncTimeline = true) {
    const ordered = nextShots.map((s, idx) => ({ ...s, order: idx + 1 }));
    const nextTimeline = syncTimeline
      ? buildTimelineFromStoryboard(ordered, project.timeline.tracks)
      : project.timeline;
    const nextSubtitles = syncTimeline
      ? buildSubtitlesFromStoryboard(ordered)
      : project.subtitles;

    onUpdateProject({
      ...project,
      storyboard: ordered,
      timeline: nextTimeline,
      subtitles: nextSubtitles,
      updatedAt: '刚刚',
    });
  }

  function handleAddShot() {
    const nextIndex = project.storyboard.length + 1;
    const created: StoryboardShot = {
      id: `shot-${Date.now()}`,
      order: nextIndex,
      sceneName: `新增镜头 ${String(nextIndex).padStart(2, '0')}`,
      shotType: '中景',
      cameraMove: '缓慢推轨 Dolly In',
      visualDescription: '补充主题关键画面，突出主体结构与光影层次。',
      narration: '补充该镜头的口播解说内容。',
      subtitleText: `镜头 ${nextIndex} 重点提示`,
      durationSec: 8,
      requiredAsset: '待生成或绑定参考画面',
      imagePrompt: 'Minimalist studio documentary shot, clean lighting',
      thumbnailUrl: IMAGE_POOL[nextIndex % IMAGE_POOL.length],
      assetStatus: 'ready',
      transition: 'dissolve',
    };
    commitStoryboard([...project.storyboard, created]);
    toast.success('已新增分镜镜头并同步时间线');
  }

  function handleDeleteShot(id: string) {
    if (project.storyboard.length <= 1) {
      toast.error('至少需要保留 1 个分镜镜头');
      return;
    }
    commitStoryboard(project.storyboard.filter((s) => s.id !== id));
    toast.success('已删除该镜头并重新编号');
  }

  function handleMoveShot(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= project.storyboard.length) return;
    const copy = [...project.storyboard];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    commitStoryboard(copy);
  }

  function handleDropOnShot(targetId: string) {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = project.storyboard.findIndex((s) => s.id === draggedId);
    const toIdx = project.storyboard.findIndex((s) => s.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...project.storyboard];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedId(null);
    commitStoryboard(copy);
    toast.success('已调整镜头顺序并同步时间线');
  }

  function handleSplitShot(shot: StoryboardShot) {
    const halfA = Math.max(2, Math.floor(shot.durationSec / 2));
    const halfB = Math.max(2, shot.durationSec - halfA);
    const splitA: StoryboardShot = {
      ...shot,
      sceneName: `${shot.sceneName}（前半）`,
      durationSec: halfA,
    };
    const splitB: StoryboardShot = {
      ...shot,
      id: `${shot.id}-b-${Date.now()}`,
      sceneName: `${shot.sceneName}（后半）`,
      durationSec: halfB,
      thumbnailUrl: IMAGE_POOL[(shot.order + 2) % IMAGE_POOL.length],
    };
    const next = project.storyboard.flatMap((s) => (s.id === shot.id ? [splitA, splitB] : [s]));
    commitStoryboard(next);
    toast.success(`已将「${shot.sceneName}」拆分为 2 个镜头`);
  }

  function handleMergeWithNext(index: number) {
    if (index >= project.storyboard.length - 1) return;
    const curr = project.storyboard[index];
    const next = project.storyboard[index + 1];
    const merged: StoryboardShot = {
      ...curr,
      sceneName: `${curr.sceneName} + ${next.sceneName}`.slice(0, 22),
      visualDescription: `${curr.visualDescription} 随后衔接：${next.visualDescription}`,
      narration: `${curr.narration} ${next.narration}`,
      durationSec: curr.durationSec + next.durationSec,
    };
    const copy = [...project.storyboard];
    copy.splice(index, 2, merged);
    commitStoryboard(copy);
    toast.success('已合并相邻两个镜头');
  }

  function handleAiRegenImage(shot: StoryboardShot) {
    const nextUrl = IMAGE_POOL[(IMAGE_POOL.indexOf(shot.thumbnailUrl) + 1) % IMAGE_POOL.length];
    commitStoryboard(
      project.storyboard.map((s) =>
        s.id === shot.id ? { ...s, thumbnailUrl: nextUrl, assetStatus: 'ready' } : s
      )
    );
    onLogTask(`AI 重绘分镜画面：镜头 ${shot.order}`, '分镜 Agent');
    toast.success(`镜头 ${shot.order} 画面已重新生成（模拟执行）`);
  }

  function handleAiOptimizeDesc(shot: StoryboardShot) {
    commitStoryboard(
      project.storyboard.map((s) =>
        s.id === shot.id
          ? {
              ...s,
              visualDescription: `${s.visualDescription.replace(/（运镜强化）$/, '')}，前景虚化衬托核心主体，冷灰光线凸显质感（运镜强化）`,
            }
          : s
      ),
      false
    );
    onLogTask(`AI 优化镜头描述：镜头 ${shot.order}`, '分镜 Agent');
    toast.success(`已优化镜头 ${shot.order} 的画面与运镜描述`);
  }

  function handleSaveEditedShot(e: React.FormEvent) {
    e.preventDefault();
    if (!editingShot) return;
    commitStoryboard(
      project.storyboard.map((s) => (s.id === editingShot.id ? editingShot : s))
    );
    setEditingShot(null);
    toast.success('分镜修改已保存并同步时间线');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Top Stats & Actions Bar */}
      <Card className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            分镜工作室 · Storyboard Studio
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            总镜头数{' '}
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {project.storyboard.length} 镜
            </span>
            <span aria-hidden="true"> · </span>
            预计总时长{' '}
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {totalDuration}s
            </span>
            <span aria-hidden="true"> · </span>
            素材完成度{' '}
            <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {assetPercent}% ({readyCount}/{project.storyboard.length})
            </span>
            <span aria-hidden="true"> · </span>
            支持拖拽卡片调整镜头顺序
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleAddShot}>
            <Plus className="h-3.5 w-3.5" />
            新增镜头
          </Button>
          <Button size="sm" onClick={() => onNavigate('editor')}>
            <Film className="h-3.5 w-3.5" />
            进入视频剪辑
          </Button>
        </div>
      </Card>

      {/* Storyboard Card Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {project.storyboard.map((shot, idx) => (
          <Card
            key={shot.id}
            draggable
            onDragStart={() => setDraggedId(shot.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDropOnShot(shot.id)}
            className={`overflow-hidden flex flex-col transition-all duration-150 ${
              draggedId === shot.id ? 'opacity-60 ring-2 ring-primary' : ''
            }`}
          >
            {/* Card Header Strip */}
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground cursor-grab shrink-0" aria-hidden="true" />
                <span className="font-mono font-semibold tabular-nums text-primary">
                  #{String(shot.order).padStart(2, '0')}
                </span>
                <span className="truncate font-semibold text-foreground">{shot.sceneName}</span>
              </div>
              <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                {shot.durationSec}s
              </span>
            </div>

            {/* Shot Thumbnail */}
            <div className="relative h-40 w-full bg-slate-950">
              <SafeImage
                src={shot.thumbnailUrl}
                alt={shot.sceneName}
                fallbackTitle={shot.sceneName}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white">
                <span>
                  {shot.shotType} · {shot.cameraMove}
                </span>
                <span
                  className={
                    shot.assetStatus === 'ready' ? 'text-emerald-300' : 'text-amber-300'
                  }
                >
                  {shot.assetStatus === 'ready' ? '素材就绪' : '待补全'}
                </span>
              </div>
            </div>

            {/* Shot Copy & Controls */}
            <div className="flex flex-1 flex-col justify-between p-3.5 space-y-3 text-xs">
              <div className="space-y-2">
                <div>
                  <span className="text-[11px] text-muted-foreground">画面描述</span>
                  <p className="mt-0.5 text-foreground leading-relaxed line-clamp-2">
                    {shot.visualDescription}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground">对应旁白</span>
                  <p className="mt-0.5 text-foreground leading-relaxed line-clamp-2">
                    {shot.narration}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => handleAiRegenImage(shot)}
                  >
                    <RefreshCw className="h-3 w-3" />
                    AI 重绘画面
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => handleAiOptimizeDesc(shot)}
                  >
                    <Sparkles className="h-3 w-3" />
                    AI 优化描述
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => setEditingShot(shot)}
                  >
                    编辑
                  </Button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`镜头 ${shot.order} 前移`}
                      disabled={idx === 0}
                      onClick={() => handleMoveShot(idx, -1)}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`镜头 ${shot.order} 后移`}
                      disabled={idx === project.storyboard.length - 1}
                      onClick={() => handleMoveShot(idx, 1)}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`拆分镜头 ${shot.order}`}
                      title="拆分镜头"
                      onClick={() => handleSplitShot(shot)}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`合并镜头 ${shot.order} 与下一镜`}
                      title="与下一镜合并"
                      disabled={idx === project.storyboard.length - 1}
                      onClick={() => handleMergeWithNext(idx)}
                    >
                      <GitMerge className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 hover:text-destructive"
                    aria-label={`删除镜头 ${shot.order}`}
                    onClick={() => handleDeleteShot(shot.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Bottom Next Action Bar */}
      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Button variant="outline" onClick={() => onNavigate('assets')}>
          去素材中心核查素材缺口
        </Button>
        <Button onClick={() => onNavigate('editor')}>
          <Film className="h-4 w-4" />
          进入视频剪辑工作台
        </Button>
      </div>

      {/* Edit Shot Modal */}
      <Dialog
        open={Boolean(editingShot)}
        onOpenChange={(open) => {
          if (!open) setEditingShot(null);
        }}
        title={editingShot ? `编辑镜头 #${String(editingShot.order).padStart(2, '0')}` : '编辑镜头'}
      >
        {editingShot && (
          <form onSubmit={handleSaveEditedShot} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-shot-name" className="block text-xs font-medium text-foreground">
                  场景名称
                </label>
                <Input
                  id="edit-shot-name"
                  value={editingShot.sceneName}
                  onChange={(e) => setEditingShot({ ...editingShot, sceneName: e.target.value })}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <label htmlFor="edit-shot-dur" className="block text-xs font-medium text-foreground">
                  镜头时长（秒）
                </label>
                <Input
                  id="edit-shot-dur"
                  type="number"
                  min={2}
                  max={60}
                  value={editingShot.durationSec}
                  onChange={(e) =>
                    setEditingShot({
                      ...editingShot,
                      durationSec: Math.max(2, Number(e.target.value) || 5),
                    })
                  }
                  className="mt-1 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-shot-type" className="block text-xs font-medium text-foreground">
                  景别类型
                </label>
                <Input
                  id="edit-shot-type"
                  value={editingShot.shotType}
                  onChange={(e) => setEditingShot({ ...editingShot, shotType: e.target.value })}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <label htmlFor="edit-shot-move" className="block text-xs font-medium text-foreground">
                  运镜方式
                </label>
                <Select
                  id="edit-shot-move"
                  value={editingShot.cameraMove}
                  onChange={(e) => setEditingShot({ ...editingShot, cameraMove: e.target.value })}
                  className="mt-1 w-full text-xs"
                >
                  <option value="缓慢推进 Dolly In">缓慢推进 Dolly In</option>
                  <option value="缓慢拉远 Dolly Out">缓慢拉远 Dolly Out</option>
                  <option value="横向平滑推轨">横向平滑推轨</option>
                  <option value="轻微缩放 Zoom In">轻微缩放 Zoom In</option>
                  <option value="慢速环绕 Orbit">慢速环绕 Orbit</option>
                  <option value="固定镜头">固定镜头</option>
                </Select>
              </div>
            </div>

            <div>
              <label htmlFor="edit-shot-visual" className="block text-xs font-medium text-foreground">
                画面描述
              </label>
              <Textarea
                id="edit-shot-visual"
                value={editingShot.visualDescription}
                onChange={(e) =>
                  setEditingShot({ ...editingShot, visualDescription: e.target.value })
                }
                rows={3}
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="edit-shot-narr" className="block text-xs font-medium text-foreground">
                对应旁白
              </label>
              <Textarea
                id="edit-shot-narr"
                value={editingShot.narration}
                onChange={(e) =>
                  setEditingShot({
                    ...editingShot,
                    narration: e.target.value,
                    subtitleText: e.target.value.slice(0, 18),
                  })
                }
                rows={2}
                className="mt-1 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingShot(null)}>
                取消
              </Button>
              <Button type="submit">保存并同步时间线</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
