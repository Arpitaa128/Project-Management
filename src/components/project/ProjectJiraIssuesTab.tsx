import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Project, Task } from '../../types';
import { UserAvatar } from '../UserAvatar';
import {
  AlertCircle,
  Bookmark,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Layers,
  ListChecks,
  MessageSquare,
  MoreHorizontal,
  PlayCircle,
  Plus,
  Search,
  Send,
  X
} from 'lucide-react';

interface ProjectJiraIssuesTabProps {
  project: Project;
  canManage: boolean;
  onOpenTaskDetail?: (task: Task) => void;
}

const ISSUE_STATUS_STYLE: Record<string, { badge: string; label: string }> = {
  Completed: { badge: 'bg-emerald-200 text-emerald-900', label: 'Resolved' },
  'In Progress': { badge: 'bg-blue-200 text-blue-800', label: 'In Progress' },
  'In Review': { badge: 'bg-purple-200 text-purple-800', label: 'In Review' },
  Planned: { badge: 'bg-slate-200 text-slate-800 border border-slate-300/80', label: 'To Do' },
  Overdue: { badge: 'bg-red-200 text-red-800', label: 'Blocked' }
};

function formatIssueDate(value?: string): string {
  if (!value) return '—';
  const parsed = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatIssueUpdated(updatedAt?: string, fallbackDate?: string): string {
  const raw = updatedAt || fallbackDate;
  if (!raw) return '—';
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) return raw;
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export const ProjectJiraIssuesTab: React.FC<ProjectJiraIssuesTabProps> = ({
  project,
  canManage,
  onOpenTaskDetail
}) => {
  const {
    currentUser,
    users,
    timesheets,
    addTask,
    updateTask,
    updateTaskStatus,
    addTaskComment,
    addTimesheetEntry
  } = useApp();

  const isEmployee = currentUser?.role === 'EMPLOYEE';

  const [search, setSearch] = useState('');
  const [issueTypeFilter, setIssueTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [sprintFilter, setSprintFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'Details' | 'Comments' | 'Work Log' | 'Attachments'>('Details');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [newLabelInput, setNewLabelInput] = useState('');
  const [isAddingLabel, setIsAddingLabel] = useState(false);

  // Create Issue & Log Time modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newSummary, setNewSummary] = useState('');
  const [newIssueType, setNewIssueType] = useState<'Task' | 'Bug' | 'Story'>('Task');
  const [newPriority, setNewPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [newStatus, setNewStatus] = useState<Task['status']>('Planned');
  const [newAssigneeId, setNewAssigneeId] = useState(
    project.teamMembers[0]?.employeeId || currentUser?.id || ''
  );
  const [newSprint, setNewSprint] = useState('');
  const [newDueDate, setNewDueDate] = useState(project.endDate || '');
  const [newDesc, setNewDesc] = useState('');
  const [sourceLinkValue, setSourceLinkValue] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [logHours, setLogHours] = useState('2.0');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [logDesc, setLogDesc] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIssueId(null);
    setCheckedIds([]);
    setPage(1);
  }, [project.id]);

  // Only show Jira issues explicitly created by users and persisted in backend/storage
  const jiraIssues = useMemo(
    () =>
      project.tasks.filter(
        (t) => Boolean(t.isJiraIssue || t.issueType) && (!isEmployee || t.assignedToId === currentUser?.id)
      ),
    [project.tasks, isEmployee, currentUser?.id]
  );

  // Regular milestone/project tasks (available only when user explicitly chooses to create an issue from one)
  const milestoneTasks = useMemo(
    () => project.tasks.filter((t) => !t.isJiraIssue && !t.issueType),
    [project.tasks]
  );

  const stats = useMemo(() => {
    const total = jiraIssues.length;
    const todo = jiraIssues.filter((t) => t.status === 'Planned').length;
    const inProgress = jiraIssues.filter((t) => t.status === 'In Progress').length;
    const inReview = jiraIssues.filter((t) => t.status === 'In Review').length;
    const resolved = jiraIssues.filter((t) => t.status === 'Completed').length;
    const blocked = jiraIssues.filter((t) => t.status === 'Overdue').length;
    return { total, todo, inProgress, inReview, resolved, blocked };
  }, [jiraIssues]);

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of jiraIssues) {
      if (t.assignedToId || t.assignedToName) {
        map.set(t.assignedToId || t.assignedToName, t.assignedToName || 'Unassigned');
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [jiraIssues]);

  const sprintOptions = useMemo(() => {
    return Array.from(new Set(jiraIssues.map((t) => (t.sprint || '').trim()).filter(Boolean)));
  }, [jiraIssues]);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jiraIssues.filter((t) => {
      const iType = t.issueType || 'Task';
      const sprint = (t.sprint || '').trim();
      if (
        q &&
        !t.id.toLowerCase().includes(q) &&
        !t.name.toLowerCase().includes(q) &&
        !t.assignedToName.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (issueTypeFilter !== 'All' && iType !== issueTypeFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'All' && (t.assignedToId || t.assignedToName) !== assigneeFilter) return false;
      if (sprintFilter !== 'All' && sprint !== sprintFilter) return false;
      return true;
    });
  }, [jiraIssues, search, issueTypeFilter, statusFilter, priorityFilter, assigneeFilter, sprintFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredIssues.length / pageSize));
  const pagedIssues = filteredIssues.slice((page - 1) * pageSize, page * pageSize);

  const selectedIssue = useMemo(
    () => (selectedIssueId ? jiraIssues.find((t) => t.id === selectedIssueId) || null : null),
    [jiraIssues, selectedIssueId]
  );

  const selectedIssueWorkLogs = useMemo(() => {
    if (!selectedIssue) return [];
    return timesheets.filter(
      (ts) =>
        ts.projectId === project.id &&
        ((ts.taskId && ts.taskId === selectedIssue.id) ||
          ts.taskName.toLowerCase() === selectedIssue.name.toLowerCase())
    );
  }, [timesheets, project.id, selectedIssue]);

  const openCreateModal = () => {
    if (!canManage) return;
    setFormError(null);
    setNewSummary('');
    setNewIssueType('Task');
    setNewPriority('Medium');
    setNewStatus('Planned');
    setNewAssigneeId(project.teamMembers[0]?.employeeId || currentUser?.id || '');
    setNewSprint('');
    setNewDueDate(project.endDate || '');
    setNewDesc('');
    setSourceLinkValue('');
    setIsCreateOpen(true);
  };

  const handleSourceLinkChange = (value: string) => {
    setSourceLinkValue(value);
    if (!value) return;

    if (value.startsWith('milestone:')) {
      const msId = value.slice('milestone:'.length);
      const ms = project.milestones.find((m) => m.id === msId);
      if (ms) {
        if (!newSummary.trim()) setNewSummary(ms.name);
        if (!newDesc.trim() && ms.description) setNewDesc(ms.description);
        if (ms.dueDate) setNewDueDate(ms.dueDate);
        if (ms.ownerId) setNewAssigneeId(ms.ownerId);
      }
    } else if (value.startsWith('task:')) {
      const tId = value.slice('task:'.length);
      const task = milestoneTasks.find((t) => t.id === tId);
      if (task) {
        setNewSummary(task.name);
        if (task.description) setNewDesc(task.description);
        if (task.priority) setNewPriority(task.priority);
        if (task.assignedToId) setNewAssigneeId(task.assignedToId);
        if (task.dueDate) setNewDueDate(task.dueDate);
      }
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !newSummary.trim() || isCreating) return;

    setFormError(null);
    setIsCreating(true);
    try {
      const assignee =
        project.teamMembers.find((m) => m.employeeId === newAssigneeId) ||
        users.find((u) => u.id === newAssigneeId);

      let linkedMilestoneId: string | undefined;
      let sourceTaskId: string | undefined;
      if (sourceLinkValue.startsWith('milestone:')) {
        linkedMilestoneId = sourceLinkValue.slice('milestone:'.length);
      } else if (sourceLinkValue.startsWith('task:')) {
        sourceTaskId = sourceLinkValue.slice('task:'.length);
        const linkedTask = milestoneTasks.find((t) => t.id === sourceTaskId);
        linkedMilestoneId = linkedTask?.milestoneId;
      }

      const summaryText = newSummary.trim();
      const sprintText = newSprint.trim();

      await addTask(project.id, {
        projectId: project.id,
        milestoneId: linkedMilestoneId,
        sourceTaskId,
        name: summaryText,
        description: newDesc.trim(),
        type: newIssueType === 'Bug' ? 'Testing' : newIssueType === 'Story' ? 'Design' : 'Development',
        isJiraIssue: true,
        issueType: newIssueType,
        sprint: sprintText,
        reporterName: currentUser?.name || project.projectManagerName,
        priority: newPriority,
        assignedToId: newAssigneeId || currentUser?.id || '',
        assignedToName: assignee?.name || currentUser?.name || 'Unassigned',
        assignedToAvatar: assignee?.avatar || '',
        startDate: new Date().toISOString().split('T')[0],
        dueDate: newDueDate || project.endDate,
        status: newStatus,
        progress:
          newStatus === 'Completed'
            ? 100
            : newStatus === 'In Review'
            ? 80
            : newStatus === 'In Progress'
            ? 50
            : 0,
        estimatedHours: 8,
        loggedHours: 0,
        labels: [newIssueType]
      });

      setSearch('');
      setIssueTypeFilter('All');
      setStatusFilter('All');
      setPriorityFilter('All');
      setAssigneeFilter('All');
      setSprintFilter('All');
      setPage(1);
      setIsCreateOpen(false);
      setNotice(`Created Jira issue "${summaryText}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create Jira issue.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleCriterion = async (issue: Task, subId: string) => {
    if (isEmployee || (!canManage && issue.assignedToId !== currentUser?.id) || !issue.subtasks) return;
    const nextSubs = issue.subtasks.map((s) =>
      s.id === subId
        ? { ...s, status: s.status === 'Completed' ? ('In Progress' as const) : ('Completed' as const) }
        : s
    );
    const done = nextSubs.filter((s) => s.status === 'Completed').length;
    await updateTask(project.id, issue.id, {
      subtasks: nextSubs,
      progress: Math.round((done / nextSubs.length) * 100)
    });
  };

  const handleAddLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !selectedIssue || !newLabelInput.trim()) return;
    const existing = selectedIssue.labels || [];
    if (!existing.includes(newLabelInput.trim())) {
      await updateTask(project.id, selectedIssue.id, {
        labels: [...existing, newLabelInput.trim()]
      });
    }
    setNewLabelInput('');
    setIsAddingLabel(false);
  };

  const handleLogTimeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !currentUser) return;
    const hrs = Math.max(0.5, Math.min(24, Number(logHours) || 0));
    addTimesheetEntry({
      userId: currentUser.id,
      projectId: project.id,
      projectName: project.name,
      clientName: project.client,
      taskId: selectedIssue.id,
      taskName: selectedIssue.name,
      workDescription: logDesc.trim() || `Work on ${selectedIssue.id}`,
      date: logDate,
      hours: hrs,
      status: 'Saved'
    });
    setIsLogTimeOpen(false);
    setLogDesc('');
    setNotice(`Logged ${hrs.toFixed(1)} hrs on ${selectedIssue.id}.`);
  };

  const renderIssueTypeIcon = (iType: 'Task' | 'Bug' | 'Story') => {
    if (iType === 'Bug') {
      return (
        <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
          <span className="w-4 h-4 rounded bg-rose-600 text-white inline-flex items-center justify-center text-[10px] font-bold">
            !
          </span>
          <span>Bug</span>
        </span>
      );
    }
    if (iType === 'Story') {
      return (
        <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
          <span className="w-4 h-4 rounded bg-emerald-600 text-white inline-flex items-center justify-center">
            <Bookmark className="w-2.5 h-2.5" />
          </span>
          <span>Story</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
        <span className="w-4 h-4 rounded bg-blue-600 text-white inline-flex items-center justify-center">
          <Check className="w-2.5 h-2.5" />
        </span>
        <span>Task</span>
      </span>
    );
  };

  const canEditSelectedIssue =
    selectedIssue ? !isEmployee && (canManage || selectedIssue.assignedToId === currentUser?.id) : false;

  return (
    <div className="space-y-3">
      {notice && (
        <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split: Full width when no issue selected (or empty), 8/4 split when an actual issue is selected */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <div className={`${selectedIssue ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
          {/* Header Action */}
          {canManage && jiraIssues.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={openCreateModal}
                className="h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Issue</span>
              </button>
            </div>
          )}

          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
            {[
              { label: 'Total Issues', val: stats.total, bg: 'bg-blue-50 text-blue-600', Icon: ListChecks },
              { label: 'To Do', val: stats.todo, bg: 'bg-amber-50 text-amber-600', Icon: CheckSquare },
              { label: 'In Progress', val: stats.inProgress, bg: 'bg-emerald-50 text-emerald-600', Icon: PlayCircle },
              { label: 'In Review', val: stats.inReview, bg: 'bg-violet-50 text-violet-600', Icon: Eye },
              { label: 'Resolved', val: stats.resolved, bg: 'bg-slate-100 text-slate-600', Icon: Clock },
              { label: 'Blocked', val: stats.blocked, bg: 'bg-rose-50 text-rose-600', Icon: AlertCircle }
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full ${card.bg} flex items-center justify-center shrink-0`}>
                  <card.Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{card.val}</div>
                  <div className="text-[11px] text-slate-500 font-medium truncate">{card.label}</div>
                </div>
              </div>
            ))}
          </div>

          {jiraIssues.length === 0 ? (
            /* Clean Empty State spanning full available width */
            <div className="bg-white rounded-xl border border-slate-200 px-6 py-14 text-center">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No issues found</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                No Jira issues have been created for this project yet.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-4 h-8 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Issue</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Filters Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search issues..."
                    className="w-full pl-8 pr-3 h-8 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <select
                  value={issueTypeFilter}
                  onChange={(e) => {
                    setIssueTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
                >
                  <option value="All">Issue Type</option>
                  <option value="Task">Task</option>
                  <option value="Bug">Bug</option>
                  <option value="Story">Story</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
                >
                  <option value="All">Status</option>
                  <option value="Planned">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="In Review">In Review</option>
                  <option value="Completed">Resolved</option>
                  <option value="Overdue">Blocked</option>
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
                >
                  <option value="All">Priority</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={assigneeFilter}
                  onChange={(e) => {
                    setAssigneeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
                >
                  <option value="All">Assignee</option>
                  {assigneeOptions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>

                <select
                  value={sprintFilter}
                  onChange={(e) => {
                    setSprintFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-medium"
                >
                  <option value="All">Sprint</option>
                  {sprintOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setIssueTypeFilter('All');
                    setStatusFilter('All');
                    setPriorityFilter('All');
                    setAssigneeFilter('All');
                    setSprintFilter('All');
                    setPage(1);
                  }}
                  className="px-2 h-8 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Clear Filters
                </button>
              </div>

              {/* Issues Table Card */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                        {!isEmployee && (
                          <th className="py-2 px-2.5 w-8">
                            <input
                              type="checkbox"
                              checked={
                                pagedIssues.length > 0 && pagedIssues.every((t) => checkedIds.includes(t.id))
                              }
                              onChange={(e) =>
                                setCheckedIds(e.target.checked ? pagedIssues.map((t) => t.id) : [])
                              }
                              className="rounded border-slate-300 text-blue-600"
                            />
                          </th>
                        )}
                        <th className="py-2 px-2">Key</th>
                        <th className="py-2 px-2">Summary</th>
                        <th className="py-2 px-2 whitespace-nowrap">Issue Type</th>
                        <th className="py-2 px-2">Priority</th>
                        <th className="py-2 px-2">Status</th>
                        <th className="py-2 px-2">Assignee</th>
                        <th className="py-2 px-2">Sprint</th>
                        <th className="py-2 px-2 whitespace-nowrap">Due Date</th>
                        <th className="py-2 px-2">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedIssues.length === 0 ? (
                        <tr>
                          <td colSpan={isEmployee ? 9 : 10} className="py-12 text-center text-xs text-slate-400">
                            No Jira issues match the active filters.
                          </td>
                        </tr>
                      ) : (
                        pagedIssues.map((issue) => {
                          const iType = issue.issueType || 'Task';
                          const sprint = (issue.sprint || '').trim() || '—';
                          const st = ISSUE_STATUS_STYLE[issue.status] || ISSUE_STATUS_STYLE.Planned;
                          const prioBadge =
                            issue.priority === 'High'
                              ? 'bg-red-200 text-red-800'
                              : issue.priority === 'Medium'
                              ? 'bg-amber-200 text-amber-800'
                              : 'bg-emerald-200 text-emerald-800';

                          const isChecked = checkedIds.includes(issue.id);

                          return (
                            <tr
                              key={issue.id}
                              onClick={() => setSelectedIssueId(issue.id)}
                              className={`cursor-pointer transition ${
                                isChecked
                                  ? 'bg-blue-50 hover:bg-blue-100/60'
                                  : selectedIssue?.id === issue.id
                                  ? 'bg-blue-50/50'
                                  : 'hover:bg-slate-50/60'
                              }`}
                            >
                              {!isEmployee && (
                                <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) =>
                                      setCheckedIds((prev) =>
                                        e.target.checked ? [...prev, issue.id] : prev.filter((id) => id !== issue.id)
                                      )
                                    }
                                    className="rounded border-slate-300 text-blue-600"
                                  />
                                </td>
                              )}
                              <td className="py-2 px-2 font-bold text-blue-600 whitespace-nowrap tabular-nums">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (onOpenTaskDetail) {
                                      onOpenTaskDetail(issue);
                                    } else {
                                      setSelectedIssueId(issue.id);
                                    }
                                  }}
                                  className="hover:underline"
                                >
                                  {issue.id}
                                </button>
                              </td>
                              <td className="py-2 px-2 font-medium text-slate-900 max-w-[200px] truncate">
                                {issue.name}
                              </td>
                              <td className="py-2 px-2 whitespace-nowrap">{renderIssueTypeIcon(iType)}</td>
                              <td className="py-2 px-2 whitespace-nowrap">
                                <span className={`inline-flex items-center justify-center px-3 py-1 rounded-none text-xs font-semibold ${prioBadge}`}>
                                  {issue.priority}
                                </span>
                              </td>
                              <td className="py-2 px-2 whitespace-nowrap">
                                <span className={`inline-flex items-center justify-center px-3 py-1 rounded-none text-xs font-semibold ${st.badge}`}>
                                  {st.label}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <UserAvatar name={issue.assignedToName} size="xs" />
                                  <span className="text-slate-900 font-medium">
                                    {issue.assignedToName || 'Unassigned'}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-3.5 text-slate-800 whitespace-nowrap">{sprint}</td>
                              <td className="py-3 px-3.5 text-slate-800 tabular-nums whitespace-nowrap">
                                {formatIssueDate(issue.dueDate)}
                              </td>
                              <td className="py-3 px-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                                {formatIssueUpdated(issue.updatedAt, issue.startDate)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                <div className="px-4 py-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="tabular-nums">
                    Showing {filteredIssues.length === 0 ? 0 : (page - 1) * pageSize + 1} to{' '}
                    {Math.min(page * pageSize, filteredIssues.length)} of {filteredIssues.length} issues
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPage(p)}
                          className={`w-7 h-7 rounded-md text-xs font-semibold tabular-nums ${
                            page === p
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      className="px-2 py-1 border border-slate-200 rounded-md text-xs bg-white text-slate-700"
                    >
                      <option value={10}>10 / page</option>
                      <option value={20}>20 / page</option>
                    </select>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right 4 Columns: Issue Inspector Drawer (shown ONLY when an actual issue exists and is selected) */}
        {selectedIssue && (
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded bg-blue-600 text-white inline-flex items-center justify-center">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenTaskDetail && onOpenTaskDetail(selectedIssue)}
                    className="text-xs font-bold text-slate-900 hover:text-blue-600 tabular-nums"
                  >
                    {selectedIssue.id}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIssueId(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Close issue details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{selectedIssue.name}</h3>
                {isEmployee || !canEditSelectedIssue ? (
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                      (ISSUE_STATUS_STYLE[selectedIssue.status] || ISSUE_STATUS_STYLE.Planned).badge
                    }`}
                  >
                    {(ISSUE_STATUS_STYLE[selectedIssue.status] || ISSUE_STATUS_STYLE.Planned).label}
                  </span>
                ) : (
                  <select
                    value={selectedIssue.status}
                    disabled={!canEditSelectedIssue}
                    onChange={(e) =>
                      updateTaskStatus(project.id, selectedIssue.id, e.target.value as Task['status'])
                    }
                    className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-semibold border-0 cursor-pointer shrink-0 disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    <option value="Planned">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Resolved</option>
                    <option value="Overdue">Blocked</option>
                  </select>
                )}
              </div>

              <div className="text-[11px] text-slate-400 tabular-nums">
                Created: {formatIssueDate(selectedIssue.startDate)} &nbsp;|&nbsp; Updated:{' '}
                {formatIssueUpdated(selectedIssue.updatedAt, selectedIssue.startDate)}
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="flex items-center gap-3.5 border-b border-slate-200 text-xs overflow-x-auto">
              {(['Details', 'Comments', 'Work Log', 'Attachments'] as const).map((tab) => {
                const suffix =
                  tab === 'Comments'
                    ? ` (${selectedIssue.comments?.length || 0})`
                    : tab === 'Work Log'
                    ? ` (${selectedIssueWorkLogs.length})`
                    : tab === 'Attachments'
                    ? ` (${project.documents?.length || 0})`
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
                    {suffix}
                  </button>
                );
              })}
            </div>

            {drawerTab === 'Details' && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Project</span>
                  <span className="col-span-8 font-medium text-slate-900">{project.name}</span>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Issue Type</span>
                  <div className="col-span-8">{renderIssueTypeIcon(selectedIssue.issueType || 'Task')}</div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Priority</span>
                  <span
                    className={`col-span-8 font-semibold ${
                      selectedIssue.priority === 'High'
                        ? 'text-rose-600'
                        : selectedIssue.priority === 'Medium'
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {selectedIssue.priority}
                  </span>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Status</span>
                  <div className="col-span-8">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        (ISSUE_STATUS_STYLE[selectedIssue.status] || ISSUE_STATUS_STYLE.Planned).badge
                      }`}
                    >
                      {(ISSUE_STATUS_STYLE[selectedIssue.status] || ISSUE_STATUS_STYLE.Planned).label}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Assignee</span>
                  <div className="col-span-8 flex items-center gap-2">
                    <UserAvatar name={selectedIssue.assignedToName} size="xs" />
                    <span className="font-medium text-slate-900">
                      {selectedIssue.assignedToName || 'Unassigned'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Reporter</span>
                  <div className="col-span-8 flex items-center gap-2">
                    <UserAvatar name={selectedIssue.reporterName || project.projectManagerName} size="xs" />
                    <span className="font-medium text-slate-900">
                      {selectedIssue.reporterName || project.projectManagerName}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Sprint</span>
                  <span className="col-span-8 text-slate-800">{selectedIssue.sprint || '—'}</span>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <span className="col-span-4 text-slate-500">Due Date</span>
                  <span className="col-span-8 text-slate-800 tabular-nums">
                    {formatIssueDate(selectedIssue.dueDate)}
                  </span>
                </div>

                <div className="grid grid-cols-12 items-start">
                  <span className="col-span-4 text-slate-500">Labels</span>
                  <div className="col-span-8 flex flex-wrap gap-1.5">
                    {(selectedIssue.labels || []).map((lbl) => (
                      <span
                        key={lbl}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                      >
                        {lbl}
                      </span>
                    ))}
                    {canManage &&
                      (isAddingLabel ? (
                        <form onSubmit={handleAddLabel} className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            autoFocus
                            value={newLabelInput}
                            onChange={(e) => setNewLabelInput(e.target.value)}
                            placeholder="Label"
                            className="w-20 px-1.5 py-0.5 border border-slate-300 rounded text-[11px]"
                          />
                          <button type="submit" className="text-blue-600 font-semibold text-[11px]">
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsAddingLabel(true)}
                          className="px-2 py-0.5 rounded border border-slate-200 text-blue-600 text-[11px] font-semibold hover:bg-blue-50"
                        >
                          + Add
                        </button>
                      ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="font-bold text-slate-800">Description</div>
                  <p className="text-slate-600 leading-relaxed">
                    {selectedIssue.description || 'No description provided for this issue.'}
                  </p>
                </div>

                {selectedIssue.subtasks && selectedIssue.subtasks.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="font-bold text-slate-800">Acceptance Criteria</div>
                    <div className="space-y-1.5">
                      {selectedIssue.subtasks.map((sub) => (
                        <label
                          key={sub.id}
                          className={`flex items-start gap-2 text-slate-700 ${
                            canEditSelectedIssue ? 'cursor-pointer' : 'cursor-default opacity-80'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={sub.status === 'Completed'}
                            disabled={!canEditSelectedIssue}
                            onChange={() => handleToggleCriterion(selectedIssue, sub.id)}
                            className="mt-0.5 rounded border-slate-300 text-blue-600 disabled:cursor-not-allowed"
                          />
                          <span>{sub.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {drawerTab === 'Comments' && (
              <div className="space-y-3 text-xs">
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {!selectedIssue.comments || selectedIssue.comments.length === 0 ? (
                    <p className="text-slate-400 py-6 text-center">No comments yet.</p>
                  ) : (
                    selectedIssue.comments.map((c) => (
                      <div key={c.id} className="p-2.5 bg-slate-50 rounded-lg space-y-1">
                        <div className="flex justify-between font-semibold text-slate-800">
                          <span>{c.userName}</span>
                          <span className="text-[10px] text-slate-400">{c.timestamp}</span>
                        </div>
                        <p className="text-slate-600">{c.text}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!commentInput.trim()) return;
                      addTaskComment(project.id, selectedIssue.id, commentInput.trim());
                      setCommentInput('');
                    }}
                    className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {drawerTab === 'Work Log' && (
              <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
                {selectedIssueWorkLogs.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No time logged for this issue yet.</p>
                ) : (
                  selectedIssueWorkLogs.map((ts) => (
                    <div key={ts.id} className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-800">{ts.workDescription}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">{ts.date}</div>
                      </div>
                      <span className="font-bold text-blue-600 tabular-nums">{ts.hours.toFixed(1)}h</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerTab === 'Attachments' && (
              <div className="space-y-2 text-xs">
                {!project.documents || project.documents.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No attachments for this project yet.</p>
                ) : (
                  project.documents.slice(0, 5).map((d) => (
                    <div key={d.id} className="p-2.5 bg-slate-50 rounded-lg flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-800 truncate">{d.name}</div>
                        <div className="text-[10px] text-slate-400">{d.size}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setLogDesc(`Work on ${selectedIssue.id}`);
                  setIsLogTimeOpen(true);
                }}
                className="flex-1 h-8 px-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Log Time</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('Comments')}
                className="flex-1 h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
              >
                <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                <span>Add Comment</span>
              </button>
              {onOpenTaskDetail && (
                <button
                  type="button"
                  onClick={() => onOpenTaskDetail(selectedIssue)}
                  className="h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg inline-flex items-center gap-1 transition"
                  title="Open full issue details"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Issue Modal */}
      {isCreateOpen && canManage && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Create Jira Issue</h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreateIssue} className="space-y-3">
              {(project.milestones.length > 0 || milestoneTasks.length > 0) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Create from Milestone or Task (Optional)
                  </label>
                  <select
                    value={sourceLinkValue}
                    onChange={(e) => handleSourceLinkChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="">None (Standalone Jira Issue)</option>
                    {project.milestones.length > 0 && (
                      <optgroup label="Project Milestones">
                        {project.milestones.map((ms) => (
                          <option key={ms.id} value={`milestone:${ms.id}`}>
                            {ms.milestoneNumber ? `${ms.milestoneNumber} — ` : ''}
                            {ms.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {milestoneTasks.length > 0 && (
                      <optgroup label="Milestone / Project Tasks">
                        {milestoneTasks.map((t) => (
                          <option key={t.id} value={`task:${t.id}`}>
                            {t.id} — {t.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Summary *</label>
                <input
                  type="text"
                  required
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Short issue summary..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Type</label>
                  <select
                    value={newIssueType}
                    onChange={(e) => setNewIssueType(e.target.value as 'Task' | 'Bug' | 'Story')}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="Task">Task</option>
                    <option value="Bug">Bug</option>
                    <option value="Story">Story</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as 'High' | 'Medium' | 'Low')}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as Task['status'])}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="Planned">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Resolved</option>
                    <option value="Overdue">Blocked</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {(project.teamMembers.length > 0
                      ? project.teamMembers
                      : users.map((u) => ({ employeeId: u.id, name: u.name }))
                    ).map((m) => (
                      <option key={m.employeeId} value={m.employeeId}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sprint</label>
                  <input
                    type="text"
                    value={newSprint}
                    onChange={(e) => setNewSprint(e.target.value)}
                    placeholder="e.g. Sprint 1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe the issue..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={isCreating}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {isCreating ? 'Creating...' : 'Create Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Time Modal */}
      {isLogTimeOpen && selectedIssue && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Log Time — {selectedIssue.id}</h3>
              <button type="button" onClick={() => setIsLogTimeOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleLogTimeSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Description</label>
                <textarea
                  rows={2}
                  value={logDesc}
                  onChange={(e) => setLogDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLogTimeOpen(false)}
                  className="px-3.5 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg"
                >
                  Save Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
