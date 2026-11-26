import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { TimesheetEntry } from '../types';
import {
  Clock,
  CheckCircle2,
  FileText,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Send,
  Pencil,
  Trash2,
  X,
  Check,
  AlertCircle,
  Copy,
  RotateCcw,
  ListPlus
} from 'lucide-react';

interface MultiTaskDraft {
  key: string;
  taskId?: string;
  taskName: string;
  date: string;
  hours: string;
  description: string;
}

interface PinnedRow {
  projectId: string;
  projectName: string;
  clientName: string;
  taskId?: string;
  taskName: string;
}

const CHART_COLORS = [
  '#2563EB', // blue-600
  '#7C3AED', // violet-600
  '#10B981', // emerald-500
  '#F59E0B', // amber-500
  '#EC4899', // pink-500
  '#06B6D4', // cyan-500
  '#6366F1'  // indigo-500
];

const BADGE_PALETTES = [
  'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700'
];

function formatLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'PR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getColorIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

interface DayCellInputProps {
  value: number | null;
  locked: boolean;
  onCommit: (hours: number | null) => void;
}

const DayCellInput: React.FC<DayCellInputProps> = ({ value, locked, onCommit }) => {
  const formatted = value !== null ? value.toFixed(1) : '';
  const [draft, setDraft] = useState<string>(formatted);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(value !== null ? value.toFixed(1) : '');
    }
  }, [value, isFocused]);

  const handleCommit = () => {
    setIsFocused(false);
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '-') {
      if (value !== null) {
        onCommit(null);
      }
      setDraft('');
      return;
    }
    const num = Number(trimmed);
    if (Number.isNaN(num) || num < 0) {
      setDraft(value !== null ? value.toFixed(1) : '');
      return;
    }
    const clamped = Math.min(24, Math.round(num * 10) / 10);
    if (clamped === 0) {
      onCommit(null);
      setDraft('');
      return;
    }
    if (value !== clamped) {
      onCommit(clamped);
    }
    setDraft(clamped.toFixed(1));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft}
      placeholder="-"
      disabled={locked}
      title={locked ? 'Approved entries are locked' : 'Enter hours (e.g. 2.0)'}
      onFocus={(e) => {
        setIsFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={handleCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(value !== null ? value.toFixed(1) : '');
          setIsFocused(false);
          e.currentTarget.blur();
        }
      }}
      className={`w-14 mx-auto block text-center text-xs font-medium tabular-nums rounded-md py-1 border transition outline-none ${
        locked
          ? 'bg-slate-50 border-slate-200 text-slate-500 cursor-not-allowed'
          : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 placeholder:text-slate-400'
      }`}
    />
  );
};

