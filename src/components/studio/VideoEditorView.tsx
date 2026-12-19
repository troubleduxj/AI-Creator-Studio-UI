import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Maximize2,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  StudioAsset,
  StudioProject,
  TimelineClip,
  TimelineData,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import {
  computeTimelineDuration,
  deleteTimelineClip,
  formatTimecode,
  moveTimelineClip,
  resizeTimelineClip,
  splitTimelineClip,
} from '../../lib/studioEngine';
import { Button, Card, Dialog, Input, SafeImage } from '../ui/primitives';

interface VideoEditorViewProps {
  project: StudioProject;
  assets: StudioAsset[];
  canUndo: boolean;
  canRedo: boolean;
  onChangeTimeline: (nextTimeline: TimelineData, recordHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSendAiEditCommand: (command: string) => void;
  onNavigate: (nav: NavSection) => void;
}

type MediaBinTab = 'project' | 'video' | 'image' | 'audio' | 'subtitle' | 'effects' | 'transitions';

const QUICK_EFFECTS = [
  { id: 'fx-title', name: '科技感主标题动效', duration: 4, trackId: 'track-v2', type: 'motion' as const, overlayText: '核心要点聚焦' },
  { id: 'fx-chart', name: '数据对比信息卡', duration: 4.5, trackId: 'track-v2', type: 'motion' as const, overlayText: '效率提升 +68%' },
  { id: 'fx-cta', name: '片尾三连互动卡', duration: 3.5, trackId: 'track-v2', type: 'motion' as const, overlayText: '评论区聊聊你的看法' },
];

const QUICK_TRANSITIONS = [
  { id: 'tr-fade', name: '柔和淡入 Fade', code: 'fade' as const },
  { id: 'tr-dissolve', name: '交叉叠化 Dissolve', code: 'dissolve' as const },
  { id: 'tr-zoom', name: '轻推缩放 Zoom', code: 'zoom' as const },
];

export function VideoEditorView({
  project,
  assets,
  canUndo,
  canRedo,
  onChangeTimeline,
  onUndo,
  onRedo,
  onSendAiEditCommand,
  onNavigate,
}: VideoEditorViewProps) {
  const { timeline } = project;
  const [mediaTab, setMediaTab] = useState<MediaBinTab>('project');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    timeline.clips.find((c) => c.trackId === 'track-v1')?.id ?? null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [previewScale, setPreviewScale] = useState<'fit' | '75' | '100'>('fit');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [quickAiInput, setQuickAiInput] = useState('');

  // Dragging state for moving/resizing clips on timeline
  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    clipId: string;
    startX: number;
    initialStart: number;
    initialDuration: number;
    snapshotTimeline: TimelineData;
  } | null>(null);
  const timelineRef = useRef<TimelineData>(timeline);
  timelineRef.current = timeline;

