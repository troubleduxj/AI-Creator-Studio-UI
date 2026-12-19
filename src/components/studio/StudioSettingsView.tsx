import React, { useState } from 'react';
import {
  Bot,
  Cpu,
  HardDrive,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AspectRatio, ContentLanguage, StudioRuntimeSettings } from '../../types/studio';
import type { CreatorSettings } from '../../types/workbench';
import { Button, Card, Input, Select, SegmentedTabs, Switch } from '../ui/primitives';

interface StudioSettingsViewProps {
  studioSettings: StudioRuntimeSettings;
  creatorSettings: CreatorSettings;
  onUpdateStudioSettings: (next: StudioRuntimeSettings) => void;
  onUpdateCreatorSettings: (next: CreatorSettings) => void;
  onResetAllData: () => void;
}

export function StudioSettingsView({
  studioSettings,
  creatorSettings,
  onUpdateStudioSettings,
  onUpdateCreatorSettings,
  onResetAllData,
}: StudioSettingsViewProps) {
  const [tab, setTab] = useState<'models' | 'storage' | 'system' | 'agents'>('models');
  const [draftStudio, setDraftStudio] = useState<StudioRuntimeSettings>(studioSettings);
  const [draftCreator, setDraftCreator] = useState<CreatorSettings>(creatorSettings);

  function handleSave() {
    onUpdateStudioSettings(draftStudio);
    onUpdateCreatorSettings(draftCreator);
    toast.success('所有系统、模型与 Agent 配置已保存');
  }

  function handleClearCache() {
    const next = { ...draftStudio, cacheSizeMB: 0 };
    setDraftStudio(next);
    onUpdateStudioSettings(next);
    toast.success('本地渲染与波形缓存已清理');
  }

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            系统设置 · AI 模型、本地存储与 Agent 策略
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            保留明亮 / 暗黑双主题切换，统一管理多模态模型路由、桌面存储目录与人工审核权限策略
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onResetAllData}>
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认示例数据
          </Button>
          <Button size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5" />
            保存设置
          </Button>
        </div>
      </div>

      <SegmentedTabs
        ariaLabel="系统设置分类"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'models', label: 'AI 模型配置' },
          { value: 'storage', label: '本地存储' },
          { value: 'system', label: '系统与主题' },
          { value: 'agents', label: 'Agent 策略' },
        ]}
      />

      {tab === 'models' && (
        <Card className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">AI 引擎与多模态模型路由</h3>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs space-y-1">
            <p className="font-semibold text-foreground">安全密钥托管说明</p>
            <p className="text-muted-foreground leading-relaxed">
              为避免密钥在浏览器端暴露，服务端 API 密钥由运行环境安全注入（不提供明文或浏览器端密钥存储）。未配置密钥或离线时，系统自动启用内置模拟执行器并明确标注「模拟执行」。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <label htmlFor="cfg-engine-mode" className="block font-medium text-foreground">
                执行引擎模式
              </label>
              <Select
                id="cfg-engine-mode"
                value={draftStudio.aiEngineMode}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    aiEngineMode: e.target.value as StudioRuntimeSettings['aiEngineMode'],
                  })
                }
                className="mt-1.5 w-full text-xs"
              >
                <option value="hybrid_server_ai">混合模式（优先服务端 AI，不可用时自动模拟）</option>
                <option value="simulation">纯本地模拟执行器（零外部依赖演示）</option>
              </Select>
            </div>

            <div>
              <label htmlFor="cfg-provider" className="block font-medium text-foreground">
                模型服务商与接口代理
              </label>
              <Input
                id="cfg-provider"
                value={draftStudio.provider}
                onChange={(e) => setDraftStudio({ ...draftStudio, provider: e.target.value })}
                className="mt-1.5 text-xs"
              />
            </div>

            <div>
              <label htmlFor="cfg-default-model" className="block font-medium text-foreground">
                默认推理模型
              </label>
              <Select
                id="cfg-default-model"
                value={draftStudio.defaultModel}
                onChange={(e) => setDraftStudio({ ...draftStudio, defaultModel: e.target.value })}
                className="mt-1.5 w-full font-mono text-xs"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="local-sim-director">local-sim-director (模拟)</option>
              </Select>
            </div>

            <div>
              <label htmlFor="cfg-text-model" className="block font-medium text-foreground">
                文本 / 脚本模型
              </label>
              <Input
                id="cfg-text-model"
                value={draftStudio.textModel}
                onChange={(e) => setDraftStudio({ ...draftStudio, textModel: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="cfg-img-model" className="block font-medium text-foreground">
                图片生成模型
              </label>
              <Input
                id="cfg-img-model"
                value={draftStudio.imageModel}
                onChange={(e) => setDraftStudio({ ...draftStudio, imageModel: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="cfg-vid-model" className="block font-medium text-foreground">
                视频生成模型
              </label>
              <Input
                id="cfg-vid-model"
                value={draftStudio.videoModel}
                onChange={(e) => setDraftStudio({ ...draftStudio, videoModel: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="cfg-voice-model" className="block font-medium text-foreground">
                语音合成模型
              </label>
              <Input
                id="cfg-voice-model"
                value={draftStudio.voiceModel}
                onChange={(e) => setDraftStudio({ ...draftStudio, voiceModel: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="cfg-api-endpoint" className="block font-medium text-foreground">
                后端路由前缀
              </label>
              <Input
                id="cfg-api-endpoint"
                value={draftStudio.apiEndpoint}
                readOnly
                className="mt-1.5 font-mono text-xs opacity-75"
              />
            </div>
          </div>
        </Card>
      )}

      {tab === 'storage' && (
        <Card className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">桌面本地目录配置（Windows 路径模拟）</h3>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <label htmlFor="dir-proj" className="block font-medium text-foreground">
                项目保存目录
              </label>
              <Input
                id="dir-proj"
                value={draftStudio.projectDir}
                onChange={(e) => setDraftStudio({ ...draftStudio, projectDir: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="dir-asset" className="block font-medium text-foreground">
                素材库目录
              </label>
              <Input
                id="dir-asset"
                value={draftStudio.assetDir}
                onChange={(e) => setDraftStudio({ ...draftStudio, assetDir: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="dir-cache" className="block font-medium text-foreground">
                渲染缓存目录
              </label>
              <Input
                id="dir-cache"
                value={draftStudio.cacheDir}
                onChange={(e) => setDraftStudio({ ...draftStudio, cacheDir: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label htmlFor="dir-export" className="block font-medium text-foreground">
                成片导出目录
              </label>
              <Input
                id="dir-export"
                value={draftStudio.exportDir}
                onChange={(e) => setDraftStudio({ ...draftStudio, exportDir: e.target.value })}
                className="mt-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-4 text-xs">
            <div>
              <p className="font-semibold text-foreground">
                当前本地预览与波形缓存占用：
                <span className="font-mono tabular-nums text-primary ml-1">
                  {draftStudio.cacheSizeMB} MB
                </span>
              </p>
              <p className="mt-0.5 text-muted-foreground">
                清理缓存不会影响已保存的项目工程与素材文件
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleClearCache}>
              <Trash2 className="h-3.5 w-3.5" />
              立即清理缓存
            </Button>
          </div>
        </Card>
      )}

      {tab === 'system' && (
        <Card className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Sliders className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">系统偏好、明亮/暗黑主题与创作者信息</h3>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <label htmlFor="sys-theme" className="block font-medium text-foreground">
                界面主题风格（支持明亮与暗黑双模式）
              </label>
              <Select
                id="sys-theme"
                value={draftCreator.theme}
                onChange={(e) => {
                  const nextTheme = e.target.value as CreatorSettings['theme'];
                  const next = { ...draftCreator, theme: nextTheme };
                  setDraftCreator(next);
                  onUpdateCreatorSettings(next);
                }}
                className="mt-1.5 w-full text-xs"
              >
                <option value="light">明亮清爽模式（Light）</option>
                <option value="dark">专业深色模式（Dark）</option>
                <option value="system">跟随系统外观</option>
              </Select>
            </div>

            <div>
              <label htmlFor="sys-lang" className="block font-medium text-foreground">
                默认创作语言
              </label>
              <Select
                id="sys-lang"
                value={draftStudio.language}
                onChange={(e) =>
                  setDraftStudio({ ...draftStudio, language: e.target.value as ContentLanguage })
                }
                className="mt-1.5 w-full text-xs"
              >
                <option value="中文">简体中文</option>
                <option value="英文">English</option>
              </Select>
            </div>

            <div>
              <label htmlFor="sys-ratio" className="block font-medium text-foreground">
                默认画幅比例
              </label>
              <Select
                id="sys-ratio"
                value={draftStudio.defaultAspectRatio}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    defaultAspectRatio: e.target.value as AspectRatio,
                  })
                }
                className="mt-1.5 w-full font-mono text-xs"
              >
                <option value="9:16">9:16 竖屏短视频</option>
                <option value="16:9">16:9 横屏中视频</option>
                <option value="1:1">1:1 方形随笔</option>
              </Select>
            </div>

            <div>
              <label htmlFor="sys-res" className="block font-medium text-foreground">
                默认导出分辨率
              </label>
              <Select
                id="sys-res"
                value={draftStudio.defaultResolution}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    defaultResolution: e.target.value as StudioRuntimeSettings['defaultResolution'],
                  })
                }
                className="mt-1.5 w-full font-mono text-xs"
              >
                <option value="720P">720P</option>
                <option value="1080P">1080P</option>
                <option value="2K">2K</option>
                <option value="4K">4K</option>
              </Select>
            </div>

            <div>
              <label htmlFor="sys-creator-name" className="block font-medium text-foreground">
                创作者昵称
              </label>
              <Input
                id="sys-creator-name"
                value={draftCreator.displayName}
                onChange={(e) =>
                  setDraftCreator({ ...draftCreator, displayName: e.target.value })
                }
                className="mt-1.5 text-xs"
              />
            </div>

            <div>
              <label htmlFor="sys-creator-niche" className="block font-medium text-foreground">
                垂直内容领域
              </label>
              <Input
                id="sys-creator-niche"
                value={draftCreator.niche}
                onChange={(e) => setDraftCreator({ ...draftCreator, niche: e.target.value })}
                className="mt-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
            <div>
              <p className="font-medium text-foreground">自动本地保存工程状态</p>
              <p className="text-muted-foreground">脚本、分镜与时间线修改实时持久化至本地</p>
            </div>
            <Switch
              checked={draftStudio.autoSave}
              onCheckedChange={(v) => setDraftStudio({ ...draftStudio, autoSave: v })}
              ariaLabel="切换自动保存工程状态"
            />
          </div>
        </Card>
      )}

      {tab === 'agents' && (
        <Card className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">Agent 协同并发与人工确认策略</h3>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <label htmlFor="ag-concurrency" className="block font-medium text-foreground">
                Agent 最大并发数量 ({draftStudio.agentConcurrency})
              </label>
              <input
                id="ag-concurrency"
                type="range"
                min={1}
                max={6}
                value={draftStudio.agentConcurrency}
                onChange={(e) =>
                  setDraftStudio({ ...draftStudio, agentConcurrency: Number(e.target.value) })
                }
                className="mt-3 w-full accent-primary cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor="ag-timeout" className="block font-medium text-foreground">
                单任务最大执行时间（秒）
              </label>
              <Input
                id="ag-timeout"
                type="number"
                min={30}
                max={600}
                value={draftStudio.maxAgentTimeoutSec}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    maxAgentTimeoutSec: Math.max(30, Number(e.target.value) || 120),
                  })
                }
                className="mt-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="ag-perm" className="block font-medium text-foreground">
                自动执行权限
              </label>
              <Select
                id="ag-perm"
                value={draftStudio.autoExecutePermission}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    autoExecutePermission: e.target
                      .value as StudioRuntimeSettings['autoExecutePermission'],
                  })
                }
                className="mt-1.5 w-full text-xs"
              >
                <option value="ask_all">所有变更均需人工确认</option>
                <option value="ask_high_impact">仅高影响操作需确认（推荐）</option>
                <option value="auto_all">全自动执行并保留撤销栈</option>
              </Select>
            </div>

            <div>
              <label htmlFor="ag-human" className="block font-medium text-foreground">
                人工确认策略（Human-in-the-loop）
              </label>
              <Select
                id="ag-human"
                value={draftStudio.humanApprovalPolicy}
                onChange={(e) =>
                  setDraftStudio({
                    ...draftStudio,
                    humanApprovalPolicy: e.target
                      .value as StudioRuntimeSettings['humanApprovalPolicy'],
                  })
                }
                className="mt-1.5 w-full text-xs"
              >
                <option value="every_stage">每阶段结束强制审核</option>
                <option value="key_milestones">分镜定稿与导出前关键节点审核（推荐）</option>
                <option value="export_only">仅最终导出前质检确认</option>
              </Select>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
