import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Project, Task, TaskType } from '../../types';
import { UserAvatar } from '../UserAvatar';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit2,
  FileText,
  FolderGit2,
  Layers,
  ListChecks,
  Maximize2,
  MoreHorizontal,
  MoreVertical,
  Paperclip,
  PlayCircle,
  Plus,
  Search,
  Send,
  Trash2,
  X
} from 'lucide-react';

interface ProjectTasksTabProps {
  project: Project;
  canManage: boolean;
  onOpenTaskDetail: (task: Task) => void;
}

const STATUS_COLORS: Record<string, { hex: string; badge: string; label: string }> = {
  Completed: { hex: '#10B981', badge: 'bg-emerald-50 text-emerald-700', label: 'Completed' },
  'In Progress': { hex: '#2563EB', badge: 'bg-blue-50 text-blue-700', label: 'In Progress' },
  Planned: { hex: '#8B5CF6', badge: 'bg-violet-50 text-violet-700', label: 'Not Started' },
  'In Review': { hex: '#F59E0B', badge: 'bg-amber-50 text-amber-700', label: 'In Review' },
  Overdue: { hex: '#EF4444', badge: 'bg-rose-50 text-rose-700', label: 'Overdue' }
};

const PRIORITY_COLORS: Record<string, { hex: string; badge: string }> = {
  High: { hex: '#EF4444', badge: 'bg-rose-50 text-rose-700' },
  Medium: { hex: '#F59E0B', badge: 'bg-amber-50 text-amber-700' },
  Low: { hex: '#10B981', badge: 'bg-emerald-50 text-emerald-700' }
};

const TYPE_BAR_COLORS = [
  'bg-blue-600',
  'bg-blue-400',
  'bg-sky-400',
  'bg-indigo-400',
  'bg-violet-300',
  'bg-purple-300'
];

const TASK_TYPES: TaskType[] = [
  'Development',
  'Testing',
  'Optimization',
  'Documentation',
  'Support',
  'Training',
  'Deployment',
  'Infrastructure',
  'Design',
  'Analytics',
  'Security'
];

function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

interface DonutSlice {
  label: string;
  count: number;
  pct: number;
  color: string;
}

