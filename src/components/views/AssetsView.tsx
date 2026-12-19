import React, { useMemo, useState } from 'react';
import {
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AssetType, MediaAsset } from '../../types/workbench';
import { ASSET_IMAGES } from '../../data/seedData';
import {
  Button,
  Card,
  Dialog,
  Input,
  SafeImage,
  SegmentedTabs,
  Select,
  Textarea,
} from '../ui/primitives';

interface AssetsViewProps {
  assets: MediaAsset[];
  onAddAsset: (asset: Omit<MediaAsset, 'id' | 'updatedAt'>) => void;
  onDeleteAsset: (id: string) => void;
}

const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  image: '封面图片',
  video: '视频空镜',
  audio: '音频配乐',
  template: '文案模板',
};

export function AssetsView({ assets, onAddAsset, onDeleteAsset }: AssetsViewProps) {
  const [typeFilter, setTypeFilter] = useState<AssetType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Add asset modal state
  const [name, setName] = useState('');
  const [type, setType] = useState<AssetType>('template');
  const [folder, setFolder] = useState('爆款文案模板');
  const [tagsText, setTagsText] = useState('');
  const [templateBody, setTemplateBody] = useState('');
  const [err, setErr] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.folder.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assets, typeFilter, query]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setErr('请输入素材名称');
      return;
    }
    setErr('');
    const tags = tagsText
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    onAddAsset({
      name: name.trim(),
      type,
      folder: folder.trim() || '默认素材夹',
      sizeLabel: type === 'template' ? '4 KB' : type === 'video' ? '32.0 MB' : '2.1 MB',
      durationOrDim:
        type === 'image'
          ? '1920 × 1080'
          : type === 'video'
          ? '00:18 · 4K'
          : type === 'audio'
          ? '01:45 · WAV'
          : '结构化模板',
      tags: tags.length > 0 ? tags : [ASSET_TYPE_LABELS[type]],
      previewUrl:
        type === 'image'
          ? ASSET_IMAGES.aiWorkflow
          : type === 'video'
          ? ASSET_IMAGES.cityWalk
          : undefined,
      templateBody: type === 'template' ? templateBody.trim() || '待补充模板正文' : undefined,
    });
    setName('');
    setTagsText('');
    setTemplateBody('');
    setAddOpen(false);
    toast.success('素材已存入资源库');
  }

  function renderAssetVisual(asset: MediaAsset) {
    if (asset.previewUrl) {
      return (
        <SafeImage
          src={asset.previewUrl}
          alt={asset.name}
          fallbackTitle={asset.name}
          className="h-36 w-full object-cover"
        />
      );
    }
    const Icon =
      asset.type === 'audio' ? Music : asset.type === 'template' ? FileText : asset.type === 'video' ? Film : ImageIcon;
    return (
      <div className="flex h-36 w-full flex-col justify-between bg-muted/60 p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{ASSET_TYPE_LABELS[asset.type]}</span>
          <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <p className="line-clamp-3 text-xs leading-relaxed text-foreground">
          {asset.templateBody || `${asset.folder} · ${asset.durationOrDim}`}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            个人创作素材与模板库
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            集中管理封面图、B-Roll 空镜、无版权 BGM 与高复用爆款文案框架
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          入库新素材
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedTabs
          ariaLabel="按素材类型筛选"
          value={typeFilter}
          onChange={setTypeFilter}
          items={[
            { value: 'all', label: '全部素材', count: assets.length },
            {
              value: 'image',
              label: '封面图片',
              count: assets.filter((a) => a.type === 'image').length,
            },
            {
              value: 'video',
              label: '视频空镜',
              count: assets.filter((a) => a.type === 'video').length,
            },
            {
              value: 'audio',
              label: '音频配乐',
              count: assets.filter((a) => a.type === 'audio').length,
            },
            {
              value: 'template',
              label: '文案模板',
              count: assets.filter((a) => a.type === 'template').length,
            },
          ]}
        />

        <div className="relative sm:w-[240px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="搜索素材或标签"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索名称、目录或标签..."
            className="pl-8"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="py-16 text-center text-xs text-muted-foreground">
          没有找到匹配的素材，请更换关键词或点击「入库新素材」。
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((asset) => (
            <Card key={asset.id} className="overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => setPreviewAsset(asset)}
                className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {renderAssetVisual(asset)}
              </button>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="truncate text-sm font-semibold text-foreground">
                    {asset.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span>{asset.folder}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{asset.durationOrDim}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{asset.sizeLabel}</span>
                  </p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {asset.tags.join(' / ')}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {asset.updatedAt}
                  </span>
                  <div className="flex items-center gap-1">
                    {asset.templateBody && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          navigator.clipboard?.writeText(asset.templateBody || '').catch(() => {});
                          toast.success('已复制模板内容');
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        复制
                      </Button>
                    )}
                    <button
                      type="button"
                      aria-label={`删除素材「${asset.name}」`}
                      onClick={() => onDeleteAsset(asset.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Dialog */}
      <Dialog
        open={Boolean(previewAsset)}
        onOpenChange={(open) => !open && setPreviewAsset(null)}
        title={previewAsset?.name ?? '素材详情'}
        description={
          previewAsset
            ? `${previewAsset.folder} · ${previewAsset.durationOrDim} · ${previewAsset.sizeLabel}`
            : undefined
        }
      >
        {previewAsset && (
          <div className="space-y-4">
            {previewAsset.previewUrl && (
              <SafeImage
                src={previewAsset.previewUrl}
                alt={previewAsset.name}
                className="w-full rounded-lg object-cover max-h-[320px]"
              />
            )}
            {previewAsset.templateBody && (
              <div className="rounded-lg bg-muted/60 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                {previewAsset.templateBody}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              标签：{previewAsset.tags.join(' / ')}
            </p>
          </div>
        )}
      </Dialog>

      {/* Add Asset Dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="入库新创作素材"
        description="保存常用封面、空镜索引、BGM 或可复用文案结构模板"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label htmlFor="ast-name" className="block text-xs font-medium text-foreground">
              素材名称
            </label>
            <Input
              id="ast-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：深度长文三段式开头模板"
              className="mt-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ast-type" className="block text-xs font-medium text-foreground">
                素材类型
              </label>
              <Select
                id="ast-type"
                value={type}
                onChange={(e) => setType(e.target.value as AssetType)}
                className="mt-1.5 w-full"
              >
                <option value="template">文案模板</option>
                <option value="image">封面图片</option>
                <option value="video">视频空镜</option>
                <option value="audio">音频配乐</option>
              </Select>
            </div>
            <div>
              <label htmlFor="ast-folder" className="block text-xs font-medium text-foreground">
                归档目录
              </label>
              <Input
                id="ast-folder"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="mt-1.5"
              />
            </div>
          </div>
          <div>
            <label htmlFor="ast-tags" className="block text-xs font-medium text-foreground">
              标签（逗号分隔）
            </label>
            <Input
              id="ast-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="小红书, 开头钩子, 干货"
              className="mt-1.5"
            />
          </div>
          {type === 'template' && (
            <div>
              <label htmlFor="ast-body" className="block text-xs font-medium text-foreground">
                模板正文内容
              </label>
              <Textarea
                id="ast-body"
                value={templateBody}
                onChange={(e) => setTemplateBody(e.target.value)}
                placeholder="输入可复用的内容框架或脚本结构..."
                className="mt-1.5"
              />
            </div>
          )}
          {err && <p className="text-xs text-destructive">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button type="submit">保存入库</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
