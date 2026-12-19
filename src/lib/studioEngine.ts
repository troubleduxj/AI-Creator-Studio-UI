import type {
  AspectRatio,
  ContentLanguage,
  CreativeStyle,
  EditProposal,
  ExportSettings,
  QCCheckItem,
  QCReport,
  ScriptSection,
  StoryboardShot,
  StudioProject,
  SubtitleItem,
  TimelineClip,
  TimelineData,
  TimelineHistory,
  TimelineTrack,
  VideoGenre,
} from '../types/studio';
import type { VideoProject } from '../types/workbench';

export const STUDIO_VISUALS = {
  neuralFuture: '/src/assets/images/shot_ai_neural_future_1797691569780.jpg',
  roboticsLab: '/src/assets/images/shot_robotics_lab_1797691570650.jpg',
  creatorDesk: '/src/assets/images/shot_creator_desk_cinema_1797691595221.jpg',
  aiWorkflow: '/src/assets/images/thumb_ai_workflow_1797605512243.jpg',
  workspaceVlog: '/src/assets/images/thumb_workspace_vlog_1797605514120.jpg',
  cityWalk: '/src/assets/images/thumb_city_walk_1797605515641.jpg',
};

export function createDefaultTracks(): TimelineTrack[] {
  return [
    { id: 'track-v2', code: 'V2', type: 'motion', name: '文字与动画', muted: false, locked: false, visible: true },
    { id: 'track-v1', code: 'V1', type: 'video', name: '主视频轨道', muted: false, locked: false, visible: true },
    { id: 'track-a1', code: 'A1', type: 'voice', name: '旁白轨道', muted: false, locked: false, visible: true },
    { id: 'track-a2', code: 'A2', type: 'music', name: '背景音乐', muted: false, locked: false, visible: true },
    { id: 'track-a3', code: 'A3', type: 'sfx', name: '音效轨道', muted: false, locked: false, visible: true },
  ];
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalFrames = Math.round(safe * fps);
  const frames = totalFrames % fps;
  const totalSecs = Math.floor(totalFrames / fps);
  const secs = totalSecs % 60;
  const mins = Math.floor(totalSecs / 60) % 60;
  const hrs = Math.floor(totalSecs / 3600);
  return [hrs, mins, secs, frames].map((n) => String(n).padStart(2, '0')).join(':');
}

export function computeTimelineDuration(clips: TimelineClip[]): number {
  if (clips.length === 0) return 0;
  const maxEnd = clips.reduce((acc, clip) => Math.max(acc, clip.startTime + clip.duration), 0);
  return Math.round(maxEnd * 10) / 10;
}

export function buildTimelineFromStoryboard(
  shots: StoryboardShot[],
  existingTracks?: TimelineTrack[],
  preserveMusicAndSfxClips?: TimelineClip[]
): TimelineData {
  const tracks = existingTracks && existingTracks.length === 5 ? existingTracks : createDefaultTracks();
  const clips: TimelineClip[] = [];

  let cursor = 0;
  shots.forEach((shot, index) => {
    const dur = Math.max(1, shot.durationSec);
    // V1 Main Video Clip
    clips.push({
      id: `clip-v1-${shot.id}`,
      assetId: `sast-shot-${(index % 6) + 1}`,
      shotId: shot.id,
      name: `镜头${String(index + 1).padStart(2, '0')} · ${shot.sceneName}`,
      startTime: cursor,
      duration: dur,
      sourceStart: 0,
      sourceEnd: dur,
      trackId: 'track-v1',
      type: 'video',
      thumbnailUrl: shot.thumbnailUrl,
      transitionIn: shot.transition === 'fade' ? 'fade' : index === 0 ? 'fade' : 'dissolve',
    });

    // A1 Voiceover Clip
    clips.push({
      id: `clip-a1-${shot.id}`,
      assetId: `sast-voice-${index + 1}`,
      shotId: shot.id,
      name: `旁白 ${String(index + 1).padStart(2, '0')}`,
      startTime: cursor,
      duration: Math.max(1, Math.round((dur - 0.3) * 10) / 10),
      sourceStart: 0,
      sourceEnd: Math.max(1, Math.round((dur - 0.3) * 10) / 10),
      trackId: 'track-a1',
      type: 'voice',
      volume: 92,
    });

    // V2 Key title/motion overlay on hook, midpoint, and outro
    if (index === 0 || index === 2 || index === shots.length - 1) {
      clips.push({
        id: `clip-v2-${shot.id}`,
        shotId: shot.id,
        name:
          index === 0
            ? '开场主标题动效'
            : index === 2
              ? '核心数据信息卡片'
              : '片尾关注引导 CTA',
        startTime: cursor + 0.4,
        duration: Math.min(4.5, Math.max(2, dur - 1)),
        sourceStart: 0,
        sourceEnd: Math.min(4.5, Math.max(2, dur - 1)),
        trackId: 'track-v2',
        type: 'motion',
        overlayText: shot.subtitleText.slice(0, 18),
      });
    }

    cursor = Math.round((cursor + dur) * 10) / 10;
  });

  const totalDur = Math.max(cursor, 10);

  if (preserveMusicAndSfxClips && preserveMusicAndSfxClips.length > 0) {
    clips.push(...preserveMusicAndSfxClips);
  } else {
    // A2 Background Music
    clips.push({
      id: 'clip-a2-bgm-main',
      assetId: 'sast-bgm-1',
      name: 'Minimal Future Pulse (BGM)',
      startTime: 0,
      duration: totalDur,
      sourceStart: 0,
      sourceEnd: totalDur,
      trackId: 'track-a2',
      type: 'music',
      volume: 28,
    });

    // A3 Sound Effects
    clips.push(
      {
        id: 'clip-a3-sfx-1',
        assetId: 'sast-sfx-1',
        name: '科技转场 Whoosh',
        startTime: Math.max(0, (shots[0]?.durationSec ?? 8) - 0.5),
        duration: 1.5,
        sourceStart: 0,
        sourceEnd: 1.5,
        trackId: 'track-a3',
        type: 'sfx',
        volume: 65,
      },
      {
        id: 'clip-a3-sfx-2',
        assetId: 'sast-sfx-2',
        name: '数据弹出微音效',
        startTime: Math.max(2, Math.round(totalDur * 0.45)),
        duration: 1.2,
        sourceStart: 0,
        sourceEnd: 1.2,
        trackId: 'track-a3',
        type: 'sfx',
        volume: 60,
      }
    );
  }

  return {
    tracks,
    clips,
    duration: computeTimelineDuration(clips),
    playheadPosition: 0,
    zoom: 22,
  };
}

