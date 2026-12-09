import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ComplaintPriority, RecurrenceFrequency } from '@shared/types/api';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

const PRESETS = [
  {
    label: 'Overhead Tank Cleaning',
    title: 'Overhead Tank Cleaning & Chlorination',
    description: 'Scheduled draining, high-pressure scrubbing, and chlorination of water tanks.',
    location_label: 'Terrace Overhead Tank',
    frequency: 'quarterly' as RecurrenceFrequency,
    interval_days: 90,
    priority: 'medium' as ComplaintPriority,
    matchSlug: 'plumbing',
  },
  {
    label: 'Lift Monthly Servicing',
    title: 'Passenger Lift Monthly Safety Servicing',
    description: 'Routine brake inspection, door sensor calibration, and emergency alarm test.',
    location_label: 'Main Passenger Lift Shaft',
    frequency: 'monthly' as RecurrenceFrequency,
    interval_days: 30,
    priority: 'high' as ComplaintPriority,
    matchSlug: 'elevator-lift',
  },
];

export const AdminMaintenanceCalendarPage: React.FC = () => {
  const queryClient = useQueryClient();

  const schedulesQuery = useQuery({
    queryKey: ['admin', 'maintenance-schedules'],
    queryFn: () => adminApi.getMaintenanceSchedules(),
  });
  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.getCategories(),
  });

  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [intervalDays, setIntervalDays] = useState(30);
  const [nextRunDate, setNextRunDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formError, setFormError] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId && categoriesQuery.data?.length) {
      setCategoryId(categoriesQuery.data[0].id);
    }
  }, [categoryId, categoriesQuery.data]);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setLocationLabel(preset.location_label);
    setFrequency(preset.frequency);
    setIntervalDays(preset.interval_days);
    setPriority(preset.priority);
    const matchedCat = categoriesQuery.data?.find((c) => c.slug === preset.matchSlug);
    if (matchedCat) setCategoryId(matchedCat.id);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createMaintenanceSchedule({
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        location_label: locationLabel.trim(),
        priority,
        frequency,
        interval_days: intervalDays,
        next_run_at: new Date(`${nextRunDate}T09:00:00Z`).toISOString(),
        is_active: true,
      }),
    onMutate: () => setFormError(null),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      setLocationLabel('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'maintenance-schedules'] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Could not create schedule.'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      adminApi.updateMaintenanceSchedule(id, { is_active: active }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['admin', 'maintenance-schedules'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteMaintenanceSchedule(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['admin', 'maintenance-schedules'] }),
  });

  const runDueMutation = useMutation({
    mutationFn: () => adminApi.runDueMaintenance(),
    onSuccess: (res) => {
      setRunSummary(
        `Generated ${res.created_complaints} preventive task(s), advanced ${res.schedules_advanced} schedule(s), escalated ${res.escalated_complaints} overdue complaint(s).`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  const schedules = schedulesQuery.data ?? [];

  // Calendar grid generation for current viewMonth
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const schedulesByDay = new Map<number, typeof schedules>();
  schedules.forEach((s) => {
    const dt = new Date(s.next_run_at);
    if (dt.getFullYear() === year && dt.getMonth() === month) {
      const day = dt.getDate();
      schedulesByDay.set(day, [...(schedulesByDay.get(day) ?? []), s]);
    }
  });

  return (
    <AdminLayout title="Preventive Maintenance Calendar">
      <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#14243A]">
            Automated Tank Cleaning, Lift Servicing &amp; Recurring Schedules
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Due schedules automatically dispatch maintenance tasks to eligible providers and appear
            in the mobile calendar.
          </p>
        </div>
        <ActionButton
          loading={runDueMutation.isPending}
          onClick={() => runDueMutation.mutate()}
        >
          <Zap className="w-4 h-4" aria-hidden />
          Run Due Tasks &amp; Escalations
        </ActionButton>
      </section>

      {runSummary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-[12px] px-4 py-3 text-sm text-emerald-900 font-medium">
          {runSummary}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Monthly Calendar Grid */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#14243A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#087F82]" aria-hidden />
              {viewMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1.5">
              <ActionButton
                variant="secondary"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </ActionButton>
              <ActionButton
                variant="secondary"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </ActionButton>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((day, idx) => {
              const daySchedules = day ? schedulesByDay.get(day) ?? [] : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[82px] rounded-[10px] border p-1.5 text-xs ${
                    day ? 'bg-slate-50/60 border-slate-200' : 'bg-transparent border-transparent'
                  }`}
                >
                  {day && (
                    <>
                      <div className="font-semibold text-slate-700 tabular-nums">{day}</div>
                      <div className="mt-1 space-y-1">
                        {daySchedules.map((s) => (
                          <div
                            key={s.id}
                            title={`${s.title} (${s.location_label})`}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-[6px] truncate ${
                              s.is_active
                                ? 'bg-[#087F82] text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {s.title}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Create New Schedule Form */}
        <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#14243A] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#087F82]" aria-hidden />
            Schedule Preventive Task
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="text-xs font-semibold px-2.5 py-1 rounded-[8px] bg-[#E6F4F4] text-[#087F82] border border-[#087F82]/20 hover:bg-[#087F82] hover:text-white transition-colors"
              >
                + {p.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim().length < 3 || description.trim().length < 5) {
                setFormError('Enter a valid task title and description.');
                return;
              }
              createMutation.mutate();
            }}
            className="space-y-3"
          >
            {formError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-[10px] p-2.5 flex items-start gap-2 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm bg-white"
              >
                {categoriesQuery.data?.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Task Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Overhead Tank Cleaning"
                className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
              <input
                type="text"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g., Block A Terrace / Lift Shaft"
                className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => {
                    const freq = e.target.value as RecurrenceFrequency;
                    setFrequency(freq);
                    const map: Record<RecurrenceFrequency, number> = {
                      weekly: 7,
                      monthly: 30,
                      quarterly: 90,
                      yearly: 365,
                      custom: intervalDays,
                    };
                    setIntervalDays(map[freq]);
                  }}
                  className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm bg-white"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom Days</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                  className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm bg-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Next Scheduled Date
              </label>
              <input
                type="date"
                required
                value={nextRunDate}
                onChange={(e) => setNextRunDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[10px] border border-slate-300 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Instructions</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Maintenance checklist and scope..."
                className="w-full px-3 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <ActionButton type="submit" fullWidth loading={createMutation.isPending}>
              Create Automatic Schedule
            </ActionButton>
          </form>
        </section>
      </div>

      {/* Active Schedules Table */}
      <section className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#14243A]">
            Configured Preventive Schedules ({schedules.length})
          </h3>
        </div>
        {schedulesQuery.isLoading ? (
          <div className="p-4">
            <SkeletonCard count={2} />
          </div>
        ) : schedulesQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message={schedulesQuery.error.message}
              onRetry={() => schedulesQuery.refetch()}
            />
          </div>
        ) : schedules.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No preventive schedules yet"
              description="Use a quick preset above to automate tank cleaning or lift servicing."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Recurrence</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Next Due</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#14243A]">{s.title}</div>
                      <div className="text-xs text-slate-500">{s.location_label}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{s.category_name}</td>
                    <td className="px-5 py-3.5 capitalize text-slate-700">
                      {s.frequency} ({s.interval_days}d)
                    </td>
                    <td className="px-5 py-3.5">
                      <PriorityBadge priority={s.priority} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums">
                      {new Date(s.next_run_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-2">
                        <ActionButton
                          variant="secondary"
                          onClick={() =>
                            toggleMutation.mutate({ id: s.id, active: !s.is_active })
                          }
                        >
                          {s.is_active ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" /> Resume
                            </>
                          )}
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          onClick={() => deleteMutation.mutate(s.id)}
                          className="text-red-700 border-red-200 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
};
