import React, { useMemo, useState } from 'react';
import {
  Clapperboard,
  Film,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  PlatformKey,
  VideoProject,
  VideoScene,
  VideoStatus,
  VoiceoverRecord,
} from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import {
  calculateStoryboardDuration,
  formatDuration,
} from '../../lib/workbenchLogic';
import { ASSET_IMAGES } from '../../data/seedData';
import { Button, Card, Dialog, Input, SafeImage, Select, Textarea } from '../ui/primitives';

interface VideoStudioViewProps {
  videos: VideoProject[];
  voiceovers: VoiceoverRecord[];
  onAddVideo: (project: Omit<VideoProject, 'id' | 'updatedAt'>) => void;
  onUpdateVideo: (project: VideoProject) => void;
  onExportToPublish: (video: VideoProject) => void;
}

const VIDEO_STATUS_MAP: Record<VideoStatus, { label: string; colorClass: string }> = {
  storyboard: { label: '分镜构思', colorClass: 'text-muted-foreground' },
  editing: { label: '剪辑制作中', colorClass: 'text-amber-600 dark:text-amber-400' },
  rendering: { label: '渲染导出中', colorClass: 'text-primary' },
  done: { label: '成片就绪', colorClass: 'text-emerald-600 dark:text-emerald-400' },
};