  // Keyboard shortcuts for Undo/Redo/Play/Delete
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onUndo, onRedo]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const curr = timelineRef.current;
      const nextPos = curr.playheadPosition + 0.1;
      if (nextPos >= Math.max(1, curr.duration)) {
        onChangeTimeline({ ...curr, playheadPosition: 0 }, false);
        setIsPlaying(false);
      } else {
        onChangeTimeline({ ...curr, playheadPosition: Math.round(nextPos * 10) / 10 }, false);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, onChangeTimeline]);

  // Global pointer drag handlers for clip move & resize
  useEffect(() => {
    function handlePointerMove(e: PointerEvent) {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const deltaSec = dx / timelineRef.current.zoom;
      if (drag.mode === 'move') {
        const next = moveTimelineClip(
          drag.snapshotTimeline,
          drag.clipId,
          drag.initialStart + deltaSec,
          snapEnabled
        );
        onChangeTimeline(next, false);
      } else {
        const next = resizeTimelineClip(
          drag.snapshotTimeline,
          drag.clipId,
          drag.initialDuration + deltaSec
        );
        onChangeTimeline(next, false);
      }
    }

    function handlePointerUp() {
      const drag = dragStateRef.current;
      if (!drag) return;
      dragStateRef.current = null;
      // Record snapshot into Undo stack if changed
      onChangeTimeline(timelineRef.current, true);
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [snapEnabled, onChangeTimeline]);

  const selectedClip = useMemo(
    () => timeline.clips.find((c) => c.id === selectedClipId) ?? null,
    [timeline.clips, selectedClipId]
  );

  // Active video, motion overlay & subtitle at current playhead
  const activeV1Clip = useMemo(() => {
    const v1Track = timeline.tracks.find((t) => t.id === 'track-v1');
    if (v1Track && !v1Track.visible) return null;
    const atHead = timeline.clips.find(
      (c) =>
        c.trackId === 'track-v1' &&
        timeline.playheadPosition >= c.startTime &&
        timeline.playheadPosition < c.startTime + c.duration
    );
    return atHead ?? timeline.clips.find((c) => c.trackId === 'track-v1') ?? null;
  }, [timeline]);

  const activeV2Clip = useMemo(() => {
    const v2Track = timeline.tracks.find((t) => t.id === 'track-v2');
    if (v2Track && !v2Track.visible) return null;
    return (
      timeline.clips.find(
        (c) =>
          c.trackId === 'track-v2' &&
          timeline.playheadPosition >= c.startTime &&
          timeline.playheadPosition <= c.startTime + c.duration
      ) ?? null
    );
  }, [timeline]);

  const activeSubtitle = useMemo(
    () =>
      project.subtitles.find(
        (s) =>
          timeline.playheadPosition >= s.startTime && timeline.playheadPosition <= s.endTime
      ) ?? project.subtitles[0],
    [project.subtitles, timeline.playheadPosition]
  );

  const filteredMedia = useMemo(() => {
    if (mediaTab === 'project') return assets.filter((a) => ['video', 'image', 'ai', 'audio'].includes(a.category));
    if (mediaTab === 'video') return assets.filter((a) => a.category === 'video' || a.category === 'ai');
    if (mediaTab === 'image') return assets.filter((a) => a.category === 'image');
    if (mediaTab === 'audio') return assets.filter((a) => a.category === 'audio' || a.category === 'sfx');
    return [];
  }, [assets, mediaTab]);

  const rulerWidthPx = Math.max(760, Math.ceil((timeline.duration + 12) * timeline.zoom));
  const rulerTicks = useMemo(() => {
    const totalSecs = Math.ceil(timeline.duration + 12);
    const step = timeline.zoom < 18 ? 10 : 5;
    const arr: number[] = [];
    for (let s = 0; s <= totalSecs; s += step) arr.push(s);
    return arr;
  }, [timeline.duration, timeline.zoom]);

  function handleStepFrame(dir: -1 | 1) {
    const step = 0.2;
    const nextPos = Math.max(0, Math.min(timeline.duration, Math.round((timeline.playheadPosition + dir * step) * 10) / 10));
    onChangeTimeline({ ...timeline, playheadPosition: nextPos }, false);
  }

  function handleSplitSelected() {
    if (!selectedClipId) {
      toast.info('请先在时间线上点击选中一个片段');
      return;
    }
    const next = splitTimelineClip(timeline, selectedClipId, timeline.playheadPosition);
    if (next.clips.length === timeline.clips.length) {
      toast.error('请将播放头移至所选片段内部（距两端至少 0.6s）后再分割');
      return;
    }
    onChangeTimeline(next, true);
    toast.success('已在播放头位置分割片段');
  }

  function handleDeleteSelected() {
    if (!selectedClipId) {
      toast.info('请先选中需要删除的片段');
      return;
    }
    const next = deleteTimelineClip(timeline, selectedClipId);
    if (next.clips.length === timeline.clips.length) {
      toast.error('当前轨道已锁定，请先解锁后再删除');
      return;
    }
    onChangeTimeline(next, true);
    setSelectedClipId(null);
    toast.success('已删除所选片段（支持撤销）');
  }

  function handleAddAssetToTimeline(asset: StudioAsset) {
    const trackId =
      asset.category === 'sfx'
        ? 'track-a3'
        : asset.category === 'audio'
          ? 'track-a2'
          : 'track-v1';
    const track = timeline.tracks.find((t) => t.id === trackId);
    if (track?.locked) {
      toast.error(`${track.code} 轨道已锁定`);
      return;
    }
    const dur = Math.min(12, Math.max(2, asset.durationSec ?? 6));
    const existingOnTrack = timeline.clips.filter((c) => c.trackId === trackId);
    const appendStart =
      trackId === 'track-v1'
        ? existingOnTrack.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0)
        : timeline.playheadPosition;

    const newClip: TimelineClip = {
      id: `clip-${Date.now()}`,
      assetId: asset.id,
      name: asset.name.replace(/\.\w+$/, ''),
      startTime: Math.round(appendStart * 10) / 10,
      duration: dur,
      sourceStart: 0,
      sourceEnd: dur,
      trackId,
      type: trackId === 'track-v1' ? 'video' : trackId === 'track-a2' ? 'music' : 'sfx',
      thumbnailUrl: asset.previewUrl,
      volume: trackId === 'track-a2' ? 28 : 75,
    };

    const nextClips = [...timeline.clips, newClip];
    onChangeTimeline(
      { ...timeline, clips: nextClips, duration: computeTimelineDuration(nextClips) },
      true
    );
    setSelectedClipId(newClip.id);
    toast.success(`已添加「${newClip.name}」至 ${track?.code} 轨道`);
  }

  function handleAddEffectClip(fx: (typeof QUICK_EFFECTS)[number]) {
    const newClip: TimelineClip = {
      id: `clip-fx-${Date.now()}`,
      name: fx.name,
      startTime: timeline.playheadPosition,
      duration: fx.duration,
      sourceStart: 0,
      sourceEnd: fx.duration,
      trackId: fx.trackId,
      type: fx.type,
      overlayText: fx.overlayText,
    };
    const nextClips = [...timeline.clips, newClip];
    onChangeTimeline(
      { ...timeline, clips: nextClips, duration: computeTimelineDuration(nextClips) },
      true
    );
    setSelectedClipId(newClip.id);
    toast.success(`已插入动效「${fx.name}」到 V2 轨道`);
  }

  function handleApplyTransition(tr: (typeof QUICK_TRANSITIONS)[number]) {
    const targetId = selectedClipId ?? timeline.clips.find((c) => c.trackId === 'track-v1')?.id;
    if (!targetId) return;
    const nextClips = timeline.clips.map((c) =>
      c.id === targetId ? { ...c, transitionIn: tr.code } : c
    );
    onChangeTimeline({ ...timeline, clips: nextClips }, true);
    toast.success(`已应用转场「${tr.name}」`);
  }

  function toggleTrackProp(trackId: string, prop: 'visible' | 'locked' | 'muted') {
    const nextTracks = timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, [prop]: !t[prop] } : t
    );
    onChangeTimeline({ ...timeline, tracks: nextTracks }, false);
  }

  function handleQuickAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quickAiInput.trim()) return;
    onSendAiEditCommand(quickAiInput.trim());
    setQuickAiInput('');
  }

  const previewAspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] h-[300px]'
      : project.aspectRatio === '1:1'
        ? 'aspect-square h-[290px]'
        : 'aspect-video w-full max-w-[540px]';

  function renderPreviewCanvas(isLarge = false) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg border border-border bg-slate-950 shadow-sm transition-transform duration-150 ${
          isLarge
            ? project.aspectRatio === '9:16'
              ? 'aspect-[9/16] h-[66vh] mx-auto'
              : 'aspect-video w-full max-w-3xl mx-auto'
            : previewAspectClass
        }`}
        style={
          !isLarge && previewScale === '75'
            ? { transform: 'scale(0.84)' }
            : undefined
        }
      >
        {activeV1Clip?.thumbnailUrl ? (
          <SafeImage
            src={activeV1Clip.thumbnailUrl}
            alt={activeV1Clip.name}
            fallbackTitle={activeV1Clip.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
            当前位置无视频画面
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none" />

        {/* Top-left clip & timecode telemetry */}
        <div className="absolute top-2.5 left-2.5 max-w-[calc(100%-20px)] truncate whitespace-nowrap rounded bg-black/65 backdrop-blur-xs px-2 py-0.5 font-mono text-[10px] text-white">
          {activeV1Clip ? activeV1Clip.name.split(' · ').slice(0, 2).join(' · ') : '黑帧'} ·{' '}
          {formatTimecode(timeline.playheadPosition)}
        </div>

        {/* V2 Active Motion Overlay */}
        {activeV2Clip && (
          <div className="absolute top-12 inset-x-4 flex justify-center pointer-events-none">
            <div className="rounded-md border border-cyan-400/40 bg-slate-950/75 backdrop-blur-xs px-3 py-1.5 text-center">
              <p className="text-[10px] font-medium text-cyan-300">{activeV2Clip.name}</p>
              <p className="text-xs font-semibold text-white">
                {activeV2Clip.overlayText || project.name.slice(0, 14)}
              </p>
            </div>
          </div>
        )}

        {/* Active Subtitle Overlay */}
        {activeSubtitle && (
          <div
            className={`absolute inset-x-3 text-center pointer-events-none ${
              project.subtitleStyle.position === 'top'
                ? 'top-10'
                : project.subtitleStyle.position === 'center'
                  ? 'top-1/2 -translate-y-1/2'
                  : 'bottom-4'
            }`}
          >
            <span
              className="inline-block rounded px-2.5 py-1 font-medium leading-snug"
              style={{
                backgroundColor:
                  project.subtitleStyle.preset === 'minimal-white'
                    ? 'rgba(0,0,0,0.35)'
                    : 'rgba(15,23,42,0.78)',
                color: project.subtitleStyle.textColor,
                fontSize: `${Math.max(11, Math.min(18, project.subtitleStyle.fontSize - 3))}px`,
              }}
            >
              {activeSubtitle.text}
            </span>
            {project.subtitleStyle.bilingual && activeSubtitle.englishText && (
              <p className="mt-1 text-[10px] text-slate-200 drop-shadow">
                {activeSubtitle.englishText}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-view-enter">
      {/* A. Top NLE Toolbar */}
      <Card className="p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">{project.name}</h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
            {project.aspectRatio} · {formatTimecode(timeline.duration)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="撤销时间线操作"
          >
            <Undo2 className="h-3.5 w-3.5" />
            撤销
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="重做时间线操作"
          >
            <Redo2 className="h-3.5 w-3.5" />
            重做
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.success('工程状态已实时保存至本地')}
          >
            <Save className="h-3.5 w-3.5" />
            保存
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSendAiEditCommand('自动消除静音片段')}
          >
            <Wand2 className="h-3.5 w-3.5 text-primary" />
            AI 自动剪辑
          </Button>
          <Button size="sm" onClick={() => onNavigate('qc_export')}>
            <Download className="h-3.5 w-3.5" />
            质检与导出
          </Button>
        </div>
      </Card>

      {/* B + C. Upper Workspace: Left Media Panel + Center Preview Monitor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        {/* B. Left Media & Effects Panel */}
        <Card className="p-3.5 lg:col-span-5 flex flex-col space-y-3">
          <div
            role="tablist"
            aria-label="编辑器左侧素材与效果面板"
            className="grid grid-cols-7 gap-0.5 rounded-lg bg-muted p-0.5"
          >
            {(
              [
                { value: 'project', label: '全部' },
                { value: 'video', label: '视频' },
                { value: 'image', label: '图片' },
                { value: 'audio', label: '音频' },
                { value: 'subtitle', label: '字幕' },
                { value: 'effects', label: '特效' },
                { value: 'transitions', label: '转场' },
              ] as const
            ).map((tab) => {
              const active = mediaTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMediaTab(tab.value)}
                  className={`rounded-md px-1 py-1 text-[11px] font-medium whitespace-nowrap text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 max-h-[305px] overflow-y-auto pr-1 space-y-2">
            {(mediaTab === 'project' || mediaTab === 'video' || mediaTab === 'image' || mediaTab === 'audio') && (
              <div className="grid grid-cols-2 gap-2">
                {filteredMedia.map((asset) => (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-studio-asset', asset.id);
                    }}
                    className="rounded-lg border border-border bg-background p-2 flex flex-col justify-between gap-2 hover:border-primary/60 transition-colors"
                  >
                    <div className="relative h-16 overflow-hidden rounded bg-muted">
                      {asset.previewUrl ? (
                        <SafeImage
                          src={asset.previewUrl}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[11px] font-mono text-muted-foreground">
                          {asset.fileType}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-foreground">
                        {asset.name}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="font-mono tabular-nums">
                          {asset.durationSec ? `${asset.durationSec}s` : asset.sizeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddAssetToTimeline(asset)}
                          className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          入轨
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {mediaTab === 'subtitle' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    当前工程共 {project.subtitles.length} 条字幕
                  </span>
                  <Button size="sm" variant="outline" onClick={() => onNavigate('subtitle')}>
                    打开字幕工作室
                  </Button>
                </div>
                {project.subtitles.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() =>
                      onChangeTimeline({ ...timeline, playheadPosition: sub.startTime }, false)
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-2 text-left text-xs hover:bg-muted/50 cursor-pointer"
                  >
                    <span className="truncate text-foreground">{sub.text}</span>
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground shrink-0">
                      {sub.startTime.toFixed(1)}s
                    </span>
                  </button>
                ))}
              </div>
            )}

            {mediaTab === 'effects' && (
              <div className="space-y-2">
                {QUICK_EFFECTS.map((fx) => (
                  <div
                    key={fx.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">{fx.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        V2 轨 · {fx.duration}s · {fx.overlayText}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => handleAddEffectClip(fx)}>
                      添加
                    </Button>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full"
                  onClick={() => onNavigate('motion')}
                >
                  打开完整动画工作室 →
                </Button>
              </div>
            )}

            {mediaTab === 'transitions' && (
              <div className="space-y-2">
                {QUICK_TRANSITIONS.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 text-xs"
                  >
                    <span className="font-medium text-foreground">{tr.name}</span>
                    <Button size="sm" variant="outline" onClick={() => handleApplyTransition(tr)}>
                      应用到选中片段
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* C. Center Preview Monitor + Transport Controls */}
        <Card className="p-4 lg:col-span-7 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">实时监视器</span>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-md bg-muted p-0.5 text-[11px]">
                {(['75', 'fit', '100'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setPreviewScale(sc)}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      previewScale === sc
                        ? 'bg-card text-foreground font-medium shadow-xs'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {sc === 'fit' ? '适配' : `${sc}%`}
                  </button>
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="全屏预览视频"
                onClick={() => setFullscreenOpen(true)}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-lg bg-muted/40 p-3 min-h-[310px]">
            {renderPreviewCanvas(false)}
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="上一帧"
                onClick={() => handleStepFrame(-1)}
              >
                <SkipBack className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                onClick={() => setIsPlaying((p) => !p)}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? '暂停' : '播放'}
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="下一帧"
                onClick={() => handleStepFrame(1)}
              >
                <SkipForward className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="font-mono text-xs tabular-nums text-foreground">
              <span data-testid="editor-timecode">{formatTimecode(timeline.playheadPosition)}</span>
              <span className="text-muted-foreground"> / {formatTimecode(timeline.duration)}</span>
            </div>

            {/* Inline Quick Natural-Language AI Edit Input */}
            <form onSubmit={handleQuickAiSubmit} className="flex items-center gap-1.5 w-full sm:w-auto">
              <Input
                aria-label="输入 AI 剪辑指令"
                value={quickAiInput}
                onChange={(e) => setQuickAiInput(e.target.value)}
                placeholder="AI 剪辑：如“将开场缩短 2 秒”"
                className="h-8 text-xs sm:w-52"
              />
              <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                预览执行
              </Button>
            </form>
          </div>
        </Card>
      </div>

      {/* D. Multi-Track Interactive Timeline */}
      <Card className="overflow-hidden">
        {/* Timeline Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={handleSplitSelected}
            >
              <Scissors className="h-3.5 w-3.5" />
              分割片段
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs hover:text-destructive"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除选中
            </Button>
            <Button
              size="sm"
              variant={snapEnabled ? 'secondary' : 'outline'}
              className="h-7 px-2.5 text-xs"
              onClick={() => setSnapEnabled((s) => !s)}
            >
              <Magnet className="h-3.5 w-3.5" />
              {snapEnabled ? '多轨吸附：开' : '多轨吸附：关'}
            </Button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {selectedClip ? (
              <span className="hidden md:inline font-mono text-[11px] tabular-nums text-muted-foreground">
                已选：{selectedClip.name} · 起点 {selectedClip.startTime.toFixed(1)}s · 时长{' '}
                {selectedClip.duration.toFixed(1)}s
              </span>
            ) : (
              <span className="hidden md:inline text-[11px] text-muted-foreground">
                点击片段选中，拖动移动位置，拖拽右边缘调整时长
              </span>
            )}

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="缩小时间线"
                onClick={() =>
                  onChangeTimeline(
                    { ...timeline, zoom: Math.max(12, timeline.zoom - 4) },
                    false
                  )
                }
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground w-10 text-center">
                {Math.round((timeline.zoom / 22) * 100)}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="放大时间线"
                onClick={() =>
                  onChangeTimeline(
                    { ...timeline, zoom: Math.min(52, timeline.zoom + 4) },
                    false
                  )
                }
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Multi-Track Canvas */}
        <div className="flex overflow-hidden">
          {/* Left Track Headers (Fixed 168px) */}
          <div className="w-[168px] shrink-0 border-r border-border bg-card">
            <div className="flex h-8 items-center border-b border-border px-3 text-[11px] font-mono text-muted-foreground">
              轨道 / 控制
            </div>
            {timeline.tracks.map((track) => (
              <div
                key={track.id}
                className="flex h-14 items-center justify-between border-b border-border px-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[11px] font-bold text-primary mr-1.5">
                    {track.code}
                  </span>
                  <span className="truncate text-foreground font-medium">{track.name}</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`${track.visible ? '隐藏' : '显示'} ${track.code}`}
                    onClick={() => toggleTrackProp(track.id, 'visible')}
                    className={`p-1 rounded hover:bg-muted cursor-pointer ${
                      track.visible ? 'text-muted-foreground' : 'text-destructive'
                    }`}
                  >
                    {track.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`${track.locked ? '解锁' : '锁定'} ${track.code}`}
                    onClick={() => toggleTrackProp(track.id, 'locked')}
                    className={`p-1 rounded hover:bg-muted cursor-pointer ${
                      track.locked ? 'text-amber-500' : 'text-muted-foreground'
                    }`}
                  >
                    {track.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  {(track.type === 'voice' || track.type === 'music' || track.type === 'sfx') && (
                    <button
                      type="button"
                      aria-label={`${track.muted ? '取消静音' : '静音'} ${track.code}`}
                      onClick={() => toggleTrackProp(track.id, 'muted')}
                      className={`p-1 rounded hover:bg-muted cursor-pointer ${
                        track.muted ? 'text-destructive' : 'text-muted-foreground'
                      }`}
                    >
                      {track.muted ? (
                        <VolumeX className="h-3 w-3" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Right Scrollable Ruler & Tracks */}
          <div className="flex-1 overflow-x-auto bg-background relative select-none">
            <div style={{ width: `${rulerWidthPx}px` }} className="relative">
              {/* Time Ruler (Click to scrub playhead) */}
              <div
                role="slider"
                aria-label="时间线播放头刻度尺"
                aria-valuemin={0}
                aria-valuemax={Math.round(timeline.duration)}
                aria-valuenow={Math.round(timeline.playheadPosition)}
                tabIndex={0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, e.clientX - rect.left);
                  const sec = Math.round((x / timeline.zoom) * 10) / 10;
                  onChangeTimeline(
                    { ...timeline, playheadPosition: Math.min(timeline.duration + 4, sec) },
                    false
                  );
                }}
                className="relative h-8 border-b border-border bg-muted/40 cursor-pointer"
              >
                {rulerTicks.map((sec) => (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 border-l border-border/80 pl-1 font-mono text-[10px] tabular-nums text-muted-foreground flex items-center"
                    style={{ left: `${sec * timeline.zoom}px` }}
                  >
                    {sec}s
                  </div>
                ))}
              </div>

              {/* 5 Track Lanes */}
              {timeline.tracks.map((track) => {
                const trackClips = timeline.clips.filter((c) => c.trackId === track.id);
                return (
                  <div
                    key={track.id}
                    data-testid={`track-lane-${track.code}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const assetId = e.dataTransfer.getData('application/x-studio-asset');
                      const asset = assets.find((a) => a.id === assetId);
                      if (asset) handleAddAssetToTimeline(asset);
                    }}
                    className={`relative h-14 border-b border-border/80 ${
                      track.locked ? 'opacity-60 bg-muted/30' : ''
                    } ${!track.visible ? 'opacity-40' : ''}`}
                  >
                    {trackClips.map((clip) => {
                      const selected = clip.id === selectedClipId;
                      const widthPx = Math.max(28, clip.duration * timeline.zoom);
                      const leftPx = clip.startTime * timeline.zoom;

                      const clipPalette =
                        clip.type === 'video'
                          ? 'bg-sky-500/15 border-sky-500/50 text-foreground dark:bg-sky-500/20'
                          : clip.type === 'motion'
                            ? 'bg-violet-500/15 border-violet-500/50 text-foreground dark:bg-violet-500/20'
                            : clip.type === 'voice'
                              ? 'bg-teal-500/15 border-teal-500/50 text-foreground dark:bg-teal-500/20'
                              : clip.type === 'music'
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-foreground dark:bg-emerald-500/20'
                                : 'bg-amber-500/15 border-amber-500/50 text-foreground dark:bg-amber-500/20';

                      return (
                        <div
                          key={clip.id}
                          data-testid={`clip-${clip.id}`}
                          onPointerDown={(e) => {
                            if (track.locked) return;
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                            dragStateRef.current = {
                              mode: 'move',
                              clipId: clip.id,
                              startX: e.clientX,
                              initialStart: clip.startTime,
                              initialDuration: clip.duration,
                              snapshotTimeline: timeline,
                            };
                          }}
                          style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                          className={`group absolute top-1.5 bottom-1.5 rounded-md border overflow-hidden cursor-grab active:cursor-grabbing flex items-center px-2 gap-1.5 transition-shadow ${clipPalette} ${
                            selected ? 'ring-2 ring-primary z-10' : 'z-[1]'
                          }`}
                        >
                          {clip.thumbnailUrl && clip.type === 'video' && (
                            <img
                              src={clip.thumbnailUrl}
                              alt=""
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 rounded-xs object-cover pointer-events-none"
                            />
                          )}

                          <div className="min-w-0 flex-1 pointer-events-none">
                            <p className="truncate text-[11px] font-medium leading-tight">
                              {clip.name}
                            </p>
                            {clip.type === 'voice' || clip.type === 'music' || clip.type === 'sfx' ? (
                              <div className="mt-1 flex items-end gap-[2px] h-3 opacity-65">
                                {Array.from({ length: Math.min(26, Math.max(6, Math.floor(widthPx / 8))) }).map(
                                  (_, idx) => (
                                    <span
                                      key={idx}
                                      className="w-[2px] rounded-full bg-current"
                                      style={{
                                        height: `${35 + ((idx * 37) % 65)}%`,
                                      }}
                                    />
                                  )
                                )}
                              </div>
                            ) : (
                              <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
                                {clip.duration.toFixed(1)}s
                                {clip.transitionIn && clip.transitionIn !== 'none'
                                  ? ` · ${clip.transitionIn}`
                                  : ''}
                              </p>
                            )}
                          </div>

                          {/* Right Resize Trim Handle */}
                          {!track.locked && (
                            <div
                              role="separator"
                              aria-label={`调整 ${clip.name} 时长`}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setSelectedClipId(clip.id);
                                dragStateRef.current = {
                                  mode: 'resize',
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  initialStart: clip.startTime,
                                  initialDuration: clip.duration,
                                  snapshotTimeline: timeline,
                                };
                              }}
                              className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize bg-primary/0 group-hover:bg-primary/40 transition-colors"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead Indicator Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-primary"
                style={{ left: `${timeline.playheadPosition * timeline.zoom}px` }}
              >
                <div className="h-3 w-3 -translate-x-[5px] rounded-b-sm bg-primary" />
              </div>
            </div>
          </div>
        </div>

        {/* Selected Clip Quick Numeric Bar */}
        {selectedClip && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-2 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="font-medium text-foreground">片段微调：{selectedClip.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-muted-foreground">
                起始(s)
                <Input
                  type="number"
                  step={0.5}
                  min={0}
                  value={selectedClip.startTime}
                  onChange={(e) =>
                    onChangeTimeline(
                      moveTimelineClip(timeline, selectedClip.id, Number(e.target.value) || 0, false),
                      true
                    )
                  }
                  className="h-7 w-20 font-mono text-xs"
                />
              </label>
              <label className="flex items-center gap-1.5 text-muted-foreground">
                时长(s)
                <Input
                  type="number"
                  step={0.5}
                  min={1}
                  max={180}
                  value={selectedClip.duration}
                  onChange={(e) =>
                    onChangeTimeline(
                      resizeTimelineClip(timeline, selectedClip.id, Number(e.target.value) || 1),
                      true
                    )
                  }
                  className="h-7 w-20 font-mono text-xs"
                />
              </label>
            </div>
          </div>
        )}
      </Card>

      {/* Fullscreen Preview Modal */}
      <Dialog
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        title={`${project.name} · 全屏监视器`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          {renderPreviewCanvas(true)}
          <div className="flex items-center justify-center gap-3">
            <Button variant="outline" size="sm" onClick={() => handleStepFrame(-1)}>
              <SkipBack className="h-3.5 w-3.5" />
              上一帧
            </Button>
            <Button size="sm" onClick={() => setIsPlaying((p) => !p)}>
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? '暂停' : '播放'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleStepFrame(1)}>
              <SkipForward className="h-3.5 w-3.5" />
              下一帧
            </Button>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {formatTimecode(timeline.playheadPosition)} / {formatTimecode(timeline.duration)}
            </span>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
