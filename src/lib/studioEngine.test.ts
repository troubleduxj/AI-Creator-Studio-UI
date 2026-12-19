import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeScript,
  applyAiEditProposal,
  autoFixQcIssue,
  createStudioProjectFromPrompt,
  deleteTimelineClip,
  estimateExportFileSizeMB,
  formatTimecode,
  moveTimelineClip,
  proposeAiEdit,
  pushHistory,
  resizeTimelineClip,
  runVideoQualityCheck,
  splitTimelineClip,
} from './studioEngine';

test('formatTimecode renders frame-accurate HH:MM:SS:FF strings', () => {
  assert.equal(formatTimecode(0, 30), '00:00:00:00');
  assert.equal(formatTimecode(12.5, 30), '00:00:12:15');
  assert.equal(formatTimecode(65, 30), '00:01:05:00');
});

test('createStudioProjectFromPrompt creates 6 storyboard shots and 5 synchronized timeline tracks', () => {
  const project = createStudioProjectFromPrompt({
    prompt: '制作一个关于人工智能未来发展的 60 秒知识科普视频。',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: 60,
    language: '中文',
    style: '专业',
  });

  assert.equal(project.storyboard.length, 6);
  assert.equal(project.timeline.tracks.length, 5);
  assert.equal(project.subtitles.length, 6);
  assert.equal(project.aspectRatio, '9:16');
  assert.ok(!/[。！？.!?]$/.test(project.name));
  assert.ok(project.timeline.duration >= 55 && project.timeline.duration <= 65);
});

test('timeline move, resize, split, delete and lock guard work accurately', () => {
  const project = createStudioProjectFromPrompt({
    prompt: 'AI 未来趋势 60 秒科普',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: 60,
    language: '中文',
    style: '专业',
  });

  const firstV1 = project.timeline.clips.find((c) => c.trackId === 'track-v1')!;
  const moved = moveTimelineClip(project.timeline, firstV1.id, 3.2, false);
  assert.equal(moved.clips.find((c) => c.id === firstV1.id)?.startTime, 3.2);

  const resized = resizeTimelineClip(moved, firstV1.id, 8);
  assert.equal(resized.clips.find((c) => c.id === firstV1.id)?.duration, 8);

  const split = splitTimelineClip(resized, firstV1.id, 7.2);
  assert.equal(split.clips.length, resized.clips.length + 1);

  const deleted = deleteTimelineClip(split, firstV1.id);
  assert.equal(deleted.clips.length, split.clips.length - 1);

  // Locked track must block mutations
  const lockedTimeline = {
    ...project.timeline,
    tracks: project.timeline.tracks.map((t) => (t.id === 'track-v1' ? { ...t, locked: true } : t)),
  };
  const blocked = moveTimelineClip(lockedTimeline, firstV1.id, 5, false);
  assert.equal(blocked.clips.find((c) => c.id === firstV1.id)?.startTime, firstV1.startTime);
});

test('undo/redo history caps and resets future on new push', () => {
  const project = createStudioProjectFromPrompt({
    prompt: '测试历史栈',
    genre: '知识科普',
    aspectRatio: '16:9',
    durationSec: 30,
    language: '中文',
    style: '极简',
  });
  const history = pushHistory({ past: [], future: [project.timeline] }, project.timeline);
  assert.equal(history.past.length, 1);
  assert.equal(history.future.length, 0);
});

test('AI natural language edit proposes confirmation for destructive edits and applies cleanly', () => {
  const project = createStudioProjectFromPrompt({
    prompt: '人工智能未来发展的 60 秒科普',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: 60,
    language: '中文',
    style: '专业',
  });

  const beforeV1Count = project.timeline.clips.filter((c) => c.trackId === 'track-v1').length;
  const proposal = proposeAiEdit('删除第 3 个镜头', project);
  assert.equal(proposal.actionType, 'delete_shot');
  assert.equal(proposal.requiresConfirmation, true);

  const updated = applyAiEditProposal(project, proposal);
  const afterV1Count = updated.timeline.clips.filter((c) => c.trackId === 'track-v1').length;
  assert.equal(afterV1Count, beforeV1Count - 1);
  assert.ok(updated.timeline.duration < project.timeline.duration);

  const trimProposal = proposeAiEdit('将开场缩短 2 秒', updated);
  assert.equal(trimProposal.actionType, 'trim_intro');
  const trimmed = applyAiEditProposal(updated, trimProposal);
  const firstBefore = updated.timeline.clips
    .filter((c) => c.trackId === 'track-v1')
    .sort((a, b) => a.startTime - b.startTime)[0];
  const firstAfter = trimmed.timeline.clips
    .filter((c) => c.trackId === 'track-v1')
    .sort((a, b) => a.startTime - b.startTime)[0];
  assert.equal(firstAfter.duration, firstBefore.duration - 2);
  assert.equal(
    Math.round((updated.timeline.duration - trimmed.timeline.duration) * 10) / 10,
    2
  );
});

test('QC scanner detects timeline gaps and muted audio, and autoFix repairs them', () => {
  const project = createStudioProjectFromPrompt({
    prompt: '人工智能未来 60 秒科普',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: 60,
    language: '中文',
    style: '专业',
  });

  // Introduce a gap on V1 and mute A1
  const v1Clips = project.timeline.clips
    .filter((c) => c.trackId === 'track-v1')
    .sort((a, b) => a.startTime - b.startTime);
  const brokenTimeline = moveTimelineClip(project.timeline, v1Clips[1].id, v1Clips[1].startTime + 2, false);
  const brokenProject = {
    ...project,
    timeline: {
      ...brokenTimeline,
      tracks: brokenTimeline.tracks.map((t) => (t.id === 'track-a1' ? { ...t, muted: true } : t)),
    },
  };

  const report = runVideoQualityCheck(brokenProject);
  assert.equal(report.items.length, 9);
  assert.equal(report.items.find((i) => i.id === 'qc-black-screen')?.status, 'error');
  assert.equal(report.items.find((i) => i.id === 'qc-audio')?.status, 'error');

  const fixedGap = autoFixQcIssue(brokenProject, 'qc-black-screen');
  const fixedAll = autoFixQcIssue(fixedGap, 'qc-audio');
  assert.equal(fixedAll.qcReport?.items.find((i) => i.id === 'qc-black-screen')?.status, 'pass');
  assert.equal(fixedAll.qcReport?.items.find((i) => i.id === 'qc-audio')?.status, 'pass');
});

test('script analytics and export file size estimation compute sensible values', () => {
  const project = createStudioProjectFromPrompt({
    prompt: '人工智能未来发展的 60 秒科普',
    genre: '知识科普',
    aspectRatio: '9:16',
    durationSec: 60,
    language: '中文',
    style: '专业',
  });

  const analysis = analyzeScript(project.script, 60);
  assert.ok(analysis.wordCount > 100);
  assert.equal(analysis.completenessPercent, 100);

  const size1080H264 = estimateExportFileSizeMB(60, {
    resolution: '1080P',
    fps: 30,
    format: 'MP4',
    codec: 'H.264',
    quality: '标准',
  });
  const size4KH265 = estimateExportFileSizeMB(60, {
    resolution: '4K',
    fps: 60,
    format: 'MP4',
    codec: 'H.265',
    quality: '高质量',
  });
  assert.ok(size1080H264 > 50 && size1080H264 < 120);
  assert.ok(size4KH265 > size1080H264 * 2);
});