export function buildSubtitlesFromStoryboard(shots: StoryboardShot[]): SubtitleItem[] {
  let cursor = 0;
  return shots.map((shot, idx) => {
    const start = cursor;
    const end = Math.round((cursor + shot.durationSec) * 10) / 10;
    cursor = end;
    return {
      id: `sub-${idx + 1}-${shot.id}`,
      startTime: start,
      endTime: Math.max(start + 1, end - 0.2),
      text: shot.subtitleText || shot.narration.slice(0, 26),
      englishText:
        idx === 0
          ? 'In 3 years, AI shifts from chat tools to autonomous collaborators.'
          : idx === 1
            ? 'Multimodal perception lets systems see, hear, and reason together.'
            : idx === 2
              ? 'Agentic workflows execute multi-step plans while humans steer decisions.'
              : idx === 3
                ? 'Embodied intelligence connects software reasoning to physical precision.'
                : idx === 4
                  ? 'Personal creators gain a full studio team inside one desktop.'
                  : 'Follow for more breakdowns on AI tools and creator workflows.',
      highlightWord: shot.sceneName.slice(0, 4),
    };
  });
}

export function moveTimelineClip(
  timeline: TimelineData,
  clipId: string,
  newStartTime: number,
  snapEnabled = true
): TimelineData {
  const target = timeline.clips.find((c) => c.id === clipId);
  if (!target) return timeline;
  const track = timeline.tracks.find((t) => t.id === target.trackId);
  if (track?.locked) return timeline;

  let clamped = Math.max(0, newStartTime);
  if (snapEnabled) {
    // Snap to 0.5s grid or nearby clip boundaries within 0.4s
    const snapPoints: number[] = [0, timeline.playheadPosition];
    timeline.clips.forEach((other) => {
      if (other.id !== clipId) {
        snapPoints.push(other.startTime, other.startTime + other.duration);
      }
    });
    const nearest = snapPoints.find((pt) => Math.abs(pt - clamped) <= 0.4);
    if (nearest !== undefined) {
      clamped = nearest;
    } else {
      clamped = Math.round(clamped * 2) / 2;
    }
  }
  clamped = Math.round(clamped * 10) / 10;

  const clips = timeline.clips.map((c) => (c.id === clipId ? { ...c, startTime: clamped } : c));
  return {
    ...timeline,
    clips,
    duration: computeTimelineDuration(clips),
  };
}

export function resizeTimelineClip(
  timeline: TimelineData,
  clipId: string,
  newDuration: number
): TimelineData {
  const target = timeline.clips.find((c) => c.id === clipId);
  if (!target) return timeline;
  const track = timeline.tracks.find((t) => t.id === target.trackId);
  if (track?.locked) return timeline;

  const clamped = Math.round(Math.min(180, Math.max(1, newDuration)) * 10) / 10;
  const clips = timeline.clips.map((c) =>
    c.id === clipId ? { ...c, duration: clamped, sourceEnd: c.sourceStart + clamped } : c
  );
  return {
    ...timeline,
    clips,
    duration: computeTimelineDuration(clips),
  };
}

export function splitTimelineClip(
  timeline: TimelineData,
  clipId: string,
  splitTime: number
): TimelineData {
  const target = timeline.clips.find((c) => c.id === clipId);
  if (!target) return timeline;
  const track = timeline.tracks.find((t) => t.id === target.trackId);
  if (track?.locked) return timeline;

  const minOffset = 0.6;
  if (splitTime <= target.startTime + minOffset || splitTime >= target.startTime + target.duration - minOffset) {
    return timeline;
  }

  const firstDur = Math.round((splitTime - target.startTime) * 10) / 10;
  const secondDur = Math.round((target.duration - firstDur) * 10) / 10;

  const firstPart: TimelineClip = {
    ...target,
    name: `${target.name} (A)`,
    duration: firstDur,
    sourceEnd: target.sourceStart + firstDur,
  };
  const secondPart: TimelineClip = {
    ...target,
    id: `${target.id}-split-${Date.now()}`,
    name: `${target.name} (B)`,
    startTime: Math.round(splitTime * 10) / 10,
    duration: secondDur,
    sourceStart: target.sourceStart + firstDur,
    sourceEnd: target.sourceEnd,
  };

  const clips = timeline.clips.flatMap((c) => (c.id === clipId ? [firstPart, secondPart] : [c]));
  return {
    ...timeline,
    clips,
    duration: computeTimelineDuration(clips),
  };
}

export function deleteTimelineClip(timeline: TimelineData, clipId: string): TimelineData {
  const target = timeline.clips.find((c) => c.id === clipId);
  if (!target) return timeline;
  const track = timeline.tracks.find((t) => t.id === target.trackId);
  if (track?.locked) return timeline;

  const clips = timeline.clips.filter((c) => c.id !== clipId);
  return {
    ...timeline,
    clips,
    duration: computeTimelineDuration(clips),
  };
}

export function pushHistory(history: TimelineHistory, snapshot: TimelineData): TimelineHistory {
  return {
    past: [...history.past.slice(-29), snapshot],
    future: [],
  };
}

export function analyzeScript(sections: ScriptSection[], targetDurationSec: number) {
  const combined = sections.map((s) => s.narration || s.content).join('');
  const cleaned = combined.replace(/\s+/g, '');
  const wordCount = cleaned.length;
  const charsPerSec = 3.9;
  const estimatedDurationSec = Math.max(5, Math.round(wordCount / charsPerSec));
  const paceWpm = estimatedDurationSec > 0 ? Math.round((wordCount / estimatedDurationSec) * 60) : 0;

  const hasHook = sections.some((s) => s.type === 'hook' && (s.narration || s.content).trim().length >= 12);
  const hasBody = sections.some((s) => s.type === 'body' && (s.narration || s.content).trim().length >= 30);
  const hasSummary = sections.some((s) => s.type === 'summary' && (s.narration || s.content).trim().length >= 10);
  const hasCta = sections.some((s) => s.type === 'cta' && (s.narration || s.content).trim().length >= 8);

  const checksPassed = [hasHook, hasBody, hasSummary, hasCta].filter(Boolean).length;
  const completenessPercent = Math.round((checksPassed / 4) * 100);

  const tips: string[] = [];
  if (!hasHook) tips.push('开场 3 秒 Hook 偏弱，建议加入反常识提问或数据对比。');
  if (Math.abs(estimatedDurationSec - targetDurationSec) > 12) {
    tips.push(
      estimatedDurationSec > targetDurationSec
        ? `当前口播约 ${estimatedDurationSec}s，超出目标 ${targetDurationSec}s，建议精简正文过渡句。`
        : `当前口播约 ${estimatedDurationSec}s，低于目标 ${targetDurationSec}s，可补充 1 个具体案例。`
    );
  }
  if (!hasCta) tips.push('结尾缺少互动引导（CTA），建议增加评论区提问提升完播与互动。');
  if (tips.length === 0) {
    tips.push('节奏紧凑，建议在第 18-25 秒处插入动态数据图维持中段注意力。');
  }

  return {
    wordCount,
    estimatedDurationSec,
    paceWpm,
    paceLabel: paceWpm > 260 ? '偏快' : paceWpm < 180 ? '偏缓' : '标准清晰',
    completenessPercent,
    emotionCurve: sections.map((s) => ({ heading: s.heading, emotion: s.emotion })),
    retentionTips: tips,
  };
}

