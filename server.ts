import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));

// Shared Gemini clients (module-scope, server-side only)
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getAudioAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const aiClient = getAiClient();
const audioAiClient = getAudioAiClient();

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'AI 服务鉴权未通过，请检查 Settings > Secrets 中的 GEMINI_API_KEY 配置。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: '当前 AI 接口配额已达上限，请稍后再试或在 Settings > Secrets 中检查账单配额。',
    };
  }
  return {
    status: 500,
    message: `AI 生成请求失败：${raw.slice(0, 180)}`,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(aiClient) });
});

// 1. AI Title Optimization
app.post('/api/ai/optimize-titles', async (req, res) => {
  const client = aiClient ?? getAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用 AI 标题优化。',
    });
    return;
  }

  const { topic, platform, tone, targetAudience } = req.body ?? {};
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: '请输入需要优化的主题或原标题。' });
    return;
  }

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        '你是资深中文新媒体增长与标题策略专家，精通小红书、抖音、B站、微信公众号与知乎的爆款标题结构。请用简洁克制、不浮夸、真实高转化的中文输出 5 个差异化标题方案。',
      input: `选题/原标题：${topic.trim()}\n目标平台：${platform || '全平台通用'}\n风格基调：${tone || '专业干货且有共鸣'}\n目标受众：${targetAudience || '22-38岁职场与效率提升人群'}\n请给出5个高点击率优化标题、每个标题的切入角度与平台建议，以及1句整体优化策略总结。`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            titles: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string', description: '优化后的标题正文' },
                  hookAngle: { type: 'string', description: '切入点类型，如痛点反差、数据佐证、清单指南' },
                  platformTip: { type: 'string', description: '适配平台与首图/前3秒配合建议' },
                },
                required: ['title', 'hookAngle', 'platformTip'],
              },
            },
            summaryTip: { type: 'string', description: '一句简短的标题策略建议' },
          },
          required: ['titles', 'summaryTip'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// 2. One-click Multi-Platform Script & Copy Adaptation
app.post('/api/ai/generate-scripts', async (req, res) => {
  const client = aiClient ?? getAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用多平台脚本生成。',
    });
    return;
  }

  const { topic, keyPoints, tone, targetAudience } = req.body ?? {};
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: '请输入选题标题或核心想法。' });
    return;
  }

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        '你是全平台自媒体内容总监，擅长围绕同一个核心选题，一次性产出高度贴合各平台语境与算法节奏的原创图文与视频脚本。内容要具体可执行、有镜头感、有口语节奏，避免空洞套话。',
      input: `核心选题：${topic.trim()}\n核心要点：${keyPoints || '突出实用方法、真实案例与可落地步骤'}\n表达风格：${tone || '理性温和、有质感'}\n目标受众：${targetAudience || '独立创作者与效率关注者'}\n请一次性生成小红书图文笔记、抖音60秒口播脚本、B站中视频分镜大纲、微信公众号深度长文四个完整适配版本。`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            xiaohongshu: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                coverCopy: { type: 'string', description: '首图大字与副标题建议' },
                body: { type: 'string', description: '分点清晰的正文，适合图文滑屏阅读' },
                hashtags: { type: 'array', items: { type: 'string' } },
                visualGuide: { type: 'string', description: '配图构图与排版建议' },
              },
              required: ['title', 'coverCopy', 'body', 'hashtags', 'visualGuide'],
            },
            douyin: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                hook3s: { type: 'string', description: '黄金前3秒留人开场白' },
                spokenScript: { type: 'string', description: '完整口播逐字稿，含停顿与画面提示' },
                pacingNotes: { type: 'string', description: '剪辑节奏、BGM 与字幕重点提示' },
                estimatedDurationSec: { type: 'integer' },
              },
              required: ['title', 'hook3s', 'spokenScript', 'pacingNotes', 'estimatedDurationSec'],
            },
            bilibili: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                intro: { type: 'string', description: '片头引入与价值承诺' },
                chapters: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      heading: { type: 'string' },
                      talkingPoints: { type: 'string' },
                      bRollHint: { type: 'string' },
                    },
                    required: ['heading', 'talkingPoints', 'bRollHint'],
                  },
                },
                cta: { type: 'string', description: '结尾一键三连与互动提问话术' },
              },
              required: ['title', 'intro', 'chapters', 'cta'],
            },
            wechat: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                subtitle: { type: 'string' },
                lead: { type: 'string', description: '导语段落' },
                sections: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      heading: { type: 'string' },
                      content: { type: 'string' },
                    },
                    required: ['heading', 'content'],
                  },
                },
                takeaway: { type: 'string', description: '文末总结与引导关注' },
              },
              required: ['title', 'subtitle', 'lead', 'sections', 'takeaway'],
            },
          },
          required: ['xiaohongshu', 'douyin', 'bilibili', 'wechat'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// 3. AI Fan Interaction Reply Suggestions
app.post('/api/ai/reply', async (req, res) => {
  const client = aiClient ?? getAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用智能回复。',
    });
    return;
  }

  const { commentText, platform, authorName, contentTitle, creatorTone } = req.body ?? {};
  if (!commentText || typeof commentText !== 'string') {
    res.status(400).json({ error: '缺少粉丝评论内容。' });
    return;
  }

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        '你是个人自媒体创作者的社区运营助手，负责为粉丝评论和私信起草自然真诚、不生硬、符合平台社交礼仪的回复草稿。',
      input: `平台：${platform || '小红书'}\n关联作品：${contentTitle || '近期内容'}\n粉丝昵称：${authorName || '读者'}\n评论内容：${commentText}\n创作者风格：${creatorTone || '真诚克制、乐于分享'}\n请生成3条不同风格的回复候选（亲切共鸣、专业解答、温和引导互动/资料领取），每条控制在 60 字以内。`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            replies: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  style: { type: 'string', description: '回复风格标签' },
                  text: { type: 'string', description: '回复正文' },
                },
                required: ['style', 'text'],
              },
            },
          },
          required: ['replies'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// 4. Gemini TTS Voiceover Synthesis (gemini-3.8-flash-lite-tts on v1beta)
app.post('/api/ai/tts', async (req, res) => {
  const client = audioAiClient ?? getAudioAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用 AI 配音合成。',
    });
    return;
  }

  const { text, voice, style, language } = req.body ?? {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: '请输入需要合成配音的口播文案。' });
    return;
  }

  const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
  const selectedVoice = allowedVoices.includes(voice) ? voice : 'Kore';

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text.trim().slice(0, 1200),
          annotations: [
            {
              type: 'speech_metadata',
              style: style || '自然清晰、节奏平稳的自媒体知识类口播风格',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: language || 'cmn-CN',
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: '语音合成未返回音频数据，请稍后重试。' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice: selectedVoice,
    });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// 5. AI Multi-Platform Publish Kit Generator (Title, Description, Tags, Cover Text, Pinned Comment)
