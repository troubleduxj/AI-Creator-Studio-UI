import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ScheduleCategory, ScheduleItem } from '../../types/workbench';
import { Button, Card, Input, Select } from '../ui/primitives';

interface ScheduleViewProps {
  schedules: ScheduleItem[];
  onAddSchedule: (item: Omit<ScheduleItem, 'id' | 'completed'>) => void;
  onToggleSchedule: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const CATEGORIES: ScheduleCategory[] = ['拍摄', '剪辑', '发布', '商单', '选题'];

export function ScheduleView({
  schedules,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState('2026-12-18');
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('14:00');
  const [category, setCategory] = useState<ScheduleCategory>('拍摄');
  const [error, setError] = useState('');

  // Build December 2026 calendar grid (Dec 1, 2026 is Tuesday -> 1 leading blank in Mon-Sun grid)
  const calendarDays = useMemo(() => {
    const cells: Array<{ date: string | null; dayNum?: number }> = [{ date: null }];
    for (let d = 1; d <= 31; d++) {
      cells.push({
        date: `2026-12-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null });
    }
    return cells;
  }, []);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const s of schedules) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [schedules]);

  const selectedDayItems = useMemo(
    () =>
      (itemsByDate.get(selectedDate) ?? []).sort((a, b) => a.time.localeCompare(b.time)),
    [itemsByDate, selectedDate]
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('请填写日程事项名称');
      return;
    }
    setError('');
    onAddSchedule({
      title: title.trim(),
      date: selectedDate,
      time,
      category,
    });
    setTitle('');
    toast.success(`已添加到 ${selectedDate} 日程`);
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            创作日程规划日历
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            统筹拍摄、剪辑、定时发布与商单交付节点，点击任意日期查看或新增排期
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono tabular-nums">
          <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>2026 年 12 月</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Calendar Grid */}
        <Card className="p-5 xl:col-span-8">
          <div className="grid grid-cols-7 border-b border-border pb-2 text-center text-xs font-medium text-muted-foreground">
            {WEEKDAYS.map((w) => (
              <div key={w}>周{w}</div>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.date) {
                return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-muted/20" />;
              }
              const dayItems = itemsByDate.get(cell.date) ?? [];
              const isSelected = cell.date === selectedDate;
              const isToday = cell.date === '2026-12-18';
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date!)}
                  className={`flex h-20 flex-col justify-between rounded-lg border p-2 text-left transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-accent/60'
                      : 'border-border bg-background hover:bg-muted/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'font-bold text-primary'
                          : 'font-medium text-foreground'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        {dayItems.length}项
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayItems.slice(0, 2).map((ev) => (
                      <p
                        key={ev.id}
                        className={`truncate text-[10px] leading-tight ${
                          ev.completed
                            ? 'line-through text-muted-foreground'
                            : 'text-foreground'
                        }`}
                      >
                        {ev.category} · {ev.title}
                      </p>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Selected Date Detail & Quick Add */}
        <Card className="p-5 xl:col-span-4 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-mono text-sm font-semibold tabular-nums text-foreground">
                {selectedDate} 日程
              </h3>
              <span className="text-xs text-muted-foreground">
                共 {selectedDayItems.length} 项
              </span>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                这一天暂无安排，可在下方直接添加拍摄、剪辑或发布计划。
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border" data-testid="selected-day-schedules">
                {selectedDayItems.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 py-3 first:pt-1">
                    <button
                      type="button"
                      aria-label={item.completed ? `取消完成「${item.title}」` : `完成「${item.title}」`}
                      onClick={() => onToggleSchedule(item.id)}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border cursor-pointer ${
                        item.completed
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background hover:border-primary'
                      }`}
                    >
                      {item.completed && <Check className="h-3 w-3" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          item.completed ? 'line-through text-muted-foreground' : 'text-foreground'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums">{item.time}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.category}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`删除日程「${item.title}」`}
                      onClick={() => onDeleteSchedule(item.id)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={handleAdd} className="space-y-3 border-t border-border pt-4">
            <p className="text-xs font-semibold text-foreground">
              为 {selectedDate} 新增日程
            </p>
            <div>
              <label htmlFor="sch-title-input" className="sr-only">
                日程标题
              </label>
              <Input
                id="sch-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：录制抖音口播素材 3 条"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                aria-label="日程时间"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-mono text-xs"
              />
              <Select
                aria-label="日程分类"
                value={category}
                onChange={(e) => setCategory(e.target.value as ScheduleCategory)}
                className="text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button type="submit" size="sm" className="w-full">
              <Plus className="h-3.5 w-3.5" />
              添加到日历
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