export function VideoStudioView({
  videos,
  voiceovers,
  onAddVideo,
  onUpdateVideo,
  onExportToPublish,
}: VideoStudioViewProps) {
  const [selectedId, setSelectedId] = useState<string>(videos[0]?.id ?? '');
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  // Create project modal state
  const [projTitle, setProjTitle] = useState('');
  const [projRatio, setProjRatio] = useState<'16:9' | '9:16'>('16:9');
  const [projError, setProjError] = useState('');

  // Add scene quick state
  const [shotType, setShotType] = useState('中景口播');
  const [visualNote, setVisualNote] = useState('');
  const [narration, setNarration] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [durationSec, setDurationSec] = useState('15');
  const [sceneError, setSceneError] = useState('');

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === selectedId) ?? videos[0],
    [videos, selectedId]
  );

  const totalSec = activeVideo ? calculateStoryboardDuration(activeVideo.scenes) : 0;
  const activeScene = activeVideo?.scenes[activeSceneIndex] ?? activeVideo?.scenes[0];

  const platformLabel = (key: PlatformKey) =>
    PLATFORM_LIST.find((p) => p.key === key)?.shortLabel ?? key;

  function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projTitle.trim() || projTitle.trim().length < 3) {
      setProjError('请输入至少 3 个字的视频项目名称');
      return;
    }
    setProjError('');
    onAddVideo({
      title: projTitle.trim(),
      aspectRatio: projRatio,
      status: 'storyboard',
      coverUrl: projRatio === '16:9' ? ASSET_IMAGES.workspaceVlog : ASSET_IMAGES.cityWalk,
      targetPlatforms: projRatio === '16:9' ? ['bilibili'] : ['douyin', 'xiaohongshu'],
      scenes: [
        {
          id: `sc-${Date.now()}`,
          order: 1,
          shotType: '开场空镜',
          visualNote: '核心场景建立，突出主题视觉元素',
          narration: '待补充开场口播词...',
          subtitle: projTitle.trim().slice(0, 20),
          durationSec: 12,
        },
      ],
    });
    setProjTitle('');
    setCreateOpen(false);
    toast.success('已创建新视频分镜项目');
  }

  function handleAddScene(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVideo) return;
    const sec = Number(durationSec);
    if (!visualNote.trim() || !narration.trim()) {
      setSceneError('请填写镜头画面描述和口播文案');
      return;
    }
    if (!Number.isFinite(sec) || sec <= 0 || sec > 600) {
      setSceneError('单镜时长需在 1-600 秒之间');
      return;
    }
    setSceneError('');
    const nextScene: VideoScene = {
      id: `sc-${Date.now()}`,
      order: activeVideo.scenes.length + 1,
      shotType: shotType.trim() || '中景',
      visualNote: visualNote.trim(),
      narration: narration.trim(),
      subtitle: subtitle.trim() || narration.trim().slice(0, 24),
      durationSec: Math.round(sec),
    };
    const updated: VideoProject = {
      ...activeVideo,
      scenes: [...activeVideo.scenes, nextScene],
      updatedAt: '刚刚',
    };
    onUpdateVideo(updated);
    setActiveSceneIndex(updated.scenes.length - 1);
    setVisualNote('');
    setNarration('');
    setSubtitle('');
    setDurationSec('15');
    toast.success('已添加分镜镜头');
  }

  function handleDeleteScene(sceneId: string) {
    if (!activeVideo) return;
    if (activeVideo.scenes.length <= 1) {
      toast.error('至少保留 1 个分镜镜头');
      return;
    }
    const nextScenes = activeVideo.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    onUpdateVideo({ ...activeVideo, scenes: nextScenes, updatedAt: '刚刚' });
    setActiveSceneIndex(0);
    toast.success('已移除该分镜');
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            视频分镜与成片制作台
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            管理横屏/竖屏视频项目、编排镜头时间轴、绑定 AI 配音并一键推送至定时发布队列
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新建视频项目
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Project List */}
        <Card className="p-4 xl:col-span-4 space-y-3 h-fit">
          <h3 className="px-1 text-xs font-semibold text-muted-foreground">
            视频项目 ({videos.length})
          </h3>
          <div className="space-y-2">
            {videos.map((proj) => {
              const selected = proj.id === activeVideo?.id;
              const statusInfo = VIDEO_STATUS_MAP[proj.status];
              const dur = calculateStoryboardDuration(proj.scenes);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(proj.id);
                    setActiveSceneIndex(0);
                  }}
                  className={`flex w-full items-start gap-3 rounded-lg border p-2.5 text-left transition-all duration-150 cursor-pointer ${
                    selected
                      ? 'border-primary bg-accent/50'
                      : 'border-transparent hover:bg-muted/60'
                  }`}
                >
                  <SafeImage
                    src={proj.coverUrl}
                    alt={proj.title}
                    fallbackTitle={proj.aspectRatio}
                    className="h-14 w-24 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-medium text-foreground">
                      {proj.title}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className={statusInfo.colorClass}>{statusInfo.label}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{proj.aspectRatio}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{formatDuration(dur)}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {proj.scenes.length} 个分镜 · {proj.targetPlatforms.map(platformLabel).join('/')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right: Active Studio Workspace */}
        {activeVideo && (
          <div className="space-y-5 xl:col-span-8">
            {/* Top Monitor & Metadata */}
            <Card className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-foreground">
                    {activeVideo.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    总时长{' '}
                    <span
                      data-testid="video-total-duration"
                      className="font-mono font-medium tabular-nums text-foreground"
                    >
                      {formatDuration(totalSec)}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{activeVideo.scenes.length} 镜</span>
                    <span aria-hidden="true"> · </span>
                    <span>画幅 {activeVideo.aspectRatio}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Select
                    aria-label="更新视频制作状态"
                    value={activeVideo.status}
                    onChange={(e) =>
                      onUpdateVideo({
                        ...activeVideo,
                        status: e.target.value as VideoStatus,
                        updatedAt: '刚刚',
                      })
                    }
                    className="h-8 text-xs"
                  >
                    <option value="storyboard">分镜构思</option>
                    <option value="editing">剪辑制作中</option>
                    <option value="rendering">渲染导出中</option>
                    <option value="done">成片就绪</option>
                  </Select>

                  <Select
                    aria-label="绑定配语音轨"
                    value={activeVideo.linkedVoiceoverId ?? ''}
                    onChange={(e) =>
                      onUpdateVideo({
                        ...activeVideo,
                        linkedVoiceoverId: e.target.value || undefined,
                        updatedAt: '刚刚',
                      })
                    }
                    className="h-8 max-w-[160px] text-xs"
                  >
                    <option value="">未绑定配音</option>
                    {voiceovers.map((vo) => (
                      <option key={vo.id} value={vo.id}>
                        配音：{vo.title.slice(0, 12)}
                      </option>
                    ))}
                  </Select>

                  <Button
                    size="sm"
                    onClick={() => {
                      onExportToPublish(activeVideo);
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    生成物料并发布
                  </Button>
                </div>
              </div>

              {/* Preview Frame */}
              <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
                <div className="md:col-span-7">
                  <div className="relative overflow-hidden rounded-lg border border-border bg-slate-950 aspect-video">
                    <SafeImage
                      src={activeVideo.coverUrl}
                      alt={activeVideo.title}
                      className="h-full w-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-black/60 backdrop-blur-xs px-2.5 py-1 text-[11px] font-mono text-white">
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        镜头 {String(activeScene?.order ?? 1).padStart(2, '0')} / {activeScene?.shotType}
                      </span>
                    </div>
                    <div className="absolute bottom-4 inset-x-4 text-center">
                      <p className="inline-block rounded bg-black/65 px-3 py-1.5 text-sm font-medium text-white">
                        {activeScene?.subtitle || '点击下方分镜预览字幕画面'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5 space-y-2.5 text-xs">
                  <p className="font-semibold text-foreground">
                    当前分镜详情 ·{' '}
                    <span className="font-mono tabular-nums">
                      {activeScene?.durationSec ?? 0}s
                    </span>
                  </p>
                  <div className="rounded-lg bg-muted/60 p-3 space-y-2">
                    <div>
                      <span className="text-muted-foreground">画面与运镜：</span>
                      <p className="mt-0.5 text-foreground leading-relaxed">
                        {activeScene?.visualNote}
                      </p>
                    </div>
                    <div className="border-t border-border pt-2">
                      <span className="text-muted-foreground">口播文案：</span>
                      <p className="mt-0.5 text-foreground leading-relaxed">
                        {activeScene?.narration}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Storyboard Timeline List & Add Scene Form */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Clapperboard className="h-4 w-4 text-primary" aria-hidden="true" />
                  分镜时间轴
                </h4>
                <span className="text-xs text-muted-foreground">点击任意行在上方预览画面与字幕</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">镜号</th>
                      <th className="py-2 pr-3 font-medium">景别与画面</th>
                      <th className="py-2 pr-3 font-medium">口播与字幕</th>
                      <th className="py-2 pr-3 text-right font-medium">时长</th>
                      <th className="py-2 text-right font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activeVideo.scenes.map((sc, idx) => {
                      const isCurrent = idx === activeSceneIndex;
                      return (
                        <tr
                          key={sc.id}
                          onClick={() => setActiveSceneIndex(idx)}
                          className={`cursor-pointer transition-colors ${
                            isCurrent ? 'bg-accent/50' : 'hover:bg-muted/40'
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-mono tabular-nums font-medium text-foreground">
                            {String(sc.order).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 pr-3 max-w-[220px]">
                            <p className="font-medium text-foreground">{sc.shotType}</p>
                            <p className="truncate text-muted-foreground">{sc.visualNote}</p>
                          </td>
                          <td className="py-2.5 pr-3 max-w-[260px]">
                            <p className="truncate text-foreground">{sc.narration}</p>
                            <p className="truncate text-primary">{sc.subtitle}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-foreground">
                            {sc.durationSec}s
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              aria-label={`删除第 ${sc.order} 镜`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteScene(sc.id);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add new scene inline form */}
              <form
                onSubmit={handleAddScene}
                className="border-t border-border pt-4 space-y-3"
              >
                <p className="text-xs font-semibold text-foreground">新增分镜镜头</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <Input
                    aria-label="镜头景别"
                    value={shotType}
                    onChange={(e) => setShotType(e.target.value)}
                    placeholder="景别（如：特写）"
                  />
                  <Input
                    aria-label="画面描述"
                    value={visualNote}
                    onChange={(e) => setVisualNote(e.target.value)}
                    placeholder="画面与动作描述"
                    className="sm:col-span-2"
                  />
                  <Input
                    aria-label="镜头时长秒数"
                    type="number"
                    min={1}
                    max={600}
                    value={durationSec}
                    onChange={(e) => setDurationSec(e.target.value)}
                    placeholder="时长(秒)"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    aria-label="口播文案"
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    placeholder="本镜口播文案"
                    className="sm:col-span-2"
                  />
                  <Input
                    aria-label="重点花字字幕"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="花字字幕（可选）"
                  />
                </div>
                {sceneError && <p className="text-xs text-destructive">{sceneError}</p>}
                <div className="flex justify-end">
                  <Button type="submit" size="sm" variant="outline">
                    <Plus className="h-3.5 w-3.5" />
                    添加到时间轴
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>

      {/* Create Video Project Modal */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="新建视频分镜项目"
        description="选择画幅比例并初始化首个镜头，后续可随时增删分镜"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label htmlFor="new-video-title" className="block text-xs font-medium text-foreground">
              视频标题
            </label>
            <Input
              id="new-video-title"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="例如：2027 年个人效率工具年度精简清单"
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="new-video-ratio" className="block text-xs font-medium text-foreground">
              目标画幅比例
            </label>
            <Select
              id="new-video-ratio"
              value={projRatio}
              onChange={(e) => setProjRatio(e.target.value as '16:9' | '9:16')}
              className="mt-1.5 w-full"
            >
              <option value="16:9">16:9 横屏（适合 B站 / YouTube）</option>
              <option value="9:16">9:16 竖屏（适合 抖音 / 小红书视频）</option>
            </Select>
          </div>
          {projError && <p className="text-xs text-destructive">{projError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              取消
            </Button>
            <Button type="submit">创建项目</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
