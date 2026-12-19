import React, { useMemo, useState } from 'react';
import {
  FileText,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { StudioTask, StudioTaskStatus } from '../../types/studio';
import { Button, Card, Dialog, SegmentedTabs } from '../ui/primitives';

interface TaskCenterViewProps {
  tasks: StudioTask[];
  onUpdateTaskStatus: (id: string, status: StudioTaskStatus, progress?: number) => void;
}

const TASK_STATUS_LABEL: Record<StudioTaskStatus, { label: string; colorClass: string }> = {
  queued: { label: '排队中', colorClass: 'text-muted-foreground' },
  running: { label: '运行中', colorClass: 'text-primary' },
  waiting_approval: { label: '待确认', colorClass: 'text-amber-600 dark:text-amber-400' },
  paused: { label: '已暂停', colorClass: 'text-muted-foreground' },
  completed: { label: '已完成', colorClass: 'text-emerald-600 dark:text-emerald-400' },
  failed: { label: '已取消/失败', colorClass: 'text-destructive' },
};

export function TaskCenterView({ tasks, onUpdateTaskStatus }: TaskCenterViewProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'waiting_approval' | 'completed'>('all');
  const [logTask, setLogTask] = useState<StudioTask | null>(null);

  const stats = useMemo(
    () => ({
      total: tasks.length,
      running: tasks.filter((t) => t.status === 'running' || t.status === 'queued').length,
      waiting: tasks.filter((t) => t.status === 'waiting_approval').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
      failed: tasks.filter((t) => t.status === 'failed' || t.status === 'paused').length,
    }),
    [tasks]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return tasks;
    if (filter === 'active') return tasks.filter((t) => t.status === 'running' || t.status === 'queued' || t.status === 'paused');
    return tasks.filter((t) => t.status === filter);
  }, [tasks, filter]);

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            任务中心 · Task Center
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            集中监控脚本、生图、配音、字幕、剪辑、质检与导出任务，支持暂停、取消、重试与日志追踪
          </p>
        </div>

        <SegmentedTabs
          ariaLabel="筛选任务状态"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: '全部', count: stats.total },
            { value: 'active', label: '进行中', count: stats.running },
            { value: 'waiting_approval', label: '待确认', count: stats.waiting },
            { value: 'completed', label: '已完成', count: stats.completed },
          ]}
        />
      </div>

      {/* Task Status Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">总任务数</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
            {stats.total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">运行 / 排队中</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary">
            {stats.running}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">等待人工确认</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {stats.waiting}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">已完成</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completed}
          </p>
        </Card>
      </div>

      {/* Task Table */}
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-4 py-3 font-medium">任务名称 / 类型</th>
              <th className="px-3 py-3 font-medium">所属项目</th>
              <th className="px-3 py-3 font-medium">执行 Agent</th>
              <th className="px-3 py-3 font-medium">状态与进度</th>
              <th className="px-3 py-3 font-medium">开始 / 耗时</th>
              <th className="px-4 py-3 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((task) => {
              const meta = TASK_STATUS_LABEL[task.status];
              return (
                <tr key={task.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{task.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {task.type} · {task.mode === 'gemini' ? '真实 AI' : '模拟执行'}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground max-w-[180px] truncate">
                    {task.projectName}
                  </td>
                  <td className="px-3 py-3 font-medium text-foreground whitespace-nowrap">
                    {task.agentName}
                  </td>
                  <td className="px-3 py-3 min-w-[150px]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={`font-medium ${meta.colorClass}`}>{meta.label}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {task.progress}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
                    {task.startedAt} · {task.elapsedSec}s
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {task.status === 'running' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            onUpdateTaskStatus(task.id, 'paused');
                            toast.info('任务已暂停');
                          }}
                        >
                          <Pause className="h-3 w-3" />
                          暂停
                        </Button>
                      )}
                      {(task.status === 'paused' || task.status === 'waiting_approval') && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            onUpdateTaskStatus(task.id, 'completed', 100);
                            toast.success('任务已确认并完成');
                          }}
                        >
                          <Play className="h-3 w-3" />
                          {task.status === 'waiting_approval' ? '确认完成' : '继续'}
                        </Button>
                      )}
                      {(task.status === 'failed' || task.status === 'completed') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            onUpdateTaskStatus(task.id, 'completed', 100);
                            toast.success('已重新执行该任务（模拟执行）');
                          }}
                        >
                          <RotateCcw className="h-3 w-3" />
                          重试
                        </Button>
                      )}
                      {task.status !== 'completed' && task.status !== 'failed' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs hover:text-destructive"
                          onClick={() => {
                            onUpdateTaskStatus(task.id, 'failed', task.progress);
                            toast.info('已取消该任务');
                          }}
                        >
                          <XCircle className="h-3 w-3" />
                          取消
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => setLogTask(task)}
                      >
                        <FileText className="h-3 w-3" />
                        日志
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Task Log Modal */}
      <Dialog
        open={Boolean(logTask)}
        onOpenChange={(open) => {
          if (!open) setLogTask(null);
        }}
        title={logTask ? `任务日志 · ${logTask.name}` : '任务日志'}
        description={logTask ? `${logTask.agentName} · 开始于 ${logTask.startedAt}` : undefined}
      >
        {logTask && (
          <div className="space-y-2 text-xs">
            {logTask.logs.map((line, i) => (
              <div
                key={i}
                className="rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-[11px] text-foreground"
              >
                [{String(i + 1).padStart(2, '0')}] {line}
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}