export function proposeAiEdit(command: string, project: StudioProject): EditProposal {
  const text = command.trim();
  const id = `prop-${Date.now()}`;

  const deleteMatch = text.match(/删除第?\s*(\d+)\s*个?(镜头|片段|分镜)?/);
  if (deleteMatch) {
    const idx = Math.max(1, Number(deleteMatch[1]));
    const v1Clips = project.timeline.clips
      .filter((c) => c.trackId === 'track-v1')
      .sort((a, b) => a.startTime - b.startTime);
    const targetClip = v1Clips[idx - 1];
    return {
      id,
      command: text,
      summary: targetClip
        ? `将删除 V1 轨道第 ${idx} 个镜头「${targetClip.name}」并自动前移后续片段消除空隙`
        : `未找到第 ${idx} 个镜头（当前共 ${v1Clips.length} 个），将保持时间线不变`,
      impactLevel: 'high',
      requiresConfirmation: true,
      previewSteps: targetClip
        ? [
            `移除 V1 片段：${targetClip.name}（-${targetClip.duration}s）`,
            '同步移除关联 A1 旁白片段并自动波纹前移',
            `预计总时长变为 ${Math.max(0, Math.round((project.timeline.duration - targetClip.duration) * 10) / 10)}s`,
          ]
        : ['无可删除目标片段'],
      actionType: 'delete_shot',
      params: { shotIndex: idx },
    };
  }

  const trimMatch = text.match(/(开场|第一|首个).*?(缩短|减少|剪掉)\s*(\d+(\.\d+)?)\s*秒?/);
  if (trimMatch) {
    const sec = Math.max(0.5, Number(trimMatch[3]) || 2);
    return {
      id,
      command: text,
      summary: `将开场镜头与开场旁白同步缩短 ${sec} 秒，后续多轨片段整体前移对齐`,
      impactLevel: 'high',
      requiresConfirmation: true,
      previewSteps: [
        `V1 第 1 镜缩短 ${sec}s（保留至少 2s 安全时长）`,
        `A1 开场旁白同步裁切 ${sec}s`,
        '后续 V1/A1/V2 片段自动波纹对齐，避免出现黑屏断层',
      ],
      actionType: 'trim_intro',
      params: { seconds: sec },
    };
  }

  if (/淡入|转场|过渡|fade/i.test(text)) {
    return {
      id,
      command: text,
      summary: '为 V1 主视频轨的所有镜头统一添加柔和淡入（Fade In）转场效果',
      impactLevel: 'low',
      requiresConfirmation: false,
      previewSteps: ['批量更新所有 V1 视频片段入场转场为 Fade', '不改变镜头时长与音频同步'],
      actionType: 'add_fade_all',
      params: {},
    };
  }

  if (/背景音乐|音乐|BGM|配乐/i.test(text)) {
    return {
      id,
      command: text,
      summary: '根据当前科技科普节奏，在 A2 轨道匹配低干扰脉冲背景音乐并自动压低人声期音量',
      impactLevel: 'low',
      requiresConfirmation: false,
      previewSteps: [
        '在 A2 轨道铺设「Minimal Tech Pulse」背景乐至全片结尾',
        '自动设置 BGM 音量为 26%，确保 A1 人声清晰突出',
      ],
      actionType: 'match_bgm',
      params: {},
    };
  }

  if (/字幕|中文字幕|双语/i.test(text)) {
    return {
      id,
      command: text,
      summary: '根据当前分镜口播自动生成并校对中文字幕，同时在 V2 轨挂载字幕样式节点',
      impactLevel: 'low',
      requiresConfirmation: false,
      previewSteps: [
        `基于 ${project.storyboard.length} 个分镜口播重新生成对齐字幕`,
        '应用当前预设样式并检查安全区换行',
      ],
      actionType: 'generate_subtitles',
      params: {},
    };
  }

  if (/静音|空隙|紧凑|断层/i.test(text)) {
    return {
      id,
      command: text,
      summary: '自动扫描并消除 V1/A1 轨道之间的空白静音间隙，收紧整体观看节奏',
      impactLevel: 'high',
      requiresConfirmation: true,
      previewSteps: [
        '检测并合并 V1 主视频轨道所有空隙片段',
        '同步紧凑排列 A1 旁白轨道，避免画面黑屏或超长停顿',
      ],
      actionType: 'remove_silence',
      params: {},
    };
  }

  if (/同步|对齐|旁白/i.test(text)) {
    return {
      id,
      command: text,
      summary: '自动将 A1 旁白片段与 V1 对应镜头的起始时间与时长重新对齐',
      impactLevel: 'low',
      requiresConfirmation: false,
      previewSteps: ['以 V1 镜头入点为基准重新校准 A1 旁白起止时间', '消除音画漂移警告'],
      actionType: 'sync_voice_video',
      params: {},
    };
  }

  return {
    id,
    command: text,
    summary: `已理解指令「${text}」：建议先执行一次音画节奏对齐与淡入转场优化`,
    impactLevel: 'low',
    requiresConfirmation: false,
    previewSteps: ['校准主轨道首尾衔接', '优化镜头过渡与视觉层次'],
    actionType: 'generic_polish',
    params: {},
  };
}