app.post('/api/ai/generate-publish-kit', async (req, res) => {
  const client = aiClient ?? getAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用 AI 生成发布物料包。',
    });
    return;
  }

  const { title, summary, platforms, sceneTranscript, creatorTone } = req.body ?? {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: '请先填写内容标题或选择关联视频项目。' });
    return;
  }

  const targetPlatforms: string[] =
    Array.isArray(platforms) && platforms.length > 0
      ? platforms
      : ['xiaohongshu', 'douyin', 'bilibili', 'wechat'];

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        '你是资深全平台自媒体发行运营专家。请根据视频核心内容与分镜口播，为每个指定平台定制高点击率、合规且符合平台语境的发布物料包（标题、简介/正文、精准标签、封面主副花字、置顶首评）。禁止使用广告法违禁极限词和平台违禁引流词（如“加微信/VX/私信领”）。',
      input: `内容主题：${title.trim()}\n内容摘要：${summary || '待补充'}\n目标平台标识：${targetPlatforms.join(', ')}\n创作者风格：${creatorTone || '理性克制、实用有质感'}\n分镜与口播参考：\n${(sceneTranscript || '暂无分镜，请围绕主题展开').slice(0, 1800)}\n请为上述每个目标平台输出一份完整的发布物料对象。B站简介需包含章节时间戳；小红书标题控制在20字以内；抖音标题控制在28字以内。`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            packages: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  platform: {
                    type: 'string',
                    description: '平台标识，必须为 xiaohongshu / douyin / bilibili / wechat / zhihu 之一',
                  },
                  title: { type: 'string', description: '适配该平台字数与语境的发布标题' },
                  description: { type: 'string', description: '发布简介或正文摘要（B站含章节时间戳）' },
                  tags: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '4到6个精准话题标签，不带#号',
                  },
                  coverHeadline: { type: 'string', description: '封面主花字，简短有力（6-12字）' },
                  coverSubline: { type: 'string', description: '封面副花字，补充利益点（8-16字）' },
                  pinnedComment: { type: 'string', description: '发布后置顶首评，用于引导讨论或合规资料说明' },
                },
                required: [
                  'platform',
                  'title',
                  'description',
                  'tags',
                  'coverHeadline',
                  'coverSubline',
                  'pinnedComment',
                ],
              },
            },
          },
          required: ['packages'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{"packages":[]}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// 6. AI Pre-Publish Compliance & Quality Review
app.post('/api/ai/review-content', async (req, res) => {
  const client = aiClient ?? getAiClient();
  if (!client) {
    res.status(503).json({
      error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中配置后使用 AI 合规预审。',
    });
    return;
  }

  const { packages } = req.body ?? {};
  if (!packages || typeof packages !== 'object') {
    res.status(400).json({ error: '缺少待审核的多平台发布内容。' });
    return;
  }

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        '你是中文多平台内容风控与审核专家，熟悉小红书、抖音、B站、微信公众号与知乎的内容规范及广告法要求。请逐一审查各平台的标题、简介、标签、封面文案和置顶首评，找出潜在的违规引流词、极限词、标题党风险、错别字或平台语境不适配问题，并给出可直接替换的合规改写建议。若整体合规，可返回空风险数组并给出简短通过说明。',
      input: `以下是待发布的多平台内容包（JSON）：\n${JSON.stringify(packages).slice(0, 3200)}\n请输出审核总结和具体风险项列表。`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: '一句简明的审核结论总结' },
            risks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  level: { type: 'string', description: 'high / medium / low 之一' },
                  platform: { type: 'string', description: '受影响平台标识或 all' },
                  field: {
                    type: 'string',
                    description: 'title / description / tags / cover / pinnedComment 之一',
                  },
                  snippet: { type: 'string', description: '原文中存在问题的具体词句片段' },
                  reason: { type: 'string', description: '触发平台限流或违规的原因说明' },
                  suggestion: { type: 'string', description: '可直接替换原文片段的合规改写建议' },
                },
                required: ['level', 'platform', 'field', 'snippet', 'reason', 'suggestion'],
              },
            },
          },
          required: ['summary', 'risks'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{"summary":"审核完成","risks":[]}');
    res.json(parsed);
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CreatorFlow server listening on http://localhost:${PORT}`);
  });
}

startServer();
