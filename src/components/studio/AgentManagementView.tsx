import React, { useState } from 'react';
import {
  Bot,
  Check,
  FileText,
  Pause,
  Play,
  Square,
  Workflow,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AgentRoleId, AgentStatus, StudioAgent } from '../../types/studio';
import { Button, Card, Dialog, Select, Switch } from '../ui/primitives';

interface AgentManagementViewProps {
  agents: StudioAgent[];
  onUpdateAgent: (id: AgentRoleId, patch: Partial<StudioAgent>) => void;
  onTriggerAgentRun: (id: AgentRoleId) => void;
}

const STATUS_META: Record<AgentStatus, { label: string; colorClass: string }> = {
  idle: { label: '空闲', colorClass: 'text-muted-foreground' },
  running: { label: '运行中', colorClass: 'text-primary' },
  waiting_approval: { label: '等待用户确认', colorClass: 'text-amber-600 dark:text-amber-400' },
  completed: { label: '已完成', colorClass: 'text-emerald-600 dark:text-emerald-400' },
  failed: { label: '执行失败', colorClass: 'text-destructive' },
};

const MODEL_OPTIONS = [
  'Gemini 4 Hydrogen / 模拟编排器',
  'Gemini 4 Hydrogen',
  'Imagen 4 / 素材匹配器',
  'Timeline Rule + LLM Planner',
  'Gemini TTS / 模拟声线引擎',
  'ASR Sync Engine',
  'Motion Preset Engine',
  'QC Rule Inspector v2',
];

export function AgentManagementView({
  agents,
  onUpdateAgent,
  onTriggerAgentRun,
}: AgentManagementViewProps) {
  const [selectedAgent, setSelectedAgent] = useState<StudioAgent | null>(null);

  const runningCount = agents.filter((a) => a.status === 'running').length;
  const waitingCount = agents.filter((a) => a.status === 'waiting_approval').length;
  const completedCount = agents.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Header & Orchestration Summary */}
      <Card className="p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Agent 管理中心 · Multi-Agent Orchestration
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            导演 Agent 作为总协调者自动调度其余 8 个专职 Agent；创作者无需手动编排复杂拓扑，仅在关键节点确认决策。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
          <span>
            运行中{' '}
            <strong className="font-mono tabular-nums text-primary">{runningCount}</strong>
          </span>
          <span>
            待确认{' '}
            <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {waitingCount}
            </strong>
          </span>
          <span>
            已完成{' '}
            <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {completedCount}
            </strong>
          </span>
          <Button
            size="sm"
            onClick={() => {
              onTriggerAgentRun('director');
              toast.success('已触发导演 Agent 全局协同巡检（模拟执行）');
            }}
          >
            <Workflow className="h-3.5 w-3.5" />
            导演协同巡检
          </Button>
        </div>
      </Card>

      {/* 9 Preset Agents Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {agents.map((agent) => {
          const meta = STATUS_META[agent.status];
          return (
            <Card key={agent.id} className="p-4 flex flex-col justify-between space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Bot className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <h3 className="truncate text-sm font-semibold text-foreground">{agent.name}</h3>
                  </div>
                  <span className={`shrink-0 text-xs font-medium ${meta.colorClass}`}>
                    {meta.label}
                  </span>
                </div>

                <p className="text-xs font-medium text-muted-foreground">{agent.role}</p>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {agent.description}
                </p>
              </div>

              <div className="space-y-2 border-t border-border pt-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-foreground">{agent.currentTask}</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
                    {agent.progress}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${agent.progress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="truncate">模型：{agent.model}</span>
                  <span className="font-mono tabular-nums shrink-0">{agent.lastRunAt}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex items-center gap-1">
                  {agent.status === 'waiting_approval' ? (
                    <Button
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => {
                        onUpdateAgent(agent.id, { status: 'completed', progress: 100 });
                        toast.success(`已确认通过「${agent.name}」的产出`);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      确认通过
                    </Button>
                  ) : agent.status === 'running' ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => onUpdateAgent(agent.id, { status: 'idle' })}
                      >
                        <Pause className="h-3 w-3" />
                        暂停
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs hover:text-destructive"
                        onClick={() => onUpdateAgent(agent.id, { status: 'idle', progress: 0 })}
                      >
                        <Square className="h-3 w-3" />
                        停止
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => onTriggerAgentRun(agent.id)}
                    >
                      <Play className="h-3 w-3" />
                      启动任务
                    </Button>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedAgent(agent)}
                >
                  <FileText className="h-3.5 w-3.5" />
                  详情与日志
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Agent Detail & Config Modal */}
      <Dialog
        open={Boolean(selectedAgent)}
        onOpenChange={(open) => {
          if (!open) setSelectedAgent(null);
        }}
        title={selectedAgent ? `${selectedAgent.name} · 详情与配置` : 'Agent 详情'}
        description={selectedAgent?.role}
        maxWidthClass="max-w-xl"
      >
        {selectedAgent && (
          <div className="space-y-4 text-xs">
            <p className="text-muted-foreground leading-relaxed">{selectedAgent.description}</p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-border bg-muted/30 p-3.5">
              <div>
                <label htmlFor="agent-model-select" className="block font-medium text-foreground">
                  绑定模型配置
                </label>
                <Select
                  id="agent-model-select"
                  value={selectedAgent.model}
                  onChange={(e) => {
                    const nextModel = e.target.value;
                    onUpdateAgent(selectedAgent.id, { model: nextModel });
                    setSelectedAgent({ ...selectedAgent, model: nextModel });
                    toast.success(`已更新 ${selectedAgent.name} 模型配置`);
                  }}
                  className="mt-1.5 w-full text-xs"
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex items-center justify-between sm:pt-4">
                <div>
                  <p className="font-medium text-foreground">允许自动执行</p>
                  <p className="text-[11px] text-muted-foreground">高影响操作仍需确认</p>
                </div>
                <Switch
                  checked={selectedAgent.autoExecute}
                  onCheckedChange={(v) => {
                    onUpdateAgent(selectedAgent.id, { autoExecute: v });
                    setSelectedAgent({ ...selectedAgent, autoExecute: v });
                  }}
                  ariaLabel={`切换 ${selectedAgent.name} 自动执行权限`}
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-foreground">最近执行日志</p>
              <div className="divide-y divide-border rounded-lg border border-border bg-background">
                {selectedAgent.logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 px-3 py-2">
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground shrink-0">
                      {log.time}
                    </span>
                    <span
                      className={
                        log.level === 'warn'
                          ? 'text-amber-600 dark:text-amber-400'
                          : log.level === 'success'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-foreground'
                      }
                    >
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