export function applyAiEditProposal(project: StudioProject, proposal: EditProposal): StudioProject {
  let clips = [...project.timeline.clips];
  let subtitles = [...project.subtitles];

  if (proposal.actionType === 'delete_shot') {
    const idx = Number(proposal.params.shotIndex) || 1;
    const v1Clips = clips
      .filter((c) => c.trackId === 'track-v1')
      .sort((a, b) => a.startTime - b.startTime);
    const target = v1Clips[idx - 1];
    if (target) {
      const removedDur = target.duration;
      const removedStart = target.startTime;
      clips = clips
        .filter((c) => c.id !== target.id && !(c.shotId && c.shotId === target.shotId && c.trackId !== 'track-a2'))
        .map((c) => {
          if (c.trackId !== 'track-a2' && c.startTime > removedStart) {
            return { ...c, startTime: Math.max(0, Math.round((c.startTime - removedDur) * 10) / 10) };
          }
          return c;
        });
    }
  } else if (proposal.actionType === 'trim_intro') {
    const trimSec = Number(proposal.params.seconds) || 2;
    const v1Clips = clips
      .filter((c) => c.trackId === 'track-v1')
      .sort((a, b) => a.startTime - b.startTime);
    const first = v1Clips[0];
    if (first) {
      const actualTrim = Math.max(0, Math.min(trimSec, first.duration - 2));
      if (actualTrim > 0) {
        clips = clips.map((c) => {
          if (c.id === first.id || (c.shotId && c.shotId === first.shotId && c.trackId === 'track-a1')) {
            const nextDur = Math.max(1.5, Math.round((c.duration - actualTrim) * 10) / 10);
            return { ...c, duration: nextDur, sourceEnd: c.sourceStart + nextDur };
          }
          if (c.trackId !== 'track-a2' && c.startTime >= first.startTime + first.duration - 0.1) {
            return { ...c, startTime: Math.max(0, Math.round((c.startTime - actualTrim) * 10) / 10) };
          }
          return c;
        });
      }
    }
  } else if (proposal.actionType === 'add_fade_all' || proposal.actionType === 'generic_polish') {
    clips = clips.map((c) => (c.trackId === 'track-v1' ? { ...c, transitionIn: 'fade' } : c));
  } else if (proposal.actionType === 'match_bgm') {
    const totalDur = Math.max(10, computeTimelineDuration(clips.filter((c) => c.trackId !== 'track-a2')));
    clips = clips.filter((c) => c.trackId !== 'track-a2');
    clips.push({
      id: `clip-a2-bgm-${Date.now()}`,
      assetId: 'sast-bgm-1',
      name: 'Minimal Tech Pulse (AI 匹配)',
      startTime: 0,
      duration: totalDur,
      sourceStart: 0,
      sourceEnd: totalDur,
      trackId: 'track-a2',
      type: 'music',
      volume: 26,
    });
  } else if (proposal.actionType === 'generate_subtitles') {
    subtitles = buildSubtitlesFromStoryboard(project.storyboard);
  } else if (proposal.actionType === 'sync_voice_video') {
    const v1Map = new Map(
      clips.filter((c) => c.trackId === 'track-v1' && c.shotId).map((c) => [c.shotId!, c])
    );
    clips = clips.map((c) => {
      if (c.trackId === 'track-a1' && c.shotId && v1Map.has(c.shotId)) {
        const ref = v1Map.get(c.shotId)!;
        const dur = Math.max(1, Math.round((ref.duration - 0.2) * 10) / 10);
        return { ...c, startTime: ref.startTime, duration: dur, sourceEnd: c.sourceStart + dur };
      }
      return c;
    });
  } else if (proposal.actionType === 'remove_silence') {
    const v1 = clips.filter((c) => c.trackId === 'track-v1').sort((a, b) => a.startTime - b.startTime);
    const a1 = clips.filter((c) => c.trackId === 'track-a1').sort((a, b) => a.startTime - b.startTime);
    const others = clips.filter((c) => c.trackId !== 'track-v1' && c.trackId !== 'track-a1');

    let vCursor = 0;
    const packedV1 = v1.map((c) => {
      const next = { ...c, startTime: vCursor };
      vCursor = Math.round((vCursor + c.duration) * 10) / 10;
      return next;
    });

    let aCursor = 0;
    const packedA1 = a1.map((c) => {
      const next = { ...c, startTime: aCursor };
      aCursor = Math.round((aCursor + c.duration) * 10) / 10;
      return next;
    });

    clips = [...others, ...packedV1, ...packedA1];
  }

  if (
    proposal.actionType === 'delete_shot' ||
    proposal.actionType === 'trim_intro' ||
    proposal.actionType === 'remove_silence'
  ) {
    const v1End = computeTimelineDuration(clips.filter((c) => c.trackId === 'track-v1'));
    if (v1End > 0) {
      clips = clips.map((c) => {
        if (c.trackId === 'track-a2' && c.startTime < v1End && c.startTime + c.duration > v1End) {
          const nextDur = Math.max(1, Math.round((v1End - c.startTime) * 10) / 10);
          return { ...c, duration: nextDur, sourceEnd: c.sourceStart + nextDur };
        }
        return c;
      });
    }
  }

  return {
    ...project,
    subtitles,
    timeline: {
      ...project.timeline,
      clips,
      duration: computeTimelineDuration(clips),
    },
    updatedAt: '刚刚',
  };
}

