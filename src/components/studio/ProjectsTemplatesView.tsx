import React, { useState } from 'react';
import { Copy, Film, FolderOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type {
  AspectRatio,
  ContentLanguage,
  CreativeStyle,
  ProjectTemplate,
  StudioProject,
  VideoGenre,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { PROJECT_TEMPLATES } from '../../data/studioSeedData';
import { Button, Card, Input, SafeImage, SegmentedTabs } from '../ui/primitives';

interface ProjectsTemplatesViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  onOpenProject: (projectId: string, targetNav?: NavSection) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onCreateFromTemplate: (params: {
    prompt: string;
    genre: VideoGenre;
    aspectRatio: AspectRatio;
    durationSec: number;
    language: ContentLanguage;
    style: CreativeStyle;
  }) => void;
}

export function ProjectsTemplatesView({
  projects,
  activeProjectId,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onCreateFromTemplate,
}: ProjectsTemplatesViewProps) {
  const [tab, setTab] = useState<'projects' | 'templates'>('projects');
  const [query, setQuery] = useState('');

  const filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.genre.toLowerCase().includes(query.toLowerCase())
  );

  function handleUseTemplate(tpl: ProjectTemplate) {
    onCreateFromTemplate({
      prompt: tpl.promptPreset,
      genre: tpl.genre,
      aspectRatio: tpl.aspectRatio,
      durationSec: tpl.durationSec,
      language: '中文',
      style: tpl.style,
    });
    toast.success(`已基于模板「${tpl.name}」初始化视频工程`);
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            我的项目与模板库
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            所有脚本、分镜、素材、配音、字幕与多轨时间线均绑定在统一工程下，切换项目即刻还原完整状态
          </p>
        </div>

        <SegmentedTabs
          ariaLabel="切换项目与模板视图"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'projects', label: '我的项目', count: projects.length },
            { value: 'templates', label: '项目模板', count: PROJECT_TEMPLATES.length },
          ]}
        />
      </div>

      {tab === 'projects' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              aria-label="搜索视频项目"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目名称或类型..."
              className="sm:max-w-xs"
            />
            <Button size="sm" onClick={() => setTab('templates')}>
              <Plus className="h-3.5 w-3.5" />
              从模板新建工程
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((proj) => {
              const active = proj.id === activeProjectId;
              return (
                <Card
                  key={proj.id}
                  className={`overflow-hidden flex flex-col ${
                    active ? 'ring-1 ring-primary' : ''
                  }`}
                >
                  <div className="relative h-44 w-full bg-slate-950">
                    <SafeImage
                      src={proj.coverUrl}
                      alt={proj.name}
                      fallbackTitle={proj.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                      <span className="font-mono tabular-nums">
                        {proj.aspectRatio} · {proj.timeline.duration.toFixed(0)}s
                      </span>
                      <span>{active ? '当前打开' : proj.status}</span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-semibold text-foreground">
                        {proj.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {proj.description}
                      </p>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        {proj.genre} · {proj.style} · {proj.storyboard.length} 镜 · 更新于{' '}
                        {proj.updatedAt}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => onOpenProject(proj.id, 'editor')}
                        >
                          <Film className="h-3.5 w-3.5" />
                          剪辑
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenProject(proj.id, 'director')}
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          导演
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`复制项目 ${proj.name}`}
                          onClick={() => onDuplicateProject(proj.id)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:text-destructive"
                          aria-label={`删除项目 ${proj.name}`}
                          onClick={() => onDeleteProject(proj.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PROJECT_TEMPLATES.map((tpl) => (
            <Card key={tpl.id} className="overflow-hidden flex flex-col sm:flex-row">
              <div className="h-44 sm:h-auto sm:w-44 shrink-0 bg-slate-950">
                <SafeImage
                  src={tpl.coverUrl}
                  alt={tpl.name}
                  fallbackTitle={tpl.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    {tpl.genre} · {tpl.aspectRatio} · {tpl.durationSec}s · {tpl.style}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-foreground">{tpl.name}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => handleUseTemplate(tpl)}>
                    <Sparkles className="h-3.5 w-3.5" />
                    使用此模板开始创作
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
