import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Project, ProjectActivity } from '../../types';
import { UserAvatar } from '../UserAvatar';
import {
  Activity as ActivityIcon,
  CheckCircle2,
  Clock,
  Edit2,
  FileText,
  Flag,
  MessageSquare,
  Plus,
  RefreshCw,
  Search
} from 'lucide-react';

interface ProjectActivityTabProps {
  project: Project;
  onJumpToMilestones?: () => void;
}

const ACTION_BADGE_MAP: Record<
  string,
  { badge: string; dot: string; label: string; color: string; Icon: React.ElementType }
> = {
  'Task Update': { badge: 'bg-blue-50 text-blue-700', dot: 'bg-blue-600', label: 'Task Update', color: '#2563EB', Icon: Edit2 },
  'Task Created': { badge: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500', label: 'Task Created', color: '#3B82F6', Icon: Plus },
  Comment: { badge: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500', label: 'Comment', color: '#8B5CF6', Icon: MessageSquare },
  Document: { badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', label: 'File Upload', color: '#10B981', Icon: FileText },
  'Status Change': { badge: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500', label: 'Status Change', color: '#F59E0B', Icon: RefreshCw },
  Milestone: { badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-600', label: 'Milestone', color: '#059669', Icon: Flag },
  'Time Log': { badge: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500', label: 'Time Log', color: '#0EA5E9', Icon: Clock },
  'Progress Update': { badge: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500', label: 'Progress Update', color: '#EF4444', Icon: CheckCircle2 }
};

function resolveActivityTimestampMs(act: ProjectActivity, referenceMs: number): number {
  if (act.createdAt) {
    const parsedIso = Date.parse(act.createdAt);
    if (!Number.isNaN(parsedIso)) return parsedIso;
  }

  const raw = (act.timestamp || '').trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === 'just now') return referenceMs;

  const agoMatch = lower.match(/^(\d+)\s*(s|sec|secs|m|min|mins|h|hr|hrs|d|day|days)\s+ago$/);
  if (agoMatch) {
    const qty = Number(agoMatch[1]);
    const unit = agoMatch[2];
    const mult = unit.startsWith('s')
      ? 1000
      : unit.startsWith('m')
      ? 60_000
      : unit.startsWith('h')
      ? 3_600_000
      : 86_400_000;
    return referenceMs - qty * mult;
  }

  const refDate = new Date(referenceMs);
  const todayYesterdayMatch = raw.match(/^(today|yesterday)\s*,\s*(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i);
  if (todayYesterdayMatch) {
    const offsetDays = todayYesterdayMatch[1].toLowerCase() === 'yesterday' ? -1 : 0;
    let hours = Number(todayYesterdayMatch[2]);
    const minutes = Number(todayYesterdayMatch[3]);
    const meridiem = (todayYesterdayMatch[4] || '').toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    return new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() + offsetDays,
      hours,
      minutes,
      0
    ).getTime();
  }

  const clockOnlyMatch = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm))?$/i);
  if (clockOnlyMatch) {
    let hours = Number(clockOnlyMatch[1]);
    const minutes = Number(clockOnlyMatch[2]);
    const seconds = Number(clockOnlyMatch[3] || 0);
    const meridiem = (clockOnlyMatch[4] || '').toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    return new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate(),
      hours,
      minutes,
      seconds
    ).getTime();
  }

  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? referenceMs : parsed;
}

function getCalendarDayDiff(eventMs: number, referenceMs: number): number {
  const ev = new Date(eventMs);
  const now = new Date(referenceMs);
  const evMidnight = new Date(ev.getFullYear(), ev.getMonth(), ev.getDate()).getTime();
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((nowMidnight - evMidnight) / 86_400_000);
}

function formatRelativeDuration(eventMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - eventMs) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const dayDiff = getCalendarDayDiff(eventMs, nowMs);
  if (dayDiff === 1) return 'Yesterday';
  if (dayDiff < 7) return `${dayDiff}d ago`;
  return new Date(eventMs).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatExactTiming(eventMs: number) {
  const d = new Date(eventMs);
  return {
    time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    date: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
    full: d.toLocaleString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  };
}

export const ProjectActivityTab: React.FC<ProjectActivityTabProps> = ({
  project,
  onJumpToMilestones
}) => {
  const { activities } = useApp();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [userFilter, setUserFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [trendRange, setTrendRange] = useState('Last 7 Days');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const projectActivities = useMemo(() => {
    return activities
      .filter((a) => a.projectId === project.id)
      .map((act) => ({
        act,
        timeMs: resolveActivityTimestampMs(act, nowMs)
      }))
      .sort((a, b) => b.timeMs - a.timeMs);
  }, [activities, project.id, nowMs]);

  const kpis = useMemo(() => {
    const items = projectActivities.map((entry) => entry.act);
    const total = items.length;
    const taskUpdates = items.filter(
      (a) => a.actionType === 'Task Update' || a.actionType === 'Task Created' || a.actionType === 'Progress Update'
    ).length;
    const comments = items.filter((a) => a.actionType === 'Comment').length;
    const files = items.filter((a) => a.actionType === 'Document').length;
    const statuses = items.filter((a) => a.actionType === 'Status Change').length;
    const milestones = items.filter((a) => a.actionType === 'Milestone').length;
    return { total, taskUpdates, comments, files, statuses, milestones };
  }, [projectActivities]);

  const userOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const { act } of projectActivities) {
      map.set(act.userId, act.userName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [projectActivities]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectActivities.filter(({ act, timeMs }) => {
      if (
        q &&
        !act.description.toLowerCase().includes(q) &&
        !act.userName.toLowerCase().includes(q) &&
        !(act.targetRef || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (typeFilter !== 'All' && act.actionType !== typeFilter) return false;
      if (userFilter !== 'All' && act.userId !== userFilter) return false;

      const dayDiff = getCalendarDayDiff(timeMs, nowMs);
      if (dateFilter === 'Today' && dayDiff !== 0) return false;
      if (dateFilter === 'Yesterday' && dayDiff !== 1) return false;
      if (dateFilter === 'Earlier' && dayDiff < 2) return false;

      return true;
    });
  }, [projectActivities, search, typeFilter, userFilter, dateFilter, nowMs]);

  const groupedSections = useMemo(() => {
    const today: Array<{ act: ProjectActivity; timeMs: number }> = [];
    const yesterday: Array<{ act: ProjectActivity; timeMs: number }> = [];
    const earlier: Array<{ act: ProjectActivity; timeMs: number }> = [];

    for (const entry of filteredActivities) {
      const dayDiff = getCalendarDayDiff(entry.timeMs, nowMs);
      if (dayDiff <= 0) {
        today.push(entry);
      } else if (dayDiff === 1) {
        yesterday.push(entry);
      } else {
        earlier.push(entry);
      }
    }

    const todayLabel = new Date(nowMs).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const yesterdayLabel = new Date(nowMs - 86_400_000).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short'
    });

    return [
      { title: 'Today', subtitle: todayLabel, items: today },
      { title: 'Yesterday', subtitle: yesterdayLabel, items: yesterday },
      { title: 'Earlier', subtitle: 'Previous days', items: earlier }
    ].filter((sec) => sec.items.length > 0);
  }, [filteredActivities, nowMs]);

  // Right sidebar computed contributors
  const topContributors = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const { act } of projectActivities) {
      const prev = map.get(act.userId) || { name: act.userName, count: 0 };
      map.set(act.userId, { name: act.userName, count: prev.count + 1 });
    }
    const total = Math.max(1, projectActivities.length);
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map((item) => ({ ...item, pct: Math.round((item.count / total) * 100) }));
  }, [projectActivities]);

  // Activity by Type Donut
  const typeSlices = useMemo(() => {
    const total = projectActivities.length;
    const counts = new Map<string, number>();
    for (const { act } of projectActivities) {
      counts.set(act.actionType, (counts.get(act.actionType) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([type, count]) => ({
        type,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
        color: ACTION_BADGE_MAP[type]?.color || '#64748B'
      }))
      .sort((a, b) => b.count - a.count);
  }, [projectActivities]);

  const trendBars = useMemo(() => {
    if (trendRange === 'Last 7 Days') {
      const buckets = Array.from({ length: 7 }, (_, offset) => {
        const dayOffset = 6 - offset;
        const d = new Date(nowMs - dayOffset * 86_400_000);
        const label =
          dayOffset === 0
            ? 'Today'
            : d.toLocaleDateString('en-US', { weekday: 'short' });
        const slice = projectActivities
          .filter((entry) => getCalendarDayDiff(entry.timeMs, nowMs) === dayOffset)
          .map((entry) => entry.act);
        return {
          label,
          tasks: slice.filter((a) => a.actionType.includes('Task') || a.actionType === 'Progress Update').length,
          comments: slice.filter((a) => a.actionType === 'Comment').length,
          files: slice.filter((a) => a.actionType === 'Document').length,
          status: slice.filter((a) => a.actionType === 'Status Change' || a.actionType === 'Milestone' || a.actionType === 'Time Log').length
        };
      });
      const maxVal = Math.max(1, ...buckets.map((b) => b.tasks + b.comments + b.files + b.status));
      return { buckets, maxVal };
    }

    const buckets = ['W4', 'W3', 'W2', 'W1'].map((label, idx) => {
      const weekIndexFromNow = 3 - idx;
      const minDays = weekIndexFromNow * 7;
      const maxDays = minDays + 6;
      const slice = projectActivities
        .filter((entry) => {
          const diff = getCalendarDayDiff(entry.timeMs, nowMs);
          return diff >= minDays && diff <= maxDays;
        })
        .map((entry) => entry.act);
      return {
        label,
        tasks: slice.filter((a) => a.actionType.includes('Task') || a.actionType === 'Progress Update').length,
        comments: slice.filter((a) => a.actionType === 'Comment').length,
        files: slice.filter((a) => a.actionType === 'Document').length,
        status: slice.filter((a) => a.actionType === 'Status Change' || a.actionType === 'Milestone' || a.actionType === 'Time Log').length
      };
    });
    const maxVal = Math.max(1, ...buckets.map((b) => b.tasks + b.comments + b.files + b.status));
    return { buckets, maxVal };
  }, [projectActivities, trendRange, nowMs]);

  const liveNow = formatExactTiming(nowMs);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
      {/* Left 8 Columns: KPIs, Filter Bar, Grouped Timeline */}
      <div className="lg:col-span-8 space-y-3">
        {/* 6 KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {[
            { label: 'Total Activities', val: kpis.total, bg: 'bg-blue-50 text-blue-600', Icon: ActivityIcon },
            { label: 'Task Updates', val: kpis.taskUpdates, bg: 'bg-emerald-50 text-emerald-600', Icon: CheckCircle2 },
            { label: 'Comments', val: kpis.comments, bg: 'bg-amber-50 text-amber-600', Icon: MessageSquare },
            { label: 'File Updates', val: kpis.files, bg: 'bg-violet-50 text-violet-600', Icon: FileText },
            { label: 'Status Changes', val: kpis.statuses, bg: 'bg-sky-50 text-sky-600', Icon: RefreshCw },
            { label: 'Milestones', val: kpis.milestones, bg: 'bg-rose-50 text-rose-600', Icon: Flag }
          ].map((c) => (
            <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full ${c.bg} flex items-center justify-center shrink-0`}>
                <c.Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 tabular-nums leading-tight">{c.val}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">{c.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities..."
              className="w-full pl-8 pr-2.5 h-8 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
          >
            <option value="All">All Activity Types</option>
            <option value="Task Update">Task Update</option>
            <option value="Task Created">Task Created</option>
            <option value="Progress Update">Progress Update</option>
            <option value="Comment">Comment</option>
            <option value="Document">File Upload</option>
            <option value="Status Change">Status Change</option>
            <option value="Milestone">Milestone</option>
            <option value="Time Log">Time Log</option>
          </select>

          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
          >
            <option value="All">All Users</option>
            {userOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
          >
            <option value="All">All Dates</option>
            <option value="Today">Today</option>
            <option value="Yesterday">Yesterday</option>
            <option value="Earlier">Earlier</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTypeFilter('All');
              setUserFilter('All');
              setDateFilter('All');
            }}
            className="px-2 h-8 text-xs font-semibold text-blue-600 hover:underline"
          >
            Reset
          </button>
        </div>

        {/* Grouped Activity Timeline */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
          {/* Real-time timeline bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900">Activity Timeline</h3>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
              <span>{liveNow.date}</span>
            </div>
          </div>

          {groupedSections.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No activities match your filters yet.
            </div>
          ) : (
            groupedSections.map((sec) => (
              <div key={sec.title} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900">{sec.title}</h4>
                    <span className="text-[10px] font-medium text-slate-400">{sec.subtitle}</span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                    {sec.items.length} {sec.items.length === 1 ? 'update' : 'updates'}
                  </span>
                </div>
                <div className="relative pl-5 space-y-1">
                  <div className="absolute left-1.5 top-3 bottom-3 w-px bg-slate-200" />
                  {sec.items.map(({ act, timeMs }) => {
                    const meta = ACTION_BADGE_MAP[act.actionType] || ACTION_BADGE_MAP['Task Update'];
                    const BadgeIcon = meta.Icon;
                    const relativeText = formatRelativeDuration(timeMs, nowMs);
                    const exact = formatExactTiming(timeMs);
                    const isVeryRecent = nowMs - timeMs < 60_000;

                    return (
                      <div
                        key={act.id}
                        className="relative flex items-center justify-between gap-3 py-1.5 px-1.5 -mx-1.5 rounded-lg hover:bg-slate-50/80 transition text-xs"
                      >
                        <span
                          className={`absolute -left-[12.5px] w-2.5 h-2.5 rounded-full ${meta.dot} ring-4 ring-white ${
                            isVeryRecent ? 'animate-pulse' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <UserAvatar name={act.userName} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-700 leading-snug">
                              <span className="font-bold text-slate-900">{act.userName}</span>{' '}
                              <span>{act.description}</span>
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              {act.targetRef && (
                                <span className="text-[11px] font-semibold text-blue-600">{act.targetRef}</span>
                              )}
                              {act.userRole && (
                                <span className="text-[10px] text-slate-400">{act.userRole}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right tabular-nums" title={exact.full}>
                            <div
                              className={`text-[11px] font-semibold whitespace-nowrap ${
                                isVeryRecent ? 'text-emerald-600' : 'text-slate-700'
                              }`}
                            >
                              {relativeText}
                            </div>
                            <div className="text-[10px] text-slate-400 whitespace-nowrap">
                              {exact.time} · {exact.date}
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${meta.badge}`}
                          >
                            <BadgeIcon className="w-3 h-3" />
                            <span>{meta.label}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right 4 Columns: Activity Trends, Recent Contributors, Activity by Type, Latest Milestone Activity */}
      <div className="lg:col-span-4 space-y-3">
        {/* Activity Trends */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Activity Trends</h3>
            <select
              value={trendRange}
              onChange={(e) => setTrendRange(e.target.value)}
              className="px-2 py-0.5 border border-slate-200 rounded-md text-[11px] font-medium text-slate-700 bg-white"
            >
              <option value="Last 7 Days">Last 7 Days</option>
              <option value="Last 4 Weeks">Last 4 Weeks</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-600" /> Task Updates
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-violet-500" /> Comments
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Files
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" /> Status
            </span>
          </div>

          <div className="h-24 flex items-end justify-between gap-2 pt-1 border-b border-slate-100 pb-1.5">
            {trendBars.buckets.map((b) => {
              const sum = b.tasks + b.comments + b.files + b.status;
              const hPct = sum === 0 ? 12 : Math.max(20, Math.round((sum / trendBars.maxVal) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-4 rounded-t overflow-hidden flex flex-col-reverse bg-slate-100"
                    style={{ height: `${hPct}%` }}
                  >
                    {b.tasks > 0 && <div className="bg-blue-600 flex-1" />}
                    {b.comments > 0 && <div className="bg-violet-500 flex-1" />}
                    {b.files > 0 && <div className="bg-emerald-500 flex-1" />}
                    {b.status > 0 && <div className="bg-amber-500 flex-1" />}
                  </div>
                  <span className="text-[10px] text-slate-500 tabular-nums">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Contributors */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
          <h3 className="text-xs font-bold text-slate-900">Recent Contributors</h3>
          {topContributors.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">No contributor activity yet.</p>
          ) : (
            <div className="space-y-2">
              {topContributors.map((c) => (
                <div key={c.name} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-6 flex items-center gap-2 min-w-0">
                    <UserAvatar name={c.name} size="xs" />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate leading-tight">{c.name}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">{c.count} activities</div>
                    </div>
                  </div>
                  <div className="col-span-4 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${c.pct}%` }} />
                  </div>
                  <span className="col-span-2 text-right font-bold text-slate-700 tabular-nums">{c.pct}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity by Type */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-900">Activity by Type</h3>
          <div className="flex items-center justify-between gap-3">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="w-24 h-24 -rotate-90">
                <circle cx="55" cy="55" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="14" />
                {typeSlices.map((slice) => {
                  const fraction = slice.count / Math.max(1, projectActivities.length);
                  const gap = typeSlices.length > 1 ? 2 : 0;
                  const segLength = Math.max(0, fraction * circumference - gap);
                  const offset = -cumulative * circumference;
                  cumulative += fraction;
                  return (
                    <circle
                      key={slice.type}
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth="14"
                      strokeDasharray={`${segLength} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-sm font-bold text-slate-900 tabular-nums leading-none">
                  {projectActivities.length}
                </span>
                <span className="text-[9px] text-slate-500 mt-0.5">Activities</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1 text-[11px]">
              {typeSlices.map((slice) => (
                <div key={slice.type} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                    <span className="text-slate-600 truncate">{slice.type}</span>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">{slice.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Latest Milestone Activity */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Latest Milestone Activity</h3>
            {onJumpToMilestones && (
              <button
                type="button"
                onClick={onJumpToMilestones}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All
              </button>
            )}
          </div>
          <div className="space-y-2 text-xs">
            {project.milestones.slice(0, 3).map((m) => (
              <div key={m.id} className="flex items-start gap-2">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    m.status === 'Completed'
                      ? 'bg-emerald-500 text-white'
                      : m.status === 'In Progress'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Flag className="w-2.5 h-2.5" />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 leading-tight">
                    {m.milestoneNumber ? `${m.milestoneNumber} - ` : ''}
                    {m.name} ({m.status})
                  </div>
                  <div className="text-[10px] text-slate-400 tabular-nums">
                    Due {m.dueDate} · {m.progress}% complete
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
