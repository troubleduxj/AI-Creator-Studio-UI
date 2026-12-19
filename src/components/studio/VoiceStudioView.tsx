import React, { useRef, useState } from 'react';
import {
  Check,
  Film,
  Loader2,
  Mic,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  ContentLanguage,
  StudioProject,
  TimelineClip,
  VoiceCategory,
  VoiceClipItem,
} from '../../types/studio';
import type { NavSection } from '../../types/workbench';
import { computeTimelineDuration } from '../../lib/studioEngine';
import { Button, Card, Input, Select, Textarea } from '../ui/primitives';

interface VoiceStudioViewProps {
  project: StudioProject;
  onUpdateProject: (updated: StudioProject) => void;
  onNavigate: (nav: NavSection) => void;
  onLogTask: (title: string, agentName: string) => void;
}

const VOICE_PRESETS: Array<{
  voiceId: VoiceClipItem['voiceId'];
  name: string;
  category: VoiceCategory;
  desc: string;
}> = [
  { voiceId: 'Charon', name: '沉稳科技男声', category: '男声', desc: '低频沉稳，适合深度科普与观点拆解' },
  { voiceId: 'Kore', name: '知性清晰女声', category: '女声', desc: '吐字清晰自然，适合知识干货与讲解' },
  { voiceId: 'Fenrir', name: '标准新闻播报', category: '新闻播报', desc: '节奏明快有力，适合资讯速报与热点' },
  { voiceId: 'Charon', name: '专业导师讲解', category: '专业讲解', desc: '逻辑感强，适合教程与效率工作流' },
  { voiceId: 'Zephyr', name: '温柔叙事声线', category: '温柔叙述', desc: '温暖松弛，适合城市随笔与 Vlog' },
  { voiceId: 'Puck', name: '轻快活泼声线', category: '活泼风格', desc: '感染力强，适合短视频高能开场' },
];

const CATEGORIES: Array<VoiceCategory | '全部'> = [
  '全部',
  '男声',
  '女声',
  '新闻播报',
  '专业讲解',
  '温柔叙述',
  '活泼风格',
];

