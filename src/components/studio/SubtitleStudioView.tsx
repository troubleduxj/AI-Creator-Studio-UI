import React, { useState } from 'react';
import { Film, Plus, Sparkles, Subtitles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type {
  StudioProject,
  SubtitleItem,
  SubtitlePresetId,
  SubtitleStyleConfig,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { buildSubtitlesFromStoryboard } from '../../lib/studioEngine';
import { Button, Card, Input, SafeImage, Select, Switch } from '../ui/primitives';

interface SubtitleStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

const SUBTITLE_PRESETS: Array<{
  id: SubtitlePresetId;
  name: string;
  desc: string;
  patch: Partial<SubtitleStyleConfig>;
}> = [
  {
    id: 'minimal-white',
    name: '简约白字',
    desc: '纯净白字轻投影，适合极简 Vlog 与深度随笔',
    patch: { textColor: '#FFFFFF', highlightColor: '#E2E8F0', fontSize: 18 },
  },
  {
    id: 'dark-box',
    name: '黑底白字',
    desc: '高对比半透明底框，复杂背景依然清晰可读',
    patch: { textColor: '#FFFFFF', highlightColor: '#38BDF8', fontSize: 18 },
  },
  {
    id: 'keyword-highlight',
    name: '重点词高亮',
    desc: '关键词冷青高亮强调，适合干货拆解与短视频',
    patch: { textColor: '#FFFFFF', highlightColor: '#2DD4BF', fontSize: 19 },
  },
  {
    id: 'variety',
    name: '综艺风格',
    desc: '高饱和暖黄重点字与微弹动画，适合轻松口播',
    patch: { textColor: '#FEF08A', highlightColor: '#F59E0B', fontSize: 21 },
  },
  {
    id: 'knowledge',
    name: '专业知识讲解',
    desc: '稳重信息卡片底色，适配科技科普与教程',
    patch: { textColor: '#F8FAFC', highlightColor: '#22D3EE', fontSize: 18 },
  },
];

export function SubtitleStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogTask,
}: SubtitleStudioViewProps) {
  const [selectedId, setSelectedId] = useState<string>(project.subtitles[0]?.id ?? '');
  const activeSub =
    project.subtitles.find((s) => s.id === selectedId) ?? project.subtitles[0];
  const style = project.subtitleStyle;

  function updateStyle(patch: Partial<SubtitleStyleConfig>) {
    onUpdateProject({
      ...project,
      subtitleStyle: { ...project.subtitleStyle, ...patch },
      updatedAt: '刚刚',
    });
  }

  function updateSubtitle(id: string, patch: Partial<SubtitleItem>) {
    onUpdateProject({
      ...project,
      subtitles: project.subtitles.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      updatedAt: '刚刚',
    });
  }

  function handleAutoRecognize() {
    const generated = buildSubtitlesFromStoryboard(project.storyboard);
    onUpdateProject({
      ...project,
      subtitles: generated,
      updatedAt: '刚刚',
    });
    setSelectedId(generated[0]?.id ?? '');
    onLogTask('AI 语音识别并自动生成双语字幕', '字幕 Agent');
    toast.success(`已自动识别并生成 ${generated.length} 条时间轴字幕（模拟执行）`);
  }

  function handleAddSubtitle() {
    const lastEnd = project.subtitles[project.subtitles.length - 1]?.endTime ?? 0;
    const created: SubtitleItem = {
      id: `sub-${Date.now()}`,
      startTime: lastEnd,
      endTime: lastEnd + 4,
      text: '输入新增字幕内容',
      englishText: 'New subtitle line',
    };
    onUpdateProject({
      ...project,
      subtitles: [...project.subtitles, created],
      updatedAt: '刚刚',
    });
    setSelectedId(created.id);
    toast.success('已新增字幕条目');
  }

  function handleDeleteSubtitle(id: string) {
    onUpdateProject({
      ...project,
      subtitles: project.subtitles.filter((s) => s.id !== id),
      updatedAt: '刚刚',
    });
    toast.success('已删除字幕条目');
  }

  const previewCover =
    project.storyboard[
      Math.max(0, project.subtitles.findIndex((s) => s.id === activeSub?.id)) %
        Math.max(1, project.storyboard.length)
    ]?.thumbnailUrl ?? project.coverUrl;

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            字幕工作室 · Subtitle Studio
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            AI 语音转字幕、时间轴微调、中英双语开关与 5 套预设模板，实时同步至视频监视器
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleAutoRecognize}>
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            AI 自动识别语音生成字幕
          </Button>
          <Button size="sm" onClick={() => onNavigate('editor')}>
            <Film className="h-3.5 w-3.5" />
            返回视频剪辑
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Left: Subtitle Timeline List */}
        <Card className="p-4 xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Subtitles className="h-4 w-4 text-primary" aria-hidden="true" />
              字幕时间轴 ({project.subtitles.length})
            </h3>
            <Button variant="outline" size="sm" onClick={handleAddSubtitle}>
              <Plus className="h-3.5 w-3.5" />
              新增字幕
            </Button>
          </div>

          <div className="max-h-[540px] overflow-y-auto space-y-2.5 pr-1">
            {project.subtitles.map((sub, idx) => {
              const selected = sub.id === activeSub?.id;
              return (
                <div
                  key={sub.id}
                  onClick={() => setSelectedId(sub.id)}
                  className={`rounded-lg border p-3 space-y-2 cursor-pointer transition-colors ${
                    selected
                      ? 'border-primary bg-accent/50'
                      : 'border-border bg-background hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                      <span className="font-semibold text-primary">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <Input
                        aria-label={`字幕 ${idx + 1} 开始时间`}
                        type="number"
                        step={0.5}
                        min={0}
                        value={sub.startTime}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateSubtitle(sub.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="h-6 w-16 px-1.5 text-[11px] font-mono"
                      />
                      <span>→</span>
                      <Input
                        aria-label={`字幕 ${idx + 1} 结束时间`}
                        type="number"
                        step={0.5}
                        min={0.5}
                        value={sub.endTime}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateSubtitle(sub.id, {
                            endTime: Math.max(sub.startTime + 0.5, Number(e.target.value) || sub.startTime + 1),
                          })
                        }
                        className="h-6 w-16 px-1.5 text-[11px] font-mono"
                      />
                      <span>s</span>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 hover:text-destructive"
                      aria-label={`删除第 ${idx + 1} 条字幕`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSubtitle(sub.id);
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>

                  <Input
                    aria-label={`编辑第 ${idx + 1} 条中文字幕`}
                    value={sub.text}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateSubtitle(sub.id, { text: e.target.value })}
                    className="h-8 text-xs"
                  />

                  {style.bilingual && (
                    <Input
                      aria-label={`编辑第 ${idx + 1} 条英文字幕`}
                      value={sub.englishText ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateSubtitle(sub.id, { englishText: e.target.value })}
                      placeholder="English subtitle..."
                      className="h-7 text-[11px] text-muted-foreground"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Right: Real-time Subtitle Preview + Style Presets */}
        <div className="xl:col-span-7 space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">实时字幕渲染预览</span>
              <span className="font-mono text-muted-foreground">
                画幅 {project.aspectRatio} · 字号 {style.fontSize}px
              </span>
            </div>

            <div className="flex items-center justify-center rounded-lg bg-muted/40 p-4">
              <div
                className={`relative overflow-hidden rounded-lg border border-border bg-slate-950 ${
                  project.aspectRatio === '9:16'
                    ? 'aspect-[9/16] h-[340px]'
                    : project.aspectRatio === '1:1'
                      ? 'aspect-square h-[300px]'
                      : 'aspect-video w-full max-w-[520px]'
                }`}
              >
                <SafeImage
                  src={previewCover}
                  alt="字幕预览画面"
                  className="h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

                {activeSub && (
                  <div
                    className={`absolute inset-x-4 text-center ${
                      style.position === 'top'
                        ? 'top-8'
                        : style.position === 'center'
                          ? 'top-1/2 -translate-y-1/2'
                          : 'bottom-6'
                    }`}
                  >
                    <p
                      className="inline-block rounded-md px-3 py-1.5 font-semibold leading-snug transition-all duration-150"
                      style={{
                        fontFamily: style.fontFamily,
                        fontSize: `${style.fontSize}px`,
                        color: style.textColor,
                        backgroundColor:
                          style.preset === 'minimal-white'
                            ? 'transparent'
                            : style.preset === 'variety'
                              ? 'rgba(15,23,42,0.85)'
                              : 'rgba(15,23,42,0.78)',
                        textShadow: '0 1px 6px rgba(0,0,0,0.8)',
                        borderBottom:
                          style.preset === 'keyword-highlight' || style.preset === 'knowledge'
                            ? `2px solid ${style.highlightColor}`
                            : undefined,
                      }}
                    >
                      {activeSub.text}
                    </p>
                    {style.bilingual && activeSub.englishText && (
                      <p className="mt-1 text-xs text-slate-200 drop-shadow">
                        {activeSub.englishText}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">常用字幕模板</h3>
              <div className="flex items-center gap-2 text-xs text-foreground">
                <span>中英双语字幕</span>
                <Switch
                  checked={style.bilingual}
                  onCheckedChange={(v) => updateStyle({ bilingual: v })}
                  ariaLabel="切换中英双语字幕"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SUBTITLE_PRESETS.map((preset) => {
                const active = style.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateStyle({ preset: preset.id, ...preset.patch })}
                    className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-primary bg-accent/60'
                        : 'border-border bg-background hover:bg-muted/50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-foreground">{preset.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-2">
                      {preset.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-border pt-3 text-xs">
              <div>
                <label htmlFor="sub-font" className="block font-medium text-foreground">
                  字体
                </label>
                <Select
                  id="sub-font"
                  value={style.fontFamily}
                  onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                  className="mt-1 w-full text-xs"
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Noto Sans SC">思源黑体</option>
                  <option value="JetBrains Mono">等宽科技体</option>
                </Select>
              </div>

              <div>
                <label htmlFor="sub-size" className="block font-medium text-foreground">
                  字号 ({style.fontSize}px)
                </label>
                <input
                  id="sub-size"
                  type="range"
                  min={14}
                  max={28}
                  value={style.fontSize}
                  onChange={(e) => updateStyle({ fontSize: Number(e.target.value) })}
                  className="mt-3 w-full accent-primary cursor-pointer"
                />
              </div>

              <div>
                <label htmlFor="sub-pos" className="block font-medium text-foreground">
                  位置
                </label>
                <Select
                  id="sub-pos"
                  value={style.position}
                  onChange={(e) =>
                    updateStyle({ position: e.target.value as SubtitleStyleConfig['position'] })
                  }
                  className="mt-1 w-full text-xs"
                >
                  <option value="bottom">底部安全区</option>
                  <option value="center">画面居中</option>
                  <option value="top">顶部区域</option>
                </Select>
              </div>

              <div>
                <label htmlFor="sub-anim" className="block font-medium text-foreground">
                  入场动画
                </label>
                <Select
                  id="sub-anim"
                  value={style.animation}
                  onChange={(e) =>
                    updateStyle({ animation: e.target.value as SubtitleStyleConfig['animation'] })
                  }
                  className="mt-1 w-full text-xs"
                >
                  <option value="fade">平滑淡入</option>
                  <option value="pop">轻弹强调</option>
                  <option value="typewriter">逐字打字机</option>
                  <option value="none">无动画</option>
                </Select>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
