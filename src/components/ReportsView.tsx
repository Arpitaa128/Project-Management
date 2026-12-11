import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ProjectActivity } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  Calendar,
  Download,
  FolderKanban,
  CheckCircle2,
  Clock,
  Users,
  Target,
  ChevronRight,
  ChevronDown,
  Search,
  Filter,
  Printer,
  FileSpreadsheet,
  ArrowUpRight,
  SlidersHorizontal,
  X
} from 'lucide-react';

type ReportTab =
  | 'Overview'
  | 'Project Health'
  | 'Task Analysis'
  | 'Time Tracking'
  | 'Resource Utilization'
  | 'Milestones'
  | 'Jira Issues'
  | 'Team Performance'
  | 'Custom Reports';

type DateRangePreset = 'all' | '30d' | '90d' | 'year';

interface ReportsViewProps {
  onNavigate?: (view: string) => void;
  onSelectProject?: (projectId: string, initialTab?: string) => void;
}

const REPORT_TABS: ReportTab[] = [
  'Overview',
  'Project Health',
  'Task Analysis',
  'Time Tracking',
  'Resource Utilization',
  'Milestones',
  'Jira Issues',
  'Team Performance',
  'Custom Reports'
];

const PROJECT_COLORS = [
  '#2563eb',
  '#6366f1',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#64748b',
  '#06b6d4',
  '#ec4899'
];

function parseDateSafe(value?: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
}

