import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Task, TaskType } from '../types';
import { UserAvatar } from './UserAvatar';
import { TaskDetailView } from './TaskDetailView';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  ExternalLink,
  FileText,
  Filter,
  FolderGit2,
  Kanban,
  Layers,
  List,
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
  TrendingUp,
  X
} from 'lucide-react';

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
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
            <div className="flex items-center gap-1.5 min-w-0">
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

interface TaskBoardViewProps {
  onSelectProject?: (projectId: string) => void;
  onOpenJira?: (projectId: string) => void;
  onBackToProjects?: () => void;
}

export const TaskBoardView: React.FC<TaskBoardViewProps> = ({
  onSelectProject,
  onOpenJira,
  onBackToProjects
}) => {
  const {
    currentUser,
    users,
    projects,
    timesheets,
    activities,
    selectedProjectId,
    setSelectedProjectId,
    createProject,
    addTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
    addTaskComment,
    addTimesheetEntry
  } = useApp();

  const role = currentUser?.role || 'EMPLOYEE';
  const isEmployee = role === 'EMPLOYEE';

  const accessibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (role === 'ADMIN') return true;
      if (role === 'PROJECT_MANAGER') {
        return (
          p.projectManagerId === currentUser?.id ||
          p.teamMembers.some((m) => m.employeeId === currentUser?.id)
        );
      }
      return p.teamMembers.some((m) => m.employeeId === currentUser?.id);
    });
  }, [projects, role, currentUser]);

  const [projectScopeId, setProjectScopeId] = useState<string>(() => {
    if (selectedProjectId && accessibleProjects.some((p) => p.id === selectedProjectId)) {
      return selectedProjectId;
    }
    return accessibleProjects[0]?.id || 'ALL';
  });

  useEffect(() => {
    if (projectScopeId !== 'ALL' && !accessibleProjects.some((p) => p.id === projectScopeId)) {
      setProjectScopeId(accessibleProjects[0]?.id || 'ALL');
    }
  }, [accessibleProjects, projectScopeId]);

  const activeProject = useMemo(() => {
    if (projectScopeId === 'ALL') return null;
    return accessibleProjects.find((p) => p.id === projectScopeId) || accessibleProjects[0] || null;
  }, [accessibleProjects, projectScopeId]);

  // Board / List / Calendar switcher (default Kanban Board matching mockup 20.4)
  const [boardViewMode, setBoardViewMode] = useState<'Board' | 'List' | 'Calendar'>('Board');
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isToolbarMoreOpen, setIsToolbarMoreOpen] = useState(false);
  const [draggedTaskKey, setDraggedTaskKey] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [openKanbanMenuKey, setOpenKanbanMenuKey] = useState<string | null>(null);
  const [calendarMonthOffset, setCalendarMonthOffset] = useState(0);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dueFilter, setDueFilter] = useState('All');

  // Selection, Drawer & Menus
  const [selectedTaskKey, setSelectedTaskKey] = useState<string | null>(null);
  const [fullDetailTaskKey, setFullDetailTaskKey] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'Details' | 'Comments' | 'Attachments' | 'Activity'>('Details');
  const [checkedTaskKeys, setCheckedTaskKeys] = useState<string[]>([]);
  const [openRowMenuKey, setOpenRowMenuKey] = useState<string | null>(null);
  const [isDrawerMoreOpen, setIsDrawerMoreOpen] = useState(false);

  // Feedback & Mutating state
  const [boardError, setBoardError] = useState<string | null>(null);
  const [boardNotice, setBoardNotice] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Comment input
  const [commentInput, setCommentInput] = useState('');

  // Add / Edit Task Modal
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<(Task & { projectName: string }) | null>(null);
  const [taskModalProjectId, setTaskModalProjectId] = useState('');
  const [taskModalProjectName, setTaskModalProjectName] = useState('');
  const [taskName, setTaskName] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('');
  const [taskPriority, setTaskPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const [taskAssigneeName, setTaskAssigneeName] = useState('');
  const [taskStartDate, setTaskStartDate] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskEstimatedHours, setTaskEstimatedHours] = useState('');
  const [taskStatus, setTaskStatus] = useState<Task['status']>('Planned');
  const [taskProgress, setTaskProgress] = useState('0');
  const [taskLabelsInput, setTaskLabelsInput] = useState('');

  // Log Time Modal
  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [logProjectId, setLogProjectId] = useState('');
  const [logProjectName, setLogProjectName] = useState('');
  const [logTaskId, setLogTaskId] = useState('');
  const [logTaskName, setLogTaskName] = useState('');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [logHours, setLogHours] = useState('2.0');
  const [logDescription, setLogDescription] = useState('');

  useEffect(() => {
    if (!boardNotice) return;
    const t = setTimeout(() => setBoardNotice(null), 3500);
    return () => clearTimeout(t);
  }, [boardNotice]);

  // Scoped tasks list
  const scopedProjects = useMemo(() => {
    if (activeProject) return [activeProject];
    return accessibleProjects;
  }, [activeProject, accessibleProjects]);

  type ScopedTask = Task & {
    uniqueKey: string;
    projectName: string;
    clientName: string;
    projectManagerId: string;
  };

  const allScopedTasks: ScopedTask[] = useMemo(() => {
    const list: ScopedTask[] = [];
    for (const p of scopedProjects) {
      for (const t of p.tasks) {
        if (isEmployee && t.assignedToId !== currentUser?.id) continue;
        list.push({
          ...t,
          uniqueKey: `${p.id}::${t.id}`,
          projectName: p.name,
          clientName: p.client,
          projectManagerId: p.projectManagerId
        });
      }
    }
    return list;
  }, [scopedProjects, isEmployee, currentUser?.id]);

  // Auto-open first task in drawer on initial load or project change (unless explicitly closed)
  const [hasDismissedDrawer, setHasDismissedDrawer] = useState(false);
  useEffect(() => {
    if (hasDismissedDrawer) return;
    if (allScopedTasks.length === 0) {
      setSelectedTaskKey(null);
      return;
    }
    if (!selectedTaskKey || !allScopedTasks.some((t) => t.uniqueKey === selectedTaskKey)) {
      setSelectedTaskKey(allScopedTasks[0].uniqueKey);
    }
  }, [allScopedTasks, selectedTaskKey, hasDismissedDrawer]);

  const selectedTask = useMemo(
    () => allScopedTasks.find((t) => t.uniqueKey === selectedTaskKey) || null,
    [allScopedTasks, selectedTaskKey]
  );

  // Unique assignees & types for filters
  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of allScopedTasks) {
      if (t.assignedToId || t.assignedToName) {
        map.set(t.assignedToId || t.assignedToName, t.assignedToName || 'Unassigned');
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allScopedTasks]);

  const typeOptions = useMemo(() => {
    return Array.from(new Set(allScopedTasks.map((t) => t.type).filter(Boolean)));
  }, [allScopedTasks]);

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const weekEnd = todayStart + 7 * 86400000;
    const monthEnd = todayStart + 30 * 86400000;

    return allScopedTasks.filter((t) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q) ||
        t.projectName.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
      const matchesPriority = priorityFilter === 'All' || t.priority === priorityFilter;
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

      return matchesSearch && matchesStatus && matchesPriority && matchesAssignee && matchesType && matchesDue;
    });
  }, [allScopedTasks, searchTerm, statusFilter, priorityFilter, assigneeFilter, typeFilter, dueFilter]);

  // Task KPI Counts & Progress (computed from scoped tasks)
  const kpiStats = useMemo(() => {
    const total = allScopedTasks.length;
    const completed = allScopedTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = allScopedTasks.filter((t) => t.status === 'In Progress' || t.status === 'In Review').length;
    const notStarted = allScopedTasks.filter((t) => t.status === 'Planned').length;
    const overdue = allScopedTasks.filter((t) => t.status === 'Overdue').length;
    const progressPct =
      total > 0
        ? Math.round(
            allScopedTasks.reduce((sum, t) => sum + (t.status === 'Completed' ? 100 : t.progress || 0), 0) / total
          )
        : 0;
    return { total, completed, inProgress, notStarted, overdue, progressPct };
  }, [allScopedTasks]);

  // Insights Charts Data
  const statusSlices: DonutSlice[] = useMemo(() => {
    const total = allScopedTasks.length;
    const completed = allScopedTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = allScopedTasks.filter((t) => t.status === 'In Progress' || t.status === 'In Review').length;
    const notStarted = allScopedTasks.filter((t) => t.status === 'Planned').length;
    const overdue = allScopedTasks.filter((t) => t.status === 'Overdue').length;

    const pct = (c: number) => (total > 0 ? Math.round((c / total) * 100) : 0);
    return [
      { label: 'Completed', count: completed, pct: pct(completed), color: STATUS_COLORS.Completed.hex },
      { label: 'In Progress', count: inProgress, pct: pct(inProgress), color: STATUS_COLORS['In Progress'].hex },
      { label: 'Not Started', count: notStarted, pct: pct(notStarted), color: STATUS_COLORS.Planned.hex },
      { label: 'Overdue', count: overdue, pct: pct(overdue), color: STATUS_COLORS.Overdue.hex }
    ];
  }, [allScopedTasks]);

  const typeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of allScopedTasks) {
      map.set(t.type, (map.get(t.type) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);
  }, [allScopedTasks]);

  const prioritySlices: DonutSlice[] = useMemo(() => {
    const total = allScopedTasks.length;
    const high = allScopedTasks.filter((t) => t.priority === 'High').length;
    const medium = allScopedTasks.filter((t) => t.priority === 'Medium').length;
    const low = allScopedTasks.filter((t) => t.priority === 'Low').length;
    const pct = (c: number) => (total > 0 ? Math.round((c / total) * 100) : 0);
    return [
      { label: 'High', count: high, pct: pct(high), color: PRIORITY_COLORS.High.hex },
      { label: 'Medium', count: medium, pct: pct(medium), color: PRIORITY_COLORS.Medium.hex },
      { label: 'Low', count: low, pct: pct(low), color: PRIORITY_COLORS.Low.hex }
    ];
  }, [allScopedTasks]);

  // Permissions helpers
  const canManageProject = (projId: string) => {
    if (role === 'ADMIN') return true;
    const proj = projects.find((p) => p.id === projId);
    return Boolean(role === 'PROJECT_MANAGER' && proj?.projectManagerId === currentUser?.id);
  };

  const canEditTask = (task: ScopedTask) => {
    if (isEmployee) return false;
    return (
      role === 'ADMIN' ||
      (role === 'PROJECT_MANAGER' && task.projectManagerId === currentUser?.id) ||
      task.assignedToId === currentUser?.id
    );
  };

  const canCreateAnyTask =
    role === 'ADMIN' ||
    (activeProject ? canManageProject(activeProject.id) : accessibleProjects.some((p) => p.projectManagerId === currentUser?.id));

  // Handlers
  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setAssigneeFilter('All');
    setTypeFilter('All');
    setDueFilter('All');
  };

  const activeFilterCount = [
    statusFilter !== 'All',
    priorityFilter !== 'All',
    assigneeFilter !== 'All',
    typeFilter !== 'All',
    dueFilter !== 'All'
  ].filter(Boolean).length;

  const handleStatusChange = async (task: ScopedTask, nextStatus: Task['status']) => {
    if (isEmployee || !canEditTask(task)) return;
    setBoardError(null);
    try {
      await updateTaskStatus(task.projectId, task.id, nextStatus);
      setBoardNotice(`Updated ${task.id} status to ${STATUS_COLORS[nextStatus]?.label || nextStatus}.`);
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Unable to update task status.');
    }
  };

  const handleBulkStatusUpdate = async (nextStatus: Task['status']) => {
    if (isEmployee || checkedTaskKeys.length === 0 || isMutating) return;
    setBoardError(null);
    setIsMutating(true);
    try {
      const targets = allScopedTasks.filter((t) => checkedTaskKeys.includes(t.uniqueKey) && canEditTask(t));
      for (const task of targets) {
        await updateTaskStatus(task.projectId, task.id, nextStatus);
      }
      setBoardNotice(`Updated ${targets.length} selected ${targets.length === 1 ? 'task' : 'tasks'}.`);
      setCheckedTaskKeys([]);
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Failed to update selected tasks.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleOpenAddTask = (initialStatus: Task['status'] = 'Planned', initialDueDate?: string) => {
    if (!canCreateAnyTask) return;
    setEditingTask(null);
    setTaskModalProjectId('');
    setTaskModalProjectName('');
    setTaskName('');
    setTaskDesc('');
    setTaskType('');
    setTaskPriority('Medium');
    setTaskAssigneeId('');
    setTaskAssigneeName('');
    setTaskStartDate(new Date().toISOString().split('T')[0]);
    setTaskDueDate(initialDueDate || '');
    setTaskEstimatedHours('');
    setTaskStatus(initialStatus);
    setTaskProgress(initialStatus === 'Completed' ? '100' : initialStatus === 'In Progress' ? '40' : '0');
    setTaskLabelsInput('');
    setIsTaskModalOpen(true);
  };

  const handleOpenEditTask = (task: ScopedTask) => {
    if (!canEditTask(task)) return;
    setEditingTask(task);
    setTaskModalProjectId(task.projectId);
    setTaskModalProjectName(task.projectName);
    setTaskName(task.name);
    setTaskDesc(task.description || '');
    setTaskType(task.type || '');
    setTaskPriority(task.priority || 'Medium');
    setTaskAssigneeId(task.assignedToId || '');
    setTaskAssigneeName(task.assignedToName || '');
    setTaskStartDate(task.startDate || '');
    setTaskDueDate(task.dueDate || '');
    setTaskEstimatedHours(task.estimatedHours !== undefined ? String(task.estimatedHours) : '');
    setTaskStatus(task.status);
    setTaskProgress(String(task.progress ?? 0));
    setTaskLabelsInput((task.labels || []).join(', '));
    setIsTaskModalOpen(true);
  };

  const handleSaveTaskModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmployee || !taskName.trim() || isMutating) return;
    setBoardError(null);
    setIsMutating(true);

    try {
      const trimmedProjName = taskModalProjectName.trim();
      let targetProj =
        projects.find(
          (p) =>
            p.id === taskModalProjectId ||
            p.name.toLowerCase() === trimmedProjName.toLowerCase() ||
            `${p.name} (${p.client})`.toLowerCase() === trimmedProjName.toLowerCase()
        ) || null;

      if (!editingTask && !targetProj) {
        if (!trimmedProjName) {
          throw new Error('Please enter a project name.');
        }
        if (role === 'ADMIN' && currentUser) {
          const todayIso = new Date().toISOString().split('T')[0];
          targetProj = await createProject({
            name: trimmedProjName,
            client: 'Internal',
            projectManagerId: currentUser.id,
            projectManagerName: currentUser.name,
            projectManagerAvatar: currentUser.avatar || '',
            description: '',
            startDate: taskStartDate || todayIso,
            endDate: taskDueDate || todayIso,
            priority: 'Medium',
            status: 'Active',
            allocationPercentage: 100,
            progress: 0,
            teamMembers: [],
            milestones: [],
            tasks: []
          });
        } else {
          throw new Error(`Project "${trimmedProjName}" not found. Please enter an existing project name.`);
        }
      }

      if (!targetProj) throw new Error('Please enter a project name.');

      const trimmedAssigneeName = taskAssigneeName.trim();
      const matchedMember = targetProj.teamMembers.find(
        (m) =>
          (taskAssigneeId && m.employeeId === taskAssigneeId) ||
          (trimmedAssigneeName && m.name.toLowerCase() === trimmedAssigneeName.toLowerCase())
      );
      const matchedUser = users.find(
        (u) =>
          (taskAssigneeId && u.id === taskAssigneeId) ||
          (trimmedAssigneeName &&
            (u.name.toLowerCase() === trimmedAssigneeName.toLowerCase() ||
              u.email.toLowerCase() === trimmedAssigneeName.toLowerCase()))
      );
      const resolvedAssigneeId =
        matchedMember?.employeeId ||
        matchedUser?.id ||
        taskAssigneeId ||
        (trimmedAssigneeName
          ? ''
          : editingTask
          ? editingTask.assignedToId
          : targetProj.teamMembers[0]?.employeeId || currentUser?.id || '');
      const resolvedAssigneeName =
        matchedMember?.name ||
        matchedUser?.name ||
        trimmedAssigneeName ||
        (editingTask ? editingTask.assignedToName : currentUser?.name || 'Unassigned');
      const resolvedAssigneeAvatar =
        matchedMember?.avatar || matchedUser?.avatar || (editingTask ? editingTask.assignedToAvatar : '');
      const resolvedTaskType = taskType.trim() || 'Development';

      const labels = taskLabelsInput
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      const parsedProgress =
        taskStatus === 'Completed'
          ? 100
          : Math.max(0, Math.min(100, Number(taskProgress) || 0));

      if (editingTask) {
        await updateTask(editingTask.projectId, editingTask.id, {
          name: taskName.trim(),
          description: taskDesc.trim(),
          type: resolvedTaskType,
          priority: taskPriority,
          assignedToId: resolvedAssigneeId,
          assignedToName: resolvedAssigneeName,
          assignedToAvatar: resolvedAssigneeAvatar,
          startDate: taskStartDate,
          dueDate: taskDueDate,
          estimatedHours: Math.max(0, Number(taskEstimatedHours) || 0),
          status: taskStatus,
          progress: parsedProgress,
          labels
        });
        setBoardNotice(`Saved changes to ${editingTask.id}.`);
      } else {
        await addTask(targetProj.id, {
          projectId: targetProj.id,
          milestoneId: targetProj.milestones[0]?.id,
          name: taskName.trim(),
          description: taskDesc.trim(),
          type: resolvedTaskType,
          priority: taskPriority,
          assignedToId: resolvedAssigneeId,
          assignedToName: resolvedAssigneeName,
          assignedToAvatar: resolvedAssigneeAvatar,
          startDate: taskStartDate || new Date().toISOString().split('T')[0],
          dueDate: taskDueDate || targetProj.endDate,
          status: taskStatus,
          progress: parsedProgress,
          estimatedHours: Math.max(0, Number(taskEstimatedHours) || 0),
          loggedHours: 0,
          labels
        });
        setBoardNotice(`Created task "${taskName.trim()}" in ${targetProj.name}.`);
      }

      setIsTaskModalOpen(false);
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteTaskItem = async (task: ScopedTask) => {
    if (!canManageProject(task.projectId) || isMutating) return;
    setBoardError(null);
    setIsMutating(true);
    try {
      await deleteTask(task.projectId, task.id);
      if (selectedTaskKey === task.uniqueKey) {
        setSelectedTaskKey(null);
      }
      setOpenRowMenuKey(null);
      setIsDrawerMoreOpen(false);
      setBoardNotice(`Deleted task ${task.id}.`);
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Failed to delete task.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleOpenLogTime = (task?: ScopedTask | null) => {
    const proj = (task && projects.find((p) => p.id === task.projectId)) || null;
    setLogProjectId(proj?.id || '');
    setLogProjectName(task?.projectName || proj?.name || '');
    setLogTaskId(task?.id || '');
    setLogTaskName(task?.name || '');
    setLogDate(new Date().toISOString().split('T')[0]);
    setLogHours('2.0');
    setLogDescription('');
    setIsLogTimeOpen(true);
  };

  const handleSaveLogTime = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const trimmedProjName = logProjectName.trim();
    if (!trimmedProjName) return;
    const matchedProj =
      projects.find(
        (p) =>
          p.id === logProjectId ||
          p.name.toLowerCase() === trimmedProjName.toLowerCase() ||
          `${p.name} (${p.client})`.toLowerCase() === trimmedProjName.toLowerCase()
      ) || null;
    const hrs = Math.max(0.5, Math.min(24, Number(logHours) || 0));
    const trimmedTask = logTaskName.trim() || 'Project Task';
    const matchedTask = matchedProj?.tasks.find(
      (t) => t.id === logTaskId || t.name.toLowerCase() === trimmedTask.toLowerCase()
    );

    addTimesheetEntry({
      userId: currentUser.id,
      projectId: matchedProj?.id || activeProject?.id || accessibleProjects[0]?.id || 'proj_custom',
      projectName: matchedProj?.name || trimmedProjName,
      clientName: matchedProj?.client || 'Custom',
      taskId: matchedTask?.id || logTaskId || undefined,
      taskName: trimmedTask,
      workDescription: logDescription.trim() || `Logged ${hrs}h on ${matchedProj?.name || trimmedProjName}`,
      date: logDate,
      hours: hrs,
      status: 'Saved'
    });
    setIsLogTimeOpen(false);
    setBoardNotice(`Logged ${hrs.toFixed(1)} hrs on ${trimmedTask}.`);
  };

  const handleSendComment = () => {
    if (!selectedTask || !commentInput.trim()) return;
    addTaskComment(selectedTask.projectId, selectedTask.id, commentInput.trim());
    setCommentInput('');
  };

  const getLoggedHoursForTask = (task: ScopedTask) => {
    const fromTimesheets = timesheets
      .filter(
        (ts) =>
          ts.projectId === task.projectId &&
          ((ts.taskId && ts.taskId === task.id) || ts.taskName.toLowerCase() === task.name.toLowerCase())
      )
      .reduce((sum, ts) => sum + Number(ts.hours || 0), 0);
    return Math.max(task.loggedHours || 0, fromTimesheets);
  };

  // Banner metadata for active project (or portfolio aggregate when ALL)
  const bannerMember = activeProject?.teamMembers.find((m) => m.employeeId === currentUser?.id);
  const bannerRole = activeProject
    ? bannerMember?.role || (activeProject.projectManagerId === currentUser?.id ? 'Project Manager' : role === 'ADMIN' ? 'Administrator' : 'Team Member')
    : role === 'ADMIN'
    ? 'Administrator'
    : role === 'PROJECT_MANAGER'
    ? 'Project Manager'
    : 'Team Member';
  const bannerAllocation = activeProject ? bannerMember?.allocationPercentage ?? activeProject.allocationPercentage ?? 0 : 100;
  const bannerTitle = activeProject ? activeProject.name : 'All Assigned Projects';
  const bannerSubtitle = activeProject
    ? activeProject.description
    : `Unified task tracking across ${accessibleProjects.length} ${accessibleProjects.length === 1 ? 'project' : 'projects'}`;
  const bannerInitials = activeProject
    ? getInitials(activeProject.name)
    : 'ALL';

  const allFilteredChecked =
    filteredTasks.length > 0 && filteredTasks.every((t) => checkedTaskKeys.includes(t.uniqueKey));

  const projectActivities = useMemo(() => {
    const ids = new Set(scopedProjects.map((p) => p.id));
    return activities.filter((a) => ids.has(a.projectId));
  }, [scopedProjects, activities]);

  // Kanban columns mapping matching 20.4 mockup
  const kanbanColumns = useMemo(() => {
    return [
      {
        id: 'To Do',
        targetStatus: 'Planned' as Task['status'],
        headerBg: 'bg-slate-100/80',
        bodyBg: 'bg-slate-50/70 border-slate-200/80',
        titleColor: 'text-slate-900',
        tasks: filteredTasks.filter((t) => t.status === 'Planned' || t.status === 'Overdue')
      },
      {
        id: 'In Progress',
        targetStatus: 'In Progress' as Task['status'],
        headerBg: 'bg-blue-50/90',
        bodyBg: 'bg-blue-50/40 border-blue-100',
        titleColor: 'text-blue-600',
        tasks: filteredTasks.filter((t) => t.status === 'In Progress')
      },
      {
        id: 'In Review',
        targetStatus: 'In Review' as Task['status'],
        headerBg: 'bg-violet-50/90',
        bodyBg: 'bg-violet-50/40 border-violet-100',
        titleColor: 'text-violet-600',
        tasks: filteredTasks.filter((t) => t.status === 'In Review')
      },
      {
        id: 'Done',
        targetStatus: 'Completed' as Task['status'],
        headerBg: 'bg-emerald-50/90',
        bodyBg: 'bg-emerald-50/40 border-emerald-100',
        titleColor: 'text-emerald-600',
        tasks: filteredTasks.filter((t) => t.status === 'Completed')
      }
    ];
  }, [filteredTasks]);

  // Calendar view month grid
  const calendarGridData = useMemo(() => {
    const now = new Date();
    const targetMonthDate = new Date(now.getFullYear(), now.getMonth() + calendarMonthOffset, 1);
    const year = targetMonthDate.getFullYear();
    const month = targetMonthDate.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthLabel = targetMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayIdx; i += 1) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ iso: `${year}-${mStr}-${dStr}`, dayNum: d });
    }
    return { monthLabel, cells };
  }, [calendarMonthOffset]);

  const fullDetailTask = useMemo(
    () => (fullDetailTaskKey ? allScopedTasks.find((t) => t.uniqueKey === fullDetailTaskKey) || null : null),
    [allScopedTasks, fullDetailTaskKey]
  );

  const fullDetailProject = useMemo(
    () => (fullDetailTask ? projects.find((p) => p.id === fullDetailTask.projectId) || null : null),
    [fullDetailTask, projects]
  );

  if (fullDetailTask && fullDetailProject) {
    return (
      <TaskDetailView
        key={fullDetailTask.uniqueKey}
        project={fullDetailProject}
        task={fullDetailTask}
        onBackToTasks={() => setFullDetailTaskKey(null)}
        onOpenProjectDetails={onSelectProject}
      />
    );
  }

  const isSingleScreenBoard = boardViewMode === 'Board';

  return (
    <div
      className={
        isSingleScreenBoard
          ? 'lg:h-full lg:overflow-hidden flex flex-col px-5 py-3 max-w-[1600px] mx-auto gap-2.5'
          : 'px-5 py-3 max-w-[1600px] mx-auto space-y-3'
      }
    >
      {/* Breadcrumb + Project Switcher matching mockup 20.4 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
          <button
            type="button"
            onClick={() => onBackToProjects && onBackToProjects()}
            className="hover:text-slate-800 hover:underline"
          >
            Projects
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <button
            type="button"
            onClick={() => onBackToProjects && onBackToProjects()}
            className="hover:text-slate-800 hover:underline"
          >
            My Projects
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          {activeProject && onSelectProject ? (
            <button
              type="button"
              onClick={() => onSelectProject(activeProject.id)}
              className="font-medium text-slate-700 hover:text-blue-600 hover:underline"
            >
              {bannerTitle}
            </button>
          ) : (
            <span className="font-medium text-slate-700">{bannerTitle}</span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-900">Task Board</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[11px] font-medium text-slate-500 whitespace-nowrap">Project:</label>
          <select
            value={projectScopeId}
            onChange={(e) => {
              const val = e.target.value;
              setProjectScopeId(val);
              setSelectedProjectId(val === 'ALL' ? null : val);
              setHasDismissedDrawer(false);
              setCheckedTaskKeys([]);
            }}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Accessible Projects ({accessibleProjects.length})</option>
            {accessibleProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.client})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notifications / Error Banners */}
      {boardNotice && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{boardNotice}</span>
          </div>
          <button onClick={() => setBoardNotice(null)} className="p-0.5 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {boardError && (
        <div className="px-4 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{boardError}</span>
          </div>
          <button onClick={() => setBoardError(null)} className="p-0.5 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Project Header Banner matching mockup 20.4 */}
      <div
        className={`bg-white rounded-xl border border-slate-200 shrink-0 ${
          isSingleScreenBoard ? 'px-3.5 py-2 space-y-1.5' : 'px-4 py-2.5 space-y-2'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`rounded-full bg-violet-100 text-violet-700 font-bold flex items-center justify-center shrink-0 ${
                isSingleScreenBoard ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm'
              }`}
            >
              {bannerInitials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1
                  className={`font-bold text-slate-900 tracking-tight truncate ${
                    isSingleScreenBoard ? 'text-base' : 'text-lg'
                  }`}
                >
                  {bannerTitle}
                </h1>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                  {activeProject ? activeProject.status : 'Active'}
                </span>
              </div>
              <p className="text-[11px] text-blue-600/80 truncate">{bannerSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const targetId = activeProject?.id || accessibleProjects[0]?.id;
                if (targetId && onOpenJira) {
                  onOpenJira(targetId);
                } else if (targetId && onSelectProject) {
                  onSelectProject(targetId);
                }
              }}
              className="h-7 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition"
            >
              <ExternalLink className="w-3 h-3 text-slate-500" />
              <span>Open in Jira</span>
            </button>
          </div>
        </div>

        {/* 4 Metadata Columns + Right Toolbar matching mockup 20.4 */}
        <div
          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 border-t border-slate-100 ${
            isSingleScreenBoard ? 'pt-1.5' : 'pt-2.5'
          }`}
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 truncate leading-tight">
                  {activeProject ? activeProject.client : `${accessibleProjects.length} Projects`}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight">Client</div>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 tabular-nums truncate leading-tight">
                  {activeProject ? formatDisplayDate(activeProject.startDate) : '—'}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight">Start Date</div>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 tabular-nums truncate leading-tight">
                  {activeProject ? formatDisplayDate(activeProject.endDate) : '—'}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight">End Date</div>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 tabular-nums leading-tight">{kpiStats.progressPct}%</div>
                <div className="text-[10px] text-slate-400 leading-tight">Overall Progress</div>
              </div>
            </div>
          </div>

          {/* Search + [Board | List | Calendar] + Filters + ... */}
          <div className="flex flex-wrap items-center gap-1.5 relative">
            <div className="relative w-44 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search tasks..."
                className="w-full pl-8 pr-2.5 h-7.5 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
              {([
                { id: 'Board', Icon: Kanban },
                { id: 'List', Icon: List },
                { id: 'Calendar', Icon: Calendar }
              ] as const).map(({ id, Icon }) => {
                const isActive = boardViewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBoardViewMode(id)}
                    className={`h-6.5 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{id}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsFiltersOpen((v) => !v);
                  setIsToolbarMoreOpen(false);
                }}
                className={`h-7.5 px-2.5 border rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${
                  activeFilterCount > 0
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Filter className="w-3 h-3 text-blue-600" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-blue-600 text-white text-[10px] tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {isFiltersOpen && (
                <div className="absolute right-0 top-11 z-30 w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Filter Tasks</span>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Reset All
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Priority</label>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="All">All Priorities</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Assignee</label>
                    <select
                      value={assigneeFilter}
                      onChange={(e) => setAssigneeFilter(e.target.value)}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="All">All Assignees</option>
                      {assigneeOptions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Task Type</label>
                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="All">All Task Types</option>
                      {typeOptions.map((tp) => (
                        <option key={tp} value={tp}>
                          {tp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Due Date</label>
                    <select
                      value={dueFilter}
                      onChange={(e) => setDueFilter(e.target.value)}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="All">Any Date</option>
                      <option value="Overdue">Overdue Only</option>
                      <option value="ThisWeek">Due This Week</option>
                      <option value="ThisMonth">Due Next 30 Days</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFiltersOpen(false)}
                    className="w-full h-8 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsToolbarMoreOpen((v) => !v);
                  setIsFiltersOpen(false);
                }}
                className="h-7.5 w-7.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg inline-flex items-center justify-center transition"
                aria-label="Board actions"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {isToolbarMoreOpen && (
                <div className="absolute right-0 top-11 z-30 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                  {canCreateAnyTask && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsToolbarMoreOpen(false);
                        handleOpenAddTask('Planned');
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-blue-600" />
                      <span>Add Task</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolbarMoreOpen(false);
                      handleOpenLogTime();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Log Time</span>
                  </button>
                  {activeProject && onSelectProject && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsToolbarMoreOpen(false);
                        onSelectProject(activeProject.id);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                      <span>Project Details</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: KANBAN BOARD (Single-Screen One-View Fit) */}
      {boardViewMode === 'Board' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
            {kanbanColumns.map((col) => {
              const isDropTarget = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    if (isEmployee) return;
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    if (isEmployee) return;
                    e.preventDefault();
                    setDragOverCol(null);
                    const key = e.dataTransfer.getData('text/plain') || draggedTaskKey;
                    const dragged = allScopedTasks.find((t) => t.uniqueKey === key);
                    if (dragged && dragged.status !== col.targetStatus && canEditTask(dragged)) {
                      handleStatusChange(dragged, col.targetStatus);
                    }
                    setDraggedTaskKey(null);
                  }}
                  className={`rounded-xl border transition min-h-[320px] lg:h-full lg:min-h-0 flex flex-col overflow-hidden ${
                    isDropTarget ? 'border-blue-400 ring-2 ring-blue-500/20' : col.bodyBg
                  }`}
                >
                  {/* Column Header */}
                  <div className={`px-3 py-2.5 rounded-t-xl flex items-center justify-between gap-2 shrink-0 ${col.headerBg}`}>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${col.titleColor}`}>{col.id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/90 text-slate-700 text-[11px] font-bold tabular-nums border border-slate-200/70">
                        {col.tasks.length}
                      </span>
                    </div>

                    {canCreateAnyTask && (
                      <button
                        type="button"
                        onClick={() => handleOpenAddTask(col.targetStatus)}
                        className="h-6 px-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] rounded-md inline-flex items-center gap-1 transition"
                      >
                        <Plus className="w-3 h-3 text-blue-600" />
                        <span>Add Task</span>
                      </button>
                    )}
                  </div>

                  {/* Cards (Internally Scrollable per Column so full Board stays on One Screen) */}
                  <div className="p-2.5 space-y-2 flex-1 min-h-0 overflow-y-auto">
                    {col.tasks.length === 0 ? (
                      <div className="py-10 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-xl bg-white/50">
                        No tasks in {col.id}
                      </div>
                    ) : (
                      col.tasks.map((task) => {
                        const priorityMeta = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium;
                        const isDone = task.status === 'Completed';
                        const isReview = task.status === 'In Review';

                        return (
                          <div
                            key={task.uniqueKey}
                            draggable={canEditTask(task)}
                            onDragStart={(e) => {
                              setDraggedTaskKey(task.uniqueKey);
                              e.dataTransfer.setData('text/plain', task.uniqueKey);
                            }}
                            onClick={() => setFullDetailTaskKey(task.uniqueKey)}
                            className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5 hover:border-blue-300 cursor-pointer transition relative group"
                          >
                            {/* Top Row: Status Icon + Title + Menu */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                {isEmployee ? (
                                  <span className="mt-0.5 shrink-0">
                                    {isDone ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    ) : isReview ? (
                                      <CheckSquare className="w-4 h-4 text-violet-600" />
                                    ) : (
                                      <CheckSquare className="w-4 h-4 text-blue-600" />
                                    )}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canEditTask(task)}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStatusChange(task, isDone ? 'Planned' : 'Completed');
                                    }}
                                    title={isDone ? 'Reopen task' : 'Mark complete'}
                                    className="mt-0.5 shrink-0 disabled:opacity-60"
                                  >
                                    {isDone ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    ) : isReview ? (
                                      <CheckSquare className="w-4 h-4 text-violet-600" />
                                    ) : (
                                      <CheckSquare className="w-4 h-4 text-blue-600" />
                                    )}
                                  </button>
                                )}
                                <span className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                  {task.name}
                                </span>
                              </div>

                              <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenKanbanMenuKey((curr) =>
                                      curr === task.uniqueKey ? null : task.uniqueKey
                                    )
                                  }
                                  className="p-0.5 text-slate-400 hover:text-slate-700 rounded"
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>

                                {openKanbanMenuKey === task.uniqueKey && (
                                  <div className="absolute right-0 top-6 z-30 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenKanbanMenuKey(null);
                                        setFullDetailTaskKey(task.uniqueKey);
                                      }}
                                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 text-slate-700"
                                    >
                                      Open Full Details
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenKanbanMenuKey(null);
                                        handleOpenLogTime(task);
                                      }}
                                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 text-slate-700"
                                    >
                                      Log Time
                                    </button>
                                    {canManageProject(task.projectId) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKanbanMenuKey(null);
                                          handleOpenEditTask(task);
                                        }}
                                        className="w-full px-3 py-1.5 text-left hover:bg-slate-50 text-slate-700"
                                      >
                                        Edit Task
                                      </button>
                                    )}
                                    {canEditTask(task) &&
                                      (['Planned', 'In Progress', 'In Review', 'Completed'] as Task['status'][])
                                        .filter((s) => s !== task.status)
                                        .map((st) => (
                                          <button
                                            key={st}
                                            type="button"
                                            onClick={() => {
                                              setOpenKanbanMenuKey(null);
                                              handleStatusChange(task, st);
                                            }}
                                            className="w-full px-3 py-1.5 text-left hover:bg-blue-50 text-blue-700"
                                          >
                                            Move to {STATUS_COLORS[st]?.label || st}
                                          </button>
                                        ))}
                                    {canManageProject(task.projectId) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenKanbanMenuKey(null);
                                          handleDeleteTaskItem(task);
                                        }}
                                        className="w-full px-3 py-1.5 text-left hover:bg-rose-50 text-rose-600 border-t border-slate-100"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Priority Badge */}
                            <div>
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${priorityMeta.badge}`}
                              >
                                {task.priority}
                              </span>
                            </div>

                            {/* Footer Metadata */}
                            <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                              <div className="flex items-center gap-1.5 text-slate-500 tabular-nums whitespace-nowrap">
                                <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{formatDisplayDate(task.dueDate)}</span>
                              </div>

                              <div className="flex items-center gap-2 min-w-0">
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium truncate max-w-[96px]">
                                  {task.type}
                                </span>
                                <UserAvatar name={task.assignedToName} size="xs" />
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Board Footer Legend matching mockup 20.4 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5 text-xs text-slate-500 shrink-0">
            <span className="tabular-nums">
              Showing {filteredTasks.length} of {allScopedTasks.length} tasks
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>High</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Medium</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Low</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: LIST VIEW (Preserved 20.1.1 table + drawer + insights) */}
      {boardViewMode === 'List' && (
        <div className="space-y-3">
          {/* 5 KPI Stat Cards + Overall Task Progress */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <ListChecks className="w-4 h-4" />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.total}</div>
                <div className="text-[11px] font-medium text-slate-500">Total Tasks</div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.completed}</div>
                <div className="text-[11px] font-medium text-slate-500">Completed</div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <PlayCircle className="w-4 h-4" />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.inProgress}</div>
                <div className="text-[11px] font-medium text-slate-500">In Progress</div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.notStarted}</div>
                <div className="text-[11px] font-medium text-slate-500">Not Started</div>
              </div>
            </div>

            <div className="lg:col-span-1 sm:col-span-1 bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{kpiStats.overdue}</div>
                <div className="text-[11px] font-medium text-slate-500">Overdue</div>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-3 lg:col-span-3 bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col justify-center">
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
          </div>

          {/* Bulk Action Bar when rows selected */}
          {!isEmployee && checkedTaskKeys.length > 0 && (
            <div className="px-3.5 py-2 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <span className="font-semibold text-blue-900">
                {checkedTaskKeys.length} {checkedTaskKeys.length === 1 ? 'task' : 'tasks'} selected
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
                  onClick={() => setCheckedTaskKeys([])}
                  className="px-2 py-1 text-slate-600 hover:text-slate-900 font-medium"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Split Content: Task Table + Right Task Drawer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            {/* Left: Task Table */}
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
                                setCheckedTaskKeys(filteredTasks.map((t) => t.uniqueKey));
                              } else {
                                setCheckedTaskKeys([]);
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
                            Try resetting filters{canCreateAnyTask ? ' or add a new task to get started' : ''}.
                          </p>
                          {canCreateAnyTask && (
                            <button
                              type="button"
                              onClick={() => handleOpenAddTask('Planned')}
                              className="mt-3 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add First Task</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((task) => {
                        const isSelected = selectedTask?.uniqueKey === task.uniqueKey;
                        const isChecked = checkedTaskKeys.includes(task.uniqueKey);
                        const progressVal = task.status === 'Completed' ? 100 : task.progress || 0;
                        const statusMeta = STATUS_COLORS[task.status] || STATUS_COLORS.Planned;
                        const priorityMeta = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium;

                        return (
                          <tr
                            key={task.uniqueKey}
                            onClick={() => {
                              setHasDismissedDrawer(false);
                              setSelectedTaskKey(task.uniqueKey);
                              setIsDrawerMoreOpen(false);
                            }}
                            className={`cursor-pointer transition ${
                              isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'
                            }`}
                          >
                            {!isEmployee && (
                              <td className="py-2 px-2.5" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setCheckedTaskKeys((prev) => [...prev, task.uniqueKey]);
                                    } else {
                                      setCheckedTaskKeys((prev) => prev.filter((k) => k !== task.uniqueKey));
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
                                setFullDetailTaskKey(task.uniqueKey);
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

                            <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                              {task.type}
                            </td>

                            <td className="py-2 px-2 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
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
                                onClick={() =>
                                  setOpenRowMenuKey((curr) => (curr === task.uniqueKey ? null : task.uniqueKey))
                                }
                                className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition"
                                title="Task actions"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {openRowMenuKey === task.uniqueKey && (
                                <div className="absolute right-6 top-8 z-30 w-36 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFullDetailTaskKey(task.uniqueKey);
                                      setOpenRowMenuKey(null);
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                                    <span>View Details</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenRowMenuKey(null);
                                      handleOpenLogTime(task);
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                  >
                                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                                    <span>Log Time</span>
                                  </button>
                                  {canManageProject(task.projectId) && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowMenuKey(null);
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

            {/* Right: Task Details Drawer */}
            {selectedTask && (
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                {/* Drawer Header */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setFullDetailTaskKey(selectedTask.uniqueKey)}
                      className="text-xs font-bold text-blue-600 hover:underline tabular-nums"
                    >
                      {selectedTask.id}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFullDetailTaskKey(selectedTask.uniqueKey)}
                        className="px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded inline-flex items-center gap-1 transition"
                        title="Open full task details"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Full View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHasDismissedDrawer(true);
                          setSelectedTaskKey(null);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
                        aria-label="Close task details"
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

                {/* Drawer Tabs */}
                <div className="flex items-center gap-3.5 border-b border-slate-200 text-xs">
                  {(['Details', 'Comments', 'Attachments', 'Activity'] as const).map((tab) => {
                    const countSuffix =
                      tab === 'Comments'
                        ? ` (${selectedTask.comments?.length || 0})`
                        : tab === 'Attachments'
                        ? ` (${projects.find((p) => p.id === selectedTask.projectId)?.documents?.length || 0})`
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

                {/* Drawer Tab: Details */}
                {drawerTab === 'Details' && (
                  <div className="space-y-1.5 text-xs">
                    <div className="grid grid-cols-3 gap-2 py-0.5">
                      <span className="text-slate-500">Task ID</span>
                      <span className="col-span-2 font-semibold text-slate-900 tabular-nums">{selectedTask.id}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-0.5">
                      <span className="text-slate-500">Description</span>
                      <p className="col-span-2 text-slate-700 leading-snug line-clamp-3">
                        {selectedTask.description || 'No description provided for this task.'}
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
                      <div className="col-span-2 flex items-center gap-2.5">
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

                    <div className="grid grid-cols-3 gap-2 py-1 items-start">
                      <span className="text-slate-500">Labels</span>
                      <div className="col-span-2 flex flex-wrap gap-1.5">
                        {(selectedTask.labels && selectedTask.labels.length > 0
                          ? selectedTask.labels
                          : [selectedTask.projectName, selectedTask.type]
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
                      <div className="col-span-2 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>Issue:</span>
                          <span className="font-semibold text-blue-600">{selectedTask.id}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>Project:</span>
                          <span className="font-medium truncate">{selectedTask.projectName}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Drawer Tab: Comments */}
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

                {/* Drawer Tab: Attachments */}
                {drawerTab === 'Attachments' && (
                  <div className="space-y-2">
                    {(projects.find((p) => p.id === selectedTask.projectId)?.documents || []).length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        <Paperclip className="w-6 h-6 mx-auto mb-1.5 text-slate-300" />
                        No attachments linked to this task.
                      </div>
                    ) : (
                      projects
                        .find((p) => p.id === selectedTask.projectId)
                        ?.documents?.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 truncate">{doc.name}</div>
                                <div className="text-[10px] text-slate-400">
                                  {doc.type} · {doc.size}
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0">{doc.uploadedDate}</span>
                          </div>
                        ))
                    )}
                  </div>
                )}

                {/* Drawer Tab: Activity */}
                {drawerTab === 'Activity' && (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {projectActivities.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">No recent activity recorded.</p>
                    ) : (
                      projectActivities.slice(0, 8).map((act) => (
                        <div key={act.id} className="flex gap-2.5 text-xs pb-2 border-b border-slate-100 last:border-0">
                          <UserAvatar name={act.userName} size="xs" />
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

                {/* Drawer Bottom Action Buttons */}
                <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100 relative">
                  <button
                    type="button"
                    onClick={() => handleOpenLogTime(selectedTask)}
                    className="flex-1 h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Log Time</span>
                  </button>

                  {canEditTask(selectedTask) && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditTask(selectedTask)}
                      className="flex-1 h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit</span>
                    </button>
                  )}

                  {(canEditTask(selectedTask) || canManageProject(selectedTask.projectId)) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsDrawerMoreOpen((v) => !v)}
                        className="h-8 w-8 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg inline-flex items-center justify-center transition"
                        aria-label="More task actions"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      {isDrawerMoreOpen && (
                        <div className="absolute right-0 bottom-10 z-30 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                          {canEditTask(selectedTask) && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsDrawerMoreOpen(false);
                                handleStatusChange(selectedTask, 'Completed');
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-slate-50 text-emerald-700 font-medium flex items-center gap-2"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Mark Completed</span>
                            </button>
                          )}
                          {canManageProject(selectedTask.projectId) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTaskItem(selectedTask)}
                              className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 font-medium flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete Task</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Section: Task Insights (3 Cards) */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">Task Insights</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Card 1: Tasks by Status */}
              <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Status</h3>
                <InsightsDonut
                  slices={statusSlices}
                  centerValue={kpiStats.total}
                  centerLabel="Total Tasks"
                />
              </div>

              {/* Card 2: Tasks by Type */}
              <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Type</h3>
                {typeCounts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">No task type breakdown yet.</div>
                ) : (
                  <div className="space-y-1.5">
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

              {/* Card 3: Tasks by Priority */}
              <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                <h3 className="text-xs font-bold text-slate-900 mb-2.5">Tasks by Priority</h3>
                <InsightsDonut
                  slices={prioritySlices}
                  centerValue={kpiStats.total}
                  centerLabel="Total"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 3: CALENDAR VIEW */}
      {boardViewMode === 'Calendar' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Task Due Date Calendar — {calendarGridData.monthLabel}</h2>
              <p className="text-[11px] text-slate-500">
                {canCreateAnyTask
                  ? 'Click any task to open full details, or click + on a date to schedule a task'
                  : 'Click any task to open full details'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCalendarMonthOffset((o) => o - 1)}
                className="h-7 w-7 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonthOffset(0)}
                className="h-7 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-blue-600"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonthOffset((o) => o + 1)}
                className="h-7 w-7 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="bg-slate-50 py-1.5 px-2 text-[11px] font-semibold text-slate-600 text-center">
                {day}
              </div>
            ))}
            {calendarGridData.cells.map((cell, idx) => {
              if (!cell.iso || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="bg-slate-50/40 min-h-[82px]" />;
              }
              const dayTasks = filteredTasks.filter((t) => t.dueDate === cell.iso);
              return (
                <div key={cell.iso} className="bg-white min-h-[82px] p-1.5 flex flex-col gap-0.5 group">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 tabular-nums">{cell.dayNum}</span>
                    {canCreateAnyTask && (
                      <button
                        type="button"
                        onClick={() => handleOpenAddTask('Planned', cell.iso || undefined)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-blue-600 hover:bg-blue-50 transition"
                        title={`Add task due ${cell.iso}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-y-auto max-h-16">
                    {dayTasks.map((t) => {
                      const pStyle = PRIORITY_COLORS[t.priority] || PRIORITY_COLORS.Medium;
                      return (
                        <button
                          key={t.uniqueKey}
                          type="button"
                          onClick={() => setFullDetailTaskKey(t.uniqueKey)}
                          className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border border-transparent hover:border-blue-300 transition ${pStyle.badge}`}
                          title={`${t.id}: ${t.name}`}
                        >
                          {t.id} · {t.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Task */}
      {isTaskModalOpen && !isEmployee && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTask ? `Edit Task (${editingTask.id})` : 'Add New Task'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskModal} className="space-y-2.5">
              {!editingTask && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                  <input
                    type="text"
                    required
                    value={taskModalProjectName}
                    onChange={(e) => {
                      setTaskModalProjectName(e.target.value);
                      setTaskModalProjectId('');
                    }}
                    placeholder="Enter project name..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
                </div>
              )}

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
                  placeholder="Task requirements and deliverables..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Task Type</label>
                  <input
                    type="text"
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value)}
                    placeholder="e.g. Development, Testing"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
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
                  <input
                    type="text"
                    value={taskAssigneeName}
                    onChange={(e) => {
                      setTaskAssigneeName(e.target.value);
                      setTaskAssigneeId('');
                    }}
                    placeholder="Enter assignee name..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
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
                    placeholder="e.g. 8"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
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

            <form onSubmit={handleSaveLogTime} className="space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                <input
                  type="text"
                  required
                  value={logProjectName}
                  onChange={(e) => {
                    setLogProjectName(e.target.value);
                    setLogProjectId('');
                    setLogTaskId('');
                  }}
                  placeholder="Enter project name..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Task Name</label>
                <input
                  type="text"
                  required
                  value={logTaskName}
                  onChange={(e) => {
                    setLogTaskName(e.target.value);
                    setLogTaskId('');
                  }}
                  placeholder="Enter task name..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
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
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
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
                    placeholder="e.g. 2.0"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Description</label>
                <textarea
                  rows={2}
                  value={logDescription}
                  onChange={(e) => setLogDescription(e.target.value)}
                  placeholder="Describe the work completed..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none"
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