export function VoiceStudioView({
  project,
  onUpdateProject,
  onNavigate,
  onLogTask,
}: VoiceStudioViewProps) {
  const [title, setTitle] = useState(`${project.name.slice(0, 14)} · 旁白配音`);
  const [text, setText] = useState(
    project.storyboard.map((s) => s.narration).join('\n') ||
      '未来三年，人工智能将从对话工具升级为创作者的数字协作团队。'
  );
  const [categoryFilter, setCategoryFilter] = useState<VoiceCategory | '全部'>('全部');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [language, setLanguage] = useState<ContentLanguage>(project.language);
  const [speed, setSpeed] = useState(1.05);
  const [emotion, setEmotion] = useState<VoiceClipItem['emotion']>('沉稳');
  const [useRealTts, setUseRealTts] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visiblePresets =
    categoryFilter === '全部'
      ? VOICE_PRESETS
      : VOICE_PRESETS.filter((v) => v.category === categoryFilter);
  const activePreset = visiblePresets[selectedPresetIdx] ?? visiblePresets[0] ?? VOICE_PRESETS[0];

  function handlePreviewSpeak() {
    if (!text.trim()) {
      toast.error('请先输入旁白文本');
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 80));
      utter.lang = language === '英文' ? 'en-US' : 'zh-CN';
      utter.rate = speed;
      window.speechSynthesis.speak(utter);
      toast.info(`正在试听「${activePreset.name}」（浏览器语音试听）`);
    } else {
      toast.info(`模拟试听：${activePreset.name} · 语速 ${speed}x · ${emotion}`);
    }
  }

  async function handleGenerateVoice(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || text.trim().length < 6) {
      setErrorMsg('请至少输入 6 个字的旁白文案');
      return;
    }
    setErrorMsg('');
    setLoading(true);

    let audioDataUrl: string | undefined;
    let actualMode: 'simulation' | 'gemini' = 'simulation';

    if (useRealTts) {
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text.trim().slice(0, 600),
            voice: activePreset.voiceId,
            style: `${activePreset.category} · ${emotion}`,
          }),
        });
        const data = await res.json();
        if (res.ok && data.audioDataUrl) {
          audioDataUrl = data.audioDataUrl;
          actualMode = 'gemini';
        } else {
          toast.warning('服务端语音接口未配置或暂不可用，已自动切换为内置模拟执行生成音轨');
        }
      } catch {
        toast.warning('网络请求未响应，已切换为内置模拟执行生成音轨');
      }
    }

    const estDuration = Math.max(4, Math.round(text.replace(/\s+/g, '').length / (3.8 * speed)));
    const newClip: VoiceClipItem = {
      id: `vo-${Date.now()}`,
      title: title.trim() || `${activePreset.name} 配音`,
      text: text.trim(),
      voiceId: activePreset.voiceId,
      voiceName: activePreset.name,
      category: activePreset.category,
      language,
      speed,
      emotion,
      durationSec: estDuration,
      mode: actualMode,
      audioDataUrl,
      insertedToTimeline: false,
      createdAt: '刚刚',
    };

    onUpdateProject({
      ...project,
      voiceovers: [newClip, ...project.voiceovers],
      updatedAt: '刚刚',
    });
    onLogTask(`生成 AI 配音：${newClip.title}`, '配音 Agent');
    setLoading(false);
    toast.success(
      actualMode === 'gemini'
        ? '已通过服务端 Gemini TTS 合成真实配音'
        : '已生成模拟旁白音轨（可一键插入时间线 A1 轨）'
    );
  }

  function handleInsertToTimeline(vo: VoiceClipItem) {
    const existingA1 = project.timeline.clips.filter((c) => c.trackId === 'track-a1');
    const appendStart = existingA1.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
    const clipStart = existingA1.length === 0 ? 0 : Math.min(appendStart, project.timeline.playheadPosition);

    const timelineClip: TimelineClip = {
      id: `clip-a1-vo-${Date.now()}`,
      name: vo.title,
      startTime: Math.round(clipStart * 10) / 10,
      duration: Math.min(60, vo.durationSec),
      sourceStart: 0,
      sourceEnd: Math.min(60, vo.durationSec),
      trackId: 'track-a1',
      type: 'voice',
      volume: 94,
    };

    const nextClips = [...project.timeline.clips, timelineClip];
    onUpdateProject({
      ...project,
      voiceovers: project.voiceovers.map((item) =>
        item.id === vo.id ? { ...item, insertedToTimeline: true } : item
      ),
      timeline: {
        ...project.timeline,
        clips: nextClips,
        duration: computeTimelineDuration(nextClips),
      },
      updatedAt: '刚刚',
    });
    toast.success(`已将「${vo.title}」写入时间线 A1 旁白轨道`);
  }

  function handleImportLocalAudio(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const imported: VoiceClipItem = {
      id: `vo-local-${Date.now()}`,
      title: file.name.replace(/\.\w+$/, ''),
      text: `本地导入音频文件：${file.name}`,
      voiceId: 'Kore',
      voiceName: '本地原声导入',
      category: '专业讲解',
      language: '中文',
      speed: 1,
      emotion: '自然',
      durationSec: 18,
      mode: 'simulation',
      insertedToTimeline: false,
      createdAt: '刚刚导入',
    };
    onUpdateProject({
      ...project,
      voiceovers: [imported, ...project.voiceovers],
      updatedAt: '刚刚',
    });
    e.target.value = '';
    toast.success(`已导入本地音频「${file.name}」`);
  }

  function handleDeleteVoice(id: string) {
    onUpdateProject({
      ...project,
      voiceovers: project.voiceovers.filter((v) => v.id !== id),
      updatedAt: '刚刚',
    });
    toast.success('已删除该配音片段');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            配音工作室 · Voice Studio
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            6 类声线风格、语速与情绪微调，支持本地音频导入并一键推送至当前项目时间线 A1 轨道
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleImportLocalAudio}
            className="hidden"
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            导入本地音频
          </Button>
          <Button size="sm" onClick={() => onNavigate('editor')}>
            <Film className="h-3.5 w-3.5" />
            返回时间线查看 A1 轨
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Synthesizer Form */}
        <Card className="p-5 xl:col-span-7 space-y-4">
          <form onSubmit={handleGenerateVoice} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="vo-title" className="text-xs font-semibold text-foreground">
                配音片段名称
              </label>
              <button
                type="button"
                onClick={() => setText(project.storyboard.map((s) => s.narration).join('\n'))}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                从当前项目分镜同步全部口播
              </button>
            </div>

            <Input
              id="vo-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入音频片段标题"
            />

            <div>
              <label htmlFor="vo-text" className="block text-xs font-medium text-foreground">
                旁白文本
              </label>
              <Textarea
                id="vo-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder="输入需要合成的旁白口播文案..."
                className="mt-1.5 text-sm leading-relaxed"
              />
            </div>

            {/* 6 Voice Style Category Filter */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">声音分类</p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat);
                      setSelectedPresetIdx(0);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                {visiblePresets.map((preset, idx) => {
                  const selected = idx === selectedPresetIdx;
                  return (
                    <button
                      key={`${preset.voiceId}-${preset.category}`}
                      type="button"
                      onClick={() => setSelectedPresetIdx(idx)}
                      className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-primary bg-accent/60'
                          : 'border-border bg-background hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">{preset.name}</span>
                        <span className="text-[11px] text-muted-foreground">{preset.category}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{preset.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Language, Speed, Emotion Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="vo-lang" className="block text-xs font-medium text-foreground">
                  语言
                </label>
                <Select
                  id="vo-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as ContentLanguage)}
                  className="mt-1 w-full text-xs"
                >
                  <option value="中文">中文</option>
                  <option value="英文">英文</option>
                </Select>
              </div>

              <div>
                <label htmlFor="vo-emotion" className="block text-xs font-medium text-foreground">
                  情绪风格
                </label>
                <Select
                  id="vo-emotion"
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value as VoiceClipItem['emotion'])}
                  className="mt-1 w-full text-xs"
                >
                  <option value="沉稳">沉稳</option>
                  <option value="自然">自然</option>
                  <option value="热情">热情</option>
                  <option value="悬念">悬念</option>
                  <option value="严肃">严肃</option>
                </Select>
              </div>

              <div>
                <label htmlFor="vo-speed" className="block text-xs font-medium text-foreground">
                  语速 (<span className="font-mono tabular-nums">{speed.toFixed(2)}x</span>)
                </label>
                <input
                  id="vo-speed"
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="mt-3 w-full accent-primary cursor-pointer"
                />
              </div>
            </div>

            {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={useRealTts}
                  onChange={(e) => setUseRealTts(e.target.checked)}
                  className="accent-primary"
                />
                尝试调用服务端真实 Gemini TTS（未配置时自动降级为模拟生成）
              </label>

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handlePreviewSpeak}>
                  <Play className="h-3.5 w-3.5" />
                  试听
                </Button>
                <Button type="submit" size="sm" disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  生成配音
                </Button>
              </div>
            </div>
          </form>
        </Card>

        {/* Right: Audio Clips Management */}
        <Card className="p-5 xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Mic className="h-4 w-4 text-primary" aria-hidden="true" />
              项目音频片段 ({project.voiceovers.length})
            </h3>
            <span className="text-xs text-muted-foreground">可直接推送至时间线</span>
          </div>

          <div className="space-y-3">
            {project.voiceovers.map((vo) => (
              <div
                key={vo.id}
                className="rounded-lg border border-border bg-background p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{vo.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {vo.voiceName} · {vo.category} · {vo.emotion} ·{' '}
                      <span className="font-mono tabular-nums">{vo.speed}x</span> ·{' '}
                      <span className="font-mono tabular-nums">{vo.durationSec}s</span> ·{' '}
                      {vo.mode === 'gemini' ? '真实 AI' : '模拟执行'}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 hover:text-destructive shrink-0"
                    aria-label={`删除配音 ${vo.title}`}
                    onClick={() => handleDeleteVoice(vo.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Decorative clean static waveform representation */}
                <div className="flex h-7 items-center gap-[3px] rounded bg-muted/50 px-2.5 text-primary/75">
                  <Volume2 className="h-3.5 w-3.5 mr-1 shrink-0" aria-hidden="true" />
                  {Array.from({ length: 32 }).map((_, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-full bg-current"
                      style={{ height: `${25 + ((i * 29 + vo.durationSec) % 70)}%` }}
                    />
                  ))}
                </div>

                {vo.audioDataUrl && (
                  <audio controls src={vo.audioDataUrl} className="h-8 w-full" />
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-muted-foreground">{vo.createdAt}</span>
                  <Button
                    size="sm"
                    variant={vo.insertedToTimeline ? 'outline' : 'default'}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => handleInsertToTimeline(vo)}
                  >
                    {vo.insertedToTimeline ? (
                      <>
                        <Check className="h-3 w-3" />
                        再次添加到 A1 轨
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" />
                        放入时间线 A1 轨
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