const InsightsDonut: React.FC<{
  slices: DonutSlice[];
  centerValue: number;
  centerLabel: string;
}> = ({ slices, centerValue, centerLabel }) => {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  let cumulative = 0;

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 120 120" className="w-24 h-24 -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="14" />
          {total > 0 &&
            slices
              .filter((s) => s.count > 0)
              .map((slice) => {
                const fraction = slice.count / total;
                const gap = slices.filter((s) => s.count > 0).length > 1 ? 2 : 0;
                const segLength = Math.max(0, fraction * circumference - gap);
                const offset = -cumulative * circumference;
                cumulative += fraction;

                return (
                  <circle
                    key={slice.label}
                    cx="60"
                    cy="60"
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
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-base font-bold text-slate-900 tabular-nums leading-none">
            {centerValue}
          </span>
          <span className="text-[10px] font-medium text-slate-500 mt-0.5">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-1.5">
        {slices.map((slice) => (
          <div key={slice.label} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-slate-600 truncate">{slice.label}</span>
            </div>
            <span className="font-semibold text-slate-900 tabular-nums whitespace-nowrap">
              {slice.count} <span className="text-slate-400 font-normal">({slice.pct}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProjectTasksTab: React.FC<ProjectTasksTabProps> = ({
  project,
  canManage,
  onOpenTaskDetail
}) => {
  const {
    currentUser,
    users,
    timesheets,
    activities,
    addTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
    addTaskComment,
    addTimesheetEntry
  } = useApp();

  const isEmployee = currentUser?.role === 'EMPLOYEE';
  const scopedTasks = useMemo(
    () => (isEmployee ? project.tasks.filter((t) => t.assignedToId === currentUser?.id) : project.tasks),
    [project.tasks, isEmployee, currentUser?.id]
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dueFilter, setDueFilter] = useState('All');

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(() => scopedTasks[0]?.id || null);
  const [hasDismissedDrawer, setHasDismissedDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'Details' | 'Comments' | 'Attachments' | 'Activity'>('Details');
  const [checkedTaskIds, setCheckedTaskIds] = useState<string[]>([]);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [isDrawerMoreOpen, setIsDrawerMoreOpen] = useState(false);

  const [commentInput, setCommentInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Add / Edit Task Modal
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskName, setTaskName] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('Development');
  const [taskPriority, setTaskPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const [taskStartDate, setTaskStartDate] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskEstimatedHours, setTaskEstimatedHours] = useState('8');
  const [taskStatus, setTaskStatus] = useState<Task['status']>('Planned');
  const [taskProgress, setTaskProgress] = useState('0');
  const [taskLabelsInput, setTaskLabelsInput] = useState('');

  // Log Time Modal
  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [logTaskId, setLogTaskId] = useState('');
  const [logTaskName, setLogTaskName] = useState('');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [logHours, setLogHours] = useState('2.0');
  const [logDescription, setLogDescription] = useState('');

  useEffect(() => {
    if (hasDismissedDrawer) return;
    if (scopedTasks.length === 0) {
      setSelectedTaskId(null);
      return;
    }
    if (!selectedTaskId || !scopedTasks.some((t) => t.id === selectedTaskId)) {
      setSelectedTaskId(scopedTasks[0].id);
    }
  }, [scopedTasks, selectedTaskId, hasDismissedDrawer]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const selectedTask = useMemo(
    () => scopedTasks.find((t) => t.id === selectedTaskId) || null,
    [scopedTasks, selectedTaskId]
  );

  const canEditTask = (task: Task) => !isEmployee && (canManage || task.assignedToId === currentUser?.id);

  const kpiStats = useMemo(() => {
    const tasks = scopedTasks;
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress' || t.status === 'In Review').length;
    const notStarted = tasks.filter((t) => t.status === 'Planned').length;
    const overdue = tasks.filter((t) => t.status === 'Overdue').length;
    const progressPct =
      total > 0
        ? Math.round(
            tasks.reduce((sum, t) => sum + (t.status === 'Completed' ? 100 : t.progress || 0), 0) / total
          )
        : 0;
    return { total, completed, inProgress, notStarted, overdue, progressPct };
  }, [scopedTasks]);

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of scopedTasks) {
      if (t.assignedToId || t.assignedToName) {
        map.set(t.assignedToId || t.assignedToName, t.assignedToName || 'Unassigned');
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [scopedTasks]);

  const typeOptions = useMemo(
    () => Array.from(new Set(scopedTasks.map((t) => t.type).filter(Boolean))),
    [scopedTasks]
  );

  const filteredTasks = useMemo(() => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const weekEnd = todayStart + 7 * 86400000;
    const monthEnd = todayStart + 30 * 86400000;

    return scopedTasks.filter((t) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
      const matchesAssignee =
        assigneeFilter === 'All' || (t.assignedToId || t.assignedToName) === assigneeFilter;
      const matchesType = typeFilter === 'All' || t.type === typeFilter;

      let matchesDue = true;
      if (dueFilter !== 'All') {
        const dueMs = t.dueDate ? new Date(`${t.dueDate}T00:00:00`).getTime() : NaN;
        if (dueFilter === 'Overdue') {
          matchesDue = t.status === 'Overdue' || (!Number.isNaN(dueMs) && dueMs < todayStart && t.status !== 'Completed');
        } else if (dueFilter === 'ThisWeek') {
          matchesDue = !Number.isNaN(dueMs) && dueMs >= todayStart && dueMs <= weekEnd;
        } else if (dueFilter === 'ThisMonth') {
          matchesDue = !Number.isNaN(dueMs) && dueMs >= todayStart && dueMs <= monthEnd;
        }
      }

      return matchesSearch && matchesStatus && matchesAssignee && matchesType && matchesDue;
    });
  }, [scopedTasks, searchTerm, statusFilter, assigneeFilter, typeFilter, dueFilter]);

  const statusSlices: DonutSlice[] = useMemo(() => {
    const total = scopedTasks.length;
    const pct = (c: number) => (total > 0 ? Math.round((c / total) * 100) : 0);
    return [
      { label: 'Completed', count: kpiStats.completed, pct: pct(kpiStats.completed), color: STATUS_COLORS.Completed.hex },
      { label: 'In Progress', count: kpiStats.inProgress, pct: pct(kpiStats.inProgress), color: STATUS_COLORS['In Progress'].hex },
      { label: 'Not Started', count: kpiStats.notStarted, pct: pct(kpiStats.notStarted), color: STATUS_COLORS.Planned.hex },
      { label: 'Overdue', count: kpiStats.overdue, pct: pct(kpiStats.overdue), color: STATUS_COLORS.Overdue.hex }
    ];
  }, [scopedTasks.length, kpiStats]);

  const typeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of scopedTasks) {
      map.set(t.type, (map.get(t.type) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);
  }, [scopedTasks]);

  const prioritySlices: DonutSlice[] = useMemo(() => {
    const total = scopedTasks.length;
    const high = scopedTasks.filter((t) => t.priority === 'High').length;
    const medium = scopedTasks.filter((t) => t.priority === 'Medium').length;
    const low = scopedTasks.filter((t) => t.priority === 'Low').length;
    const pct = (c: number) => (total > 0 ? Math.round((c / total) * 100) : 0);
    return [
      { label: 'High', count: high, pct: pct(high), color: PRIORITY_COLORS.High.hex },
      { label: 'Medium', count: medium, pct: pct(medium), color: PRIORITY_COLORS.Medium.hex },
      { label: 'Low', count: low, pct: pct(low), color: PRIORITY_COLORS.Low.hex }
    ];
  }, [scopedTasks]);

  const projectActivities = useMemo(
    () => activities.filter((a) => a.projectId === project.id),
    [activities, project.id]
  );

  const getLoggedHoursForTask = (task: Task) => {
    const fromTimesheets = timesheets
      .filter(
        (ts) =>
          ts.projectId === project.id &&
          ((ts.taskId && ts.taskId === task.id) || ts.taskName.toLowerCase() === task.name.toLowerCase())
      )
      .reduce((sum, ts) => sum + Number(ts.hours || 0), 0);
    return Math.max(task.loggedHours || 0, fromTimesheets);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setAssigneeFilter('All');
    setTypeFilter('All');
    setDueFilter('All');
  };

  const handleStatusChange = async (task: Task, nextStatus: Task['status']) => {
    if (isEmployee || !canEditTask(task)) return;
    setErrorMsg(null);
    try {
      await updateTaskStatus(project.id, task.id, nextStatus);
      setNotice(`Updated ${task.id} status to ${STATUS_COLORS[nextStatus]?.label || nextStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update task status.');
    }
  };

  const handleBulkStatusUpdate = async (nextStatus: Task['status']) => {
    if (isEmployee || checkedTaskIds.length === 0 || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      const targets = scopedTasks.filter((t) => checkedTaskIds.includes(t.id) && canEditTask(t));
      for (const task of targets) {
        await updateTaskStatus(project.id, task.id, nextStatus);
      }
      setNotice(`Updated ${targets.length} selected ${targets.length === 1 ? 'task' : 'tasks'}.`);
      setCheckedTaskIds([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update selected tasks.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleOpenAddTask = () => {
    if (!canManage) return;
    setEditingTask(null);
    setTaskName('');
    setTaskDesc('');
    setTaskType('Development');
    setTaskPriority('Medium');
    setTaskAssigneeId(project.teamMembers[0]?.employeeId || currentUser?.id || '');
    setTaskStartDate(new Date().toISOString().split('T')[0]);
    setTaskDueDate(project.endDate || '');
    setTaskEstimatedHours('8');
    setTaskStatus('Planned');
    setTaskProgress('0');
    setTaskLabelsInput('');
    setIsTaskModalOpen(true);
  };

  const handleOpenEditTask = (task: Task) => {
    if (!canManage) return;
    setEditingTask(task);
    setTaskName(task.name);
    setTaskDesc(task.description || '');
    setTaskType(task.type || 'Development');
    setTaskPriority(task.priority || 'Medium');
    setTaskAssigneeId(task.assignedToId || '');
    setTaskStartDate(task.startDate || '');
    setTaskDueDate(task.dueDate || '');
    setTaskEstimatedHours(String(task.estimatedHours ?? 8));
    setTaskStatus(task.status);
    setTaskProgress(String(task.progress ?? 0));
    setTaskLabelsInput((task.labels || []).join(', '));
    setIsTaskModalOpen(true);
  };

  const handleSaveTaskModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !taskName.trim() || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      const assigneeObj =
        project.teamMembers.find((m) => m.employeeId === taskAssigneeId) ||
        users.find((u) => u.id === taskAssigneeId);
      const labels = taskLabelsInput
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);
      const parsedProgress =
        taskStatus === 'Completed'
          ? 100
          : Math.max(0, Math.min(100, Number(taskProgress) || 0));

      if (editingTask) {
        await updateTask(project.id, editingTask.id, {
          name: taskName.trim(),
          description: taskDesc.trim(),
          type: taskType,
          priority: taskPriority,
          assignedToId: taskAssigneeId || editingTask.assignedToId,
          assignedToName: assigneeObj?.name || editingTask.assignedToName,
          assignedToAvatar: assigneeObj?.avatar || editingTask.assignedToAvatar,
          startDate: taskStartDate,
          dueDate: taskDueDate,
          estimatedHours: Math.max(0, Number(taskEstimatedHours) || 0),
          status: taskStatus,
          progress: parsedProgress,
          labels
        });
        setNotice(`Saved changes to ${editingTask.id}.`);
      } else {
        await addTask(project.id, {
          projectId: project.id,
          milestoneId: project.milestones[0]?.id,
          name: taskName.trim(),
          description: taskDesc.trim(),
          type: taskType,
          priority: taskPriority,
          assignedToId: taskAssigneeId || project.teamMembers[0]?.employeeId || currentUser?.id || '',
          assignedToName: assigneeObj?.name || currentUser?.name || 'Unassigned',
          assignedToAvatar: assigneeObj?.avatar || '',
          startDate: taskStartDate || new Date().toISOString().split('T')[0],
          dueDate: taskDueDate || project.endDate,
          status: taskStatus,
          progress: parsedProgress,
          estimatedHours: Math.max(0, Number(taskEstimatedHours) || 0),
          loggedHours: 0,
          labels
        });
        setNotice(`Created task "${taskName.trim()}".`);
      }
      setIsTaskModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteTaskItem = async (task: Task) => {
    if (!canManage || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      await deleteTask(project.id, task.id);
      if (selectedTaskId === task.id) setSelectedTaskId(null);
      setOpenRowMenuId(null);
      setIsDrawerMoreOpen(false);
      setNotice(`Deleted task ${task.id}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete task.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleOpenLogTime = (task?: Task | null) => {
    const target = task || selectedTask || filteredTasks[0] || null;
    setLogTaskId(target?.id || '');
    setLogTaskName(target?.name || '');
    setLogDate(new Date().toISOString().split('T')[0]);
    setLogHours('2.0');
    setLogDescription(target ? `Work on ${target.name}` : '');
    setIsLogTimeOpen(true);
  };

  const handleSaveLogTime = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const hrs = Math.max(0.5, Math.min(24, Number(logHours) || 0));
    addTimesheetEntry({
      userId: currentUser.id,
      projectId: project.id,
      projectName: project.name,
      clientName: project.client,
      taskId: logTaskId || undefined,
      taskName: logTaskName.trim() || 'Project Task',
      workDescription: logDescription.trim() || `Logged ${hrs}h on ${project.name}`,
      date: logDate,
      hours: hrs,
      status: 'Saved'
    });
    setIsLogTimeOpen(false);
    setNotice(`Logged ${hrs.toFixed(1)} hrs on ${logTaskName || project.name}.`);
  };

  const handleSendComment = () => {
    if (!selectedTask || !commentInput.trim()) return;
    addTaskComment(project.id, selectedTask.id, commentInput.trim());
    setCommentInput('');
  };

  const allFilteredChecked =
    filteredTasks.length > 0 && filteredTasks.every((t) => checkedTaskIds.includes(t.id));

  return (
    <div className="space-y-3">
      {notice && (
        <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="p-0.5 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="p-0.5 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 5 KPI Stat Cards + Overall Task Progress */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(220px,1.5fr)] gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <ListChecks className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.total}</div>
            <div className="text-[11px] font-medium text-slate-500 truncate">Total Tasks</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.completed}</div>
            <div className="text-[11px] font-medium text-slate-500 truncate">Completed</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <PlayCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.inProgress}</div>
            <div className="text-[11px] font-medium text-slate-500 truncate">In Progress</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.notStarted}</div>
            <div className="text-[11px] font-medium text-slate-500 truncate">Not Started</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.overdue}</div>
            <div className="text-[11px] font-medium text-slate-500 truncate">Overdue</div>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col justify-center">
          <div className="text-xs font-semibold text-slate-800 mb-1.5">Overall Task Progress</div>
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${kpiStats.progressPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-slate-900 tabular-nums">{kpiStats.progressPct}%</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search tasks..."
            className="w-full pl-8 pr-3 h-8 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:border-blue-500"
        >
          <option value="All">All Status</option>
          <option value="Planned">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="In Review">In Review</option>
          <option value="Completed">Completed</option>
          <option value="Overdue">Overdue</option>
        </select>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:border-blue-500"
        >
          <option value="All">All Assignees</option>
          {assigneeOptions.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:border-blue-500"
        >
          <option value="All">All Task Types</option>
          {typeOptions.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>

        <select
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value)}
          className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium focus:outline-none focus:border-blue-500"
        >
          <option value="All">Due Date</option>
          <option value="Overdue">Overdue Only</option>
          <option value="ThisWeek">Due This Week</option>
          <option value="ThisMonth">Due Next 30 Days</option>
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="px-2.5 h-8 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition"
        >
          Reset
        </button>

        {canManage && (
          <button
            type="button"
            onClick={handleOpenAddTask}
            className="h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        )}
      </div>

      {/* Bulk Action Bar */}
      {!isEmployee && checkedTaskIds.length > 0 && (
        <div className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-blue-900">
            {checkedTaskIds.length} {checkedTaskIds.length === 1 ? 'task' : 'tasks'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkStatusUpdate('In Progress')}
              className="px-2.5 py-1 bg-white hover:bg-blue-100 border border-blue-200 text-blue-700 font-semibold rounded-md transition"
            >
              Mark In Progress
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusUpdate('Completed')}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md transition"
            >
              Mark Completed
            </button>
            <button
              type="button"
              onClick={() => setCheckedTaskIds([])}
              className="px-2 py-1 text-slate-600 hover:text-slate-900 font-medium"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Split Content: Table + Right Task Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <div
          className={`bg-white rounded-xl border border-slate-200 overflow-hidden ${
            selectedTask ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                  {!isEmployee && (
                    <th className="py-2 px-2.5 w-8">
                      <input
                        type="checkbox"
                        checked={allFilteredChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCheckedTaskIds(filteredTasks.map((t) => t.id));
                          } else {
                            setCheckedTaskIds([]);
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600"
                        aria-label="Select all visible tasks"
                      />
                    </th>
                  )}
                  <th className="py-2 px-2 whitespace-nowrap">#</th>
                  <th className="py-2 px-2 whitespace-nowrap">Task Name</th>
                  <th className="py-2 px-2 whitespace-nowrap">Type</th>
                  <th className="py-2 px-2 whitespace-nowrap">Assignee</th>
                  <th className="py-2 px-2 whitespace-nowrap">Priority</th>
                  <th className="py-2 px-2 whitespace-nowrap">Start Date</th>
                  <th className="py-2 px-2 whitespace-nowrap">Due Date</th>
                  <th className="py-2 px-2 whitespace-nowrap">Status</th>
                  <th className="py-2 px-2 whitespace-nowrap">Progress</th>
                  <th className="py-2 px-2 text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={isEmployee ? 10 : 11} className="py-12 px-6 text-center">
                      <FolderGit2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-800">No tasks match your filters</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Try resetting filters{canManage ? ' or add a new task to get started' : ''}.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((task) => {
                    const isSelected = selectedTask?.id === task.id;
                    const isChecked = checkedTaskIds.includes(task.id);
                    const progressVal = task.status === 'Completed' ? 100 : task.progress || 0;
                    const statusMeta = STATUS_COLORS[task.status] || STATUS_COLORS.Planned;
                    const priorityMeta = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium;

                    return (
                      <tr
                        key={task.id}
                        onClick={() => {
                          setHasDismissedDrawer(false);
                          setSelectedTaskId(task.id);
                          setIsDrawerMoreOpen(false);
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        {!isEmployee && (
                          <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setCheckedTaskIds((prev) => [...prev, task.id]);
                                } else {
                                  setCheckedTaskIds((prev) => prev.filter((id) => id !== task.id));
                                }
                              }}
                              className="rounded border-slate-300 text-blue-600"
                            />
                          </td>
                        )}

                        <td
                          className="py-2 px-2 font-semibold text-blue-600 whitespace-nowrap tabular-nums"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTaskDetail(task);
                          }}
                        >
                          <button
                            type="button"
                            className="hover:underline text-left font-semibold text-blue-600"
                            title="Open full task details"
                          >
                            {task.id}
                          </button>
                        </td>

                        <td className="py-2 px-2 font-medium text-slate-900 max-w-[180px]">
                          <div className="truncate" title={task.name}>
                            {task.name}
                          </div>
                        </td>

                        <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{task.type}</td>

                        <td className="py-2 px-2 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <UserAvatar name={task.assignedToName} size="xs" />
                            <span className="text-slate-700 truncate max-w-[110px]">
                              {task.assignedToName}
                            </span>
                          </div>
                        </td>

                        <td className="py-2 px-2 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${priorityMeta.badge}`}>
                            {task.priority}
                          </span>
                        </td>

                        <td className="py-2 px-2 text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(task.startDate)}
                        </td>

                        <td className="py-2 px-2 text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(task.dueDate)}
                        </td>

                        <td className="py-2 px-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {isEmployee ? (
                            <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${statusMeta.badge}`}>
                              {statusMeta.label}
                            </span>
                          ) : (
                            <select
                              value={task.status}
                              disabled={!canEditTask(task)}
                              onChange={(e) => handleStatusChange(task, e.target.value as Task['status'])}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border-0 cursor-pointer focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed ${statusMeta.badge}`}
                            >
                              <option value="Planned">Not Started</option>
                              <option value="In Progress">In Progress</option>
                              <option value="In Review">In Review</option>
                              <option value="Completed">Completed</option>
                              <option value="Overdue">Overdue</option>
                            </select>
                          )}
                        </td>

                        <td className="py-2 px-2 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  progressVal === 100 ? 'bg-emerald-500' : 'bg-blue-600'
                                }`}
                                style={{ width: `${progressVal}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                              {progressVal}%
                            </span>
                          </div>
                        </td>

                        <td className="py-2 px-2 text-center relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenRowMenuId((curr) => (curr === task.id ? null : task.id))}
                            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition"
                            title="Task actions"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {openRowMenuId === task.id && (
                            <div className="absolute right-6 top-8 z-30 w-36 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  onOpenTaskDetail(task);
                                }}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                              >
                                <FileText className="w-3.5 h-3.5 text-slate-400" />
                                <span>Full Details</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  handleOpenLogTime(task);
                                }}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                              >
                                <Clock className="w-3.5 h-3.5 text-blue-500" />
                                <span>Log Time</span>
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenRowMenuId(null);
                                      handleOpenEditTask(task);
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Edit Task</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTaskItem(task)}
                                    className="w-full px-3 py-1.5 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Drawer */}
        {selectedTask && (
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onOpenTaskDetail(selectedTask)}
                  className="text-xs font-bold text-blue-600 hover:underline tabular-nums"
                >
                  {selectedTask.id}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenTaskDetail(selectedTask)}
                    className="px-2 py-0.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded inline-flex items-center gap-1 transition"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Full View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHasDismissedDrawer(true);
                      setSelectedTaskId(null);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 leading-snug">{selectedTask.name}</h2>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                    (STATUS_COLORS[selectedTask.status] || STATUS_COLORS.Planned).badge
                  }`}
                >
                  {(STATUS_COLORS[selectedTask.status] || STATUS_COLORS.Planned).label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 border-b border-slate-200 text-xs">
              {(['Details', 'Comments', 'Attachments', 'Activity'] as const).map((tab) => {
                const countSuffix =
                  tab === 'Comments'
                    ? ` (${selectedTask.comments?.length || 0})`
                    : tab === 'Attachments'
                    ? ` (${(project.documents || []).filter((d) => !d.inTrash).length})`
                    : '';
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDrawerTab(tab)}
                    className={`pb-1.5 font-semibold border-b-2 whitespace-nowrap transition ${
                      drawerTab === tab
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                    {countSuffix}
                  </button>
                );
              })}
            </div>

            {drawerTab === 'Details' && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Task ID</span>
                  <span className="col-span-2 font-semibold text-slate-900 tabular-nums">{selectedTask.id}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Description</span>
                  <p className="col-span-2 text-slate-700 leading-relaxed">
                    {selectedTask.description || 'No description provided.'}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5 items-center">
                  <span className="text-slate-500">Type</span>
                  <div className="col-span-2">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                      {selectedTask.type}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5 items-center">
                  <span className="text-slate-500">Priority</span>
                  <div className="col-span-2">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                        (PRIORITY_COLORS[selectedTask.priority] || PRIORITY_COLORS.Medium).badge
                      }`}
                    >
                      {selectedTask.priority}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5 items-center">
                  <span className="text-slate-500">Assignee</span>
                  <div className="col-span-2 flex items-center gap-2">
                    <UserAvatar name={selectedTask.assignedToName} size="xs" />
                    <span className="font-medium text-slate-900">{selectedTask.assignedToName}</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Start Date</span>
                  <span className="col-span-2 text-slate-800 tabular-nums">
                    {formatDisplayDate(selectedTask.startDate)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Due Date</span>
                  <span className="col-span-2 text-slate-800 tabular-nums">
                    {formatDisplayDate(selectedTask.dueDate)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Estimated Hours</span>
                  <span className="col-span-2 text-slate-800 tabular-nums">
                    {selectedTask.estimatedHours || 0} hrs
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5">
                  <span className="text-slate-500">Logged Hours</span>
                  <span className="col-span-2 font-semibold text-slate-900 tabular-nums">
                    {getLoggedHoursForTask(selectedTask).toFixed(1)} hrs
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5 items-center">
                  <span className="text-slate-500">Progress</span>
                  <div className="col-span-2 flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{
                          width: `${selectedTask.status === 'Completed' ? 100 : selectedTask.progress || 0}%`
                        }}
                      />
                    </div>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {selectedTask.status === 'Completed' ? 100 : selectedTask.progress || 0}%
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 py-0.5 items-start">
                  <span className="text-slate-500">Labels</span>
                  <div className="col-span-2 flex flex-wrap gap-1">
                    {(selectedTask.labels && selectedTask.labels.length > 0
                      ? selectedTask.labels
                      : [project.name, selectedTask.type]
                    ).map((lbl) => (
                      <span
                        key={lbl}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 pt-2 border-t border-slate-100 items-start">
                  <span className="text-slate-500">Related Items</span>
                  <div className="col-span-2 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Jira Issue:</span>
                      <span className="font-semibold text-blue-600">{selectedTask.id}</span>
                    </div>
                    {(project.documents || [])[0] && (
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate font-medium">{(project.documents || [])[0].name}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {drawerTab === 'Comments' && (
              <div className="space-y-3">
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {!selectedTask.comments || selectedTask.comments.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No comments posted yet.</p>
                  ) : (
                    selectedTask.comments.map((c) => (
                      <div key={c.id} className="flex gap-2.5 text-xs">
                        <UserAvatar name={c.userName} size="sm" />
                        <div className="flex-1 bg-slate-50 p-2.5 rounded-lg">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-slate-800">{c.userName}</span>
                            <span className="text-[10px] text-slate-400">{c.timestamp}</span>
                          </div>
                          <p className="text-slate-600">{c.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendComment();
                      }
                    }}
                    placeholder="Add a comment..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleSendComment}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" />
                    <span>Post</span>
                  </button>
                </div>
              </div>
            )}

            {drawerTab === 'Attachments' && (
              <div className="space-y-2">
                {(project.documents || []).filter((d) => !d.inTrash).length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    <Paperclip className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                    No documents attached to {project.name}.
                  </div>
                ) : (
                  (project.documents || [])
                    .filter((d) => !d.inTrash)
                    .map((doc) => (
                      <div
                        key={doc.id}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">{doc.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {doc.type} · {doc.size} · {doc.uploadedByName}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">{doc.uploadedDate}</span>
                      </div>
                    ))
                )}
              </div>
            )}

            {drawerTab === 'Activity' && (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {projectActivities.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No recent activity recorded.</p>
                ) : (
                  projectActivities.slice(0, 8).map((act) => (
                    <div key={act.id} className="flex items-start gap-2.5 text-xs pb-2 border-b border-slate-100 last:border-0">
                      <span className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-slate-700">
                          <span className="font-semibold text-slate-900">{act.userName}</span> {act.description}
                        </p>
                        <span className="text-[10px] text-slate-400">{act.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Drawer Footer */}
            <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2 relative">
              <button
                type="button"
                onClick={() => handleOpenLogTime(selectedTask)}
                className="flex-1 h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
              >
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Log Time</span>
              </button>

              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditTask(selectedTask)}
                  className="flex-1 h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsDrawerMoreOpen((v) => !v)}
                className="h-8 w-8 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg inline-flex items-center justify-center transition"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {isDrawerMoreOpen && (
                <div className="absolute right-0 bottom-10 z-30 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawerMoreOpen(false);
                      onOpenTaskDetail(selectedTask);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 text-slate-700"
                  >
                    Open Full Task View
                  </button>
                  {canEditTask(selectedTask) && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerMoreOpen(false);
                        handleStatusChange(selectedTask, 'Completed');
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-emerald-50 text-emerald-700 font-medium"
                    >
                      Mark Completed
                    </button>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTaskItem(selectedTask)}
                      className="w-full px-3 py-1.5 text-left hover:bg-rose-50 text-rose-600"
                    >
                      Delete Task
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section: Task Insights */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900">Task Insights</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Status</h3>
            <InsightsDonut slices={statusSlices} centerValue={kpiStats.total} centerLabel="Total Tasks" />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Type</h3>
            {typeCounts.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">No task type breakdown yet.</div>
            ) : (
              <div className="space-y-2">
                {typeCounts.slice(0, 6).map((item, idx) => {
                  const maxCount = Math.max(1, typeCounts[0].count);
                  const widthPct = Math.max(14, Math.round((item.count / maxCount) * 100));
                  return (
                    <div key={item.type} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-4 text-slate-600 truncate" title={item.type}>
                        {item.type}
                      </span>
                      <div className="col-span-8 flex items-center gap-2">
                        <div
                          className={`h-2.5 rounded-sm ${TYPE_BAR_COLORS[idx % TYPE_BAR_COLORS.length]}`}
                          style={{ width: `${widthPct}%` }}
                        />
                        <span className="font-bold text-slate-800 tabular-nums">{item.count}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Priority</h3>
            <InsightsDonut slices={prioritySlices} centerValue={kpiStats.total} centerLabel="Total" />
          </div>
        </div>
      </div>

      {/* Modal: Add / Edit Task */}
      {isTaskModalOpen && canManage && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTask ? `Edit Task (${editingTask.id})` : `Add New Task to ${project.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskModal} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Task Name *</label>
                <input
                  type="text"
                  required
                  value={taskName}
                  onChange={(e) => setTaskName(e.target.value)}
                  placeholder="e.g. Configure CDC jobs for SAP"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Task Type</label>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as TaskType)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    {TASK_TYPES.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as 'High' | 'Medium' | 'Low')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
                  <select
                    value={taskAssigneeId}
                    onChange={(e) => setTaskAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="">Select Assignee</option>
                    {users
                      .filter((u) => u.status === 'Active')
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as Task['status'])}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Planned">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Completed</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={taskStartDate}
                    onChange={(e) => setTaskStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={taskEstimatedHours}
                    onChange={(e) => setTaskEstimatedHours(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Progress (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={taskProgress}
                    onChange={(e) => setTaskProgress(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Labels (comma separated)</label>
                <input
                  type="text"
                  value={taskLabelsInput}
                  onChange={(e) => setTaskLabelsInput(e.target.value)}
                  placeholder="e.g. SAP, CDC, Snowflake, Backend"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {isMutating ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log Time */}
      {isLogTimeOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Log Time to Task</h3>
              <button
                type="button"
                onClick={() => setIsLogTimeOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLogTime} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Task Name</label>
                <input
                  type="text"
                  required
                  value={logTaskName}
                  onChange={(e) => setLogTaskName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hours</label>
                  <input
                    type="number"
                    min="0.5"
                    max="24"
                    step="0.5"
                    required
                    value={logHours}
                    onChange={(e) => setLogHours(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Description</label>
                <textarea
                  rows={2}
                  value={logDescription}
                  onChange={(e) => setLogDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLogTimeOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  Save Time Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
