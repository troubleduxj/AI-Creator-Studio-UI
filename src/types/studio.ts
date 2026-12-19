export type AspectRatio = '9:16' | '16:9' | '1:1';
export type VideoGenre = '知识科普' | '产品介绍' | '故事' | 'vlog' | '其他';
export type ContentLanguage = '中文' | '英文';
export type CreativeStyle = '专业' | '轻松' | '电影感' | '卡通' | '极简';
export type ProjectStage = 'brief' | 'script' | 'storyboard' | 'production' | 'exported';

export interface CreativeBrief {
  coreThesis: string;
  targetAudience: string;
  contentStructure: string[];
  creativeStyle: string;
  viralAngles: string[];
  approved: boolean;
}

export type ScriptSectionType = 'title' | 'hook' | 'body' | 'summary' | 'cta';

export interface ScriptSection {
  id: string;
  type: ScriptSectionType;
  heading: string;
  content: string;
  narration: string;
  visualCue: string;
  emotion: number; // 1-100 intensity
  estimatedSec: number;
}

export interface StoryboardShot {
  id: string;
  order: number;
  sceneName: string;
  shotType: string;
  cameraMove: string;
  visualDescription: string;
  narration: string;
  subtitleText: string;
  durationSec: number;
  requiredAsset: string;
  imagePrompt: string;
  thumbnailUrl: string;
  assetStatus: 'ready' | 'generating' | 'missing';
  transition?: 'none' | 'fade' | 'dissolve' | 'slide';
}

export type StudioAssetCategory =
  | 'video'
  | 'image'
  | 'audio'
  | 'sfx'
  | 'font'
  | 'template'
  | 'ai';

export interface StudioAsset {
  id: string;
  name: string;
  category: StudioAssetCategory;
  fileType: string;
  sizeLabel: string;
  durationSec?: number;
  resolution?: string;
  source: '本地导入' | 'AI 生成' | '内置素材库' | '配音工作室';
  favorite: boolean;
  previewUrl?: string;
  tags: string[];
  usedInClipIds: string[];
  createdAt: string;
}

export type TrackType = 'motion' | 'video' | 'voice' | 'music' | 'sfx';

export interface TimelineTrack {
  id: string;
  code: 'V2' | 'V1' | 'A1' | 'A2' | 'A3';
  type: TrackType;
  name: string;
  muted: boolean;
  locked: boolean;
  visible: boolean;
}

export interface TimelineClip {
  id: string;
  assetId?: string;
  shotId?: string;
  name: string;
  startTime: number; // seconds
  duration: number; // seconds
  sourceStart: number;
  sourceEnd: number;
  trackId: string;
  type: TrackType;
  thumbnailUrl?: string;
  colorTone?: string;
  transitionIn?: 'none' | 'fade' | 'dissolve' | 'zoom';
  volume?: number; // 0-100 for audio
  overlayText?: string;
}

export interface TimelineData {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  duration: number;
  playheadPosition: number;
  zoom: number; // px per second (12 - 60)
}

export interface TimelineHistory {
  past: TimelineData[];
  future: TimelineData[];
}

export type SubtitlePresetId =
  | 'minimal-white'
  | 'dark-box'
  | 'keyword-highlight'
  | 'variety'
  | 'knowledge';

export interface SubtitleStyleConfig {
  preset: SubtitlePresetId;
  fontFamily: string;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  position: 'bottom' | 'center' | 'top';
  animation: 'none' | 'fade' | 'pop' | 'typewriter';
  bilingual: boolean;
}

export interface SubtitleItem {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  englishText?: string;
  highlightWord?: string;
}

export type MotionCategory = '科技感' | '商务' | '新闻' | '科普' | '极简' | '电影感';
export type MotionKind =
  | '动态标题'
  | '动态文字'
  | '信息图表'
  | '数据可视化'
  | '图片动画'
  | '关键帧'
  | '转场动画'
  | '片头片尾';

export interface MotionTemplate {
  id: string;
  name: string;
  category: MotionCategory;
  kind: MotionKind;
  durationSec: number;
  description: string;
  accentStyle: string;
  previewLabel: string;
  previewMetric?: string;
}

export interface MotionOverlayItem {
  id: string;
  templateId: string;
  name: string;
  kind: MotionKind;
  category: MotionCategory;
  titleText: string;
  subtitleText?: string;
  startTime: number;
  durationSec: number;
}

export type VoiceCategory =
  | '男声'
  | '女声'
  | '新闻播报'
  | '专业讲解'
  | '温柔叙述'
  | '活泼风格';

export interface VoiceClipItem {
  id: string;
  title: string;
  text: string;
  voiceId: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  voiceName: string;
  category: VoiceCategory;
  language: ContentLanguage;
  speed: number; // 0.7 - 1.4
  emotion: '沉稳' | '热情' | '自然' | '悬念' | '严肃';
  durationSec: number;
  mode: 'simulation' | 'gemini';
  audioDataUrl?: string;
  insertedToTimeline: boolean;
  createdAt: string;
}

export type QCSeverity = 'pass' | 'warning' | 'error';