export const TimesheetView: React.FC = () => {
  const {
    currentUser,
    users,
    timesheets,
    projects,
    addTimesheetEntry,
    updateTimesheetEntry,
    deleteTimesheetEntry,
    updateTimesheetStatus,
    canApproveTimesheets
  } = useApp();

  const [weekOffset, setWeekOffset] = useState(0);
  const [activeTab, setActiveTab] = useState<'timesheet' | 'calendar'>('timesheet');
  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});
  const [pinnedRows, setPinnedRows] = useState<PinnedRow[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  // Modals & inline multi-task add
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimesheetEntry | null>(null);
  const [editingDayIso, setEditingDayIso] = useState<string | null>(null);
  const [inlineAddProjectId, setInlineAddProjectId] = useState<string | null>(null);
  const [inlineTaskInput, setInlineTaskInput] = useState('');
  const [isApprovalsOpen, setIsApprovalsOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  // Calendar View specific filters & mini calendar state (20.3 mockup)
  const [calProjectFilter, setCalProjectFilter] = useState<string>('ALL');
  const [calClientFilter, setCalClientFilter] = useState<string>('ALL');
  const [calSpan, setCalSpan] = useState<'Week' | 'WorkWeek'>('Week');
  const [miniCalMonthOffset, setMiniCalMonthOffset] = useState<number>(0);
  const [showAllUnscheduled, setShowAllUnscheduled] = useState(false);

  // Accessible projects based on role & assignment
  const accessibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (currentUser?.role === 'ADMIN') return true;
      if (currentUser?.role === 'PROJECT_MANAGER') {
        return (
          p.projectManagerId === currentUser?.id ||
          p.teamMembers.some((m) => m.employeeId === currentUser?.id)
        );
      }
      return p.teamMembers.some((m) => m.employeeId === currentUser?.id);
    });
  }, [projects, currentUser]);

  const availableProjects = accessibleProjects.length > 0 ? accessibleProjects : projects;

  // Week computation (Mon - Sun)
  const weekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay() || 7; // Mon=1..Sun=7
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek + 1 + weekOffset * 7);

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      return {
        iso: formatLocalIso(d),
        dayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateShort: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        fullDate: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        isWeekday: idx < 5
      };
    });
  }, [weekOffset]);

  const previousWeekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay() || 7;
    const prevMonday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - dayOfWeek + 1 + (weekOffset - 1) * 7
    );
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(prevMonday.getFullYear(), prevMonday.getMonth(), prevMonday.getDate() + idx);
      return formatLocalIso(d);
    });
  }, [weekOffset]);

  const weekRangeLabel = `${weekDays[0].fullDate} - ${weekDays[6].fullDate}`;
  const weekIsoSet = useMemo(() => new Set(weekDays.map((d) => d.iso)), [weekDays]);

  // User entries (all + active week)
  const userEntries = useMemo(() => {
    return timesheets
      .filter((t) => t.userId === currentUser?.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [timesheets, currentUser]);

  const weekEntries = useMemo(() => {
    return userEntries.filter((e) => weekIsoSet.has(e.date));
  }, [userEntries, weekIsoSet]);

  // KPI Metrics for selected week
  const totalWeekHours = useMemo(
    () => weekEntries.reduce((sum, e) => sum + Number(e.hours || 0), 0),
    [weekEntries]
  );

  const utilizationPct = Math.round((totalWeekHours / 40) * 100);

  const projectsWorkedCount = useMemo(
    () => new Set(weekEntries.filter((e) => e.hours > 0).map((e) => e.projectId)).size,
    [weekEntries]
  );

  const filledWorkdays = useMemo(() => {
    return weekDays
      .filter((d) => d.isWeekday)
      .filter((d) => weekEntries.some((e) => e.date === d.iso && e.hours > 0)).length;
  }, [weekDays, weekEntries]);

  const completionPct = Math.round((filledWorkdays / 5) * 100);

  // Build grouped project -> task rows for the active week
  const projectGroups = useMemo(() => {
    type TaskRowModel = {
      key: string;
      projectId: string;
      taskId?: string;
      taskName: string;
      entriesByDate: Record<string, TimesheetEntry[]>;
      rowTotal: number;
    };

    type ProjectGroupModel = {
      projectId: string;
      projectName: string;
      clientName: string;
      tasks: TaskRowModel[];
      projectTotal: number;
    };

    const groupMap = new Map<string, ProjectGroupModel>();

    const ensureGroup = (projectId: string, projectName: string, clientName: string): ProjectGroupModel => {
      let existing = groupMap.get(projectId);
      if (!existing) {
        const fromProject = projects.find((p) => p.id === projectId);
        existing = {
          projectId,
          projectName: fromProject?.name || projectName,
          clientName: fromProject?.client || clientName || 'Internal',
          tasks: [],
          projectTotal: 0
        };
        groupMap.set(projectId, existing);
      }
      return existing;
    };

    const ensureTaskRow = (
      group: ProjectGroupModel,
      taskName: string,
      taskId?: string
    ): TaskRowModel => {
      const normalized = taskName.trim() || 'General Work';
      let row = group.tasks.find(
        (t) =>
          (taskId && t.taskId && t.taskId === taskId) ||
          t.taskName.toLowerCase() === normalized.toLowerCase()
      );
      if (!row) {
        row = {
          key: `${group.projectId}::${taskId || normalized.toLowerCase()}`,
          projectId: group.projectId,
          taskId,
          taskName: normalized,
          entriesByDate: {},
          rowTotal: 0
        };
        group.tasks.push(row);
      }
      return row;
    };

    // 1. Add all active week entries
    for (const entry of weekEntries) {
      const group = ensureGroup(entry.projectId, entry.projectName, entry.clientName);
      const row = ensureTaskRow(group, entry.taskName, entry.taskId);
      if (!row.entriesByDate[entry.date]) {
        row.entriesByDate[entry.date] = [];
      }
      row.entriesByDate[entry.date].push(entry);
      row.rowTotal += Number(entry.hours || 0);
      group.projectTotal += Number(entry.hours || 0);
    }

    // 2. Include user-pinned rows for this session
    for (const pin of pinnedRows) {
      const group = ensureGroup(pin.projectId, pin.projectName, pin.clientName);
      ensureTaskRow(group, pin.taskName, pin.taskId);
    }

    // 3. Include assigned tasks from accessible projects so users can log time directly
    if (currentUser) {
      for (const proj of accessibleProjects) {
        const assignedTasks = proj.tasks.filter(
          (t) => t.assignedToId === currentUser.id && t.status !== 'Completed'
        );
        if (assignedTasks.length > 0) {
          const group = ensureGroup(proj.id, proj.name, proj.client);
          for (const task of assignedTasks) {
            ensureTaskRow(group, task.name, task.id);
          }
        }
      }
    }

    return Array.from(groupMap.values());
  }, [weekEntries, pinnedRows, accessibleProjects, projects, currentUser]);

  // Day totals across all projects
  const dayTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const d of weekDays) {
      totals[d.iso] = weekEntries
        .filter((e) => e.date === d.iso)
        .reduce((sum, e) => sum + Number(e.hours || 0), 0);
    }
    return totals;
  }, [weekDays, weekEntries]);

  // Donut Chart Summary by project for selected week
  const projectSummary = useMemo(() => {
    const map = new Map<string, { projectId: string; projectName: string; hours: number }>();
    for (const entry of weekEntries) {
      if (entry.hours <= 0) continue;
      const existing = map.get(entry.projectId);
      if (existing) {
        existing.hours += entry.hours;
      } else {
        map.set(entry.projectId, {
          projectId: entry.projectId,
          projectName: entry.projectName,
          hours: entry.hours
        });
      }
    }
    const items = Array.from(map.values()).sort((a, b) => b.hours - a.hours);
    return items.map((item, idx) => ({
      ...item,
      color: CHART_COLORS[idx % CHART_COLORS.length],
      pct: totalWeekHours > 0 ? Math.round((item.hours / totalWeekHours) * 100) : 0
    }));
  }, [weekEntries, totalWeekHours]);

  // Calendar View helpers (20.3 mockup)
  const calendarClients = useMemo(() => {
    return Array.from(new Set(availableProjects.map((p) => p.client).filter(Boolean)));
  }, [availableProjects]);

  const calendarFilteredWeekEntries = useMemo(() => {
    return weekEntries.filter((e) => {
      if (calProjectFilter !== 'ALL' && e.projectId !== calProjectFilter) return false;
      if (calClientFilter !== 'ALL' && e.clientName !== calClientFilter) return false;
      return true;
    });
  }, [weekEntries, calProjectFilter, calClientFilter]);

  const unscheduledTasks = useMemo(() => {
    const loggedTaskKeys = new Set(
      weekEntries.map((e) => `${e.projectId}::${(e.taskId || e.taskName).toLowerCase()}`)
    );
    const list: Array<{
      id: string;
      name: string;
      projectId: string;
      projectName: string;
      clientName: string;
      priority: 'High' | 'Medium' | 'Low';
      estimatedHours: number;
    }> = [];

    for (const proj of availableProjects) {
      if (calProjectFilter !== 'ALL' && proj.id !== calProjectFilter) continue;
      if (calClientFilter !== 'ALL' && proj.client !== calClientFilter) continue;
      for (const t of proj.tasks) {
        if (t.status === 'Completed') continue;
        if (currentUser && t.assignedToId && t.assignedToId !== currentUser.id && currentUser.role === 'EMPLOYEE') {
          continue;
        }
        const keyById = `${proj.id}::${t.id.toLowerCase()}`;
        const keyByName = `${proj.id}::${t.name.toLowerCase()}`;
        if (loggedTaskKeys.has(keyById) || loggedTaskKeys.has(keyByName)) continue;
        list.push({
          id: t.id,
          name: t.name,
          projectId: proj.id,
          projectName: proj.name,
          clientName: proj.client,
          priority: t.priority,
          estimatedHours: t.estimatedHours || 2
        });
      }
    }
    return list;
  }, [availableProjects, weekEntries, calProjectFilter, calClientFilter, currentUser]);

  const miniCalData = useMemo(() => {
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth() + miniCalMonthOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const monthLabel = base.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ iso: formatLocalIso(d), dayNum: d.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(year, month, d);
      cells.push({ iso: formatLocalIso(dt), dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (firstWeekday + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextIdx);
      cells.push({ iso: formatLocalIso(dt), dayNum: dt.getDate(), inMonth: false });
    }
    return { monthLabel, cells };
  }, [miniCalMonthOffset]);

  const jumpToDateWeek = (isoDate: string) => {
    const target = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return;
    const now = new Date();
    const curDow = now.getDay() || 7;
    const curMon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - curDow + 1);
    const targetDow = target.getDay() || 7;
    const targetMon = new Date(target.getFullYear(), target.getMonth(), target.getDate() - targetDow + 1);
    const diffWeeks = Math.round((targetMon.getTime() - curMon.getTime()) / (7 * 86400000));
    setWeekOffset(diffWeeks);
  };

  // Form state for Edit single entry & Add Multiple Tasks modal
  const [modalProjectId, setModalProjectId] = useState('');
  const [modalTaskName, setModalTaskName] = useState('');
  const [modalTaskId, setModalTaskId] = useState<string | undefined>(undefined);
  const [modalDate, setModalDate] = useState(weekDays[0]?.iso || formatLocalIso(new Date()));
  const [modalHours, setModalHours] = useState<string>('1.0');
  const [modalDescription, setModalDescription] = useState('');
  const [multiTaskDrafts, setMultiTaskDrafts] = useState<MultiTaskDraft[]>([]);

  const selectedModalProject = useMemo(
    () => availableProjects.find((p) => p.id === modalProjectId) || availableProjects[0],
    [availableProjects, modalProjectId]
  );

  const showNotice = (type: 'success' | 'info' | 'error', text: string) => {
    setFeedback({ type, text });
  };

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const createBlankDraft = (prefillDate?: string): MultiTaskDraft => ({
    key: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    taskId: undefined,
    taskName: '',
    date: prefillDate || (weekOffset === 0 ? formatLocalIso(new Date()) : weekDays[0].iso),
    hours: '0',
    description: ''
  });

  const openAddModal = (
    prefillDate?: string,
    prefillProjectId?: string,
    prefillTask?: { id?: string; name: string; hours?: number }
  ) => {
    const defaultProj =
      (prefillProjectId && availableProjects.find((p) => p.id === prefillProjectId)) ||
      availableProjects[0];
    setEditingEntry(null);
    setModalProjectId(prefillProjectId || defaultProj?.id || 'proj_general');
    setModalTaskId(prefillTask?.id);
    setModalTaskName(prefillTask?.name || '');
    const targetDate = prefillDate || (weekOffset === 0 ? formatLocalIso(new Date()) : weekDays[0].iso);
    setModalDate(targetDate);
    setModalHours(prefillTask?.hours ? prefillTask.hours.toFixed(1) : '1.0');
    setModalDescription('');
    setMultiTaskDrafts(
      prefillTask
        ? [
            {
              ...createBlankDraft(targetDate),
              taskId: prefillTask.id,
              taskName: prefillTask.name,
              hours: prefillTask.hours ? prefillTask.hours.toFixed(1) : '2.0'
            }
          ]
        : [createBlankDraft(targetDate), createBlankDraft(targetDate)]
    );
    setIsEntryModalOpen(true);
  };

  const openEditModal = (entry: TimesheetEntry) => {
    setEditingEntry(entry);
    setModalProjectId(entry.projectId);
    setModalTaskId(entry.taskId);
    setModalTaskName(entry.taskName);
    setModalDate(entry.date);
    setModalHours(entry.hours.toFixed(1));
    setModalDescription(entry.workDescription || '');
    setIsEntryModalOpen(true);
  };

  const handleInlineAddTask = (
    projectId: string,
    projectName: string,
    clientName: string,
    taskNameRaw: string,
    taskId?: string
  ) => {
    const trimmed = taskNameRaw.trim();
    if (!trimmed) return;
    setPinnedRows((prev) => {
      const exists = prev.some(
        (r) => r.projectId === projectId && r.taskName.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return prev;
      return [
        ...prev,
        {
          projectId,
          projectName,
          clientName,
          taskId,
          taskName: trimmed
        }
      ];
    });
    setInlineTaskInput('');
    showNotice('success', `Added "${trimmed}" under ${projectName}. You can add another or enter hours.`);
  };

  const handleSaveEntryModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const proj = availableProjects.find((p) => p.id === modalProjectId) || {
      id: modalProjectId || 'proj_general',
      name: modalProjectId === 'proj_general' ? 'Internal Tools' : 'General Project',
      client: 'Internal'
    };

    if (editingEntry) {
      const trimmedTask = modalTaskName.trim() || 'Project Task';
      const parsedHours = Math.max(0, Math.min(24, Number(modalHours) || 0));
      updateTimesheetEntry(editingEntry.id, {
        projectId: proj.id,
        projectName: proj.name,
        clientName: proj.client,
        taskId: modalTaskId,
        taskName: trimmedTask,
        date: modalDate,
        hours: parsedHours,
        workDescription: modalDescription.trim() || 'Updated work log'
      });
      showNotice('success', 'Timesheet entry updated.');
      setIsEntryModalOpen(false);
      return;
    }

    const validDrafts = multiTaskDrafts.filter((d) => d.taskName.trim().length > 0);
    if (validDrafts.length === 0) {
      showNotice('error', 'Please enter at least one task name.');
      return;
    }

    let loggedCount = 0;
    for (const draft of validDrafts) {
      const trimmedTask = draft.taskName.trim();
      const parsedHours = Math.max(0, Math.min(24, Number(draft.hours) || 0));

      setPinnedRows((prev) => {
        const exists = prev.some(
          (r) => r.projectId === proj.id && r.taskName.toLowerCase() === trimmedTask.toLowerCase()
        );
        if (exists) return prev;
        return [
          ...prev,
          {
            projectId: proj.id,
            projectName: proj.name,
            clientName: proj.client,
            taskId: draft.taskId,
            taskName: trimmedTask
          }
        ];
      });

      if (parsedHours > 0) {
        addTimesheetEntry({
          userId: currentUser.id,
          projectId: proj.id,
          projectName: proj.name,
          clientName: proj.client,
          taskId: draft.taskId,
          taskName: trimmedTask,
          workDescription: draft.description.trim() || `Logged time on ${trimmedTask}`,
          date: draft.date,
          hours: parsedHours,
          status: 'Saved'
        });
        loggedCount += 1;
      }
    }

    if (loggedCount > 0) {
      showNotice(
        'success',
        `Added ${validDrafts.length} ${validDrafts.length === 1 ? 'task' : 'tasks'} (${loggedCount} with hours logged).`
      );
    } else {
      showNotice(
        'info',
        `Added ${validDrafts.length} ${validDrafts.length === 1 ? 'task row' : 'task rows'} to ${proj.name}.`
      );
    }

    setIsEntryModalOpen(false);
  };

  const handleCellCommit = (
    projectId: string,
    projectName: string,
    clientName: string,
    taskName: string,
    taskId: string | undefined,
    dateIso: string,
    dayEntries: TimesheetEntry[],
    newHours: number | null
  ) => {
    if (!currentUser) return;

    const canEditEntry = (entry: TimesheetEntry) =>
      canApproveTimesheets || entry.status !== 'Approved';

    const editableEntry = dayEntries.find(canEditEntry);

    if (newHours === null || newHours <= 0) {
      dayEntries
        .filter(canEditEntry)
        .forEach((e) => deleteTimesheetEntry(e.id));
      return;
    }

    if (editableEntry) {
      updateTimesheetEntry(editableEntry.id, {
        hours: newHours,
        status:
          editableEntry.status === 'Rejected' || (editableEntry.status === 'Submitted' && !canApproveTimesheets)
            ? 'Saved'
            : editableEntry.status
      });
    } else {
      addTimesheetEntry({
        userId: currentUser.id,
        projectId,
        projectName,
        clientName,
        taskId,
        taskName,
        workDescription: `Logged ${newHours.toFixed(1)}h for ${taskName}`,
        date: dateIso,
        hours: newHours,
        status: 'Saved'
      });
    }
  };

  const handleSubmitForApproval = () => {
    const submittable = weekEntries.filter((e) => e.status === 'Saved' || e.status === 'Rejected');
    if (weekEntries.length === 0) {
      showNotice('info', 'No entries logged for this week yet. Add hours before submitting.');
      return;
    }
    if (submittable.length === 0) {
      showNotice('info', 'All entries for this week are already submitted or approved.');
      return;
    }
    submittable.forEach((e) => updateTimesheetStatus(e.id, 'Submitted'));
    showNotice('success', `Submitted ${submittable.length} timesheet ${submittable.length === 1 ? 'entry' : 'entries'} for approval.`);
  };

  const handleCopyPreviousWeek = () => {
    if (!currentUser) return;
    const prevSet = new Set(previousWeekDays);
    const prevEntries = userEntries.filter((e) => prevSet.has(e.date) && e.hours > 0);
    if (prevEntries.length === 0) {
      showNotice('info', 'No entries found in the previous week to copy.');
      return;
    }

    let copiedCount = 0;
    for (const prev of prevEntries) {
      const idx = previousWeekDays.indexOf(prev.date);
      if (idx === -1) continue;
      const targetIso = weekDays[idx].iso;
      const alreadyExists = weekEntries.some(
        (e) =>
          e.date === targetIso &&
          e.projectId === prev.projectId &&
          e.taskName.toLowerCase() === prev.taskName.toLowerCase()
      );
      if (!alreadyExists) {
        addTimesheetEntry({
          userId: currentUser.id,
          projectId: prev.projectId,
          projectName: prev.projectName,
          clientName: prev.clientName,
          taskId: prev.taskId,
          taskName: prev.taskName,
          workDescription: prev.workDescription,
          date: targetIso,
          hours: prev.hours,
          status: 'Saved'
        });
        copiedCount += 1;
      }
    }

    if (copiedCount > 0) {
      showNotice('success', `Copied ${copiedCount} ${copiedCount === 1 ? 'entry' : 'entries'} from previous week.`);
    } else {
      showNotice('info', 'All previous week entries already exist in this week.');
    }
  };

  const handleConfirmClearWeek = () => {
    const clearable = weekEntries.filter((e) => e.status === 'Saved' || e.status === 'Rejected');
    clearable.forEach((e) => deleteTimesheetEntry(e.id));
    setIsClearConfirmOpen(false);
    if (clearable.length > 0) {
      showNotice('success', `Cleared ${clearable.length} saved ${clearable.length === 1 ? 'entry' : 'entries'} from this week.`);
    } else {
      showNotice('info', 'No editable saved entries to clear for this week.');
    }
  };

  const toggleProjectCollapse = (projectId: string) => {
    setCollapsedProjects((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
  };

  // Donut SVG geometry
  const donutRadius = 60;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let cumulativeFraction = 0;

  // Entries shown in Approvals modal
  const approvalEntries = useMemo(() => {
    const relevant = canApproveTimesheets
      ? timesheets.filter((t) => t.status === 'Submitted' || t.userId === currentUser?.id)
      : userEntries;
    return [...relevant].sort((a, b) => b.date.localeCompare(a.date));
  }, [timesheets, userEntries, canApproveTimesheets, currentUser]);

  const statusBadgeClass = (status: TimesheetEntry['status']) => {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200/70';
      case 'Submitted':
        return 'bg-blue-50 text-blue-700 border border-blue-200/70';
      case 'Rejected':
        return 'bg-rose-50 text-rose-700 border border-rose-200/70';
      default:
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200/60';
    }
  };

  const getEmployeeName = (userId: string) => {
    return users.find((u) => u.id === userId)?.name || 'Team Member';
  };

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-2.5">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs font-medium transition ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-70" aria-label="Dismiss message">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {activeTab === 'calendar' ? 'My Timesheet - Calendar View' : 'My Timesheet'}
          </h1>
          <p className="text-xs text-slate-500">
            {activeTab === 'calendar'
              ? 'Plan and log your work hours across projects'
              : 'Log your work hours across projects and tasks'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-lg h-8 px-2.5 gap-1.5 text-xs font-medium text-slate-700">
            {activeTab === 'timesheet' && (
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide pr-1 border-r border-slate-200">
                Week
              </span>
            )}
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="tabular-nums whitespace-nowrap">{weekRangeLabel}</span>
            <div className="flex items-center border-l border-slate-200 pl-1.5 ml-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-0.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition"
                title="Previous week"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="p-0.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition"
                title="Next week"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setWeekOffset(0);
              setMiniCalMonthOffset(0);
            }}
            className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg transition"
          >
            Today
          </button>

          {activeTab === 'calendar' ? (
            <button
              type="button"
              onClick={() => openAddModal()}
              className="h-8 px-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Time Entry</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitForApproval}
              className="h-8 px-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit for Approval</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                {totalWeekHours.toFixed(1)}
              </span>
              <span className="text-xs font-medium text-slate-700">Total Hours</span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">40.0 Expected Hours</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                {utilizationPct}%
              </span>
              <span className="text-xs font-medium text-slate-700">Utilization</span>
            </div>
            <div className="text-[11px] text-slate-400">Target: 80%</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                {projectsWorkedCount}
              </span>
              <span className="text-xs font-medium text-slate-700">Projects Worked</span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums truncate">
              {availableProjects.length > 0 ? `${availableProjects.length} Active Assigned` : 'Current Week'}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                {completionPct}%
              </span>
              <span className="text-xs font-medium text-slate-700">Completion</span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {filledWorkdays >= 5 ? 'All days filled' : `${filledWorkdays}/5 workdays filled`}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs + Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setActiveTab('timesheet')}
            className={`pb-2 text-xs font-semibold border-b-2 transition ${
              activeTab === 'timesheet'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {activeTab === 'calendar' ? 'List View' : 'Timesheet'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`pb-2 text-xs font-semibold border-b-2 transition ${
              activeTab === 'calendar'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Calendar View
          </button>
        </div>

        {activeTab === 'calendar' ? (
          <div className="flex flex-wrap items-center gap-2 pb-1.5">
            <select
              value={calProjectFilter}
              onChange={(e) => setCalProjectFilter(e.target.value)}
              className="h-7 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">All Projects</option>
              {availableProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={calClientFilter}
              onChange={(e) => setCalClientFilter(e.target.value)}
              className="h-7 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">All Clients</option>
              {calendarClients.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={calSpan}
              onChange={(e) => setCalSpan(e.target.value as 'Week' | 'WorkWeek')}
              className="h-7 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="Week">Week</option>
              <option value="WorkWeek">Work Week (Mon-Fri)</option>
            </select>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pb-1.5">
            <button
              type="button"
              onClick={handleCopyPreviousWeek}
              className="h-7 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Previous Week</span>
            </button>

            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(true)}
              className="h-7 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <RotateCcw className="w-3 h-3 text-slate-400" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={() => setIsApprovalsOpen(true)}
              className="h-7 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Pencil className="w-3 h-3" />
              <span>View Approvals</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content Tab: Weekly Matrix */}
      {activeTab === 'timesheet' ? (
        <div className="space-y-2.5">
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto max-h-[320px] overflow-y-auto">
            <table className="w-full text-xs border-collapse min-w-[900px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3 text-left font-semibold min-w-[250px]">Project / Task</th>
                  {weekDays.map((day) => (
                    <th
                      key={day.iso}
                      onClick={() => setEditingDayIso(day.iso)}
                      title={`Click to edit entries for ${day.fullDate}`}
                      className="py-1.5 px-1.5 text-center font-semibold w-[88px] cursor-pointer hover:bg-blue-50/70 group transition"
                    >
                      <div className="text-slate-700 inline-flex items-center justify-center gap-1 group-hover:text-blue-700">
                        <span>{day.dayShort}</span>
                        <Pencil className="w-2.5 h-2.5 text-slate-400 group-hover:text-blue-600 transition" />
                      </div>
                      <div className="text-[10px] font-medium text-slate-500 tabular-nums group-hover:text-blue-600">
                        {day.dateShort}
                      </div>
                    </th>
                  ))}
                  <th className="py-2 px-3 text-center font-semibold w-[80px]">Total</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {projectGroups.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 px-6 text-center">
                      <div className="max-w-md mx-auto">
                        <Clock className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                        <p className="text-xs font-semibold text-slate-800">No tasks or hours logged for this week</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Use &ldquo;Copy Previous Week&rdquo; or assign project tasks to start logging hours.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  projectGroups.map((group) => {
                    const isCollapsed = !!collapsedProjects[group.projectId];
                    const palette =
                      BADGE_PALETTES[getColorIndex(group.projectId + group.projectName) % BADGE_PALETTES.length];
                    const initials = getInitials(group.projectName);

                    return (
                      <React.Fragment key={group.projectId}>
                        {/* Project Header Row */}
                        <tr
                          onClick={() => toggleProjectCollapse(group.projectId)}
                          className="bg-slate-50/50 hover:bg-slate-50 cursor-pointer transition"
                        >
                          <td colSpan={8} className="py-1.5 px-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-slate-400">
                                  {isCollapsed ? (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </span>
                                <span
                                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${palette}`}
                                >
                                  {initials}
                                </span>
                                <div className="min-w-0 flex items-baseline gap-2">
                                  <span className="text-xs font-bold text-slate-900 truncate">{group.projectName}</span>
                                  <span className="text-[11px] text-slate-500 truncate">{group.clientName}</span>
                                </div>
                              </div>

                              <div
                                className="flex items-center gap-1.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCollapsedProjects((prev) => ({ ...prev, [group.projectId]: false }));
                                    setInlineAddProjectId((curr) =>
                                      curr === group.projectId ? null : group.projectId
                                    );
                                    setInlineTaskInput('');
                                  }}
                                  className="px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-md inline-flex items-center gap-1 transition"
                                  title={`Quick-add multiple tasks inline under ${group.projectName}`}
                                >
                                  <ListPlus className="w-3 h-3" />
                                  <span>Quick Add</span>
                                </button>
                              </div>
                            </div>
                          </td>
                          <td className="py-1.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                            {group.projectTotal.toFixed(1)}
                          </td>
                        </tr>

                        {/* Task Rows */}
                        {!isCollapsed &&
                          group.tasks.map((task) => (
                            <tr key={task.key} className="hover:bg-slate-50/50 transition group">
                              <td className="py-1 pl-11 pr-3 text-xs text-slate-700 font-medium">
                                <div className="truncate max-w-[250px]" title={task.taskName}>
                                  {task.taskName}
                                </div>
                              </td>
                              {weekDays.map((day) => {
                                const dayEntries = task.entriesByDate[day.iso] || [];
                                const daySum = dayEntries.reduce((s, e) => s + Number(e.hours || 0), 0);
                                const hasLockedOnly =
                                  !canApproveTimesheets &&
                                  dayEntries.length > 0 &&
                                  dayEntries.every((e) => e.status === 'Approved');

                                return (
                                  <td key={day.iso} className="py-1 px-1 text-center">
                                    <DayCellInput
                                      value={dayEntries.length > 0 ? daySum : null}
                                      locked={hasLockedOnly}
                                      onCommit={(newHours) =>
                                        handleCellCommit(
                                          group.projectId,
                                          group.projectName,
                                          group.clientName,
                                          task.taskName,
                                          task.taskId,
                                          day.iso,
                                          dayEntries,
                                          newHours
                                        )
                                      }
                                    />
                                  </td>
                                );
                              })}
                              <td className="py-1 px-3 text-center font-semibold text-slate-800 tabular-nums">
                                {task.rowTotal.toFixed(1)}
                              </td>
                            </tr>
                          ))}

                        {/* Inline Rapid Multi-Task Adder Row */}
                        {!isCollapsed && inlineAddProjectId === group.projectId && (
                          <tr className="bg-blue-50/40">
                            <td colSpan={9} className="py-1.5 pl-11 pr-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  autoFocus
                                  value={inlineTaskInput}
                                  onChange={(e) => setInlineTaskInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleInlineAddTask(
                                        group.projectId,
                                        group.projectName,
                                        group.clientName,
                                        inlineTaskInput
                                      );
                                    } else if (e.key === 'Escape') {
                                      setInlineAddProjectId(null);
                                      setInlineTaskInput('');
                                    }
                                  }}
                                  placeholder="Type task name and press Enter to add multiple tasks..."
                                  className="flex-1 min-w-[220px] max-w-sm px-2.5 py-1 bg-white border border-blue-300 rounded-md text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineAddProjectId(null);
                                    setInlineTaskInput('');
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                                >
                                  Done
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}

                {/* Total Hours Footer Row */}
                <tr className="border-t border-slate-200 bg-white sticky bottom-0 z-10 shadow-[0_-1px_0_0_rgba(226,232,240,1)]">
                  <td className="py-2 pl-11 pr-3 font-bold text-slate-900 text-xs bg-white">Total Hours</td>
                  {weekDays.map((day) => (
                    <td
                      key={day.iso}
                      className="py-2 px-1.5 text-center font-bold text-slate-900 tabular-nums bg-blue-50 border-l border-white"
                    >
                      {(dayTotals[day.iso] || 0).toFixed(1)}
                    </td>
                  ))}
                  <td className="py-2 px-3 text-center font-bold text-slate-900 tabular-nums bg-blue-50 border-l border-white">
                    {totalWeekHours.toFixed(1)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Calendar View Tab matching mockup 20.3 */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Left 9 Cols: Hourly Time Grid + Bottom Unscheduled Tasks & Recent Entries */}
          <div className="lg:col-span-9 space-y-3">
            {/* Weekly Time-Grid Calendar (9 AM - 6 PM) */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              {(() => {
                const displayDays = calSpan === 'WorkWeek' ? weekDays.slice(0, 5) : weekDays;
                const todayIso = formatLocalIso(new Date());
                const hourSlots = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
                const slotColors = [
                  'bg-violet-50 border-violet-200 text-violet-900',
                  'bg-blue-50 border-blue-200 text-blue-900',
                  'bg-emerald-50 border-emerald-200 text-emerald-900',
                  'bg-amber-50 border-amber-200 text-amber-900',
                  'bg-rose-50 border-rose-200 text-rose-900'
                ];
                const formatSlotHour = (hFloat: number) => {
                  const whole = Math.floor(hFloat);
                  const mins = Math.round((hFloat - whole) * 60);
                  const h24 = ((whole % 24) + 24) % 24;
                  const h12 = h24 > 12 ? h24 - 12 : h24 === 0 ? 12 : h24;
                  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
                };

                return (
                  <div className="min-w-[820px]">
                    {/* Grid Header */}
                    <div
                      className="grid border-b border-slate-200 bg-slate-50/70"
                      style={{
                        gridTemplateColumns: `68px repeat(${displayDays.length}, minmax(0, 1fr))`
                      }}
                    >
                      <div className="py-3 px-2 text-center text-[11px] font-semibold text-slate-500 border-r border-slate-200">
                        Time
                      </div>
                      {displayDays.map((day) => {
                        const isToday = day.iso === todayIso;
                        return (
                          <div
                            key={day.iso}
                            className={`py-2.5 px-2 text-center border-r last:border-r-0 border-slate-200 ${
                              isToday ? 'bg-blue-50/80' : ''
                            }`}
                          >
                            <div
                              className={`text-xs font-bold ${
                                isToday ? 'text-blue-700' : 'text-slate-800'
                              }`}
                            >
                              {day.dayShort}
                            </div>
                            <div
                              className={`text-[11px] tabular-nums ${
                                isToday ? 'text-blue-600 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {day.dateShort}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Grid Body */}
                    <div
                      className="grid relative"
                      style={{
                        gridTemplateColumns: `68px repeat(${displayDays.length}, minmax(0, 1fr))`
                      }}
                    >
                      {/* Time axis */}
                      <div className="border-r border-slate-200 bg-slate-50/30">
                        {hourSlots.map((hr) => (
                          <div
                            key={hr}
                            className="h-9 px-2 flex items-start justify-end pt-1 text-[10px] font-medium text-slate-400 border-b border-slate-100 last:border-b-0 tabular-nums"
                          >
                            {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                          </div>
                        ))}
                      </div>

                      {/* Day columns */}
                      {displayDays.map((day) => {
                        const dayItems = calendarFilteredWeekEntries.filter((e) => e.date === day.iso);
                        let cursorHour = 9;

                        return (
                          <div
                            key={day.iso}
                            className="relative border-r last:border-r-0 border-slate-200 min-h-[360px]"
                          >
                            {/* Hour background lines */}
                            {hourSlots.map((hr) => (
                              <div
                                key={hr}
                                className="h-9 border-b border-slate-100 last:border-b-0"
                              />
                            ))}

                            {/* Positioned entry blocks */}
                            <div className="absolute inset-1 flex flex-col gap-1">
                              {dayItems.map((item) => {
                                const startH = cursorHour;
                                const duration = Math.max(0.75, Math.min(8, Number(item.hours || 1)));
                                cursorHour = Math.min(18, startH + duration + (startH < 12 && startH + duration >= 12 ? 1 : 0));
                                const colorClass =
                                  slotColors[getColorIndex(item.projectId) % slotColors.length];
                                const heightPx = Math.max(34, Math.round(duration * 34));
                                const isLocked = !canApproveTimesheets && item.status === 'Approved';

                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      if (!isLocked) openEditModal(item);
                                    }}
                                    style={{ minHeight: `${heightPx}px` }}
                                    className={`w-full text-left px-2 py-1 rounded-lg border transition hover:shadow-xs flex flex-col justify-between overflow-hidden ${colorClass} ${
                                      isLocked ? 'opacity-85 cursor-default' : 'cursor-pointer'
                                    }`}
                                    title={`${item.taskName} (${item.hours.toFixed(1)} hrs)`}
                                  >
                                    <div className="text-[9px] font-medium opacity-75 tabular-nums truncate">
                                      {formatSlotHour(startH)} - {formatSlotHour(startH + duration)}
                                    </div>
                                    <div className="text-[11px] font-bold leading-tight truncate">
                                      {item.taskName}
                                    </div>
                                    <div className="text-[9px] opacity-80 truncate">{item.projectName}</div>
                                  </button>
                                );
                              })}

                              <button
                                type="button"
                                onClick={() => openAddModal(day.iso)}
                                className="flex-1 min-h-[34px] border border-dashed border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 rounded-lg text-[10px] font-medium text-slate-400 hover:text-blue-600 flex flex-col items-center justify-center gap-0.5 transition"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Hours</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Bottom Cards Row: Unscheduled Tasks + Recent Time Entries */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
              {/* Unscheduled Tasks */}
              <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-bold text-slate-900">Unscheduled Tasks</h2>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold tabular-nums">
                      {unscheduledTasks.length}
                    </span>
                  </div>
                  {unscheduledTasks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllUnscheduled((v) => !v)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      {showAllUnscheduled ? 'Show Less' : 'View All'}
                    </button>
                  )}
                </div>

                {unscheduledTasks.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    All assigned tasks have hours scheduled this week.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                          <th className="py-1.5 pr-2 text-left">Task</th>
                          <th className="py-1.5 px-2 text-left">Project</th>
                          <th className="py-1.5 px-2 text-center">Priority</th>
                          <th className="py-1.5 px-2 text-center">Est. Hrs</th>
                          <th className="py-1.5 pl-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(showAllUnscheduled ? unscheduledTasks : unscheduledTasks.slice(0, 4)).map((task) => (
                          <tr key={`${task.projectId}-${task.id}`} className="hover:bg-slate-50/60">
                            <td className="py-1.5 pr-2 font-medium text-slate-800 max-w-[170px] truncate">
                              {task.name}
                            </td>
                            <td className="py-1.5 px-2 text-slate-600 max-w-[120px] truncate">
                              {task.projectName}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  task.priority === 'High'
                                    ? 'bg-rose-50 text-rose-700'
                                    : task.priority === 'Medium'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {task.priority}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-center font-semibold text-slate-800 tabular-nums">
                              {task.estimatedHours.toFixed(1)}
                            </td>
                            <td className="py-1.5 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  openAddModal(undefined, task.projectId, {
                                    id: task.id,
                                    name: task.name,
                                    hours: Math.min(4, Math.max(1, task.estimatedHours))
                                  })
                                }
                                className="px-2 py-0.5 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-blue-600 font-semibold text-[11px] rounded-md transition"
                              >
                                Log Time
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Time Entries */}
              <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-bold text-slate-900">Recent Time Entries</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('timesheet')}
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    View All
                  </button>
                </div>

                {userEntries.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400">No entries logged yet.</div>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                        <th className="py-1.5 pr-2 text-left">Date</th>
                        <th className="py-1.5 px-2 text-left">Task</th>
                        <th className="py-1.5 pl-2 text-right">Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {userEntries.slice(0, 4).map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/60">
                          <td className="py-1.5 pr-2 text-slate-600 whitespace-nowrap tabular-nums">
                            {formatDisplayDate(entry.date)}
                          </td>
                          <td className="py-1.5 px-2 text-slate-800 font-medium max-w-[140px] truncate">
                            {entry.taskName}
                          </td>
                          <td className="py-1.5 pl-2 text-right font-bold text-slate-900 tabular-nums">
                            {entry.hours.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

          {/* Right 3 Cols: Mini Monthly Calendar + My Projects + Weekly Summary */}
          <div className="lg:col-span-3 space-y-3">
            {/* Mini Monthly Calendar */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{miniCalData.monthLabel}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMiniCalMonthOffset((o) => o - 1)}
                    className="p-0.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMiniCalMonthOffset((o) => o + 1)}
                    className="p-0.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-slate-400">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-0.5">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
                {miniCalData.cells.map((cell) => {
                  const inActiveWeek = weekIsoSet.has(cell.iso);
                  const isToday = cell.iso === formatLocalIso(new Date());
                  const hasHours = userEntries.some((e) => e.date === cell.iso && e.hours > 0);
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => jumpToDateWeek(cell.iso)}
                      className={`h-6 rounded-md font-medium tabular-nums transition relative ${
                        isToday
                          ? 'bg-blue-600 text-white font-bold'
                          : inActiveWeek
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : cell.inMonth
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {cell.dayNum}
                      {hasHours && !isToday && (
                        <span className="w-1 h-1 rounded-full bg-blue-500 absolute bottom-0.5 left-1/2 -translate-x-1/2" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* My Projects Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">My Projects</h3>
                {calProjectFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setCalProjectFilter('ALL')}
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    Show All
                  </button>
                )}
              </div>

              <div className="space-y-1 max-h-[160px] overflow-y-auto">
                {availableProjects.map((proj, idx) => {
                  const isSelected = calProjectFilter === proj.id;
                  const dotColor = CHART_COLORS[idx % CHART_COLORS.length];
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() =>
                        setCalProjectFilter((curr) => (curr === proj.id ? 'ALL' : proj.id))
                      }
                      className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 transition ${
                        isSelected ? 'bg-blue-50/80 ring-1 ring-blue-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{proj.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{proj.client}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weekly Summary Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <h3 className="text-xs font-bold text-slate-900">Weekly Summary</h3>
              {projectSummary.length === 0 ? (
                <div className="text-[11px] text-slate-400 py-2">No hours logged this week.</div>
              ) : (
                <div className="space-y-1.5">
                  {projectSummary.map((item) => (
                    <div key={item.projectId} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-slate-700 font-medium truncate">{item.projectName}</span>
                      </div>
                      <div className="flex items-center gap-1.5 tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">{item.hours.toFixed(1)}h</span>
                        <span className="text-slate-400 text-[11px] w-8 text-right">{item.pct}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-900 tabular-nums">
                <span>Total Hours</span>
                <div className="flex items-center gap-1.5">
                  <span>{totalWeekHours.toFixed(1)} hrs</span>
                  <span className="text-slate-500 w-8 text-right">{totalWeekHours > 0 ? '100%' : '0%'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Two-Column Section: Recent Entries & Summary Donut (List View Only) */}
      {activeTab === 'timesheet' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Recent Timesheet Entries */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-bold text-slate-900">Recent Timesheet Entries</h2>
            {userEntries.length > 0 && (
              <span className="text-[11px] text-slate-500 tabular-nums">
                Showing {Math.min(userEntries.length, 5)} of {userEntries.length}
              </span>
            )}
          </div>

          {userEntries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
              <Clock className="w-6 h-6 text-slate-300 mb-1.5" />
              <p className="text-xs font-medium text-slate-600">No timesheet entries recorded yet.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Enter hours directly in the table above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-y border-slate-200 text-slate-600 font-semibold text-[11px]">
                    <th className="py-1.5 px-2.5 text-left">Date</th>
                    <th className="py-1.5 px-2.5 text-left">Project</th>
                    <th className="py-1.5 px-2.5 text-left">Task</th>
                    <th className="py-1.5 px-2.5 text-left">Hours</th>
                    <th className="py-1.5 px-2.5 text-center">Status</th>
                    <th className="py-1.5 px-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {userEntries.slice(0, 5).map((entry) => {
                    const isLocked = !canApproveTimesheets && entry.status === 'Approved';
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(entry.date)}
                        </td>
                        <td className="py-1.5 px-2.5 font-medium text-slate-800 max-w-[140px] truncate">
                          {entry.projectName}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600 max-w-[160px] truncate">
                          {entry.taskName}
                        </td>
                        <td className="py-1.5 px-2.5 font-semibold text-slate-900 tabular-nums">
                          {entry.hours.toFixed(1)}
                        </td>
                        <td className="py-1.5 px-2.5 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(
                              entry.status
                            )}`}
                          >
                            {entry.status}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => openEditModal(entry)}
                              title={isLocked ? 'Approved entries cannot be edited' : 'Edit entry'}
                              className="p-1 text-blue-600 hover:bg-blue-50 rounded disabled:opacity-40 disabled:cursor-not-allowed transition"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                deleteTimesheetEntry(entry.id);
                                showNotice('success', 'Timesheet entry deleted.');
                              }}
                              title={isLocked ? 'Approved entries cannot be deleted' : 'Delete entry'}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded disabled:opacity-40 disabled:cursor-not-allowed transition"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Timesheet Summary Donut Chart */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col">
          <h2 className="text-xs font-bold text-slate-900 mb-2">Timesheet Summary</h2>

          <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-4 py-1">
            {/* SVG Donut */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-32 h-32 -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={donutRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="22"
                />
                {totalWeekHours > 0 &&
                  projectSummary.map((item) => {
                    const fraction = item.hours / totalWeekHours;
                    const gap = projectSummary.length > 1 ? 2.5 : 0;
                    const segLength = Math.max(0, fraction * donutCircumference - gap);
                    const dashOffset = -cumulativeFraction * donutCircumference;
                    cumulativeFraction += fraction;

                    return (
                      <circle
                        key={item.projectId}
                        cx="80"
                        cy="80"
                        r={donutRadius}
                        fill="none"
                        stroke={item.color}
                        strokeWidth="22"
                        strokeDasharray={`${segLength} ${donutCircumference}`}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-lg font-bold text-slate-900 tabular-nums leading-none">
                  {totalWeekHours.toFixed(1)}
                </span>
                <span className="text-[10px] font-medium text-slate-500 mt-0.5">Hours</span>
              </div>
            </div>

            {/* Project Legend */}
            <div className="flex-1 w-full space-y-2 min-w-0 max-h-[150px] overflow-y-auto">
              {projectSummary.length === 0 ? (
                <div className="text-xs text-slate-500 text-center sm:text-left">
                  No hours logged for the selected week. Add hours to view project distribution.
                </div>
              ) : (
                projectSummary.map((item) => (
                  <div key={item.projectId} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-slate-700 font-medium truncate" title={item.projectName}>
                        {item.projectName}
                      </span>
                    </div>
                    <span className="text-slate-900 font-semibold tabular-nums whitespace-nowrap">
                      {item.hours.toFixed(1)} ({item.pct}%)
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Modal: Add Multiple Tasks / Edit Single Entry */}
      {isEntryModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div
            className={`bg-white rounded-2xl w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] flex flex-col ${
              editingEntry ? 'max-w-md overflow-y-auto' : 'max-w-2xl'
            }`}
          >
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editingEntry ? 'Edit Timesheet Entry' : 'Add Multiple Tasks to Timesheet'}
                </h3>
                {!editingEntry && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Select existing project tasks or add multiple custom tasks at once. Leave hours at 0 to fill later in the grid.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingEntry ? (
              <form onSubmit={handleSaveEntryModal} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                  <select
                    value={modalProjectId}
                    onChange={(e) => {
                      setModalProjectId(e.target.value);
                      setModalTaskId(undefined);
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  >
                    {availableProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.client})
                      </option>
                    ))}
                    {availableProjects.length === 0 && (
                      <option value="proj_general">Internal Tools (Internal)</option>
                    )}
                  </select>
                </div>

                {selectedModalProject && selectedModalProject.tasks.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Choose Existing Task (Optional)
                    </label>
                    <select
                      value={modalTaskId || ''}
                      onChange={(e) => {
                        const t = selectedModalProject.tasks.find((item) => item.id === e.target.value);
                        if (t) {
                          setModalTaskId(t.id);
                          setModalTaskName(t.name);
                        } else {
                          setModalTaskId(undefined);
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                    >
                      <option value="">-- Custom task name below --</option>
                      {selectedModalProject.tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Task / Deliverable</label>
                  <input
                    type="text"
                    required
                    value={modalTaskName}
                    onChange={(e) => {
                      setModalTaskName(e.target.value);
                      setModalTaskId(undefined);
                    }}
                    placeholder="e.g. Data pipeline development"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={modalDate}
                      onChange={(e) => setModalDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Hours</label>
                    <input
                      type="number"
                      min="0"
                      max="24"
                      step="0.5"
                      required
                      value={modalHours}
                      onChange={(e) => setModalHours(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Description</label>
                  <textarea
                    rows={2}
                    value={modalDescription}
                    onChange={(e) => setModalDescription(e.target.value)}
                    placeholder="Summary of work completed..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEntryModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-lg transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveEntryModal} className="flex flex-col flex-1 min-h-0 space-y-4">
                <div className="shrink-0 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                    <select
                      value={modalProjectId}
                      onChange={(e) => setModalProjectId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                    >
                      {availableProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.client})
                        </option>
                      ))}
                      {availableProjects.length === 0 && (
                        <option value="proj_general">Internal Tools (Internal)</option>
                      )}
                    </select>
                  </div>

                  {/* Quick-select multiple tasks from project DB */}
                  {selectedModalProject && selectedModalProject.tasks.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-slate-700 mb-1.5">
                        Quick-Add Project Tasks (Click to add multiple)
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
                        {selectedModalProject.tasks.map((t) => {
                          const alreadyAdded = multiTaskDrafts.some(
                            (d) => d.taskId === t.id || d.taskName.trim().toLowerCase() === t.name.toLowerCase()
                          );
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                if (alreadyAdded) return;
                                setMultiTaskDrafts((prev) => {
                                  const emptyIdx = prev.findIndex((d) => !d.taskName.trim());
                                  if (emptyIdx !== -1) {
                                    const copy = [...prev];
                                    copy[emptyIdx] = { ...copy[emptyIdx], taskId: t.id, taskName: t.name };
                                    return copy;
                                  }
                                  return [
                                    ...prev,
                                    {
                                      ...createBlankDraft(modalDate),
                                      taskId: t.id,
                                      taskName: t.name
                                    }
                                  ];
                                });
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition inline-flex items-center gap-1 ${
                                alreadyAdded
                                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-600'
                              }`}
                            >
                              {alreadyAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                              <span>{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Multiple Task Draft Rows */}
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                  {multiTaskDrafts.map((draft, idx) => (
                    <div
                      key={draft.key}
                      className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500">Task #{idx + 1}</span>
                        {multiTaskDrafts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setMultiTaskDrafts((prev) => prev.filter((item) => item.key !== draft.key))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                            title="Remove task row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-6">
                          <input
                            type="text"
                            value={draft.taskName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMultiTaskDrafts((prev) =>
                                prev.map((item) =>
                                  item.key === draft.key ? { ...item, taskId: undefined, taskName: val } : item
                                )
                              );
                            }}
                            placeholder="Task name (e.g. API Integration)"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <input
                            type="date"
                            value={draft.date}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMultiTaskDrafts((prev) =>
                                prev.map((item) => (item.key === draft.key ? { ...item, date: val } : item))
                              );
                            }}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min="0"
                            max="24"
                            step="0.5"
                            value={draft.hours}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMultiTaskDrafts((prev) =>
                                prev.map((item) => (item.key === draft.key ? { ...item, hours: val } : item))
                              );
                            }}
                            placeholder="Hrs"
                            title="Hours (optional, 0 to add row only)"
                            className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-center tabular-nums focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setMultiTaskDrafts((prev) => [...prev, createBlankDraft(modalDate)])}
                    className="w-full py-2 border border-dashed border-blue-300 hover:border-blue-500 hover:bg-blue-50/50 text-blue-600 font-semibold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another Task Row</span>
                  </button>
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-200 shrink-0">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition"
                  >
                    Add {multiTaskDrafts.filter((d) => d.taskName.trim()).length || 1}{' '}
                    {multiTaskDrafts.filter((d) => d.taskName.trim()).length === 1 ? 'Task' : 'Tasks'} to Timesheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEntryModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-lg transition"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Clear Saved Week Entries Confirmation */}
      {isClearConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Clear Saved Hours?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will remove all editable <strong>Saved</strong> and <strong>Rejected</strong> entries for{' '}
              <span className="font-semibold">{weekRangeLabel}</span>. Submitted or approved entries will remain untouched.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClearWeek}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition"
              >
                Clear Week
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: View Approvals */}
      {isApprovalsOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[82vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Timesheet Approvals</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {canApproveTimesheets
                    ? 'Review submitted timesheets and manage approval status'
                    : 'Track the approval status of your submitted timesheet entries'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsApprovalsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {approvalEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No timesheet entries available for approval review.
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 font-semibold">
                      {canApproveTimesheets && <th className="py-2.5 px-3 text-left">Employee</th>}
                      <th className="py-2.5 px-3 text-left">Date</th>
                      <th className="py-2.5 px-3 text-left">Project / Task</th>
                      <th className="py-2.5 px-3 text-center">Hours</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      {canApproveTimesheets && <th className="py-2.5 px-3 text-center">Decision</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {approvalEntries.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60">
                        {canApproveTimesheets && (
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            {getEmployeeName(item.userId)}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(item.date)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{item.projectName}</div>
                          <div className="text-[11px] text-slate-500">{item.taskName}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                          {item.hours.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusBadgeClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        {canApproveTimesheets && (
                          <td className="py-2.5 px-3 text-center">
                            {item.status === 'Submitted' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateTimesheetStatus(item.id, 'Approved')}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition"
                                >
                                  <Check className="w-3 h-3" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateTimesheetStatus(item.id, 'Rejected')}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition"
                                >
                                  <X className="w-3 h-3" />
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit All Entries for Selected Day */}
      {editingDayIso && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[82vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Edit Day Timesheet — {formatDisplayDate(editingDayIso)}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Total logged: {(dayTotals[editingDayIso] || 0).toFixed(1)} hrs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDayIso(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              {weekEntries.filter((e) => e.date === editingDayIso).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No hours logged for {formatDisplayDate(editingDayIso)} yet.
                </div>
              ) : (
                weekEntries
                  .filter((e) => e.date === editingDayIso)
                  .map((entry) => {
                    const locked = !canApproveTimesheets && entry.status === 'Approved';
                    return (
                      <div
                        key={entry.id}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">{entry.projectName}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadgeClass(
                                entry.status
                              )}`}
                            >
                              {entry.status}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-slate-700 truncate">{entry.taskName}</div>
                          {entry.workDescription && (
                            <div className="text-[11px] text-slate-500 truncate">{entry.workDescription}</div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min="0.5"
                            max="24"
                            step="0.5"
                            disabled={locked}
                            value={entry.hours}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(24, Number(e.target.value) || 0));
                              updateTimesheetEntry(entry.id, {
                                hours: val,
                                status:
                                  entry.status === 'Submitted' && !canApproveTimesheets
                                    ? 'Saved'
                                    : entry.status
                              });
                            }}
                            className="w-20 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-center tabular-nums disabled:bg-slate-100"
                          />
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setEditingDayIso(null);
                              openEditModal(entry);
                            }}
                            className="px-2.5 py-1.5 bg-white hover:bg-blue-50 border border-slate-200 text-blue-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => deleteTimesheetEntry(entry.id)}
                            className="p-1.5 bg-white hover:bg-rose-50 border border-slate-200 text-rose-500 rounded-lg disabled:opacity-40"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const target = editingDayIso;
                  setEditingDayIso(null);
                  openAddModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Entry for Day</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingDayIso(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