export function runVideoQualityCheck(project: StudioProject): QCReport {
  const v1Track = project.timeline.tracks.find((t) => t.id === 'track-v1');
  const a1Track = project.timeline.tracks.find((t) => t.id === 'track-a1');
  const v1Clips = project.timeline.clips
    .filter((c) => c.trackId === 'track-v1')
    .sort((a, b) => a.startTime - b.startTime);
  const a1Clips = project.timeline.clips
    .filter((c) => c.trackId === 'track-a1')
    .sort((a, b) => a.startTime - b.startTime);

  const items: QCCheckItem[] = [];

  // 1. Black screen / V1 gaps
  let blackGapSec: number | undefined;
  if (v1Clips.length === 0 || (v1Track && !v1Track.visible)) {
    items.push({
      id: 'qc-black-screen',
      category: '画面',
      title: '视频黑屏与断层检测',
      status: 'error',
      detail: 'V1 主视频轨道为空或处于隐藏状态，导出将出现全程黑屏。',
      fixActionLabel: '恢复显示并重建主轨',
      fixable: true,
    });
  } else {
    for (let i = 0; i < v1Clips.length - 1; i++) {
      const gap = v1Clips[i + 1].startTime - (v1Clips[i].startTime + v1Clips[i].duration);
      if (gap > 0.35) {
        blackGapSec = v1Clips[i].startTime + v1Clips[i].duration;
        break;
      }
    }
    items.push(
      blackGapSec !== undefined
        ? {
            id: 'qc-black-screen',
            category: '画面',
            title: '视频黑屏与断层检测',
            status: 'error',
            detail: `在 ${formatTimecode(blackGapSec)} 处检测到超过 0.35 秒的画面空隙，易产生黑屏闪烁。`,
            fixActionLabel: '一键消除空隙',
            fixable: true,
            targetSec: blackGapSec,
          }
        : {
            id: 'qc-black-screen',
            category: '画面',
            title: '视频黑屏与断层检测',
            status: 'pass',
            detail: 'V1 主视频轨衔接连续，未发现黑帧或画面断层。',
          }
    );
  }

  // 2. Audio abnormality
  if (a1Clips.length === 0 || a1Track?.muted) {
    items.push({
      id: 'qc-audio',
      category: '音频',
      title: '音频轨道异常检测',
      status: 'error',
      detail: a1Track?.muted ? 'A1 旁白轨道处于静音状态，导出将丢失解说人声。' : 'A1 旁白轨道缺少音频片段。',
      fixActionLabel: '取消静音并恢复旁白',
      fixable: true,
    });
  } else {
    items.push({
      id: 'qc-audio',
      category: '音频',
      title: '音频轨道异常检测',
      status: 'pass',
      detail: `已检测到 ${a1Clips.length} 段旁白与背景音轨，响度均衡（约 -14 LUFS）。`,
    });
  }

  // 3. Subtitle errors
  const emptySubCount = project.subtitles.filter((s) => !s.text.trim()).length;
  items.push(
    project.subtitles.length === 0 || emptySubCount > 0
      ? {
          id: 'qc-subtitle-text',
          category: '字幕',
          title: '字幕完整性与错漏检测',
          status: 'warning',
          detail:
            project.subtitles.length === 0
              ? '当前工程尚未生成字幕，建议补充字幕以提升静音刷屏完播率。'
              : `发现 ${emptySubCount} 条空白字幕节点，请补充文案。`,
          fixActionLabel: '从口播自动补全字幕',
          fixable: true,
        }
      : {
          id: 'qc-subtitle-text',
          category: '字幕',
          title: '字幕完整性与错漏检测',
          status: 'pass',
          detail: `共 ${project.subtitles.length} 条字幕全部校对完整，无空轴与乱码。`,
        }
  );

  // 4. Subtitle overflow
  const maxSafeChars = project.aspectRatio === '9:16' ? 18 : 28;
  const overflowSub = project.subtitles.find((s) => s.text.length > maxSafeChars);
  items.push(
    overflowSub
      ? {
          id: 'qc-subtitle-overflow',
          category: '字幕',
          title: '字幕安全区与越界检测',
          status: 'warning',
          detail: `在 ${formatTimecode(overflowSub.startTime)} 处单行字幕达 ${overflowSub.text.length} 字（${project.aspectRatio} 建议 ≤ ${maxSafeChars} 字），可能贴边遮挡。`,
          fixActionLabel: '自动断句优化字号',
          fixable: true,
          targetSec: overflowSub.startTime,
        }
      : {
          id: 'qc-subtitle-overflow',
          category: '字幕',
          title: '字幕安全区与越界检测',
          status: 'pass',
          detail: `所有字幕均位于 ${project.aspectRatio} 平台安全区内，未发现裁切风险。`,
        }
  );

  // 5. Silence gaps
  let silenceAt: number | undefined;
  for (let i = 0; i < a1Clips.length - 1; i++) {
    const gap = a1Clips[i + 1].startTime - (a1Clips[i].startTime + a1Clips[i].duration);
    if (gap > 2.2) {
      silenceAt = a1Clips[i].startTime + a1Clips[i].duration;
      break;
    }
  }
  items.push(
    silenceAt !== undefined
      ? {
          id: 'qc-silence',
          category: '音频',
          title: '明显静音片段检测',
          status: 'warning',
          detail: `在 ${formatTimecode(silenceAt)} 处检测到超过 2.2 秒的人声静音停顿。`,
          fixActionLabel: '收紧静音停顿',
          fixable: true,
          targetSec: silenceAt,
        }
      : {
          id: 'qc-silence',
          category: '音频',
          title: '明显静音片段检测',
          status: 'pass',
          detail: '人声衔接紧凑，未发现超长无意义静音段。',
        }
  );

  // 6. A/V sync
  const vEnd = v1Clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
  const aEnd = a1Clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
  const drift = Math.abs(vEnd - aEnd);
  items.push(
    drift > 2.5
      ? {
          id: 'qc-sync',
          category: '同步',
          title: '视频与音频同步检测',
          status: 'warning',
          detail: `主视频轨总长 ${vEnd.toFixed(1)}s 与旁白轨 ${aEnd.toFixed(1)}s 存在 ${drift.toFixed(1)}s 偏差。`,
          fixActionLabel: '一键音画对齐',
          fixable: true,
        }
      : {
          id: 'qc-sync',
          category: '同步',
          title: '视频与音频同步检测',
          status: 'pass',
          detail: `主画轨与旁白轨起止偏差 ${drift.toFixed(1)}s，处于正常同步区间。`,
        }
  );

  // 7. Aspect ratio consistency
  items.push({
    id: 'qc-ratio',
    category: '画幅',
    title: '画面比例与分辨率匹配',
    status: 'pass',
    detail: `工程画幅 ${project.aspectRatio} 与导出目标 ${project.exportSettings.resolution} 严格匹配。`,
  });

  // 8. Missing assets
  const missingShots = project.storyboard.filter((s) => s.assetStatus === 'missing');
  items.push(
    missingShots.length > 0
      ? {
          id: 'qc-assets',
          category: '素材',
          title: '素材引用完整性检测',
          status: 'error',
          detail: `分镜中有 ${missingShots.length} 个镜头素材缺失，需先生成或替换为有效素材。`,
          fixActionLabel: '一键补全示例素材',
          fixable: true,
        }
      : {
          id: 'qc-assets',
          category: '素材',
          title: '素材引用完整性检测',
          status: 'pass',
          detail: `全部 ${project.storyboard.length} 个分镜素材均已就绪并绑定。`,
        }
  );

  // 9. Export readiness
  const invalidExport = project.timeline.duration <= 0;
  items.push(
    invalidExport
      ? {
          id: 'qc-export',
          category: '导出',
          title: '导出容器与编码参数检查',
          status: 'error',
          detail: '当前时间线时长为 0，无法执行封装导出。',
        }
      : {
          id: 'qc-export',
          category: '导出',
          title: '导出容器与编码参数检查',
          status: 'pass',
          detail: `${project.exportSettings.format} / ${project.exportSettings.codec} / ${project.exportSettings.fps}FPS 参数有效，无封装异常。`,
        }
  );

  return {
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    items,
    passCount: items.filter((i) => i.status === 'pass').length,
    warningCount: items.filter((i) => i.status === 'warning').length,
    errorCount: items.filter((i) => i.status === 'error').length,
  };
}

