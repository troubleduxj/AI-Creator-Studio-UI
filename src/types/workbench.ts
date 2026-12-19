export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'director'
  | 'script'
  | 'storyboard'
  | 'assets'
  | 'voiceover'
  | 'editor'
  | 'motion'
  | 'subtitle'
  | 'qc_export'
  | 'topics'
  | 'publish'
  | 'accounts'
  | 'analytics'
  | 'schedule'
  | 'agents'
  | 'tasks'
  | 'settings';

export type PlatformKey = 'xiaohongshu' | 'douyin' | 'bilibili' | 'wechat' | 'zhihu';

export interface PlatformMeta {
  key: PlatformKey;
  label: string;
  shortLabel: string;
  contentType: string;
}

export const PLATFORM_LIST: PlatformMeta[] = [
  { key: 'xiaohongshu', label: '小红书', shortLabel: '小红书', contentType: '图文笔记' },
  { key: 'douyin', label: '抖音', shortLabel: '抖音', contentType: '竖屏短视频' },
  { key: 'bilibili', label: '哔哩哔哩', shortLabel: 'B站', contentType: '横屏中视频' },
  { key: 'wechat', label: '微信公众号', shortLabel: '公众号', contentType: '深度长文' },
  { key: 'zhihu', label: '知乎', shortLabel: '知乎', contentType: '问答专栏' },
];

export interface PlatformAccount {
  id: string;
  platform: PlatformKey;
  handle: string;
  followers: number;
  monthlyGrowth: number;
  engagementRate: number;
  avgViews: number;
  connected: boolean;
  autoSync: boolean;
  autoReplyEnabled: boolean;
  lastSyncedAt: string;
}

export type TopicStatus = 'idea' | 'scripting' | 'producing' | 'ready';

export interface TopicItem {
  id: string;
  title: string;
  notes: string;
  category: string;
  targetPlatforms: PlatformKey[];
  status: TopicStatus;
  priority: 'high' | 'normal';
  createdAt: string;
  scripts?: MultiPlatformScripts;
}

export interface HotTrend {
  id: string;
  title: string;
  platform: PlatformKey;
  heatScore: string;
  category: string;
  velocity: string;
  angleHint: string;
}

export interface TitleSuggestion {
  title: string;
  hookAngle: string;
  platformTip: string;
}

export interface MultiPlatformScripts {
  xiaohongshu: {
    title: string;
    coverCopy: string;
    body: string;
    hashtags: string[];
    visualGuide: string;
  };
  douyin: {
    title: string;
    hook3s: string;
    spokenScript: string;
    pacingNotes: string;
    estimatedDurationSec: number;
  };
  bilibili: {
    title: string;
    intro: string;
    chapters: Array<{
      heading: string;
      talkingPoints: string;
      bRollHint: string;
    }>;
    cta: string;
  };
  wechat: {
    title: string;
    subtitle: string;
    lead: string;
    sections: Array<{
      heading: string;
      content: string;
    }>;
    takeaway: string;
  };
}

export interface VoiceoverRecord {
  id: string;
  title: string;
  scriptText: string;
  voice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  voiceLabel: string;
  style: string;
  durationSec: number;
  createdAt: string;
  audioDataUrl?: string;
}

export interface VideoScene {
  id: string;
  order: number;
  shotType: string;
  visualNote: string;
  narration: string;
  subtitle: string;
  durationSec: number;
}

export type VideoStatus = 'storyboard' | 'editing' | 'rendering' | 'done';

export interface VideoProject {
  id: string;
  title: string;
  aspectRatio: '16:9' | '9:16';
  status: VideoStatus;
  coverUrl: string;
  targetPlatforms: PlatformKey[];
  linkedVoiceoverId?: string;
  updatedAt: string;
  scenes: VideoScene[];
}

export type PublishStatus = 'scheduled' | 'published' | 'draft';

export type ReviewStatus = 'pending' | 'flagged' | 'approved';

export interface PlatformPublishPackage {
  title: string;
  description: string;
  tags: string[];
  coverUrl: string;
  coverRatio: '16:9' | '3:4' | '9:16';
  coverHeadline: string;
  coverSubline: string;
  pinnedComment: string;
}

export interface ReviewRiskItem {
  id: string;
  level: 'high' | 'medium' | 'low';
  platform: PlatformKey | 'all';
  field: 'title' | 'description' | 'tags' | 'cover' | 'pinnedComment';
  snippet: string;
  reason: string;
  suggestion: string;
  resolved?: boolean;
}

export interface PublishChecklist {
  ratioOk: boolean;
  copyrightOk: boolean;
  subtitleOk: boolean;
  privacyOk: boolean;
}

export interface PublishReviewState {
  status: ReviewStatus;
  checkedAt?: string;
  summary?: string;
  aiRisks: ReviewRiskItem[];
  checklist: PublishChecklist;
}

export interface PublishPost {
  id: string;
  title: string;
  summary: string;
  platforms: PlatformKey[];
  status: PublishStatus;
  scheduledAt: string;
  autoPublish: boolean;
  coverUrl?: string;
  linkedVideoId?: string;
  platformPackages?: Partial<Record<PlatformKey, PlatformPublishPackage>>;
  review?: PublishReviewState;
  views: number;
  likes: number;
  comments: number;
  revenue: number;
}

export interface FanMessage {
  id: string;
  platform: PlatformKey;
  author: string;
  contentTitle: string;
  message: string;
  receivedAt: string;
  status: 'unread' | 'replied' | 'auto_replied';
  replyText?: string;
}

export interface AutoReplyRule {
  id: string;
  name: string;
  keywords: string[];
  platform: PlatformKey | 'all';
  replyTemplate: string;
  enabled: boolean;
  triggeredCount: number;
}

export interface TrafficPoint {
  date: string;
  views: number;
  followersDelta: number;
  revenue: number;
}

export interface RevenueEntry {
  id: string;
  source: '商单合作' | '平台流量分成' | '橱窗带货' | '专栏付费';
  title: string;
  platform: PlatformKey;
  amount: number;
  date: string;
  status: '已结算' | '待结算';
}

export type ScheduleCategory = '拍摄' | '剪辑' | '发布' | '商单' | '选题';

export interface ScheduleItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  category: ScheduleCategory;
  platform?: PlatformKey;
  completed: boolean;
  note?: string;
}

export type AssetType = 'video' | 'image' | 'audio' | 'template';

export interface MediaAsset {
  id: string;
  name: string;
  type: AssetType;
  folder: string;
  sizeLabel: string;
  durationOrDim: string;
  updatedAt: string;
  tags: string[];
  previewUrl?: string;
  templateBody?: string;
}

export interface CreatorSettings {
  displayName: string;
  handle: string;
  bio: string;
  niche: string;
  avatarUrl: string;
  theme: 'light' | 'dark' | 'system';
  defaultTone: string;
  targetAudience: string;
  autoPublishDefault: boolean;
  peakPublishWindow: string;
  autoReplyActive: boolean;
}

export interface WorkbenchState {
  accounts: PlatformAccount[];
  topics: TopicItem[];
  hotTrends: HotTrend[];
  voiceovers: VoiceoverRecord[];
  videos: VideoProject[];
  posts: PublishPost[];
  messages: FanMessage[];
  autoReplyRules: AutoReplyRule[];
  trafficSeries: TrafficPoint[];
  revenueEntries: RevenueEntry[];
  schedules: ScheduleItem[];
  assets: MediaAsset[];
  settings: CreatorSettings;
}
