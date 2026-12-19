import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  Film,
  Grid,
  List,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  StudioAsset,
  StudioAssetCategory,
  StudioProject,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { STUDIO_VISUALS } from '../../lib/studioEngine';
import { Button, Card, Dialog, Input, SafeImage, SegmentedTabs } from '../ui/primitives';

interface StudioAssetsViewProps {
  assets: StudioAsset[];
  project: StudioProject;
  onAddAsset: (asset: Omit<StudioAsset, 'id' | 'createdAt'>) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteAsset: (id: string) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

const CAT_LABELS: Record<StudioAssetCategory | 'all', string> = {
  all: '全部',
  video: '视频',
  image: '图片',
  audio: '音频',
  sfx: '音效',
  font: '字体',
  template: '模板',
  ai: 'AI 生成素材',
};

export function StudioAssetsView({
  assets,
  project,
  onAddAsset,
  onToggleFavorite,
  onDeleteAsset,
  onNavigate,
  onLogTask,
}: StudioAssetsViewProps) {
  const [category, setCategory] = useState<StudioAssetCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<StudioAsset | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (favoritesOnly && !a.favorite) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.source.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [assets, category, favoritesOnly, query]);

  // Real usage lookup against active project timeline clips
  function getUsageCount(assetId: string) {
    return project.timeline.clips.filter((c) => c.assetId === assetId).length;
  }

  // AI Asset Gap Analysis based on current storyboard
  const gapSuggestions = useMemo(() => {
    const missing = project.storyboard.filter((s) => s.assetStatus !== 'ready');
    if (missing.length > 0) {
      return missing.map((m) => ({
        title: `镜头 #${m.order} 缺失画面：${m.requiredAsset}`,
        hint: m.imagePrompt,
        category: 'ai' as StudioAssetCategory,
      }));
    }
    return [
      {
        title: '建议补充 1 段数据对比 B-Roll 空镜（中段 20-35s 提升留存）',
        hint: 'Minimalist glowing data grid visualization on dark slate monitor',
        category: 'ai' as StudioAssetCategory,
      },
      {
        title: '建议补充 1 组转场微音效（衔接第 4→5 镜头）',
        hint: 'Subtle crisp UI transition whoosh 0.8s',
        category: 'sfx' as StudioAssetCategory,
      },
    ];
  }, [project.storyboard]);