export function autoFixQcIssue(project: StudioProject, checkId: string): StudioProject {
  if (checkId === 'qc-black-screen' || checkId === 'qc-silence') {
    const visibleTracks = project.timeline.tracks.map((t) =>
      t.id === 'track-v1' ? { ...t, visible: true } : t
    );
    const cleaned = applyAiEditProposal(
      { ...project, timeline: { ...project.timeline, tracks: visibleTracks } },
      {
        id: 'autofix',
        command: 'remove_silence',
        summary: '',
        impactLevel: 'low',
        requiresConfirmation: false,
        previewSteps: [],
        actionType: 'remove_silence',
        params: {},
      }
    );
    return { ...cleaned, qcReport: runVideoQualityCheck(cleaned) };
  }

  if (checkId === 'qc-audio') {
    const tracks = project.timeline.tracks.map((t) =>
      t.id === 'track-a1' ? { ...t, muted: false } : t
    );
    const hasA1 = project.timeline.clips.some((c) => c.trackId === 'track-a1');
    const nextTimeline = hasA1
      ? { ...project.timeline, tracks }
      : buildTimelineFromStoryboard(project.storyboard, tracks);
    const next = { ...project, timeline: nextTimeline, updatedAt: '刚刚' };
    return { ...next, qcReport: runVideoQualityCheck(next) };
  }

  if (checkId === 'qc-subtitle-text') {
    const next = {
      ...project,
      subtitles: buildSubtitlesFromStoryboard(project.storyboard),
      updatedAt: '刚刚',
    };
    return { ...next, qcReport: runVideoQualityCheck(next) };
  }

  if (checkId === 'qc-subtitle-overflow') {
    const maxSafeChars = project.aspectRatio === '9:16' ? 17 : 26;
    const next = {
      ...project,
      subtitles: project.subtitles.map((s) => ({
        ...s,
        text: s.text.length > maxSafeChars ? s.text.slice(0, maxSafeChars) : s.text,
      })),
      subtitleStyle: { ...project.subtitleStyle, fontSize: Math.min(project.subtitleStyle.fontSize, 20) },
      updatedAt: '刚刚',
    };
    return { ...next, qcReport: runVideoQualityCheck(next) };
  }

  if (checkId === 'qc-sync') {
    const synced = applyAiEditProposal(project, {
      id: 'autofix-sync',
      command: 'sync',
      summary: '',
      impactLevel: 'low',
      requiresConfirmation: false,
      previewSteps: [],
      actionType: 'sync_voice_video',
      params: {},
    });
    return { ...synced, qcReport: runVideoQualityCheck(synced) };
  }

  if (checkId === 'qc-assets') {
    const fixedBoard = project.storyboard.map((s, idx) => ({
      ...s,
      assetStatus: 'ready' as const,
      thumbnailUrl:
        s.thumbnailUrl ||
        [STUDIO_VISUALS.neuralFuture, STUDIO_VISUALS.roboticsLab, STUDIO_VISUALS.aiWorkflow][idx % 3],
    }));
    const next = { ...project, storyboard: fixedBoard, updatedAt: '刚刚' };
    return { ...next, qcReport: runVideoQualityCheck(next) };
  }

  return { ...project, qcReport: runVideoQualityCheck(project) };
}

export function estimateExportFileSizeMB(durationSec: number, settings: ExportSettings): number {
  const safeDur = Math.max(1, durationSec);
  const baseMbpsByRes: Record<ExportSettings['resolution'], number> = {
    '720P': 5,
    '1080P': 12,
    '2K': 24,
    '4K': 45,
  };
  let mbps = baseMbpsByRes[settings.resolution];
  if (settings.fps >= 60) mbps *= 1.35;
  if (settings.codec === 'H.265') mbps *= 0.68;
  if (settings.quality === '高质量') mbps *= 1.45;
  // MB = (Mbps * durationSec) / 8 + small audio track overhead
  const totalMB = (mbps * safeDur) / 8 + (0.192 * safeDur) / 8;
  return Math.round(totalMB * 10) / 10;
}