function formatDisplayDate(value?: string): string {
  if (!value) return '—';
  const d = parseDateSafe(value);
  if (!d) return value;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getDateWindowLabel(preset: DateRangePreset, projects: { startDate?: string; endDate?: string }[]): string {
  if (preset === '30d') return 'Last 30 Days';
  if (preset === '90d') return 'Last 90 Days';
  if (preset === 'year') return `Year ${new Date().getFullYear()}`;
  const starts = projects.map(p => parseDateSafe(p.startDate)).filter((d): d is Date => Boolean(d));
  const ends = projects.map(p => parseDateSafe(p.endDate)).filter((d): d is Date => Boolean(d));
  if (starts.length > 0 && ends.length > 0) {
    const minD = new Date(Math.min(...starts.map(d => d.getTime())));
    const maxD = new Date(Math.max(...ends.map(d => d.getTime())));
    return `${minD.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} - ${maxD.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  }
  return 'All Time';
}

function getActivityDotColor(actionType: string): string {
  switch (actionType) {
    case 'Task Update':
    case 'Progress Update':
      return 'bg-blue-600';
    case 'Comment':
      return 'bg-purple-500';
    case 'Document':
      return 'bg-emerald-500';
    case 'Task Created':
    case 'Milestone':
      return 'bg-amber-500';
    case 'Time Log':
      return 'bg-sky-500';
    case 'Status Change':
      return 'bg-indigo-500';
    default:
      return 'bg-slate-400';
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Completed':
    case 'Approved':
    case 'Resolved':
    case 'On Track':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200/60';
    case 'In Progress':
    case 'Active':
    case 'Submitted':
      return 'bg-blue-50 text-blue-700 border border-blue-200/60';
    case 'In Review':
      return 'bg-purple-50 text-purple-700 border border-purple-200/60';
    case 'Planned':
    case 'Not Started':
    case 'Saved':
    case 'Draft':
      return 'bg-violet-50 text-violet-700 border border-violet-200/60';
    case 'Overdue':
    case 'Blocked':
    case 'Rejected':
    case 'At Risk':
      return 'bg-rose-50 text-rose-700 border border-rose-200/60';
    case 'On Hold':
      return 'bg-amber-50 text-amber-700 border border-amber-200/60';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
}

function getPriorityBadgeClass(priority: string): string {
  switch (priority) {
    case 'High':
      return 'bg-rose-50 text-rose-700';
    case 'Medium':
      return 'bg-amber-50 text-amber-700';
    case 'Low':
      return 'bg-emerald-50 text-emerald-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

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

function formatRelativeDuration(eventMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - eventMs) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const ev = new Date(eventMs);
  const now = new Date(nowMs);
  const evMidnight = new Date(ev.getFullYear(), ev.getMonth(), ev.getDate()).getTime();
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayDiff = Math.round((nowMidnight - evMidnight) / 86_400_000);
  if (dayDiff === 1) return 'Yesterday';
  if (dayDiff < 7) return `${dayDiff}d ago`;
  return ev.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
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

export const ReportsView: React.FC<ReportsViewProps> = ({ onNavigate, onSelectProject }) => {
  const {
    currentUser,
    projects,
    users,
    timesheets,
    activities,
    isBackendMode,
    refreshWorkspaceData
  } = useApp();

  const [activeTab, setActiveTab] = useState<ReportTab>('Overview');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [trendGranularity, setTrendGranularity] = useState<'Weekly' | 'Monthly'>('Monthly');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [showAllMilestones, setShowAllMilestones] = useState(false);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [showAllIssuesModal, setShowAllIssuesModal] = useState(false);
  const [selectedIssueStatus, setSelectedIssueStatus] = useState<string | null>(null);
  const [hoveredChartProject, setHoveredChartProject] = useState<string | null>(null);
  const [hoveredDistProject, setHoveredDistProject] = useState<string | null>(null);
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Filters for sub-tabs
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Custom report builder state
  const [customDataset, setCustomDataset] = useState<'tasks' | 'projects' | 'timesheets' | 'milestones' | 'team'>('tasks');
  const [customProject, setCustomProject] = useState<string>('ALL');
  const [customStatus, setCustomStatus] = useState<string>('ALL');

  // 1-second real-time clock for live activity timestamps & sync indicator
  useEffect(() => {
    const ticker = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(ticker);
  }, []);

  // Periodic live workspace refresh in backend mode
  useEffect(() => {
    if (!isBackendMode) return;
    refreshWorkspaceData();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshWorkspaceData();
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [isBackendMode, refreshWorkspaceData]);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!showExportMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showExportMenu]);

  // Scope datasets by current user role so portfolio/project metrics stay consistent across the app
  const role = currentUser?.role || 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const scopedProjects = useMemo(() => {
    return projects.filter(p => {
      if (role === 'ADMIN') return true;
      if (role === 'PROJECT_MANAGER') {
        return (
          p.projectManagerId === currentUser?.id ||
          (p.teamMembers || []).some(m => m.employeeId === currentUser?.id)
        );
      }
      return (p.teamMembers || []).some(m => m.employeeId === currentUser?.id);
    });
  }, [projects, role, currentUser?.id]);

  const scopedProjectIds = useMemo(() => new Set(scopedProjects.map(p => p.id)), [scopedProjects]);

  const isTimestampWithinPreset = (ms: number): boolean => {
    if (datePreset === 'all') return true;
    const refNow = new Date(nowMs);
    if (datePreset === 'year') {
      return new Date(ms).getFullYear() === refNow.getFullYear();
    }
    const maxDays = datePreset === '30d' ? 30 : 90;
    const diffDays = (nowMs - ms) / (1000 * 60 * 60 * 24);
    return diffDays >= -1 && diffDays <= maxDays;
  };

  const isDateWithinPreset = (dateStr?: string): boolean => {
    if (datePreset === 'all') return true;
    const d = parseDateSafe(dateStr);
    if (!d) return false;
    return isTimestampWithinPreset(d.getTime());
  };

  // Flattened & enriched datasets
  const allTasks = useMemo(() => {
    return scopedProjects.flatMap(project =>
      (project.tasks || [])
        .filter(task => !isEmployee || task.assignedToId === currentUser?.id)
        .map(task => ({
          ...task,
          projectName: project.name,
          clientName: project.client
        }))
    );
  }, [scopedProjects, isEmployee, currentUser?.id]);

  const filteredTasks = useMemo(() => {
    return allTasks.filter(t => isDateWithinPreset(t.dueDate || t.startDate));
  }, [allTasks, datePreset, nowMs]);

  const scopedTimesheets = useMemo(() => {
    return timesheets.filter(ts => role === 'ADMIN' || scopedProjectIds.has(ts.projectId));
  }, [timesheets, role, scopedProjectIds]);

  const filteredTimesheets = useMemo(() => {
    return scopedTimesheets.filter(ts => isDateWithinPreset(ts.date));
  }, [scopedTimesheets, datePreset, nowMs]);

  const allMilestones = useMemo(() => {
    return scopedProjects.flatMap(project =>
      (project.milestones || []).map(m => ({
        ...m,
        projectName: project.name,
        clientName: project.client
      }))
    );
  }, [scopedProjects]);

  const filteredMilestones = useMemo(() => {
    return allMilestones.filter(m => isDateWithinPreset(m.dueDate || m.startDate));
  }, [allMilestones, datePreset, nowMs]);

  const resolvedActivities = useMemo(() => {
    return activities
      .filter(a => role === 'ADMIN' || scopedProjectIds.has(a.projectId))
      .map(act => {
        const timeMs = resolveActivityTimestampMs(act, nowMs);
        const proj = scopedProjects.find(p => p.id === act.projectId);
        return {
          ...act,
          projectName: proj?.name || 'Project',
          timeMs
        };
      })
      .sort((a, b) => b.timeMs - a.timeMs);
  }, [activities, role, scopedProjectIds, scopedProjects, nowMs]);

  const filteredActivities = useMemo(() => {
    return resolvedActivities.filter(a => isTimestampWithinPreset(a.timeMs));
  }, [resolvedActivities, datePreset, nowMs]);

  const filteredProjects = useMemo(() => {
    if (datePreset === 'all') return scopedProjects;
    const activeIds = new Set<string>();
    filteredTasks.forEach(t => activeIds.add(t.projectId));
    filteredTimesheets.forEach(ts => activeIds.add(ts.projectId));
    filteredMilestones.forEach(m => activeIds.add(m.projectId));
    filteredActivities.forEach(a => activeIds.add(a.projectId));
    return scopedProjects.filter(
      p =>
        activeIds.has(p.id) ||
        isDateWithinPreset(p.startDate) ||
        isDateWithinPreset(p.endDate)
    );
  }, [scopedProjects, datePreset, filteredTasks, filteredTimesheets, filteredMilestones, filteredActivities, nowMs]);

  // Overview KPI Metrics (computed live from current workspace state)
  const totalProjects = filteredProjects.length;
  const activeProjectsCount = filteredProjects.filter(p => p.status === 'Active').length;
  const totalTasksCount = filteredTasks.length;
  const completedTasksCount = filteredTasks.filter(t => t.status === 'Completed').length;
  const inProgressTasksCount = filteredTasks.filter(t => t.status === 'In Progress').length;
  const inReviewTasksCount = filteredTasks.filter(t => t.status === 'In Review').length;
  const notStartedTasksCount = filteredTasks.filter(t => t.status === 'Planned').length;
  const overdueTasksCount = filteredTasks.filter(t => t.status === 'Overdue').length;

  const totalHoursLogged = useMemo(
    () => Math.round(filteredTimesheets.reduce((sum, ts) => sum + (Number(ts.hours) || 0), 0) * 10) / 10,
    [filteredTimesheets]
  );

  const uniqueMemberIds = useMemo(() => {
    const ids = new Set<string>();
    filteredProjects.forEach(p => (p.teamMembers || []).forEach(m => ids.add(m.employeeId)));
    return ids.size;
  }, [filteredProjects]);

  const overallProgress = useMemo(() => {
    if (filteredProjects.length === 0) return 0;
    return Math.round(filteredProjects.reduce((sum, p) => sum + (p.progress || 0), 0) / filteredProjects.length);
  }, [filteredProjects]);

  const taskCompletionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  // Task Status Overview stacked chart data (top 6 projects)
  const stackedProjectStats = useMemo(() => {
    return filteredProjects.slice(0, 6).map(p => {
      const tasks = (p.tasks || []).filter(
        t => (!isEmployee || t.assignedToId === currentUser?.id) && isDateWithinPreset(t.dueDate || t.startDate)
      );
      const completed = tasks.filter(t => t.status === 'Completed').length;
      const inProgress = tasks.filter(t => t.status === 'In Progress' || t.status === 'In Review').length;
      const notStarted = tasks.filter(t => t.status === 'Planned').length;
      const overdue = tasks.filter(t => t.status === 'Overdue').length;
      return {
        id: p.id,
        name: p.name,
        shortName: p.name.length > 14 ? `${p.name.slice(0, 13)}…` : p.name,
        completed,
        inProgress,
        notStarted,
        overdue,
        total: completed + inProgress + notStarted + overdue
      };
    });
  }, [filteredProjects, datePreset, nowMs, isEmployee, currentUser?.id]);

  const maxStackedValue = useMemo(() => {
    const max = Math.max(...stackedProjectStats.map(s => s.total), 5);
    return Math.ceil(max / 5) * 5;
  }, [stackedProjectStats]);

  // Task Distribution Donut data
  const taskDistribution = useMemo(() => {
    const counts = filteredProjects.map((p, idx) => {
      const count = (p.tasks || []).filter(
        t => (!isEmployee || t.assignedToId === currentUser?.id) && isDateWithinPreset(t.dueDate || t.startDate)
      ).length;
      return {
        id: p.id,
        name: p.name,
        count,
        color: PROJECT_COLORS[idx % PROJECT_COLORS.length]
      };
    }).filter(item => item.count > 0);

    const total = counts.reduce((acc, item) => acc + item.count, 0) || 1;
    let cumulative = 0;
    return counts.map(item => {
      const pct = Math.round((item.count / total) * 100);
      const ratio = item.count / total;
      const start = cumulative;
      cumulative += ratio;
      return { ...item, pct, ratio, start };
    });
  }, [filteredProjects, datePreset, nowMs, isEmployee, currentUser?.id]);

  // Hours Logged Trend chart series (100% real calendar buckets derived strictly from filteredTimesheets)
  const hoursTrendSeries = useMemo(() => {
    if (trendGranularity === 'Monthly') {
      const monthMap = new Map<string, { year: number; month: number; label: string; hours: number; logs: number }>();
      filteredTimesheets.forEach(ts => {
        const d = parseDateSafe(ts.date);
        if (!d) return;
        const year = d.getFullYear();
        const month = d.getMonth();
        const key = `${year}-${String(month + 1).padStart(2, '0')}`;
        const existing = monthMap.get(key);
        const hrs = Number(ts.hours) || 0;
        if (existing) {
          existing.hours = Math.round((existing.hours + hrs) * 10) / 10;
          existing.logs += 1;
        } else {
          monthMap.set(key, {
            year,
            month,
            label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
            hours: Math.round(hrs * 10) / 10,
            logs: 1
          });
        }
      });

      const entries = Array.from(monthMap.values()).sort(
        (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month)
      );
      const nowDate = new Date(nowMs);
      const nowYm = nowDate.getFullYear() * 12 + nowDate.getMonth();
      const latestYm = entries.length > 0 ? entries[entries.length - 1].year * 12 + entries[entries.length - 1].month : nowYm;
      // Anchor 6-month continuous window on current month if recent data exists, else on latest real data month
      const endYm = entries.length > 0 && nowYm - latestYm > 5 ? latestYm : nowYm;
      const startYm =
        entries.length > 0
          ? Math.max(endYm - 5, Math.min(entries[0].year * 12 + entries[0].month, endYm - 5))
          : endYm - 5;

      const series: { label: string; sortKey: number; hours: number; logs: number }[] = [];
      for (let ym = startYm; ym <= endYm; ym++) {
        const y = Math.floor(ym / 12);
        const m = ym % 12;
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        const bucket = monthMap.get(key);
        const bucketDate = new Date(y, m, 1);
        series.push({
          label: bucketDate.toLocaleDateString('en-US', { month: 'short' }),
          sortKey: ym,
          hours: bucket ? bucket.hours : 0,
          logs: bucket ? bucket.logs : 0
        });
      }
      return series;
    }

    // Weekly grouping (real Monday-start calendar weeks)
    const getMonday = (dateObj: Date) => {
      const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1);
      d.setDate(diff);
      return d;
    };

    const weekMap = new Map<number, { label: string; hours: number; logs: number }>();
    filteredTimesheets.forEach(ts => {
      const d = parseDateSafe(ts.date);
      if (!d) return;
      const monday = getMonday(d);
      const key = monday.getTime();
      const label = monday.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const hrs = Number(ts.hours) || 0;
      const existing = weekMap.get(key);
      if (existing) {
        existing.hours = Math.round((existing.hours + hrs) * 10) / 10;
        existing.logs += 1;
      } else {
        weekMap.set(key, { label, hours: Math.round(hrs * 10) / 10, logs: 1 });
      }
    });

    const weekKeys = Array.from(weekMap.keys()).sort((a, b) => a - b);
    const currentMonday = getMonday(new Date(nowMs)).getTime();
    const weekMs = 7 * 86_400_000;
    const latestKey = weekKeys.length > 0 ? weekKeys[weekKeys.length - 1] : currentMonday;
    const endMonday =
      weekKeys.length > 0 && currentMonday - latestKey > 5 * weekMs ? latestKey : currentMonday;

    const series: { label: string; sortKey: number; hours: number; logs: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const mondayMs = endMonday - i * weekMs;
      const mondayDate = new Date(mondayMs);
      const bucket = weekMap.get(mondayMs);
      series.push({
        label: mondayDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        sortKey: mondayMs,
        hours: bucket ? bucket.hours : 0,
        logs: bucket ? bucket.logs : 0
      });
    }
    return series;
  }, [filteredTimesheets, trendGranularity, nowMs]);

  // Top Team Members by Hours
  const teamMemberHours = useMemo(() => {
    const hoursByUser = new Map<string, number>();
    filteredTimesheets.forEach(ts => {
      hoursByUser.set(ts.userId, (hoursByUser.get(ts.userId) || 0) + (Number(ts.hours) || 0));
    });
    // Incorporate task-level loggedHours when an assignee has no timesheet log in this view
    filteredTasks.forEach(t => {
      if (!hoursByUser.has(t.assignedToId) && t.loggedHours > 0) {
        hoursByUser.set(t.assignedToId, t.loggedHours);
      }
    });

    const scopedMemberIds = new Set<string>();
    scopedProjects.forEach(p => {
      if (p.projectManagerId) scopedMemberIds.add(p.projectManagerId);
      (p.teamMembers || []).forEach(m => scopedMemberIds.add(m.employeeId));
    });

    const relevantUsers =
      role === 'ADMIN'
        ? users
        : users.filter(u => scopedMemberIds.has(u.id));

    const list = relevantUsers.map(u => {
      const hrs = hoursByUser.get(u.id) || 0;
      const assignedTasks = filteredTasks.filter(t => t.assignedToId === u.id);
      const doneTasks = assignedTasks.filter(t => t.status === 'Completed').length;
      const overdue = assignedTasks.filter(t => t.status === 'Overdue').length;
      const projectCount = filteredProjects.filter(p =>
        (p.teamMembers || []).some(m => m.employeeId === u.id)
      ).length;
      const allocation = filteredProjects.reduce((sum, p) => {
        const member = (p.teamMembers || []).find(m => m.employeeId === u.id);
        return sum + (member ? member.allocationPercentage : 0);
      }, 0);
      return {
        user: u,
        hours: Math.round(hrs * 10) / 10,
        assignedCount: assignedTasks.length,
        completedCount: doneTasks,
        overdueCount: overdue,
        completionRate: assignedTasks.length > 0 ? Math.round((doneTasks / assignedTasks.length) * 100) : 0,
        projectCount,
        allocation
      };
    });

    return list.sort((a, b) => b.hours - a.hours || b.assignedCount - a.assignedCount);
  }, [users, role, scopedProjects, filteredTimesheets, filteredTasks, filteredProjects]);

  const maxMemberHours = useMemo(() => {
    return Math.max(...teamMemberHours.map(m => m.hours), 1);
  }, [teamMemberHours]);

  // Inline Jira Issues drilldown inside Overview when user clicks Issue Summary tiles or View All
  const overviewIssueList = useMemo(() => {
    if (!selectedIssueStatus) return [];
    return filteredTasks.filter(t => selectedIssueStatus === 'ALL' || t.status === selectedIssueStatus);
  }, [filteredTasks, selectedIssueStatus]);

  // Export CSV helper
  const exportCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const escapeCell = (val: string | number) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const csvContent = [
      headers.map(escapeCell).join(','),
      ...rows.map(row => row.map(escapeCell).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportOverviewSummary = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    exportCsv(
      `reports-overview-${dateStamp}.csv`,
      ['Project', 'Client', 'Manager', 'Status', 'Start Date', 'End Date', 'Progress %', 'Total Tasks', 'Completed', 'In Progress', 'Overdue', 'Logged Hours'],
      filteredProjects.map(p => {
        const pTasks = (p.tasks || []).filter(
          t => (!isEmployee || t.assignedToId === currentUser?.id) && isDateWithinPreset(t.dueDate || t.startDate)
        );
        const pHours = filteredTimesheets
          .filter(ts => ts.projectId === p.id)
          .reduce((s, ts) => s + (Number(ts.hours) || 0), 0);
        return [
          p.name,
          p.client,
          p.projectManagerName,
          p.status,
          p.startDate,
          p.endDate,
          p.progress,
          pTasks.length,
          pTasks.filter(t => t.status === 'Completed').length,
          pTasks.filter(t => t.status === 'In Progress' || t.status === 'In Review').length,
          pTasks.filter(t => t.status === 'Overdue').length,
          Math.round(pHours * 10) / 10
        ];
      })
    );
    setShowExportMenu(false);
  };

  const handleExportCurrentTab = (dataset?: 'overview' | 'tasks' | 'timesheets') => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (dataset === 'overview') {
      handleExportOverviewSummary();
      return;
    }
    if (dataset === 'timesheets' || activeTab === 'Time Tracking') {
      exportCsv(
        `time-tracking-${dateStamp}.csv`,
        ['Date', 'Employee', 'Project', 'Client', 'Task', 'Description', 'Hours', 'Status'],
        filteredTimesheets.map(ts => {
          const emp = users.find(u => u.id === ts.userId)?.name || ts.userId;
          return [ts.date, emp, ts.projectName, ts.clientName, ts.taskName, ts.workDescription, ts.hours, ts.status];
        })
      );
    } else if (activeTab === 'Project Health') {
      exportCsv(
        `project-health-${dateStamp}.csv`,
        ['Project', 'Client', 'Manager', 'Status', 'Start Date', 'End Date', 'Progress %', 'Tasks'],
        filteredProjects.map(p => [p.name, p.client, p.projectManagerName, p.status, p.startDate, p.endDate, p.progress, p.tasks.length])
      );
    } else if (activeTab === 'Milestones') {
      exportCsv(
        `milestones-report-${dateStamp}.csv`,
        ['Milestone', 'Project', 'Owner', 'Start Date', 'Due Date', 'Progress %', 'Status'],
        filteredMilestones.map(m => [m.name, m.projectName, m.ownerName || 'Unassigned', m.startDate || '', m.dueDate, m.progress, m.status])
      );
    } else if (activeTab === 'Resource Utilization' || activeTab === 'Team Performance') {
      exportCsv(
        `team-report-${dateStamp}.csv`,
        ['Employee', 'Role', 'Department', 'Projects', 'Allocation %', 'Tasks Assigned', 'Completed', 'Completion %', 'Hours Logged'],
        teamMemberHours.map(m => [
          m.user.name,
          m.user.title,
          m.user.department,
          m.projectCount,
          m.allocation,
          m.assignedCount,
          m.completedCount,
          m.completionRate,
          m.hours
        ])
      );
    } else {
      exportCsv(
        `tasks-analytics-${dateStamp}.csv`,
        ['ID', 'Task Name', 'Project', 'Type', 'Priority', 'Assignee', 'Due Date', 'Status', 'Progress %', 'Logged Hours'],
        filteredTasks.map(t => [
          t.id,
          t.name,
          t.projectName,
          t.type,
          t.priority,
          t.assignedToName,
          t.dueDate,
          t.status,
          t.progress,
          t.loggedHours
        ])
      );
    }
    setShowExportMenu(false);
  };

  // Filtered sub-tab lists
  const subTabTasks = useMemo(() => {
    return filteredTasks.filter(t => {
      if (projectFilter !== 'ALL' && t.projectId !== projectFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          t.assignedToName.toLowerCase().includes(q) ||
          t.projectName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filteredTasks, projectFilter, statusFilter, searchQuery]);

  const subTabMilestones = useMemo(() => {
    return allMilestones.filter(m => {
      if (projectFilter !== 'ALL' && m.projectId !== projectFilter) return false;
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.projectName.toLowerCase().includes(q) ||
          (m.ownerName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allMilestones, projectFilter, statusFilter, searchQuery]);

  const subTabTimesheets = useMemo(() => {
    return filteredTimesheets.filter(ts => {
      if (projectFilter !== 'ALL' && ts.projectId !== projectFilter) return false;
      if (statusFilter !== 'ALL' && ts.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const empName = users.find(u => u.id === ts.userId)?.name || '';
        return (
          ts.taskName.toLowerCase().includes(q) ||
          ts.workDescription.toLowerCase().includes(q) ||
          ts.projectName.toLowerCase().includes(q) ||
          empName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filteredTimesheets, projectFilter, statusFilter, searchQuery, users]);

  // SVG Hours Trend path helper
  const chartWidth = 340;
  const chartHeight = 148;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const maxTrendHours = Math.max(...hoursTrendSeries.map(d => d.hours), 10);
  const yCeiling = Math.ceil(maxTrendHours / 10) * 10 || 10;

  const trendPoints = hoursTrendSeries.map((pt, i) => {
    const x =
      hoursTrendSeries.length === 1
        ? padLeft + plotW / 2
        : padLeft + (i / (hoursTrendSeries.length - 1)) * plotW;
    const y = padTop + plotH - (pt.hours / yCeiling) * plotH;
    return { ...pt, x, y };
  });

  const buildSmoothPath = (pts: typeof trendPoints) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(trendPoints);
  const areaPath =
    trendPoints.length > 0
      ? `${linePath} L ${trendPoints[trendPoints.length - 1].x} ${padTop + plotH} L ${trendPoints[0].x} ${padTop + plotH} Z`
      : '';

  const handleTabChange = (tab: ReportTab) => {
    if (tab !== 'Overview' && tab !== 'Custom Reports') return;
    setActiveTab(tab);
  };

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Breadcrumb + Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-0.5">
            <button
              type="button"
              onClick={() => onNavigate?.('my_projects')}
              className="font-medium hover:text-blue-600 transition cursor-pointer"
            >
              Projects
            </button>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <button
              type="button"
              onClick={() => onNavigate?.('my_projects')}
              className="font-medium hover:text-blue-600 transition cursor-pointer"
            >
              My Projects
            </button>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <span className="text-slate-900 font-semibold">Reports</span>
          </nav>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">Reports</h1>
            <p className="text-xs text-slate-500">
              Real-time analytics across your projects, tasks, hours, and team performance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Date Range Picker */}
          <div className="relative flex items-center bg-white border border-slate-200 rounded-lg px-2.5 h-8 text-xs font-medium text-slate-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
            <select
              aria-label="Date range"
              value={datePreset}
              onChange={e => setDatePreset(e.target.value as DateRangePreset)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none pr-1 cursor-pointer"
            >
              <option value="all">{getDateWindowLabel('all', scopedProjects)}</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="year">This Year ({new Date().getFullYear()})</option>
            </select>
          </div>

          {/* Export Dropdown */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setShowExportMenu(prev => !prev)}
              className="inline-flex items-center gap-1.5 px-3 h-8 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Export</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs">
                <button
                  type="button"
                  onClick={() => handleExportCurrentTab('overview')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Overview Summary (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCurrentTab('tasks')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tasks & Issues (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCurrentTab('timesheets')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Hours & Timesheets (CSV)</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    window.print();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  <span>Print / Save as PDF</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 9 Horizontal Sub-Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-5 overflow-x-auto no-scrollbar">
        {REPORT_TABS.map((tab, idx) => {
          const isActive = activeTab === tab;
          const isLockedTab = idx >= 1 && idx <= 7;
          return (
            <button
              key={tab}
              type="button"
              aria-disabled={isLockedTab ? 'true' : undefined}
              onClick={isLockedTab ? undefined : () => handleTabChange(tab)}
              className={`pb-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                isLockedTab
                  ? 'border-transparent text-slate-500 cursor-default'
                  : isActive
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* ========================= OVERVIEW TAB (20.1.7) ========================= */}
      {activeTab === 'Overview' && (
        <div className="space-y-3">
          {/* Row 1: 5 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                <FolderKanban className="w-4 h-4 text-blue-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-slate-900 tabular-nums leading-tight">{totalProjects}</div>
                <div className="text-[11px] text-slate-500 font-medium">Total Projects · <span className="text-emerald-600">↑ {activeProjectsCount} active</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-slate-900 tabular-nums leading-tight">{totalTasksCount}</div>
                <div className="text-[11px] text-slate-500 font-medium">Total Tasks · <span className="text-emerald-600">↑ {completedTasksCount} done</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                  {totalHoursLogged.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </div>
                <div className="text-[11px] text-slate-500 font-medium">Hours Logged · <span className="text-emerald-600">{filteredTimesheets.length} logs</span></div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-sky-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-slate-900 tabular-nums leading-tight">{uniqueMemberIds}</div>
                <div className="text-[11px] text-slate-500 font-medium">Members · {filteredProjects.length} projects</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4 text-rose-600" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-slate-900 tabular-nums leading-tight">{overallProgress}%</div>
                <div className="text-[11px] text-slate-500 font-medium">Overall Progress · <span className="text-emerald-600">Avg</span></div>
              </div>
            </div>
          </div>

          {/* Row 2: 3 Analytics Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* 1. Task Status Overview (Stacked Bars) */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-900">Task Status Overview</h3>
              </div>

              <div className="relative pt-1 pb-0.5">
                {/* Gridlines */}
                <div className="flex items-end gap-3 h-36 pl-6 relative">
                  <div className="absolute inset-0 left-6 flex flex-col justify-between pointer-events-none">
                    {[1, 0.75, 0.5, 0.25, 0].map(ratio => (
                      <div key={ratio} className="relative border-b border-slate-100 w-full">
                        <span className="absolute -left-6 -top-2 text-[10px] text-slate-400 tabular-nums">
                          {Math.round(maxStackedValue * ratio)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {stackedProjectStats.map(stat => {
                    const hPct = (val: number) => `${(val / maxStackedValue) * 100}%`;
                    const isHovered = hoveredChartProject === stat.id;
                    return (
                      <div
                        key={stat.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectProject?.(stat.id, 'Tasks')}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectProject?.(stat.id, 'Tasks');
                          }
                        }}
                        onMouseEnter={() => setHoveredChartProject(stat.id)}
                        onMouseLeave={() => setHoveredChartProject(null)}
                        className="flex-1 flex flex-col items-center h-full justify-end z-10 cursor-pointer group relative"
                      >
                        {isHovered && (
                          <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2.5 py-1 rounded-md shadow-md whitespace-nowrap z-20 pointer-events-none">
                            <div className="font-bold">{stat.name} · {stat.total} tasks</div>
                            <div className="text-[9px] text-slate-300 tabular-nums">
                              Done {stat.completed} · Prog {stat.inProgress} · Todo {stat.notStarted} · Late {stat.overdue}
                            </div>
                          </div>
                        )}
                        <div className="w-7 sm:w-8 h-full flex flex-col justify-end rounded-t-sm overflow-hidden">
                          {stat.overdue > 0 && (
                            <div
                              style={{ height: hPct(stat.overdue) }}
                              className="w-full bg-rose-500 transition-all group-hover:opacity-90"
                            />
                          )}
                          {stat.notStarted > 0 && (
                            <div
                              style={{ height: hPct(stat.notStarted) }}
                              className="w-full bg-violet-500 transition-all group-hover:opacity-90"
                            />
                          )}
                          {stat.inProgress > 0 && (
                            <div
                              style={{ height: hPct(stat.inProgress) }}
                              className="w-full bg-blue-600 transition-all group-hover:opacity-90"
                            />
                          )}
                          {stat.completed > 0 && (
                            <div
                              style={{ height: hPct(stat.completed) }}
                              className="w-full bg-emerald-500 transition-all group-hover:opacity-90"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {stackedProjectStats.length === 0 && (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 z-10">
                      No task data in selected range
                    </div>
                  )}
                </div>

                {/* X-Axis Labels */}
                <div className="flex gap-3 pl-6 mt-2">
                  {stackedProjectStats.map(stat => (
                    <div
                      key={stat.id}
                      title={stat.name}
                      className="flex-1 text-center text-[10px] text-slate-500 font-medium leading-tight truncate"
                    >
                      {stat.shortName}
                    </div>
                  ))}
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 mt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600" /> In Progress
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-violet-500" /> Not Started
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> Overdue
                </span>
              </div>
            </div>

            {/* 2. Task Distribution by Project (Donut + Legend) */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-900">Task Distribution by Project</h3>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 my-auto py-1">
                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="#f1f5f9"
                      strokeWidth="4.2"
                    />
                    {taskDistribution.map(seg => {
                      const circumference = 2 * Math.PI * 14;
                      const dash = seg.ratio * circumference;
                      const offset = -seg.start * circumference;
                      const isDimmed = hoveredDistProject && hoveredDistProject !== seg.id;
                      return (
                        <circle
                          key={seg.id}
                          cx="18"
                          cy="18"
                          r="14"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={hoveredDistProject === seg.id ? '5' : '4.2'}
                          strokeDasharray={`${Math.max(dash - 0.6, 0.5)} ${circumference}`}
                          strokeDashoffset={offset}
                          opacity={isDimmed ? 0.35 : 1}
                          onMouseEnter={() => setHoveredDistProject(seg.id)}
                          onMouseLeave={() => setHoveredDistProject(null)}
                          onClick={() => onSelectProject?.(seg.id, 'Tasks')}
                          className="cursor-pointer transition-all"
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute text-center pointer-events-none">
                    <div className="text-lg font-extrabold text-slate-900 tabular-nums leading-none">
                      {hoveredDistProject
                        ? taskDistribution.find(s => s.id === hoveredDistProject)?.count ?? totalTasksCount
                        : totalTasksCount}
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 mt-0.5">
                      {hoveredDistProject ? 'Project' : 'Tasks'}
                    </div>
                  </div>
                </div>

                <div className="flex-1 w-full space-y-1">
                  {taskDistribution.slice(0, 6).map(seg => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => onSelectProject?.(seg.id, 'Tasks')}
                      onMouseEnter={() => setHoveredDistProject(seg.id)}
                      onMouseLeave={() => setHoveredDistProject(null)}
                      className={`w-full flex items-center justify-between text-xs px-1.5 py-0.5 rounded text-left transition cursor-pointer ${
                        hoveredDistProject === seg.id ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-slate-700 font-medium truncate">{seg.name}</span>
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums ml-2">
                        {seg.count} <span className="text-slate-400 font-medium">({seg.pct}%)</span>
                      </span>
                    </button>
                  ))}
                  {taskDistribution.length === 0 && (
                    <p className="text-xs text-slate-400">No tasks recorded in selected range.</p>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Hours Logged Trend (SVG Line + Area) */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-900">Hours Logged Trend</h3>
                  <span className="text-[10px] font-semibold text-blue-600 tabular-nums">
                    {totalHoursLogged} hrs
                  </span>
                </div>
                <select
                  aria-label="Trend granularity"
                  value={trendGranularity}
                  onChange={e => setTrendGranularity(e.target.value as 'Weekly' | 'Monthly')}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-slate-700 focus:outline-none cursor-pointer hover:bg-slate-100"
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>

              <div className="relative mt-0.5">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-36 overflow-visible">
                  <defs>
                    <linearGradient id="hoursAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
                    const y = padTop + plotH - ratio * plotH;
                    const labelVal = Math.round(yCeiling * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={chartWidth - padRight}
                          y2={y}
                          stroke="#f1f5f9"
                          strokeWidth="1"
                        />
                        <text
                          x={padLeft - 6}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-slate-400 text-[9px] tabular-nums"
                        >
                          {labelVal}
                        </text>
                      </g>
                    );
                  })}

                  {areaPath && <path d={areaPath} fill="url(#hoursAreaGrad)" />}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                    />
                  )}

                  {trendPoints.map((pt, idx) => (
                    <g
                      key={`${pt.sortKey}-${pt.label}`}
                      onMouseEnter={() => setHoveredTrendIndex(idx)}
                      onMouseLeave={() => setHoveredTrendIndex(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredTrendIndex === idx ? 5 : 3.5}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                      <text
                        x={pt.x}
                        y={chartHeight - 5}
                        textAnchor="middle"
                        className="fill-slate-500 text-[9.5px] font-medium"
                      >
                        {pt.label}
                      </text>
                      {hoveredTrendIndex === idx && (
                        <g>
                          <rect
                            x={Math.min(Math.max(pt.x - 36, 4), chartWidth - 76)}
                            y={Math.max(pt.y - 28, 0)}
                            width="72"
                            height="20"
                            rx="4"
                            fill="#0f172a"
                          />
                          <text
                            x={Math.min(Math.max(pt.x, 40), chartWidth - 40)}
                            y={Math.max(pt.y - 15, 13)}
                            textAnchor="middle"
                            className="fill-white text-[9px] font-bold tabular-nums"
                          >
                            {pt.hours} hrs · {pt.logs} log{pt.logs === 1 ? '' : 's'}
                          </text>
                        </g>
                      )}
                    </g>
                  ))}
                </svg>
                {filteredTimesheets.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-[11px] font-medium text-slate-400 bg-white/90 px-2.5 py-1 rounded-md border border-slate-100">
                      No hours logged in selected range
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 3: 3 Operational Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Milestone Progress */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-900">Milestone Progress</h3>
                  <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                    {filteredMilestones.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllMilestones(true)}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px] font-semibold text-slate-500 border-b border-slate-100">
                      <th className="py-1.5 pr-3">Milestone</th>
                      <th className="py-1.5 px-2">Due Date</th>
                      <th className="py-1.5 px-2">Progress</th>
                      <th className="py-1.5 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMilestones.slice(0, 6).map(m => (
                      <tr
                        key={m.id}
                        onClick={() => onSelectProject?.(m.projectId, 'Milestones')}
                        className="hover:bg-slate-50/90 transition cursor-pointer"
                      >
                        <td className="py-1.5 pr-3 max-w-[165px]">
                          <div className="font-medium text-slate-800 truncate">
                            {m.milestoneNumber ? `${m.milestoneNumber} - ` : ''}
                            {m.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{m.projectName}</div>
                        </td>
                        <td className="py-1.5 px-2 text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(m.dueDate)}
                        </td>
                        <td className="py-1.5 px-2">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  m.progress >= 100
                                    ? 'bg-emerald-500'
                                    : m.progress > 0
                                    ? 'bg-blue-600'
                                    : 'bg-slate-300'
                                }`}
                                style={{ width: `${m.progress}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                              {m.progress}%
                            </span>
                          </div>
                        </td>
                        <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(
                              m.status
                            )}`}
                          >
                            {m.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filteredMilestones.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-5 text-center text-slate-400">
                          No milestones found in selected range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top 5 Team Members by Hours */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900">Top 5 Team Members by Hours</h3>
                  <button
                    type="button"
                    onClick={() => setShowAllMembers(true)}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-2.5">
                  {teamMemberHours.slice(0, 5).map(item => {
                    const pct = Math.max(Math.round((item.hours / maxMemberHours) * 100), item.hours > 0 ? 8 : 2);
                    return (
                      <div
                        key={item.user.id}
                        title={`${item.user.title} · ${item.completedCount}/${item.assignedCount} tasks done (${item.completionRate}%) · ${item.allocation}% allocated`}
                        className="flex items-center gap-2.5"
                      >
                        <UserAvatar name={item.user.name} size="sm" role={item.user.role} />
                        <div className="w-28 shrink-0 truncate">
                          <div className="text-xs font-semibold text-slate-800 truncate">{item.user.name}</div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            {item.completedCount}/{item.assignedCount} tasks · {item.allocation}%
                          </div>
                        </div>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="w-14 text-right text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                          {item.hours} hrs
                        </div>
                      </div>
                    );
                  })}
                  {teamMemberHours.length === 0 && (
                    <p className="text-xs text-slate-400 py-4 text-center">No team member metrics available.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Card: Issue Summary (Jira) + Task Completion Rate */}
            <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-900">Issue Summary (Jira)</h3>
                  <button
                    type="button"
                    onClick={() => setShowAllIssuesModal(true)}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    View All
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    {
                      label: 'To Do',
                      count: notStartedTasksCount,
                      filterVal: 'Planned',
                      style: 'bg-blue-50 text-blue-700 border-blue-100'
                    },
                    {
                      label: 'In Prog',
                      count: inProgressTasksCount,
                      filterVal: 'In Progress',
                      style: 'bg-amber-50 text-amber-700 border-amber-100'
                    },
                    {
                      label: 'Review',
                      count: inReviewTasksCount,
                      filterVal: 'In Review',
                      style: 'bg-purple-50 text-purple-700 border-purple-100'
                    },
                    {
                      label: 'Done',
                      count: completedTasksCount,
                      filterVal: 'Completed',
                      style: 'bg-emerald-50 text-emerald-700 border-emerald-100'
                    },
                    {
                      label: 'Overdue',
                      count: overdueTasksCount,
                      filterVal: 'Overdue',
                      style: 'bg-rose-50 text-rose-700 border-rose-100'
                    }
                  ].map(tile => {
                    const isSelected = selectedIssueStatus === tile.filterVal;
                    return (
                      <button
                        key={tile.label}
                        type="button"
                        onClick={() =>
                          setSelectedIssueStatus(prev =>
                            prev === tile.filterVal ? null : tile.filterVal
                          )
                        }
                        className={`rounded-lg border px-1 py-2 text-center transition cursor-pointer ${tile.style} ${
                          isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : 'hover:opacity-90'
                        }`}
                      >
                        <div className="text-base font-extrabold tabular-nums leading-tight">{tile.count}</div>
                        <div className="text-[9.5px] font-semibold leading-tight mt-0.5 truncate">{tile.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 mb-2">Task Completion Rate</h4>
                <div className="flex items-center gap-3">
                  <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="14" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${(taskCompletionRate / 100) * 87.96} 87.96`}
                      />
                    </svg>
                    <span className="absolute text-sm font-extrabold text-slate-900 tabular-nums">
                      {taskCompletionRate}%
                    </span>
                  </div>

                  <div className="flex-1 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">{completedTasksCount}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-blue-600" /> In Progress
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {inProgressTasksCount + inReviewTasksCount}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-violet-500" /> Not Started
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">{notStartedTasksCount}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-rose-500" /> Overdue
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">{overdueTasksCount}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Inline Live Jira Issues Breakdown (appears when an Issue Summary tile or View All is clicked) */}
          {selectedIssueStatus && (
            <div className="bg-white rounded-xl border border-blue-200 p-3.5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-900">
                    Live Issues Breakdown · {selectedIssueStatus === 'ALL' ? 'All Statuses' : selectedIssueStatus === 'Planned' ? 'To Do' : selectedIssueStatus}
                  </h3>
                  <span className="text-[11px] font-semibold text-blue-600 tabular-nums">
                    {overviewIssueList.length} issue{overviewIssueList.length === 1 ? '' : 's'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIssueStatus(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
              <div className="overflow-x-auto max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-1.5 px-2.5">Key</th>
                      <th className="py-1.5 px-2.5">Summary</th>
                      <th className="py-1.5 px-2.5">Project</th>
                      <th className="py-1.5 px-2.5">Assignee</th>
                      <th className="py-1.5 px-2.5">Due Date</th>
                      <th className="py-1.5 px-2.5">Priority</th>
                      <th className="py-1.5 px-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overviewIssueList.map(task => (
                      <tr
                        key={task.id}
                        onClick={() => onSelectProject?.(task.projectId, 'Jira Issues')}
                        className="hover:bg-blue-50/40 transition cursor-pointer"
                      >
                        <td className="py-1.5 px-2.5 font-bold text-blue-600 tabular-nums whitespace-nowrap">
                          {task.id}
                        </td>
                        <td className="py-1.5 px-2.5 font-medium text-slate-800 max-w-xs truncate">
                          {task.name}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600 whitespace-nowrap">{task.projectName}</td>
                        <td className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap">{task.assignedToName}</td>
                        <td className="py-1.5 px-2.5 text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(task.dueDate)}
                        </td>
                        <td className="py-1.5 px-2.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getPriorityBadgeClass(task.priority)}`}>
                            {task.priority}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(task.status)}`}>
                            {task.status === 'Planned' ? 'To Do' : task.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {overviewIssueList.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-4 text-center text-slate-400">
                          No issues in this status for the selected date range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Row 4: Recent Activity (Live-ticking real-time timestamps) */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-slate-900">Recent Activity</h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {filteredActivities.length} event{filteredActivities.length === 1 ? '' : 's'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllActivities(true)}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-semibold text-slate-500 border-b border-slate-100">
                    <th className="py-1.5 pr-4">Date & Time</th>
                    <th className="py-1.5 px-3">User</th>
                    <th className="py-1.5 px-3">Project</th>
                    <th className="py-1.5 px-3">Activity</th>
                    <th className="py-1.5 pl-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredActivities.slice(0, 6).map(act => {
                    const exact = formatExactTiming(act.timeMs);
                    const rel = formatRelativeDuration(act.timeMs, nowMs);
                    const isVeryRecent = nowMs - act.timeMs < 60_000;
                    return (
                      <tr
                        key={act.id}
                        onClick={() => onSelectProject?.(act.projectId, 'Activity')}
                        className="hover:bg-slate-50/80 transition cursor-pointer"
                      >
                        <td className="py-2 pr-4 tabular-nums whitespace-nowrap" title={exact.full}>
                          <span className={`font-semibold ${isVeryRecent ? 'text-emerald-600' : 'text-slate-800'}`}>
                            {rel}
                          </span>
                          <span className="text-slate-400 text-[10px] ml-1.5">
                            {exact.time} · {exact.date}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {act.userName}
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {act.projectName}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                            <span className={`w-2 h-2 rounded-full ${getActivityDotColor(act.actionType)}`} />
                            {act.actionType}
                          </span>
                        </td>
                        <td className="py-2 pl-3 text-slate-600">
                          {act.description}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredActivities.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-slate-400">
                        No recent activity found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal for All Team Members by Hours */}
          {showAllMembers && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
              onClick={() => setShowAllMembers(false)}
            >
              <div
                className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      All Team Members by Hours ({teamMemberHours.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Real-time breakdown of logged hours, allocations, and task completion
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllMembers(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Close team members view"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-y-auto p-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Team Member</th>
                        <th className="py-2 px-3 text-center">Projects</th>
                        <th className="py-2 px-3">Allocation</th>
                        <th className="py-2 px-3 text-center">Tasks</th>
                        <th className="py-2 px-3">Completion</th>
                        <th className="py-2 px-3 text-right">Hours Logged</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teamMemberHours.map(row => (
                        <tr key={row.user.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <UserAvatar name={row.user.name} size="sm" role={row.user.role} />
                              <div>
                                <div className="font-semibold text-slate-900">{row.user.name}</div>
                                <div className="text-[11px] text-slate-500">{row.user.title}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-slate-700 tabular-nums">
                            {row.projectCount}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums font-semibold text-slate-700">
                            {row.allocation}%
                          </td>
                          <td className="py-2.5 px-3 text-center tabular-nums text-slate-700">
                            {row.completedCount}/{row.assignedCount}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full"
                                  style={{ width: `${row.completionRate}%` }}
                                />
                              </div>
                              <span className="font-semibold text-slate-700 tabular-nums">{row.completionRate}%</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                            {row.hours} hrs
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Modal for All Milestones */}
          {showAllMilestones && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
              onClick={() => setShowAllMilestones(false)}
            >
              <div
                className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      All Milestones ({filteredMilestones.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Real-time milestone progress, owners, due dates, and statuses across projects
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllMilestones(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Close milestones view"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-y-auto p-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Milestone</th>
                        <th className="py-2 px-3">Project</th>
                        <th className="py-2 px-3">Owner</th>
                        <th className="py-2 px-3">Due Date</th>
                        <th className="py-2 px-3">Progress</th>
                        <th className="py-2 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMilestones.map(m => (
                        <tr
                          key={m.id}
                          onClick={() => {
                            setShowAllMilestones(false);
                            onSelectProject?.(m.projectId, 'Milestones');
                          }}
                          className="hover:bg-slate-50/70 transition cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {m.milestoneNumber ? `${m.milestoneNumber} - ` : ''}
                            {m.name}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{m.projectName}</td>
                          <td className="py-2.5 px-3 text-slate-700">{m.ownerName || 'Project Lead'}</td>
                          <td className="py-2.5 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDisplayDate(m.dueDate)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    m.progress >= 100
                                      ? 'bg-emerald-500'
                                      : m.progress > 0
                                      ? 'bg-blue-600'
                                      : 'bg-slate-300'
                                  }`}
                                  style={{ width: `${m.progress}%` }}
                                />
                              </div>
                              <span className="font-semibold text-slate-700 tabular-nums">{m.progress}%</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(
                                m.status
                              )}`}
                            >
                              {m.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filteredMilestones.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            No milestones found in selected range.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Modal for All Jira Issues */}
          {showAllIssuesModal && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
              onClick={() => setShowAllIssuesModal(false)}
            >
              <div
                className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-5xl max-h-[80vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      All Issues (Jira) ({filteredTasks.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Real-time list of tasks & issues across projects with priorities, assignees, and status
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllIssuesModal(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Close issues view"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-y-auto p-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Key</th>
                        <th className="py-2 px-3">Summary</th>
                        <th className="py-2 px-3">Project</th>
                        <th className="py-2 px-3">Assignee</th>
                        <th className="py-2 px-3">Due Date</th>
                        <th className="py-2 px-3">Priority</th>
                        <th className="py-2 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTasks.map(task => (
                        <tr
                          key={task.id}
                          onClick={() => {
                            setShowAllIssuesModal(false);
                            onSelectProject?.(task.projectId, 'Jira Issues');
                          }}
                          className="hover:bg-slate-50/70 transition cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-bold text-blue-600 tabular-nums whitespace-nowrap">
                            {task.id}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-xs truncate">
                            {task.name}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{task.projectName}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <UserAvatar name={task.assignedToName} size="xs" />
                              <span className="text-slate-700 font-medium">{task.assignedToName}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDisplayDate(task.dueDate)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getPriorityBadgeClass(
                                task.priority
                              )}`}
                            >
                              {task.priority}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(
                                task.status
                              )}`}
                            >
                              {task.status === 'Planned' ? 'To Do' : task.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filteredTasks.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400">
                            No issues found in selected range.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Modal for All Recent Activity */}
          {showAllActivities && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
              onClick={() => setShowAllActivities(false)}
            >
              <div
                className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-5xl max-h-[80vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          All Recent Activity ({filteredActivities.length})
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Live
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Real-time feed of updates, time logs, documents, comments, and milestone changes
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllActivities(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Close recent activity view"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-y-auto p-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Date & Time</th>
                        <th className="py-2 px-3">User</th>
                        <th className="py-2 px-3">Project</th>
                        <th className="py-2 px-3">Activity</th>
                        <th className="py-2 px-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredActivities.map(act => {
                        const exact = formatExactTiming(act.timeMs);
                        const rel = formatRelativeDuration(act.timeMs, nowMs);
                        const isVeryRecent = nowMs - act.timeMs < 60_000;
                        return (
                          <tr
                            key={act.id}
                            onClick={() => {
                              setShowAllActivities(false);
                              onSelectProject?.(act.projectId, 'Activity');
                            }}
                            className="hover:bg-slate-50/70 transition cursor-pointer"
                          >
                            <td className="py-2.5 px-3 tabular-nums whitespace-nowrap" title={exact.full}>
                              <span className={`font-semibold ${isVeryRecent ? 'text-emerald-600' : 'text-slate-800'}`}>
                                {rel}
                              </span>
                              <span className="text-slate-400 text-[10px] ml-1.5">
                                {exact.time} · {exact.date}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                              {act.userName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                              {act.projectName}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                                <span className={`w-2 h-2 rounded-full ${getActivityDotColor(act.actionType)}`} />
                                {act.actionType}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{act.description}</td>
                          </tr>
                        );
                      })}
                      {filteredActivities.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400">
                            No recent activity found for this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================= PROJECT HEALTH TAB ========================= */}
      {activeTab === 'Project Health' && (() => {
        const healthProjects = isEmployee ? scopedProjects : projects;
        const getHealthTasks = (proj: typeof projects[number]) =>
          isEmployee ? proj.tasks.filter(t => t.assignedToId === currentUser?.id) : proj.tasks;
        return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Portfolio Projects</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums">{healthProjects.length}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">On Track</div>
              <div className="text-lg font-bold text-emerald-600 mt-0.5 tabular-nums">
                {healthProjects.filter(p => p.status === 'Active' && getHealthTasks(p).every(t => t.status !== 'Overdue')).length}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Needs Attention (Overdue Tasks)</div>
              <div className="text-lg font-bold text-rose-600 mt-0.5 tabular-nums">
                {healthProjects.filter(p => getHealthTasks(p).some(t => t.status === 'Overdue')).length}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Avg Portfolio Progress</div>
              <div className="text-lg font-bold text-blue-600 mt-0.5 tabular-nums">{overallProgress}%</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Project Health Scorecard</h3>
              <span className="text-xs text-slate-500">Click any project to inspect details</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Project</th>
                    <th className="py-2 px-3">Client</th>
                    <th className="py-2 px-3">Manager</th>
                    <th className="py-2 px-3">Timeline</th>
                    <th className="py-2 px-3">Tasks</th>
                    <th className="py-2 px-3">Logged Hrs</th>
                    <th className="py-2 px-3">Progress</th>
                    <th className="py-2 px-3">Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {healthProjects.map(p => {
                    const pHealthTasks = getHealthTasks(p);
                    const overdue = pHealthTasks.filter(t => t.status === 'Overdue').length;
                    const done = pHealthTasks.filter(t => t.status === 'Completed').length;
                    const hrs = filteredTimesheets
                      .filter(ts => ts.projectId === p.id)
                      .reduce((s, ts) => s + ts.hours, 0);
                    const health =
                      p.status === 'Completed'
                        ? 'Completed'
                        : overdue > 0 || p.status === 'On Hold'
                        ? 'At Risk'
                        : 'On Track';
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => onSelectProject?.(p.id, 'Overview')}
                            className="font-bold text-blue-600 hover:underline flex items-center gap-1"
                          >
                            {p.name}
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{p.client}</td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <UserAvatar name={p.projectManagerName} size="xs" />
                            <span className="font-medium text-slate-800">{p.projectManagerName}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(p.startDate)} – {formatDisplayDate(p.endDate)}
                        </td>
                        <td className="py-2 px-3 tabular-nums font-medium text-slate-700">
                          {done}/{pHealthTasks.length}
                          {overdue > 0 && (
                            <span className="ml-1.5 text-[10px] text-rose-600 font-semibold">({overdue} overdue)</span>
                          )}
                        </td>
                        <td className="py-2 px-3 tabular-nums font-semibold text-slate-700">
                          {hrs.toFixed(1)} hrs
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  p.progress >= 60
                                    ? 'bg-blue-600'
                                    : p.progress >= 40
                                    ? 'bg-emerald-500'
                                    : p.progress >= 20
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                                }`}
                                style={{ width: `${p.progress}%` }}
                              />
                            </div>
                            <span className="font-bold text-slate-700 tabular-nums">{p.progress}%</span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(health)}`}>
                            {health}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ========================= TASK ANALYSIS & JIRA ISSUES TABS ========================= */}
      {(activeTab === 'Task Analysis' || activeTab === 'Jira Issues') && (
        <div className="space-y-3">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              { label: 'Total Issues / Tasks', count: totalTasksCount, filter: 'ALL', color: 'text-slate-900' },
              { label: 'To Do / Planned', count: notStartedTasksCount, filter: 'Planned', color: 'text-violet-600' },
              { label: 'In Progress', count: inProgressTasksCount, filter: 'In Progress', color: 'text-blue-600' },
              { label: 'In Review', count: inReviewTasksCount, filter: 'In Review', color: 'text-purple-600' },
              { label: 'Completed', count: completedTasksCount, filter: 'Completed', color: 'text-emerald-600' }
            ].map(card => (
              <button
                key={card.label}
                type="button"
                onClick={() => setStatusFilter(card.filter)}
                className={`bg-white rounded-xl border px-3.5 py-2.5 text-left transition ${
                  statusFilter === card.filter ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className={`text-lg font-bold tabular-nums leading-tight ${card.color}`}>{card.count}</div>
                <div className="text-[11px] text-slate-500 font-medium">{card.label}</div>
              </button>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search task ID, title, project, assignee..."
                className="w-full pl-8 pr-3 h-8 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <select
              value={projectFilter}
              onChange={e => setProjectFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Projects</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Planned">To Do / Planned</option>
              <option value="In Progress">In Progress</option>
              <option value="In Review">In Review</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>

            {(projectFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setProjectFilter('ALL');
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 px-2 h-8"
              >
                Reset
              </button>
            )}
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Key</th>
                    <th className="py-2 px-3">Summary</th>
                    <th className="py-2 px-3">Project</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Priority</th>
                    <th className="py-2 px-3">Assignee</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3">Logged / Est</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subTabTasks.map(task => (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-bold text-blue-600 tabular-nums whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProject?.(task.projectId, activeTab === 'Jira Issues' ? 'Jira Issues' : 'Tasks')}
                          className="hover:underline"
                        >
                          {task.id}
                        </button>
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-800 max-w-xs truncate">{task.name}</td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{task.projectName}</td>
                      <td className="py-2 px-3 text-slate-600">{task.issueType || task.type}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getPriorityBadgeClass(task.priority)}`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <UserAvatar name={task.assignedToName} size="xs" />
                          <span className="text-slate-700 font-medium">{task.assignedToName}</span>
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-500 tabular-nums whitespace-nowrap">{formatDisplayDate(task.dueDate)}</td>
                      <td className="py-2 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {task.loggedHours} / {task.estimatedHours} hrs
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(task.status)}`}>
                          {task.status === 'Planned' ? 'To Do' : task.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {subTabTasks.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-slate-400">
                        No matching tasks or issues found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================= TIME TRACKING TAB ========================= */}
      {activeTab === 'Time Tracking' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Total Logged Hours</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums">{totalHoursLogged.toFixed(1)} hrs</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Approved Hours</div>
              <div className="text-lg font-bold text-emerald-600 mt-0.5 tabular-nums">
                {filteredTimesheets.filter(t => t.status === 'Approved').reduce((s, t) => s + t.hours, 0).toFixed(1)} hrs
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Submitted / Pending</div>
              <div className="text-lg font-bold text-blue-600 mt-0.5 tabular-nums">
                {filteredTimesheets.filter(t => t.status === 'Submitted').reduce((s, t) => s + t.hours, 0).toFixed(1)} hrs
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500 font-medium">Draft / Saved</div>
              <div className="text-lg font-bold text-slate-700 mt-0.5 tabular-nums">
                {filteredTimesheets.filter(t => t.status === 'Saved').reduce((s, t) => s + t.hours, 0).toFixed(1)} hrs
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search timesheet entries, employee, task..."
                className="w-full pl-8 pr-3 h-8 text-xs border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <select
              value={projectFilter}
              onChange={e => setProjectFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Projects</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Submitted">Submitted</option>
              <option value="Saved">Saved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Project</th>
                    <th className="py-2 px-3">Task</th>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-3 text-right">Hours</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subTabTimesheets.map(ts => {
                    const emp = users.find(u => u.id === ts.userId);
                    return (
                      <tr key={ts.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 text-slate-500 tabular-nums whitespace-nowrap">{formatDisplayDate(ts.date)}</td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <UserAvatar name={emp?.name || 'Employee'} size="xs" />
                            <span className="font-semibold text-slate-800">{emp?.name || ts.userId}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-700 whitespace-nowrap">{ts.projectName}</td>
                        <td className="py-2 px-3 text-slate-700 max-w-[180px] truncate">{ts.taskName}</td>
                        <td className="py-2 px-3 text-slate-500 max-w-xs truncate">{ts.workDescription}</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900 tabular-nums">{ts.hours} hrs</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(ts.status)}`}>
                            {ts.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {subTabTimesheets.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        No timesheet records match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================= RESOURCE UTILIZATION & TEAM PERFORMANCE ========================= */}
      {(activeTab === 'Resource Utilization' || activeTab === 'Team Performance') && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900">
                {activeTab === 'Resource Utilization' ? 'Resource Allocation & Capacity' : 'Team Performance Leaderboard'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Live breakdown of project allocations, task completion, and logged hours per team member
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">Team Member</th>
                  <th className="py-2 px-3">Department</th>
                  <th className="py-2 px-3 text-center">Projects</th>
                  <th className="py-2 px-3">Allocation</th>
                  <th className="py-2 px-3 text-center">Assigned Tasks</th>
                  <th className="py-2 px-3 text-center">Completed</th>
                  <th className="py-2 px-3">Completion Rate</th>
                  <th className="py-2 px-3 text-right">Hours Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamMemberHours.map(row => (
                  <tr key={row.user.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <UserAvatar name={row.user.name} size="sm" role={row.user.role} />
                        <div>
                          <div className="font-bold text-slate-900">{row.user.name}</div>
                          <div className="text-[11px] text-slate-500">{row.user.title}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{row.user.department}</td>
                    <td className="py-2 px-3 text-center font-semibold text-slate-800 tabular-nums">{row.projectCount}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.allocation > 100 ? 'bg-rose-500' : 'bg-indigo-600'}`}
                            style={{ width: `${Math.min(row.allocation, 100)}%` }}
                          />
                        </div>
                        <span className="font-semibold text-slate-700 tabular-nums">{row.allocation}%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center font-semibold text-slate-800 tabular-nums">{row.assignedCount}</td>
                    <td className="py-2 px-3 text-center font-semibold text-emerald-600 tabular-nums">{row.completedCount}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${row.completionRate}%` }} />
                        </div>
                        <span className="font-semibold text-slate-700 tabular-nums">{row.completionRate}%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900 tabular-nums">{row.hours} hrs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================= MILESTONES TAB ========================= */}
      {activeTab === 'Milestones' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search milestone, project, owner..."
                className="w-full pl-8 pr-3 h-8 text-xs border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <select
              value={projectFilter}
              onChange={e => setProjectFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Projects</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
              <option value="Not Started">Not Started</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Milestone</th>
                    <th className="py-2 px-3">Project</th>
                    <th className="py-2 px-3">Owner</th>
                    <th className="py-2 px-3">Start Date</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3">Progress</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subTabMilestones.map(m => (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-bold text-slate-900">
                        <button
                          type="button"
                          onClick={() => onSelectProject?.(m.projectId, 'Milestones')}
                          className="hover:text-blue-600 text-left"
                        >
                          {m.milestoneNumber ? `${m.milestoneNumber} - ` : ''}{m.name}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-slate-600">{m.projectName}</td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5">
                          <UserAvatar name={m.ownerName || 'PM'} size="xs" />
                          <span className="text-slate-700 font-medium">{m.ownerName || 'Project Lead'}</span>
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-500 tabular-nums">{formatDisplayDate(m.startDate)}</td>
                      <td className="py-2 px-3 text-slate-500 tabular-nums">{formatDisplayDate(m.dueDate)}</td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${m.progress >= 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                              style={{ width: `${m.progress}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-700 tabular-nums">{m.progress}%</span>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(m.status)}`}>
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {subTabMilestones.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        No milestones match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================= CUSTOM REPORTS BUILDER ========================= */}
      {activeTab === 'Custom Reports' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Custom Report Builder</h3>
              </div>
              <button
                type="button"
                aria-disabled="true"
                className="inline-flex items-center gap-1.5 px-3.5 h-8 bg-blue-600 text-white text-xs font-semibold rounded-lg shadow-2xs cursor-default"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Custom CSV</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dataset</label>
                <select
                  value={customDataset}
                  disabled
                  className="w-full px-2.5 h-8 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800 cursor-default"
                >
                  <option value="tasks">Tasks & Issues</option>
                  <option value="projects">Projects Portfolio</option>
                  <option value="timesheets">Timesheet Logs</option>
                  <option value="milestones">Project Milestones</option>
                  <option value="team">Team Utilization</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Filter by Project</label>
                <select
                  value={customProject}
                  disabled
                  className="w-full px-2.5 h-8 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800 cursor-default"
                >
                  <option value="ALL">All Projects</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Filter by Status</label>
                <div className="relative">
                  <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customStatus === 'ALL' ? '' : customStatus}
                    readOnly
                    disabled
                    placeholder="All (or type e.g. Completed)"
                    className="w-full pl-8 pr-3 h-8 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 cursor-default"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Preview Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-100 text-xs font-bold text-slate-800">
              Live Data Preview ({customDataset.toUpperCase()})
            </div>
            <div className="overflow-x-auto">
              {customDataset === 'tasks' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">ID</th>
                      <th className="py-2 px-3">Task</th>
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-3">Assignee</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Logged Hrs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allTasks
                      .filter(t => (customProject === 'ALL' || t.projectId === customProject) && (customStatus === 'ALL' || t.status.toLowerCase().includes(customStatus.toLowerCase())))
                      .slice(0, 20)
                      .map(t => (
                        <tr key={t.id}>
                          <td className="py-2 px-3 font-bold text-blue-600">{t.id}</td>
                          <td className="py-2 px-3 font-medium text-slate-800">{t.name}</td>
                          <td className="py-2 px-3 text-slate-600">{t.projectName}</td>
                          <td className="py-2 px-3 text-slate-600">{t.assignedToName}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold">{t.loggedHours}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {customDataset === 'projects' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-3">Client</th>
                      <th className="py-2 px-3">Manager</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects
                      .filter(p => (customProject === 'ALL' || p.id === customProject) && (customStatus === 'ALL' || p.status.toLowerCase().includes(customStatus.toLowerCase())))
                      .map(p => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 font-bold text-slate-900">{p.name}</td>
                          <td className="py-2 px-3 text-slate-600">{p.client}</td>
                          <td className="py-2 px-3 text-slate-600">{p.projectManagerName}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(p.status)}`}>{p.status}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums">{p.progress}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {customDataset === 'timesheets' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Employee</th>
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-3">Task</th>
                      <th className="py-2 px-3 text-right">Hours</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {timesheets
                      .filter(ts => (customProject === 'ALL' || ts.projectId === customProject) && (customStatus === 'ALL' || ts.status.toLowerCase().includes(customStatus.toLowerCase())))
                      .slice(0, 20)
                      .map(ts => (
                        <tr key={ts.id}>
                          <td className="py-2 px-3 text-slate-500 tabular-nums">{formatDisplayDate(ts.date)}</td>
                          <td className="py-2 px-3 font-medium text-slate-800">{users.find(u => u.id === ts.userId)?.name || ts.userId}</td>
                          <td className="py-2 px-3 text-slate-600">{ts.projectName}</td>
                          <td className="py-2 px-3 text-slate-600">{ts.taskName}</td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums">{ts.hours}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(ts.status)}`}>{ts.status}</span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {customDataset === 'milestones' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Milestone</th>
                      <th className="py-2 px-3">Project</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allMilestones
                      .filter(m => (customProject === 'ALL' || m.projectId === customProject) && (customStatus === 'ALL' || m.status.toLowerCase().includes(customStatus.toLowerCase())))
                      .map(m => (
                        <tr key={m.id}>
                          <td className="py-2 px-3 font-bold text-slate-900">{m.name}</td>
                          <td className="py-2 px-3 text-slate-600">{m.projectName}</td>
                          <td className="py-2 px-3 text-slate-500 tabular-nums">{formatDisplayDate(m.dueDate)}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeClass(m.status)}`}>{m.status}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums">{m.progress}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {customDataset === 'team' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Member</th>
                      <th className="py-2 px-3">Title</th>
                      <th className="py-2 px-3 text-center">Projects</th>
                      <th className="py-2 px-3 text-right">Allocation</th>
                      <th className="py-2 px-3 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teamMemberHours.map(m => (
                      <tr key={m.user.id}>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.user.name}</td>
                        <td className="py-2 px-3 text-slate-600">{m.user.title}</td>
                        <td className="py-2 px-3 text-center tabular-nums">{m.projectCount}</td>
                        <td className="py-2 px-3 text-right tabular-nums font-semibold">{m.allocation}%</td>
                        <td className="py-2 px-3 text-right tabular-nums font-bold">{m.hours} hrs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