  function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const cat: StudioAssetCategory = ['mp4', 'mov', 'webm'].includes(ext)
        ? 'video'
        : ['mp3', 'wav', 'm4a'].includes(ext)
          ? 'audio'
          : ['ttf', 'otf', 'woff2'].includes(ext)
            ? 'font'
            : 'image';
      const sizeMB = Math.max(0.1, Math.round((file.size / (1024 * 1024)) * 10) / 10);
      onAddAsset({
        name: file.name,
        category: cat,
        fileType: `${ext.toUpperCase() || 'FILE'} · 本地导入`,
        sizeLabel: `${sizeMB} MB`,
        durationSec: cat === 'video' || cat === 'audio' ? 12 : undefined,
        source: '本地导入',
        favorite: false,
        previewUrl: cat === 'image' || cat === 'video' ? STUDIO_VISUALS.creatorDesk : undefined,
        tags: ['本地导入', project.genre],
        usedInClipIds: [],
      });
    });
    toast.success(`已导入 ${files.length} 个本地素材文件`);
  }

  function handleGenerateSuggestedAsset(sug: (typeof gapSuggestions)[number]) {
    onAddAsset({
      name: `${sug.title.slice(0, 18)}.${sug.category === 'sfx' ? 'wav' : 'mp4'}`,
      category: sug.category,
      fileType: sug.category === 'sfx' ? 'WAV · AI 音效' : 'MP4 · AI 生成素材',
      sizeLabel: sug.category === 'sfx' ? '0.9 MB' : '16.4 MB',
      durationSec: sug.category === 'sfx' ? 1.2 : 8,
      resolution: sug.category === 'sfx' ? undefined : '1080×1920',
      source: 'AI 生成',
      favorite: true,
      previewUrl: sug.category === 'sfx' ? undefined : STUDIO_VISUALS.neuralFuture,
      tags: ['AI 补齐', project.genre],
      usedInClipIds: [],
    });
    onLogTask(`素材 Agent 自动生成素材：${sug.title.slice(0, 16)}`, '素材 Agent');
    toast.success('已生成建议素材并加入项目素材库（模拟执行）');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            素材中心 · Asset Library
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            统一管理视频、图片、音频、音效、字体、模板与 AI 生成素材，实时追踪时间线使用状态
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            multiple
            onChange={(e) => {
              handleLocalFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            导入本地文件
          </Button>
          <Button size="sm" onClick={() => onNavigate('editor')}>
            <Film className="h-3.5 w-3.5" />
            前往剪辑器使用
          </Button>
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <Card
        className="p-4 space-y-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleLocalFiles(e.dataTransfer.files);
        }}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="搜索素材文件名或标签"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索素材名称、来源或标签（支持拖拽文件到此处导入）"
              className="pl-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={favoritesOnly ? 'secondary' : 'outline'}
              onClick={() => setFavoritesOnly((v) => !v)}
            >
              <Star className="h-3.5 w-3.5" />
              仅看收藏
            </Button>
            <div className="inline-flex rounded-lg bg-muted p-0.5">
              <button
                type="button"
                aria-label="网格视图"
                onClick={() => setViewMode('grid')}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === 'grid' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="列表视图"
                onClick={() => setViewMode('list')}
                className={`rounded-md p-1.5 cursor-pointer ${
                  viewMode === 'list' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <SegmentedTabs
          ariaLabel="素材分类筛选"
          value={category}
          onChange={setCategory}
          className="flex-nowrap overflow-x-auto"
          items={(Object.keys(CAT_LABELS) as Array<StudioAssetCategory | 'all'>).map((key) => ({
            value: key,
            label: CAT_LABELS[key],
            count:
              key === 'all' ? assets.length : assets.filter((a) => a.category === key).length,
          }))}
        />
      </Card>

      {/* Main Grid + AI Asset Gap Assistant */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        <div className="xl:col-span-9">
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((asset) => {
                const usedCount = getUsageCount(asset.id);
                return (
                  <Card key={asset.id} className="overflow-hidden flex flex-col">
                    <div className="relative h-32 bg-muted">
                      {asset.previewUrl ? (
                        <SafeImage
                          src={asset.previewUrl}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
                          {asset.fileType}
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={`${asset.favorite ? '取消收藏' : '收藏'} ${asset.name}`}
                        onClick={() => onToggleFavorite(asset.id)}
                        className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/55 text-white hover:bg-black/75 cursor-pointer"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            asset.favorite ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3.5 space-y-2 text-xs">
                      <div>
                        <p className="truncate font-semibold text-foreground">{asset.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {asset.fileType} · <span className="font-mono">{asset.sizeLabel}</span>
                          {asset.durationSec ? ` · ${asset.durationSec}s` : ''}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          来源：{asset.source} ·{' '}
                          <span className={usedCount > 0 ? 'text-primary font-medium' : ''}>
                            {usedCount > 0 ? `已用于时间线 (${usedCount})` : '未使用'}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-border pt-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => setPreviewAsset(asset)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          预览 / 引用
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 hover:text-destructive"
                          aria-label={`删除素材 ${asset.name}`}
                          onClick={() => onDeleteAsset(asset.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">文件名称</th>
                    <th className="px-3 py-2.5 font-medium">类型</th>
                    <th className="px-3 py-2.5 font-medium">大小 / 时长</th>
                    <th className="px-3 py-2.5 font-medium">来源</th>
                    <th className="px-3 py-2.5 font-medium">使用状态</th>
                    <th className="px-4 py-2.5 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((asset) => {
                    const usedCount = getUsageCount(asset.id);
                    return (
                      <tr key={asset.id} className="hover:bg-muted/40">
                        <td className="px-4 py-2.5 font-medium text-foreground">{asset.name}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{asset.fileType}</td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                          {asset.sizeLabel}
                          {asset.durationSec ? ` / ${asset.durationSec}s` : ''}
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">{asset.source}</td>
                        <td className="px-3 py-2.5">
                          <span className={usedCount > 0 ? 'text-primary font-medium' : 'text-muted-foreground'}>
                            {usedCount > 0 ? `已引用 (${usedCount})` : '未使用'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => setPreviewAsset(asset)}
                            >
                              预览
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 hover:text-destructive"
                              aria-label={`删除素材 ${asset.name}`}
                              onClick={() => onDeleteAsset(asset.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        {/* Right: AI Asset Gap Assistant */}
        <Card className="p-4 xl:col-span-3 space-y-3">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">AI 素材缺口助手</h3>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            已扫描当前工程《{project.name}》的 {project.storyboard.length} 个分镜，给出以下补充与生成建议：
          </p>

          <div className="space-y-2.5">
            {gapSuggestions.map((sug, i) => (
              <div
                key={i}
                className="rounded-lg border border-border bg-muted/30 p-3 space-y-2 text-xs"
              >
                <p className="font-medium text-foreground">{sug.title}</p>
                <p className="text-[11px] text-muted-foreground font-mono line-clamp-2">
                  Prompt: {sug.hint}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 w-full text-xs"
                  onClick={() => handleGenerateSuggestedAsset(sug)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  一键模拟生成并入库
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Asset Preview & Usage Locations Modal */}
      <Dialog
        open={Boolean(previewAsset)}
        onOpenChange={(open) => {
          if (!open) setPreviewAsset(null);
        }}
        title={previewAsset?.name ?? '素材预览'}
        description={previewAsset ? `${previewAsset.fileType} · ${previewAsset.sizeLabel} · 来源：${previewAsset.source}` : undefined}
      >
        {previewAsset && (
          <div className="space-y-4 text-xs">
            {previewAsset.previewUrl ? (
              <div className="overflow-hidden rounded-lg border border-border bg-slate-950 aspect-video">
                <SafeImage
                  src={previewAsset.previewUrl}
                  alt={previewAsset.name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-muted/50 p-6 text-center font-mono text-muted-foreground">
                {previewAsset.fileType} · {previewAsset.sizeLabel}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="font-semibold text-foreground">时间线使用位置</p>
              {project.timeline.clips.filter((c) => c.assetId === previewAsset.id).length === 0 ? (
                <p className="text-muted-foreground">当前项目时间线尚未引用该素材。</p>
              ) : (
                <ul className="space-y-1">
                  {project.timeline.clips
                    .filter((c) => c.assetId === previewAsset.id)
                    .map((clip) => (
                      <li
                        key={clip.id}
                        className="flex items-center justify-between rounded bg-muted/50 px-2.5 py-1.5"
                      >
                        <span className="text-foreground">{clip.name}</span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {clip.startTime}s - {(clip.startTime + clip.duration).toFixed(1)}s
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
