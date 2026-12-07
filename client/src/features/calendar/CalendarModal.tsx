import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useTree } from '../hierarchy/hierarchy-api';
import { BLOCK_PALETTE } from '../../types';

interface CalendarEventItem {
  id: string;
  date: string;
  title: string;
  time: string;
  color: string;
  done: boolean;
  topicId?: string;
}

const CALENDAR_KEY = ['calendar', 'events'] as const;

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: tree } = useTree();
  const todayStr = toDateStr(new Date());

  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [color, setColor] = useState<string>('#d6e6fa');
  const [linkedTopicId, setLinkedTopicId] = useState<string>('');

  const { data: events = [] } = useQuery({
    queryKey: CALENDAR_KEY,
    queryFn: async () => {
      const res = await apiFetch<{ events: CalendarEventItem[] }>('/calendar');
      return res.events;
    },
  });

  const createEvent = useMutation({
    mutationFn: (body: { date: string; title: string; time?: string; color?: string; topicId?: string }) =>
      apiFetch<{ event: CalendarEventItem }>('/calendar', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CALENDAR_KEY }),
  });

  const toggleDone = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiFetch<{ event: CalendarEventItem }>(`/calendar/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ done }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CALENDAR_KEY }),
  });

  const deleteEvent = useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/calendar/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: CALENDAR_KEY }),
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, day: d });
    }
    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const upcomingEvents = useMemo(
    () => events.filter((e) => e.date >= todayStr && !e.done).slice(0, 12),
    [events, todayStr],
  );

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createEvent.mutateAsync({
      date: selectedDate,
      title: title.trim(),
      time: time.trim() || undefined,
      color,
      topicId: linkedTopicId || undefined,
    });
    setTitle('');
    setTime('');
    setLinkedTopicId('');
  };

  const openLinkedTopic = (tid: string) => {
    const t = tree?.topics.find((x) => x.id === tid);
    if (t) {
      navigate(`/s/${t.subjectId}/u/${t.unitId}/t/${t.id}`);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-[var(--border-soft)] bg-[#f4ede0] px-5 py-3">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-ink-blue" />
            <h2 className="ink-text text-2xl font-bold text-ink-blue leading-none">
              Study Calendar &amp; Schedule
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[var(--border-soft)]">
          {/* Monthly Grid */}
          <div className="md:col-span-3 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-ui text-sm font-bold text-ink-black">{monthLabel}</h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setViewDate(now);
                    setSelectedDate(todayStr);
                  }}
                  className="rounded border border-[var(--border-soft)] bg-white px-2 py-0.5 font-ui text-[11px] font-medium hover:bg-neutral-50"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setViewDate(new Date(year, month - 1, 1))}
                  className="rounded p-1 hover:bg-black/5"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewDate(new Date(year, month + 1, 1))}
                  className="rounded p-1 hover:bg-black/5"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center font-ui text-[11px] font-semibold text-neutral-500">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-14" />;
                const dayEvents = eventsByDate.get(cell.dateStr) ?? [];
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={`h-14 rounded-lg border p-1 flex flex-col items-start justify-between transition-colors ${
                      isSelected
                        ? 'border-ink-blue bg-[#d6e6fa]/50 ring-1 ring-ink-blue/40'
                        : isToday
                          ? 'border-amber-400 bg-[#fff3b0]/40'
                          : 'border-[var(--border-soft)] bg-white hover:bg-[#f4ede0]/50'
                    }`}
                  >
                    <span
                      className={`font-ui text-xs font-semibold ${
                        isToday ? 'text-ink-blue' : 'text-ink-black'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="flex flex-wrap gap-0.5 w-full">
                        {dayEvents.slice(0, 4).map((ev) => (
                          <span
                            key={ev.id}
                            className="h-2 w-2 rounded-full border border-black/15"
                            style={{ backgroundColor: ev.color }}
                            title={ev.title}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date + Upcoming */}
          <div className="md:col-span-2 p-4 flex flex-col gap-4 bg-[#fbf8f1]">
            <div>
              <h3 className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-600 mb-2">
                Schedule for {selectedDate}
              </h3>

              <form onSubmit={handleAdd} className="space-y-2 mb-3">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Exam, revision, deadline..."
                  className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-ui text-xs focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
                />
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Clock className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-neutral-400" />
                    <input
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      placeholder="Time (e.g. 10:00 AM)"
                      className="w-full rounded-md border border-[var(--border-soft)] bg-white pl-6 pr-2 py-1 font-ui text-xs"
                    />
                  </div>
                  <div className="flex gap-1">
                    {BLOCK_PALETTE.slice(0, 5).map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setColor(sw.hex)}
                        className={`h-4 w-4 rounded-full border ${
                          color === sw.hex ? 'border-ink-blue ring-1 ring-ink-blue' : 'border-black/15'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
                {tree && tree.topics.length > 0 && (
                  <select
                    value={linkedTopicId}
                    onChange={(e) => setLinkedTopicId(e.target.value)}
                    aria-label="Link topic"
                    className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-xs text-neutral-700"
                  >
                    <option value="">Link to topic (optional)</option>
                    {tree.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="submit"
                  disabled={createEvent.isPending}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-[var(--cover-bg)] py-1.5 font-ui text-xs font-semibold text-white hover:opacity-95"
                >
                  <Plus className="h-3.5 w-3.5" /> Add to Date
                </button>
              </form>

              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {selectedEvents.length === 0 ? (
                  <p className="font-ui text-xs text-neutral-400">Nothing scheduled for this day.</p>
                ) : (
                  selectedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-black/10 px-2.5 py-1.5"
                      style={{ backgroundColor: ev.color }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleDone.mutate({ id: ev.id, done: !ev.done })}
                        className="flex items-center gap-1.5 min-w-0 text-left"
                      >
                        {ev.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-neutral-600 shrink-0" />
                        )}
                        <span
                          className={`font-ui text-xs font-medium truncate ${
                            ev.done ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {ev.time ? `${ev.time} · ` : ''}
                          {ev.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {ev.topicId && (
                          <button
                            type="button"
                            onClick={() => openLinkedTopic(ev.topicId!)}
                            title="Open linked topic"
                            className="rounded p-0.5 text-ink-blue hover:bg-black/10"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteEvent.mutate(ev.id)}
                          className="rounded p-0.5 text-red-800 hover:bg-black/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-[var(--border-soft)] pt-3 flex-1 min-h-0 flex flex-col">
              <h3 className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-600 mb-2">
                Upcoming ({upcomingEvents.length})
              </h3>
              <div className="space-y-1 overflow-y-auto flex-1">
                {upcomingEvents.length === 0 ? (
                  <p className="font-ui text-xs text-neutral-400">No upcoming items.</p>
                ) : (
                  upcomingEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedDate(ev.date)}
                      className="w-full text-left flex items-center justify-between rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 hover:bg-neutral-50"
                    >
                      <span className="font-ui text-xs font-medium text-ink-black truncate">
                        {ev.title}
                      </span>
                      <span className="font-ui text-[10px] text-neutral-500 shrink-0 ml-2">
                        {ev.date}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
