import React, { useState } from 'react';
import { Plus, RefreshCw, Unlink, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import type { PlatformAccount, PlatformKey } from '../../types/workbench';
import { PLATFORM_LIST } from '../../types/workbench';
import { formatCompactNumber } from '../../lib/workbenchLogic';
import { Button, Card, Dialog, Input, Select, Switch } from '../ui/primitives';

interface AccountsViewProps {
  accounts: PlatformAccount[];
  onToggleConnect: (id: string) => void;
  onToggleAutoSync: (id: string) => void;
  onToggleAutoReply: (id: string) => void;
  onSyncAll: () => void;
  onAddAccount: (acc: Omit<PlatformAccount, 'id' | 'lastSyncedAt'>) => void;
}

export function AccountsView({
  accounts,
  onToggleConnect,
  onToggleAutoSync,
  onToggleAutoReply,
  onSyncAll,
  onAddAccount,
}: AccountsViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [platform, setPlatform] = useState<PlatformKey>('xiaohongshu');
  const [handle, setHandle] = useState('');
  const [followers, setFollowers] = useState('12000');
  const [err, setErr] = useState('');
  const [syncing, setSyncing] = useState(false);

  const platformMeta = (key: PlatformKey) =>
    PLATFORM_LIST.find((p) => p.key === key) ?? PLATFORM_LIST[0];

  function handleSync() {
    setSyncing(true);
    setTimeout(() => {
      onSyncAll();
      setSyncing(false);
      toast.success('已同步全部已连接平台的最新粉丝与互动数据');
    }, 350);
  }

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!handle.trim()) {
      setErr('请输入账号昵称或主页 ID');
      return;
    }
    const fNum = Math.max(0, Number(followers) || 0);
    setErr('');
    onAddAccount({
      platform,
      handle: handle.trim(),
      followers: fNum,
      monthlyGrowth: Math.round(fNum * 0.06),
      engagementRate: 5.2,
      avgViews: Math.round(fNum * 0.35),
      connected: true,
      autoSync: true,
      autoReplyEnabled: false,
    });
    setHandle('');
    setFollowers('12000');
    setAddOpen(false);
    toast.success('新平台账号已添加到矩阵');
  }

  const connectedAccounts = accounts.filter((a) => a.connected);
  const totalFans = connectedAccounts.reduce((s, a) => s + a.followers, 0);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            多平台账号矩阵管理
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            已授权 {connectedAccounts.length} / {accounts.length} 个平台 · 聚合总粉丝{' '}
            <span className="font-mono tabular-nums font-medium text-foreground">
              {formatCompactNumber(totalFans)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSync} disabled={syncing}>
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            立即同步数据
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            绑定平台账号
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {accounts.map((acc) => {
          const meta = platformMeta(acc.platform);
          return (
            <Card key={acc.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    <span>{meta.label}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{meta.contentType}</span>
                  </p>
                  <h3 className="mt-1 truncate text-base font-semibold text-foreground">
                    {acc.handle}
                  </h3>
                  <p className="mt-1 text-xs">
                    <span
                      className={
                        acc.connected
                          ? 'font-medium text-emerald-600 dark:text-emerald-400'
                          : 'text-muted-foreground'
                      }
                    >
                      {acc.connected ? '授权正常' : '未连接'}
                    </span>
                    <span className="text-muted-foreground" aria-hidden="true">
                      {' '}
                      ·{' '}
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      上次同步：{acc.lastSyncedAt}
                    </span>
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={acc.connected ? 'outline' : 'default'}
                  onClick={() => {
                    onToggleConnect(acc.id);
                    toast.success(acc.connected ? '已断开该账号授权' : '账号已重新授权连接');
                  }}
                >
                  {acc.connected ? (
                    <>
                      <Unlink className="h-3.5 w-3.5" />
                      断开
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      重新授权
                    </>
                  )}
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-3 border-y border-border py-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">粉丝总量</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                    {formatCompactNumber(acc.followers)}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatCompactNumber(acc.monthlyGrowth)} / 月
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">平均曝光</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                    {formatCompactNumber(acc.avgViews)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">单篇均值</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">互动率</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                    {acc.engagementRate}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">赞藏评综合</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={acc.autoSync}
                    disabled={!acc.connected}
                    onCheckedChange={() => onToggleAutoSync(acc.id)}
                    ariaLabel={`切换「${acc.handle}」定时数据同步`}
                  />
                  <span className="text-muted-foreground">每小时同步粉丝数据</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={acc.autoReplyEnabled}
                    disabled={!acc.connected}
                    onCheckedChange={() => onToggleAutoReply(acc.id)}
                    ariaLabel={`切换「${acc.handle}」自动回复`}
                  />
                  <span className="text-muted-foreground">启用关键词自动回复</span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="绑定新自媒体平台账号"
        description="纳入多平台矩阵后即可同步粉丝增长、分发排期与变现统计"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div>
            <label htmlFor="acc-platform" className="block text-xs font-medium text-foreground">
              选择平台
            </label>
            <Select
              id="acc-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformKey)}
              className="mt-1.5 w-full"
            >
              {PLATFORM_LIST.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}（{p.contentType}）
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="acc-handle" className="block text-xs font-medium text-foreground">
              账号昵称 / 主页名
            </label>
            <Input
              id="acc-handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="例如：林知夏 · 独立播客"
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="acc-fans" className="block text-xs font-medium text-foreground">
              当前粉丝数
            </label>
            <Input
              id="acc-fans"
              type="number"
              min={0}
              value={followers}
              onChange={(e) => setFollowers(e.target.value)}
              className="mt-1.5 font-mono"
            />
          </div>
          {err && <p className="text-xs text-destructive">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button type="submit">确认绑定</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
