import React, { useState } from 'react';
import { Download, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import type { CreatorSettings, WorkbenchState } from '../../types/workbench';
import { Button, Card, Input, SafeImage, SegmentedTabs, Switch, Textarea } from '../ui/primitives';

interface SettingsViewProps {
  settings: CreatorSettings;
  fullState: WorkbenchState;
  onUpdateSettings: (next: CreatorSettings) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  settings,
  fullState,
  onUpdateSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<CreatorSettings>(settings);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.displayName.trim()) {
      toast.error('请填写创作者名称');
      return;
    }
    onUpdateSettings(draft);
    toast.success('工作台偏好设置已保存');
  }

  function handleExportBackup() {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moliu-workbench-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('已导出完整工作台 JSON 备份');
  }

  return (
    <div className="space-y-6 animate-view-enter max-w-4xl">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-foreground">系统与工作台设置</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          管理个人品牌资料、明暗主题外观、AI 创作语境与自动化定时发布偏好
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile */}
        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground border-b border-border pb-3">
            创作者个人资料
          </h3>
          <div className="flex items-center gap-4">
            <SafeImage
              src={draft.avatarUrl}
              alt={draft.displayName}
              className="h-14 w-14 rounded-full object-cover border border-border"
            />
            <div>
              <p className="text-sm font-semibold text-foreground">{draft.displayName}</p>
              <p className="text-xs text-muted-foreground">
                {draft.handle} · {draft.niche}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="block text-xs font-medium text-foreground">
                创作者昵称
              </label>
              <Input
                id="set-name"
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="set-niche" className="block text-xs font-medium text-foreground">
                主攻内容垂类
              </label>
              <Input
                id="set-niche"
                value={draft.niche}
                onChange={(e) => setDraft({ ...draft, niche: e.target.value })}
                className="mt-1.5"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-bio" className="block text-xs font-medium text-foreground">
              个人简介 / Slogan
            </label>
            <Textarea
              id="set-bio"
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="mt-1.5 min-h-[72px]"
            />
          </div>
        </Card>

        {/* Appearance & AI Preferences */}
        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground border-b border-border pb-3">
            外观主题与 AI 创作设定
          </h3>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">界面配色模式</p>
              <p className="text-xs text-muted-foreground">
                支持极简浅色模式、专业暗黑模式或自动跟随系统
              </p>
            </div>
            <SegmentedTabs
              ariaLabel="选择界面配色模式"
              value={draft.theme}
              onChange={(theme) => {
                const updated = { ...draft, theme };
                setDraft(updated);
                onUpdateSettings(updated);
              }}
              items={[
                { value: 'light', label: '极简浅色' },
                { value: 'dark', label: '专业暗黑' },
                { value: 'system', label: '跟随系统' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-tone" className="block text-xs font-medium text-foreground">
                AI 默认表达语气
              </label>
              <Input
                id="set-tone"
                value={draft.defaultTone}
                onChange={(e) => setDraft({ ...draft, defaultTone: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="set-audience" className="block text-xs font-medium text-foreground">
                默认核心受众画像
              </label>
              <Input
                id="set-audience"
                value={draft.targetAudience}
                onChange={(e) => setDraft({ ...draft, targetAudience: e.target.value })}
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>

        {/* Automation */}
        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground border-b border-border pb-3">
            发布与互动自动化
          </h3>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">默认开启定时自动发布</p>
              <p className="text-xs text-muted-foreground">
                新建多平台排期时自动勾选到点分发，推荐黄金发布窗口：{draft.peakPublishWindow}
              </p>
            </div>
            <Switch
              checked={draft.autoPublishDefault}
              onCheckedChange={(v) => setDraft({ ...draft, autoPublishDefault: v })}
              ariaLabel="默认开启定时自动发布"
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div>
              <p className="text-sm font-medium text-foreground">全局互动自动回复引擎</p>
              <p className="text-xs text-muted-foreground">
                评论或私信命中关键词规则时，立即自动回复资料指引或合作说明
              </p>
            </div>
            <Switch
              checked={draft.autoReplyActive}
              onCheckedChange={(v) => setDraft({ ...draft, autoReplyActive: v })}
              ariaLabel="全局互动自动回复引擎"
            />
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={handleExportBackup}>
              <Download className="h-4 w-4" />
              导出本地数据备份
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                onResetDemoData();
                toast.success('已恢复初始演示数据');
              }}
            >
              <RotateCcw className="h-4 w-4" />
              重置初始数据
            </Button>
          </div>
          <Button type="submit">
            <Save className="h-4 w-4" />
            保存设置
          </Button>
        </div>
      </form>
    </div>
  );
}