export interface QCCheckItem {
  id: string;
  category: string;
  title: string;
  status: QCSeverity;
  detail: string;
  fixActionLabel?: string;
  fixable?: boolean;
  targetSec?: number;
}

export interface QCReport {
  checkedAt: string;
  items: QCCheckItem[];
  passCount: number;
  warningCount: number;
  errorCount: number;
}

export interface ExportSettings {
  resolution: '720P' | '1080P' | '2K' | '4K';
  fps: 24 | 25 | 30 | 60;
  format: 'MP4';
  codec: 'H.264' | 'H.265';
  quality: '标准' | '高质量';
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  genre: VideoGenre;
  aspectRatio: AspectRatio;
  targetDurationSec: number;
  language: ContentLanguage;
  style: CreativeStyle;
  status: '策划中' | '制作中' | '待审核' | '可导出' | '已导出';
  stage: ProjectStage;
  stageApprovals: {
    brief: boolean;
    script: boolean;
    storyboard: boolean;
    production: boolean;
  };
  coverUrl: string;
  brief: CreativeBrief;
  script: ScriptSection[];
  storyboard: StoryboardShot[];
  timeline: TimelineData;
  subtitles: SubtitleItem[];
  subtitleStyle: SubtitleStyleConfig;
  motions: MotionOverlayItem[];
  voiceovers: VoiceClipItem[];
  qcReport?: QCReport;
  exportSettings: ExportSettings;
  createdAt: string;
  updatedAt: string;
}

export type AgentRoleId =
  | 'director'
  | 'scriptwriter'
  | 'storyboarder'
  | 'asset_manager'
  | 'editor'
  | 'voice_actor'
  | 'subtitler'
  | 'motion_designer'
  | 'qc_inspector';

export type AgentStatus = 'idle' | 'running' | 'waiting_approval' | 'completed' | 'failed';

export interface AgentLogEntry {
  id: string;
  time: string;
  message: string;
  level: 'info' | 'success' | 'warn';
}

export interface StudioAgent {
  id: AgentRoleId;
  name: string;
  role: string;
  description: string;
  status: AgentStatus;
  currentTask: string;
  progress: number;
  lastRunAt: string;
  model: string;
  autoExecute: boolean;
  logs: AgentLogEntry[];
}

export type StudioTaskType =
  | '脚本生成'
  | '图片生成'
  | '视频生成'
  | '素材分析'
  | '配音生成'
  | '字幕生成'
  | '视频剪辑'
  | '质量检测'
  | '视频导出';

export type StudioTaskStatus = 'queued' | 'running' | 'waiting_approval' | 'paused' | 'completed' | 'failed';

export interface StudioTask {
  id: string;
  name: string;
  type: StudioTaskType;
  projectId: string;
  projectName: string;
  agentId: AgentRoleId;
  agentName: string;
  status: StudioTaskStatus;
  progress: number;
  startedAt: string;
  elapsedSec: number;
  mode: 'simulation' | 'gemini';
  logs: string[];
}

export interface EditProposal {
  id: string;
  command: string;
  summary: string;
  impactLevel: 'low' | 'high';
  requiresConfirmation: boolean;
  previewSteps: string[];
  actionType:
    | 'delete_shot'
    | 'trim_intro'
    | 'add_fade_all'
    | 'match_bgm'
    | 'generate_subtitles'
    | 'sync_voice_video'
    | 'remove_silence'
    | 'generic_polish';
  params: Record<string, number | string>;
  applied?: boolean;
  rejected?: boolean;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  agentName?: string;
  content: string;
  timestamp: string;
  mode?: 'simulation' | 'gemini';
  proposal?: EditProposal;
}

export interface StudioRuntimeSettings {
  aiEngineMode: 'simulation' | 'hybrid_server_ai';
  provider: string;
  apiEndpoint: string;
  defaultModel: string;
  textModel: string;
  imageModel: string;
  videoModel: string;
  voiceModel: string;
  projectDir: string;
  assetDir: string;
  cacheDir: string;
  exportDir: string;
  cacheSizeMB: number;
  autoSave: boolean;
  defaultAspectRatio: AspectRatio;
  defaultResolution: '720P' | '1080P' | '2K' | '4K';
  language: ContentLanguage;
  agentConcurrency: number;
  maxAgentTimeoutSec: number;
  autoExecutePermission: 'ask_all' | 'ask_high_impact' | 'auto_all';
  humanApprovalPolicy: 'every_stage' | 'key_milestones' | 'export_only';
}

export interface ProjectTemplate {
  id: string;
  name: string;
  genre: VideoGenre;
  aspectRatio: AspectRatio;
  durationSec: number;
  style: CreativeStyle;
  description: string;
  coverUrl: string;
  promptPreset: string;
}

export interface StudioState {
  projects: StudioProject[];
  activeProjectId: string;
  assets: StudioAsset[];
  agents: StudioAgent[];
  tasks: StudioTask[];
  assistantMessages: AssistantMessage[];
  studioSettings: StudioRuntimeSettings;
}