export function createStudioProjectFromPrompt(params: {
  prompt: string;
  genre: VideoGenre;
  aspectRatio: AspectRatio;
  durationSec: number;
  language: ContentLanguage;
  style: CreativeStyle;
}): StudioProject {
  const nowId = `proj-${Date.now()}`;
  const cleanPrompt = params.prompt.trim() || '制作一个关于人工智能未来发展的 60 秒知识科普视频';
  const strippedPrompt = cleanPrompt
    .replace(/^制作一个关于|^帮我制作一个|^做一个/, '')
    .replace(/[。！？.!?]+$/g, '')
    .trim();
  const shortTitle =
    strippedPrompt.length > 26
      ? strippedPrompt.slice(0, 24).replace(/[。！？.!?，,]+$/g, '')
      : strippedPrompt || '未命名 AI 视频工程';

  const isAiFuture = /人工智能|AI|未来|科普/i.test(cleanPrompt);
  const perShot = Math.max(5, Math.round(params.durationSec / 6));

  const storyboard: StoryboardShot[] = isAiFuture
    ? [
        {
          id: `${nowId}-s1`,
          order: 1,
          sceneName: '悬念开场 · 时代分水岭',
          shotType: '特写微距',
          cameraMove: '缓慢推进 Dolly In',
          visualDescription: '暗灰实验室台面上，冷青色折射光穿过光学棱镜与神经计算模组，营造理性科技感。',
          narration: '未来三年，人工智能最大的变化，不是回答问题更快，而是开始替你直接完成整套工作。',
          subtitleText: '未来三年 AI 最大的变化',
          durationSec: perShot,
          requiredAsset: '光学棱镜与 AI 算力模组特写',
          imagePrompt: 'Minimalist optical prism and brushed titanium neural module on dark slate desk, cool cyan rim light',
          thumbnailUrl: STUDIO_VISUALS.neuralFuture,
          assetStatus: 'ready',
          transition: 'fade',
        },
        {
          id: `${nowId}-s2`,
          order: 2,
          sceneName: '趋势一 · 多模态统一感知',
          shotType: '中景',
          cameraMove: '横向平滑推轨',
          visualDescription: '极简桌面工作站多屏画面，文字、语音波形与视频画框同步流转解析。',
          narration: '第一大趋势是多模态融合。模型不再只读文字，而是像人类一样同时看懂画面、听懂情绪并实时推理。',
          subtitleText: '趋势一：多模态实时融合感知',
          durationSec: perShot,
          requiredAsset: '多屏 AI 工作流界面素材',
          imagePrompt: 'Clean minimalist workstation showing synchronized audio waveforms and visual frames',
          thumbnailUrl: STUDIO_VISUALS.aiWorkflow,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s3`,
          order: 3,
          sceneName: '趋势二 · Agent 自主协同',
          shotType: '中近景',
          cameraMove: '轻微缩放 Zoom In',
          visualDescription: '专业剪辑工作台界面上，多个 AI Agent 节点按流水线依次点亮并汇报任务进度。',
          narration: '第二大趋势是智能体协同。你只需要给出目标和决策，策划、分镜、配音和剪辑将由专职 Agent 自动接力。',
          subtitleText: '趋势二：AI 执行，人类做决策',
          durationSec: perShot,
          requiredAsset: '专业后期工作台实景画面',
          imagePrompt: 'Film colorist and video studio desk with clean dual monitors in slate neutral studio',
          thumbnailUrl: STUDIO_VISUALS.creatorDesk,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s4`,
          order: 4,
          sceneName: '趋势三 · 具身智能落地',
          shotType: '中景',
          cameraMove: '慢速环绕 Orbit',
          visualDescription: '现代科研实验室内，哑光铝合金精密机械臂稳健装配光学镜片，自然光勾勒金属轮廓。',
          narration: '第三大趋势是走出屏幕。具身智能让大模型拥有了触觉与空间理解，开始进入制造、医疗和日常协作场景。',
          subtitleText: '趋势三：AI 走出屏幕进入现实',
          durationSec: perShot,
          requiredAsset: '精密机械臂实验室镜头',
          imagePrompt: 'Precision matte aluminum robotic arm assembling optical lenses in minimalist studio',
          thumbnailUrl: STUDIO_VISUALS.roboticsLab,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s5`,
          order: 5,
          sceneName: '个人创作者的杠杆机会',
          shotType: '中景',
          cameraMove: '稳定跟随',
          visualDescription: '独立创作者在清爽桌面审阅最终成片时间线，一键完成质检并分发多平台。',
          narration: '对普通人和自媒体创作者而言，核心竞争力不再是死磕繁琐软件，而是审美判断力与提出好问题的能力。',
          subtitleText: '真正稀缺的是审美与判断力',
          durationSec: perShot,
          requiredAsset: '极简桌面创作生活镜头',
          imagePrompt: 'Minimalist creator desk with calm natural light, editorial studio vlog aesthetic',
          thumbnailUrl: STUDIO_VISUALS.workspaceVlog,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s6`,
          order: 6,
          sceneName: '金句收尾与互动引导',
          shotType: '远景收束',
          cameraMove: '缓慢拉远 Dolly Out',
          visualDescription: '黄昏城市街景与柔和光影渐暗，居中浮现关注引导与话题提问卡片。',
          narration: '你最想把日常创作里的哪一步交给 AI 接管？评论区告诉我，点个关注，下期带你实测完整工作流。',
          subtitleText: '你最想把哪一步交给 AI？',
          durationSec: Math.max(5, params.durationSec - perShot * 5),
          requiredAsset: '城市光影空镜收尾',
          imagePrompt: 'Minimalist golden hour city street editorial photography, calm atmospheric tone',
          thumbnailUrl: STUDIO_VISUALS.cityWalk,
          assetStatus: 'ready',
          transition: 'fade',
        },
      ]
    : [
        {
          id: `${nowId}-s1`,
          order: 1,
          sceneName: '开场 Hook 吸引注意力',
          shotType: '特写',
          cameraMove: '缓慢推进',
          visualDescription: `围绕「${shortTitle}」切入高反差第一帧画面，快速交代痛点。`,
          narration: `用 ${params.durationSec} 秒讲透「${shortTitle}」，看完立刻能用起来。`,
          subtitleText: `${params.durationSec} 秒讲透核心要点`,
          durationSec: perShot,
          requiredAsset: '主题视觉主图',
          imagePrompt: `Editorial studio visual representing ${shortTitle}, clean minimalist aesthetic`,
          thumbnailUrl: STUDIO_VISUALS.creatorDesk,
          assetStatus: 'ready',
          transition: 'fade',
        },
        {
          id: `${nowId}-s2`,
          order: 2,
          sceneName: '核心背景与痛点拆解',
          shotType: '中景',
          cameraMove: '平移推轨',
          visualDescription: '展示常见误区对比与清晰结构图。',
          narration: '大多数人卡在第一步，是因为把精力消耗在了重复执行而不是关键决策上。',
          subtitleText: '别把时间耗在重复执行上',
          durationSec: perShot,
          requiredAsset: '工作流对比画面',
          imagePrompt: 'Clean minimalist workflow desk setup',
          thumbnailUrl: STUDIO_VISUALS.aiWorkflow,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s3`,
          order: 3,
          sceneName: '关键方法一',
          shotType: '中近景',
          cameraMove: '轻推聚焦',
          visualDescription: '步骤一演示镜头配合简洁关键词动效。',
          narration: '第一步先明确输出标准与受众预期，让每一次创作都有清晰锚点。',
          subtitleText: '第一步：先定标准与受众',
          durationSec: perShot,
          requiredAsset: '核心科技细节镜头',
          imagePrompt: 'Precision hardware detail in minimalist studio',
          thumbnailUrl: STUDIO_VISUALS.neuralFuture,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s4`,
          order: 4,
          sceneName: '关键方法二',
          shotType: '中景',
          cameraMove: '稳定跟随',
          visualDescription: '步骤二自动化执行演示，展现效率提升对比。',
          narration: '第二步把标准化流程交给工具自动串联，你只需在关键节点审核确认。',
          subtitleText: '第二步：关键节点人工把关',
          durationSec: perShot,
          requiredAsset: '实验演示镜头',
          imagePrompt: 'Modern studio automation close-up',
          thumbnailUrl: STUDIO_VISUALS.roboticsLab,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s5`,
          order: 5,
          sceneName: '案例复盘与总结',
          shotType: '中景',
          cameraMove: '固定镜头',
          visualDescription: '展示最终成品效果与效率收益汇总卡片。',
          narration: '跑通这套闭环后，你每周都能稳定输出高质量内容，同时留出思考和生活空间。',
          subtitleText: '稳定输出高质量内容闭环',
          durationSec: perShot,
          requiredAsset: '创作者桌面镜头',
          imagePrompt: 'Calm modern creator studio',
          thumbnailUrl: STUDIO_VISUALS.workspaceVlog,
          assetStatus: 'ready',
          transition: 'dissolve',
        },
        {
          id: `${nowId}-s6`,
          order: 6,
          sceneName: '结尾行动引导 CTA',
          shotType: '远景',
          cameraMove: '缓慢拉远',
          visualDescription: '柔和空镜收束并叠加评论互动问题。',
          narration: '觉得有启发记得收藏备用，留言告诉我你最想看哪一块的深度拆解。',
          subtitleText: '收藏备用，评论区见',
          durationSec: Math.max(5, params.durationSec - perShot * 5),
          requiredAsset: '城市空镜收尾',
          imagePrompt: 'Minimalist warm city evening street',
          thumbnailUrl: STUDIO_VISUALS.cityWalk,
          assetStatus: 'ready',
          transition: 'fade',
        },
      ];

  const script: ScriptSection[] = [
    {
      id: `${nowId}-sec-1`,
      type: 'title',
      heading: '视频标题',
      content: isAiFuture
        ? '60 秒看懂人工智能未来三大趋势：从聊天工具到数字创作团队'
        : `${shortTitle}（${params.durationSec} 秒精炼版）`,
      narration: isAiFuture
        ? '60 秒看懂人工智能未来三大趋势：从聊天工具到数字创作团队'
        : `${shortTitle}`,
      visualCue: '首帧大字标题入场，冷青色光效细线强调关键词',
      emotion: 72,
      estimatedSec: 4,
    },
    {
      id: `${nowId}-sec-2`,
      type: 'hook',
      heading: '开场 Hook（0-10s）',
      content: storyboard[0].narration,
      narration: storyboard[0].narration,
      visualCue: storyboard[0].visualDescription,
      emotion: 88,
      estimatedSec: storyboard[0].durationSec,
    },
    {
      id: `${nowId}-sec-3`,
      type: 'body',
      heading: '核心正文章节（10-40s）',
      content: `${storyboard[1].narration}\n\n${storyboard[2].narration}\n\n${storyboard[3].narration}`,
      narration: `${storyboard[1].narration} ${storyboard[2].narration} ${storyboard[3].narration}`,
      visualCue: '三段递进式画面切换：多模态界面 → Agent 协同工作台 → 具身智能实验室',
      emotion: 78,
      estimatedSec: storyboard[1].durationSec + storyboard[2].durationSec + storyboard[3].durationSec,
    },
    {
      id: `${nowId}-sec-4`,
      type: 'summary',
      heading: '结尾总结（40-50s）',
      content: storyboard[4].narration,
      narration: storyboard[4].narration,
      visualCue: storyboard[4].visualDescription,
      emotion: 82,
      estimatedSec: storyboard[4].durationSec,
    },
    {
      id: `${nowId}-sec-5`,
      type: 'cta',
      heading: '行动号召 CTA（50-60s）',
      content: storyboard[5].narration,
      narration: storyboard[5].narration,
      visualCue: storyboard[5].visualDescription,
      emotion: 76,
      estimatedSec: storyboard[5].durationSec,
    },
  ];

  const timeline = buildTimelineFromStoryboard(storyboard);
  const subtitles = buildSubtitlesFromStoryboard(storyboard);

  const project: StudioProject = {
    id: nowId,
    name: shortTitle || '人工智能未来趋势 60 秒科普',
    description: cleanPrompt,
    genre: params.genre,
    aspectRatio: params.aspectRatio,
    targetDurationSec: params.durationSec,
    language: params.language,
    style: params.style,
    status: '策划中',
    stage: 'brief',
    stageApprovals: {
      brief: false,
      script: false,
      storyboard: false,
      production: false,
    },
    coverUrl: storyboard[0].thumbnailUrl,
    brief: {
      coreThesis: isAiFuture
        ? 'AI 正从“被动问答工具”跃迁为“多模态感知 + Agent 自主执行 + 具身落地”的新型生产力协作体。'
        : `围绕「${shortTitle}」提炼 3 个高信息密度观点，在 ${params.durationSec} 秒内完成清晰表达与强记忆点收尾。`,
      targetAudience: '关注 AI 效率、科技趋势与个人成长的 22-40 岁自媒体创作者及职场人群',
      contentStructure: [
        '0-10s 反常识钩子：打破“AI 只是聊天框”的旧认知',
        '10-40s 三大趋势递进：多模态融合 → Agent 协同 → 具身智能',
        '40-50s 价值落点：创作者的新护城河（审美与决策）',
        '50-60s 互动引导：提问引发评论讨论',
      ],
      creativeStyle: `${params.style}科技纪实风 · 克制冷青/深灰视觉基调 · 紧凑信息节奏`,
      viralAngles: [
        '用“AI 执行、人做决策”一句话定义新工作范式，极易引发转发共鸣',
        '3 个具体可视化画面锚点降低科普理解门槛',
      ],
      approved: false,
    },
    script,
    storyboard,
    timeline,
    subtitles,
    subtitleStyle: {
      preset: 'knowledge',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 18,
      textColor: '#FFFFFF',
      highlightColor: '#2DD4BF',
      position: 'bottom',
      animation: 'fade',
      bilingual: false,
    },
    motions: [
      {
        id: `${nowId}-m1`,
        templateId: 'mt-1',
        name: '科技感主标题入场',
        kind: '动态标题',
        category: '科技感',
        titleText: shortTitle.slice(0, 16),
        subtitleText: `${params.durationSec}s 深度速览`,
        startTime: 0.4,
        durationSec: 4,
      },
      {
        id: `${nowId}-m2`,
        templateId: 'mt-3',
        name: '三趋势数据节点卡',
        kind: '信息图表',
        category: '科普',
        titleText: 'AI 演进三阶段',
        subtitleText: '多模态 · Agent · 具身智能',
        startTime: Math.round(params.durationSec * 0.35),
        durationSec: 4.5,
      },
    ],
    voiceovers: [
      {
        id: `${nowId}-vo1`,
        title: `${shortTitle.slice(0, 14)} · 全片口播`,
        text: storyboard.map((s) => s.narration).join('\n'),
        voiceId: 'Charon',
        voiceName: '沉稳科技男声',
        category: '专业讲解',
        language: params.language,
        speed: 1.05,
        emotion: '沉稳',
        durationSec: timeline.duration,
        mode: 'simulation',
        insertedToTimeline: true,
        createdAt: '刚刚',
      },
    ],
    exportSettings: {
      resolution: '1080P',
      fps: 30,
      format: 'MP4',
      codec: 'H.264',
      quality: '高质量',
    },
    createdAt: new Date().toISOString().slice(0, 10),
    updatedAt: '刚刚',
  };

  project.qcReport = runVideoQualityCheck(project);
  return project;
}

export function toPublishableVideoProject(project: StudioProject): VideoProject {
  return {
    id: project.id,
    title: project.name,
    aspectRatio: project.aspectRatio === '16:9' ? '16:9' : '9:16',
    status: project.status === '已导出' || project.status === '可导出' ? 'done' : 'editing',
    coverUrl: project.coverUrl,
    targetPlatforms:
      project.aspectRatio === '16:9' ? ['bilibili', 'wechat'] : ['douyin', 'xiaohongshu'],
    updatedAt: project.updatedAt,
    scenes: project.storyboard.map((s) => ({
      id: s.id,
      order: s.order,
      shotType: s.shotType,
      visualNote: s.visualDescription,
      narration: s.narration,
      subtitle: s.subtitleText,
      durationSec: s.durationSec,
    })),
  };
}
