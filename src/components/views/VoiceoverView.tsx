import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Trash2,
  Volume2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { VoiceoverRecord } from '../../types/workbench';
import { formatDuration } from '../../lib/workbenchLogic';
import { Button, Card, Input, Select, Textarea } from '../ui/primitives';

interface VoiceoverViewProps {
  voiceovers: VoiceoverRecord[];
  draftTitle?: string;
  draftScript?: string;
  onAddVoiceover: (record: Omit<VoiceoverRecord, 'id' | 'createdAt'>) => void;
  onDeleteVoiceover: (id: string) => void;
}

const VOICE_OPTIONS: Array<{
  value: VoiceoverRecord['voice'];
  label: string;
  hint: string;
}> = [
  { value: 'Kore', label: 'Kore · 知性清晰女声', hint: '适合效率分享、图文解读与知识科普' },
  { value: 'Puck', label: 'Puck · 轻快活力男声', hint: '适合短视频开场、数码开箱与节奏感口播' },
  { value: 'Charon', label: 'Charon · 沉稳深度解说', hint: '适合商业拆解、纪录片与长视频旁白' },
  { value: 'Fenrir', label: 'Fenrir · 磁性播音腔', hint: '适合品牌故事、人物访谈与观点输出' },
  { value: 'Zephyr', label: 'Zephyr · 温和叙事声线', hint: '适合 Vlog 独白、生活方式与年终复盘' },
];

