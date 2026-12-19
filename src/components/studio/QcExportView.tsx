import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ExportSettings, StudioProject } from '../../types/studio';
import {
  autoFixQcIssue,
  estimateExportFileSizeMB,
  runVideoQualityCheck,
} from '../../lib/studioEngine';
import { Button, Card, Select } from '../ui/primitives';

interface QcExportViewProps {
  project: StudioProject;
  exportDir: string;
  onUpdateProject: (updated: StudioProject) => void;
  onExportToPublishPrep: (project: StudioProject) => void;
  onLogTask: (title: string, agentName: string) => void;
}

export function QcExportView({
  project,
  exportDir,
  onUpdateProject,
  onExportToPublishPrep,
  onLogTask,
}: QcExportViewProps) {
  const [scanning, setScanning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedDone, setExportedDone] = useState(project.status === '已导出');

  const report = useMemo(
    () => project.qcReport ?? runVideoQualityCheck(project),
    [project]
  );

  const estimatedSizeMB = useMemo(
    () => estimateExportFileSizeMB(project.timeline.duration, project.exportSettings),
    [project.timeline.duration, project.exportSettings]
  );

  function updateExportSettings(patch: Partial<ExportSettings>) {
    const nextSettings = { ...project.exportSettings, ...patch };
    const nextProject = { ...project, exportSettings: nextSettings, updatedAt: '刚刚' };
    onUpdateProject({ ...nextProject, qcReport: runVideoQualityCheck(nextProject) });
  }

  function handleRunScan() {
    setScanning(true);
    setTimeout(() => {
      const nextReport = runVideoQualityCheck(project);
      onUpdateProject({ ...project, qcReport: nextReport, updatedAt: '刚刚' });
      onLogTask(`运行 9 项视频工程质量检测（${nextReport.passCount}/9 通过）`, '质检 Agent');
      setScanning(false);
      toast.success(`质检完成：${nextReport.passCount} 通过，${nextReport.warningCount} 警告，${nextReport.errorCount} 错误`);
    }, 350);
  }

  function handleAutoFix(checkId: string) {
    const fixed = autoFixQcIssue(project, checkId);
    onUpdateProject(fixed);
    onLogTask('自动修复视频质检异常项', '质检 Agent');
    toast.success('已自动修复该项并重新完成质检');
  }

  function handleStartExport() {
    if (report.errorCount > 0) {
      toast.error(`尚有 ${report.errorCount} 项严重错误未修复，请先一键修复后再导出`);
      return;
    }
    setExporting(true);
    setExportedDone(false);
    setExportProgress(18);
    setTimeout(() => setExportProgress(54), 300);
    setTimeout(() => setExportProgress(86), 600);
    setTimeout(() => {
      setExportProgress(100);
      setExporting(false);
      setExportedDone(true);
      onUpdateProject({ ...project, status: '已导出', stage: 'exported', updatedAt: '刚刚' });
      onLogTask(
        `导出视频 ${project.name}.mp4 (${project.exportSettings.resolution} ${project.exportSettings.fps}FPS)`,
        '质检 Agent'
      );
      toast.success('视频成片导出完成（模拟封装），可直接进入多平台发布准备台');
    }, 950);
  }

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            视频质量检测与导出 · QC & Export
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            导出前由质检 Agent 执行 9 项工程级扫描，通过后一键导出成片并无缝对接多平台「发布准备台」
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={scanning} onClick={handleRunScan}>
            {scanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            重新执行 9 项 AI 质检
          </Button>
          <Button size="sm" onClick={() => onExportToPublishPrep(project)}>
            <Send className="h-3.5 w-3.5" />
            进入多平台发布准备台
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: 9-Item AI Quality Check List */}
        <Card className="p-5 xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">
                AI 工程质检报告（9 项）
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                通过 {report.passCount}
              </span>
              <span className="text-amber-600 dark:text-amber-400">
                警告 {report.warningCount}
              </span>
              <span className="text-destructive">错误 {report.errorCount}</span>
              <span className="text-muted-foreground">检测于 {report.checkedAt}</span>
            </div>
          </div>

          <div className="divide-y divide-border">
            {report.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.status === 'pass' ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : item.status === 'warning' ? (
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-4 w-4 shrink-0 mt-0.5 text-destructive"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">
                      {item.title}{' '}
                      <span className="font-normal text-muted-foreground">
                        · {item.category} ·{' '}
                        {item.status === 'pass' ? '通过' : item.status === 'warning' ? '警告' : '错误'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>

                {item.status !== 'pass' && item.fixable && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs shrink-0 self-start sm:self-center"
                    onClick={() => handleAutoFix(item.id)}
                  >
                    <Wrench className="h-3 w-3" />
                    {item.fixActionLabel || '一键修复'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Right: Export Settings & Render Progress */}
        <Card className="p-5 xl:col-span-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground border-b border-border pb-3">
            导出编码设置
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="exp-res" className="block font-medium text-foreground">
                分辨率
              </label>
              <Select
                id="exp-res"
                value={project.exportSettings.resolution}
                onChange={(e) =>
                  updateExportSettings({
                    resolution: e.target.value as ExportSettings['resolution'],
                  })
                }
                className="mt-1 w-full font-mono text-xs"
              >
                <option value="720P">720P HD</option>
                <option value="1080P">1080P FHD</option>
                <option value="2K">2K QHD</option>
                <option value="4K">4K UHD</option>
              </Select>
            </div>

            <div>
              <label htmlFor="exp-fps" className="block font-medium text-foreground">
                帧率 (FPS)
              </label>
              <Select
                id="exp-fps"
                value={project.exportSettings.fps}
                onChange={(e) =>
                  updateExportSettings({
                    fps: Number(e.target.value) as ExportSettings['fps'],
                  })
                }
                className="mt-1 w-full font-mono text-xs"
              >
                <option value={24}>24 FPS</option>
                <option value={25}>25 FPS</option>
                <option value={30}>30 FPS 推荐</option>
                <option value={60}>60 FPS 流畅</option>
              </Select>
            </div>

            <div>
              <label htmlFor="exp-format" className="block font-medium text-foreground">
                封装格式
              </label>
              <Select
                id="exp-format"
                value={project.exportSettings.format}
                onChange={(e) =>
                  updateExportSettings({ format: e.target.value as 'MP4' })
                }
                className="mt-1 w-full font-mono text-xs"
              >
                <option value="MP4">MP4</option>
              </Select>
            </div>

            <div>
              <label htmlFor="exp-codec" className="block font-medium text-foreground">
                视频编码
              </label>
              <Select
                id="exp-codec"
                value={project.exportSettings.codec}
                onChange={(e) =>
                  updateExportSettings({
                    codec: e.target.value as ExportSettings['codec'],
                  })
                }
                className="mt-1 w-full font-mono text-xs"
              >
                <option value="H.264">H.264 通用</option>
                <option value="H.265">H.265 省空间</option>
              </Select>
            </div>

            <div className="col-span-2">
              <label htmlFor="exp-quality" className="block font-medium text-foreground">
                导出画质档位
              </label>
              <Select
                id="exp-quality"
                value={project.exportSettings.quality}
                onChange={(e) =>
                  updateExportSettings({
                    quality: e.target.value as ExportSettings['quality'],
                  })
                }
                className="mt-1 w-full text-xs"
              >
                <option value="标准">标准码率（快速上传）</option>
                <option value="高质量">高质量高码率（推荐平台二压保留画质）</option>
              </Select>
            </div>
          </div>

          {/* Export Summary */}
          <div className="rounded-lg border border-border bg-muted/40 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">输出画幅 / 时长</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {project.aspectRatio} · {project.timeline.duration.toFixed(1)}s
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">预计文件大小</span>
              <span
                data-testid="estimated-export-size"
                className="font-mono font-semibold tabular-nums text-foreground"
              >
                约 {estimatedSizeMB} MB
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground shrink-0">本地导出目录</span>
              <span className="font-mono text-[11px] truncate text-foreground">
                {exportDir}\{project.name.slice(0, 12)}.mp4
              </span>
            </div>
          </div>

          {/* Export Progress Bar */}
          {(exporting || exportProgress > 0) && (
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {exporting ? '正在模拟编码封装...' : '导出渲染完成（模拟执行）'}
                </span>
                <span className="font-mono tabular-nums text-primary">{exportProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <Button
              className="w-full"
              disabled={exporting || report.errorCount > 0}
              onClick={handleStartExport}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {exporting ? '正在导出视频...' : '开始导出成片 (MP4)'}
            </Button>

            {exportedDone && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => onExportToPublishPrep(project)}
              >
                <Send className="h-4 w-4 text-primary" />
                生成多平台发布物料与合规审核
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