export function VoiceoverView({
  voiceovers,
  draftTitle,
  draftScript,
  onAddVoiceover,
  onDeleteVoiceover,
}: VoiceoverViewProps) {
  const [title, setTitle] = useState(draftTitle || '新口播配音项目');
  const [scriptText, setScriptText] = useState(
    draftScript ||
      '很多人以为一个人同时运营四个自媒体平台必须每天熬夜，其实只要把选题、脚本、配音和排期放进同一条极简流水线，每周八小时也能稳定高质量输出。'
  );
  const [voice, setVoice] = useState<VoiceoverRecord['voice']>('Kore');
  const [stylePrompt, setStylePrompt] = useState('自然松弛、字正腔圆、有节奏停顿的知识博主口播');
  const [language, setLanguage] = useState('cmn-CN');
  const [playbackRate, setPlaybackRate] = useState(1.0);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [latestAudioUrl, setLatestAudioUrl] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (draftTitle) setTitle(draftTitle);
    if (draftScript) setScriptText(draftScript);
  }, [draftTitle, draftScript]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const estimatedSec = Math.max(4, Math.round(scriptText.trim().length / 4.2));

  async function handleSynthesize() {
    if (!scriptText.trim()) {
      setErrorMsg('请输入需要合成的配音文案');
      return;
    }
    setErrorMsg('');
    setGenerating(true);

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptText.trim(),
          voice,
          style: stylePrompt,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'AI 配音合成失败，请稍后重试。');
        return;
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setLatestAudioUrl(dataUrl);

      const selectedVoiceMeta =
        VOICE_OPTIONS.find((v) => v.value === voice)?.label ?? voice;

      onAddVoiceover({
        title: title.trim() || '未命名配音',
        scriptText: scriptText.trim(),
        voice,
        voiceLabel: selectedVoiceMeta,
        style: stylePrompt,
        durationSec: estimatedSec,
        audioDataUrl: dataUrl,
      });
      toast.success('AI 配音已合成并存入音轨库');
    } catch {
      setErrorMsg('无法连接配音合成服务，请稍后重试。');
    } finally {
      setGenerating(false);
    }
  }

  function handlePlayRecord(rec: VoiceoverRecord) {
    if (!rec.audioDataUrl) {
      setTitle(rec.title);
      setScriptText(rec.scriptText);
      setVoice(rec.voice);
      setStylePrompt(rec.style);
      toast.info('已载入该条文案到合成区，点击「AI 合成配音」生成可播放 WAV 音轨');
      return;
    }

    if (playingId === rec.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.src = rec.audioDataUrl;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().catch(() => {});
      setPlayingId(rec.id);
    }
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingId(null)}
        className="hidden"
      />

      <div>
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          AI 配音工坊与音轨库
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          支持多声线风格指导、实时 WAV 语音合成、语速试听与一键下载至剪辑轨道
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: TTS Studio */}
        <Card className="p-5 xl:col-span-7 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vo-title" className="block text-xs font-medium text-foreground">
                音轨名称
              </label>
              <Input
                id="vo-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：第 14 期效率视频开场口播"
                className="mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="vo-lang" className="block text-xs font-medium text-foreground">
                语言区域
              </label>
              <Select
                id="vo-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1.5 w-full"
              >
                <option value="cmn-CN">中文（普通话）</option>
                <option value="en-US">English (US)</option>
              </Select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-foreground">声线选择</span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_OPTIONS.map((opt) => {
                const active = voice === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVoice(opt.value)}
                    className={`rounded-lg border p-3 text-left transition-all duration-150 cursor-pointer ${
                      active
                        ? 'border-primary bg-accent/60'
                        : 'border-border bg-background hover:bg-muted/50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="vo-style" className="block text-xs font-medium text-foreground">
              语气与节奏指令
            </label>
            <Input
              id="vo-style"
              value={stylePrompt}
              onChange={(e) => setStylePrompt(e.target.value)}
              placeholder="例如：语速轻快、像朋友聊天一样自然"
              className="mt-1.5"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="vo-script" className="block text-xs font-medium text-foreground">
                配音口播逐字稿
              </label>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {scriptText.trim().length} 字 · 预计 {formatDuration(estimatedSec)}
              </span>
            </div>
            <Textarea
              id="vo-script"
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="mt-1.5 min-h-[140px] leading-relaxed"
              placeholder="输入口播文案，可使用标点控制自然停顿..."
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>试听倍速</span>
              <Select
                aria-label="选择播放倍速"
                value={String(playbackRate)}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="h-8 text-xs font-mono"
              >
                <option value="0.9">0.9x</option>
                <option value="1">1.0x</option>
                <option value="1.15">1.15x</option>
                <option value="1.25">1.25x</option>
              </Select>
            </div>
            <Button onClick={handleSynthesize} disabled={generating}>
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
              {generating ? '正在合成 WAV 音轨...' : 'AI 合成配音'}
            </Button>
          </div>

          {latestAudioUrl && (
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  最新合成音轨预览
                </span>
                <a
                  href={latestAudioUrl}
                  download={`${title.trim() || 'voiceover'}.wav`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载 WAV
                </a>
              </div>
              <audio controls src={latestAudioUrl} className="w-full h-9" />
            </div>
          )}
        </Card>

        {/* Right: Voiceover Library */}
        <Card className="p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-border pb-3.5">
            <h3 className="text-sm font-semibold text-foreground">
              历史音轨库 ({voiceovers.length})
            </h3>
            <span className="text-xs text-muted-foreground">可直接绑定至视频分镜</span>
          </div>

          {voiceovers.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              暂无音轨记录，请在左侧输入口播文案开始合成。
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {voiceovers.map((rec) => {
                const isPlaying = playingId === rec.id;
                return (
                  <li key={rec.id} className="py-3.5 first:pt-3 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{rec.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <span>{rec.voiceLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(rec.durationSec)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{rec.createdAt}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePlayRecord(rec)}
                          aria-label={isPlaying ? `暂停「${rec.title}」` : `播放或载入「${rec.title}」`}
                        >
                          {isPlaying ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          {rec.audioDataUrl ? (isPlaying ? '暂停' : '试听') : '载入合成'}
                        </Button>
                        {rec.audioDataUrl && (
                          <a
                            href={rec.audioDataUrl}
                            download={`${rec.title}.wav`}
                            aria-label={`下载「${rec.title}」`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          aria-label={`删除音轨「${rec.title}」`}
                          onClick={() => onDeleteVoiceover(rec.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {rec.scriptText}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
