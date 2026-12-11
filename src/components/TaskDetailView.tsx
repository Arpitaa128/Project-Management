import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Project, Subtask, Task, TaskType } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit2,
  ExternalLink,
  FileText,
  Flag,
  FolderGit2,
  MoreHorizontal,
  MoreVertical,
  Paperclip,
  Plus,
  Shield,
  ThumbsUp,
  Trash2,
  User as UserIcon,
  X
} from 'lucide-react';

interface TaskDetailViewProps {
  project: Project;
  task: Task;
  onBackToTasks: () => void;
  onOpenProjectDetails?: (projectId: string) => void;
}

const STATUS_STYLE: Record<string, { badge: string; label: string }> = {
  Completed: { badge: 'bg-emerald-50 text-emerald-700', label: 'Completed' },
  'In Progress': { badge: 'bg-blue-50 text-blue-700', label: 'In Progress' },
  Planned: { badge: 'bg-violet-50 text-violet-700', label: 'Not Started' },
  'In Review': { badge: 'bg-amber-50 text-amber-700', label: 'In Review' },
  Overdue: { badge: 'bg-rose-50 text-rose-700', label: 'Overdue' }
};

const PRIORITY_STYLE: Record<string, string> = {
  High: 'bg-rose-50 text-rose-700',
  Medium: 'bg-amber-50 text-amber-700',
  Low: 'bg-emerald-50 text-emerald-700'
};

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

function formatShortTimelineDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short'
  });
}

export const TaskDetailView: React.FC<TaskDetailViewProps> = ({
  project,
  task,
  onBackToTasks,
  onOpenProjectDetails
}) => {
  const {
    currentUser,
    users,
    clients,
    timesheets,
    activities,
    updateTask,
    updateTaskStatus,
    deleteTask,
    addTaskComment,
    reportTaskIssue,
    addTimesheetEntry
  } = useApp();

  const role = currentUser?.role || 'EMPLOYEE';
  const isEmployee = role === 'EMPLOYEE';
  const canManage =
    role === 'ADMIN' ||
    (role === 'PROJECT_MANAGER' && project.projectManagerId === currentUser?.id);
  const canEdit = !isEmployee && (canManage || task.assignedToId === currentUser?.id);
  const canReportIssue =
    role === 'ADMIN' ||
    role === 'PROJECT_MANAGER' ||
    task.assignedToId === currentUser?.id;

  const [activeTab, setActiveTab] = useState<
    'Details' | 'Subtasks' | 'Time Logs' | 'Comments' | 'Attachments' | 'Activity'
  >('Details');

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Description & acceptance criteria inline editing
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [draftDesc, setDraftDesc] = useState(task.description || '');
  const [draftCriteria, setDraftCriteria] = useState<string>(
    (task.acceptanceCriteria || []).join('\n')
  );

  // Subtask creation / actions
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [newSubtaskName, setNewSubtaskName] = useState('');
  const [newSubtaskAssignee, setNewSubtaskAssignee] = useState(
    project.teamMembers[0]?.name || task.assignedToName || currentUser?.name || ''
  );
  const [newSubtaskDueDate, setNewSubtaskDueDate] = useState(task.dueDate || '');
  const [openSubtaskMenuId, setOpenSubtaskMenuId] = useState<string | null>(null);

  // Comments
  const [commentInput, setCommentInput] = useState('');
  const [likedCommentIds, setLikedCommentIds] = useState<Record<string, boolean>>({});

  // Tags
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [isEditingTags, setIsEditingTags] = useState(false);

  // Menus & Modals
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isEditTaskOpen, setIsEditTaskOpen] = useState(false);
  const [isLogTimeOpen, setIsLogTimeOpen] = useState(false);
  const [isReportIssueOpen, setIsReportIssueOpen] = useState(false);
  const [issueSummary, setIssueSummary] = useState('');
  const [issueSeverity, setIssueSeverity] = useState<'Medium' | 'High' | 'Urgent'>('High');

  // Edit Task modal form state
  const [editName, setEditName] = useState(task.name);
  const [editDesc, setEditDesc] = useState(task.description || '');
  const [editType, setEditType] = useState<TaskType>(task.type);
  const [editPriority, setEditPriority] = useState<'High' | 'Medium' | 'Low'>(task.priority);
  const [editAssigneeId, setEditAssigneeId] = useState(task.assignedToId);
  const [editStartDate, setEditStartDate] = useState(task.startDate);
  const [editDueDate, setEditDueDate] = useState(task.dueDate);
  const [editEstHours, setEditEstHours] = useState(String(task.estimatedHours || 0));
  const [editStatus, setEditStatus] = useState<Task['status']>(task.status);
  const [editProgress, setEditProgress] = useState(String(task.progress || 0));

  // Log Time modal form state
  const [logDate, setLogDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [logHours, setLogHours] = useState('2.0');
  const [logDesc, setLogDesc] = useState(`Work on ${task.name}`);

  // Derived real data
  const subtasks = task.subtasks || [];
  const completedSubtasks = subtasks.filter((s) => s.status === 'Completed').length;
  const subtaskPct = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  const comments = task.comments || [];
  const attachments = project.documents || [];

  const taskTimeLogs = useMemo(() => {
    const filtered = timesheets.filter(
      (ts) =>
        ts.projectId === project.id &&
        ((ts.taskId && ts.taskId === task.id) ||
          ts.taskName.toLowerCase() === task.name.toLowerCase())
    );
    return filtered.sort((a, b) => b.date.localeCompare(a.date));
  }, [timesheets, project.id, task.id, task.name]);

  const computedLoggedHours = useMemo(() => {
    const sumLogs = taskTimeLogs.reduce((s, ts) => s + Number(ts.hours || 0), 0);
    return Math.max(task.loggedHours || 0, sumLogs);
  }, [taskTimeLogs, task.loggedHours]);

  const remainingHours = Math.max(0, (task.estimatedHours || 0) - computedLoggedHours);
  const progressPct = task.status === 'Completed' ? 100 : task.progress || 0;

  const taskActivities = useMemo(() => {
    return activities.filter(
      (a) =>
        a.projectId === project.id &&
        (!a.targetRef || a.targetRef === task.id || a.description.toLowerCase().includes(task.name.toLowerCase()))
    );
  }, [activities, project.id, task.id, task.name]);

  const criteriaList = useMemo(() => {
    if (task.acceptanceCriteria && task.acceptanceCriteria.length > 0) {
      return task.acceptanceCriteria;
    }
    if (subtasks.length > 0) {
      return subtasks.map((s) => s.name);
    }
    return [];
  }, [task.acceptanceCriteria, subtasks]);

  const clientInfo = useMemo(
    () =>
      clients.find(
        (c) => c.id === project.clientId || c.name.toLowerCase() === project.client.toLowerCase()
      ),
    [clients, project.clientId, project.client]
  );

  const getEmployeeName = (userId: string) =>
    users.find((u) => u.id === userId)?.name || 'Team Member';

  const labels = task.labels && task.labels.length > 0 ? task.labels : [];

  const statusMeta = STATUS_STYLE[task.status] || STATUS_STYLE.Planned;
  const priorityBadge = PRIORITY_STYLE[task.priority] || PRIORITY_STYLE.Medium;

  // Timeline stage progression
  const timelineSteps = useMemo(() => {
    const stepIndex =
      task.status === 'Completed'
        ? 3
        : task.status === 'In Review'
        ? 2
        : task.status === 'In Progress' || task.status === 'Overdue'
        ? 1
        : 0;

    return [
      { label: 'Created', date: formatShortTimelineDate(task.startDate), done: true, active: stepIndex === 0 },
      { label: 'In Progress', date: formatShortTimelineDate(task.startDate), done: stepIndex >= 1, active: stepIndex === 1 },
      { label: 'Review', date: formatShortTimelineDate(task.dueDate), done: stepIndex >= 2, active: stepIndex === 2 },
      { label: 'Due', date: formatShortTimelineDate(task.dueDate), done: stepIndex >= 3, active: stepIndex === 3 }
    ];
  }, [task.status, task.startDate, task.dueDate]);

  // Action handlers
  const handleMarkComplete = async () => {
    if (!canEdit || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      const nextStatus: Task['status'] = task.status === 'Completed' ? 'In Progress' : 'Completed';
      const nextProgress = nextStatus === 'Completed' ? 100 : 50;
      await updateTaskStatus(project.id, task.id, nextStatus, nextProgress);
      setNotice(nextStatus === 'Completed' ? `Marked ${task.id} as Completed.` : `Reopened ${task.id}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update task status.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveDescription = async () => {
    if (!canEdit || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      const parsedCriteria = draftCriteria
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      await updateTask(project.id, task.id, {
        description: draftDesc.trim(),
        acceptanceCriteria: parsedCriteria
      });
      setIsEditingDesc(false);
      setNotice('Task description and acceptance criteria updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save description.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleSubtask = async (subId: string) => {
    if (!canEdit || isMutating) return;
    const nextSubtasks: Subtask[] = subtasks.map((s) =>
      s.id === subId
        ? { ...s, status: s.status === 'Completed' ? 'In Progress' : 'Completed' }
        : s
    );
    const doneCount = nextSubtasks.filter((s) => s.status === 'Completed').length;
    const nextProgress = Math.round((doneCount / nextSubtasks.length) * 100);
    await updateTask(project.id, task.id, {
      subtasks: nextSubtasks,
      progress: nextProgress
    });
  };

  const handleAddSubtaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskName.trim() || !canEdit || isMutating) return;
    const newSub: Subtask = {
      id: `sub_${Date.now()}`,
      name: newSubtaskName.trim(),
      assigneeName: newSubtaskAssignee || task.assignedToName,
      assigneeAvatar: '',
      dueDate: newSubtaskDueDate || task.dueDate,
      status: 'Not Started'
    };
    const nextSubtasks = [...subtasks, newSub];
    await updateTask(project.id, task.id, { subtasks: nextSubtasks });
    setNewSubtaskName('');
    setIsAddingSubtask(false);
    setNotice(`Added subtask "${newSub.name}".`);
  };

  const handleDeleteSubtask = async (subId: string) => {
    if (!canEdit || isMutating) return;
    const nextSubtasks = subtasks.filter((s) => s.id !== subId);
    await updateTask(project.id, task.id, { subtasks: nextSubtasks });
    setOpenSubtaskMenuId(null);
  };

  const handlePostComment = () => {
    if (!commentInput.trim()) return;
    addTaskComment(project.id, task.id, commentInput.trim());
    setCommentInput('');
  };

  const handleAddTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagText.trim();
    if (!cleaned || !canEdit) return;
    if (!labels.some((l) => l.toLowerCase() === cleaned.toLowerCase())) {
      await updateTask(project.id, task.id, { labels: [...labels, cleaned] });
    }
    setNewTagText('');
    setIsAddingTag(false);
  };

  const handleRemoveTag = async (tag: string) => {
    if (!canEdit) return;
    await updateTask(project.id, task.id, {
      labels: labels.filter((l) => l !== tag)
    });
  };

  const handleOpenEditModal = () => {
    if (!canEdit) return;
    setEditName(task.name);
    setEditDesc(task.description || '');
    setEditType(task.type);
    setEditPriority(task.priority);
    setEditAssigneeId(task.assignedToId);
    setEditStartDate(task.startDate);
    setEditDueDate(task.dueDate);
    setEditEstHours(String(task.estimatedHours || 0));
    setEditStatus(task.status);
    setEditProgress(String(task.progress || 0));
    setIsEditTaskOpen(true);
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !editName.trim() || isMutating) return;
    setIsMutating(true);
    setErrorMsg(null);
    try {
      const assigneeObj =
        project.teamMembers.find((m) => m.employeeId === editAssigneeId) ||
        users.find((u) => u.id === editAssigneeId);

      await updateTask(project.id, task.id, {
        name: editName.trim(),
        description: editDesc.trim(),
        type: editType,
        priority: editPriority,
        assignedToId: editAssigneeId,
        assignedToName: assigneeObj?.name || task.assignedToName,
        assignedToAvatar: assigneeObj?.avatar || task.assignedToAvatar,
        startDate: editStartDate,
        dueDate: editDueDate,
        estimatedHours: Math.max(0, Number(editEstHours) || 0),
        status: editStatus,
        progress: editStatus === 'Completed' ? 100 : Math.max(0, Math.min(100, Number(editProgress) || 0))
      });
      setIsEditTaskOpen(false);
      setNotice('Task details saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update task.');
    } finally {
      setIsMutating(false);
    }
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
      taskId: task.id,
      taskName: task.name,
      workDescription: logDesc.trim() || `Worked on ${task.name}`,
      date: logDate,
      hours: hrs,
      status: 'Saved'
    });
    setIsLogTimeOpen(false);
    setNotice(`Logged ${hrs.toFixed(1)} hrs to ${task.id}.`);
  };

  const handleDeleteCurrentTask = async () => {
    if (!canManage || isMutating) return;
    setIsMutating(true);
    try {
      await deleteTask(project.id, task.id);
      onBackToTasks();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete task.');
      setIsMutating(false);
    }
  };

  const handleSubmitReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReportIssue || !issueSummary.trim() || isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      await reportTaskIssue(project.id, task.id, issueSummary.trim(), issueSeverity);
      setIssueSummary('');
      setIssueSeverity('High');
      setIsReportIssueOpen(false);
      setNotice(`Reported ${issueSeverity.toLowerCase()} issue on ${task.id} to Project Manager.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to report task issue.');
    } finally {
      setIsMutating(false);
    }
  };

  const renderCommentsBlock = (limit?: number) => {
    const visibleComments = limit ? comments.slice(0, limit) : comments;
    return (
      <div className="space-y-3">
        {visibleComments.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No comments yet. Start the discussion below.</p>
        ) : (
          visibleComments.map((c) => (
            <div key={c.id} className="flex items-start gap-2.5 text-xs pb-3 border-b border-slate-100 last:border-0">
              <UserAvatar name={c.userName} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900">{c.userName}</span>
                  <span className="text-[11px] text-slate-400">{c.timestamp}</span>
                </div>
                <div className="text-[11px] text-slate-400 mb-1">{c.userRole}</div>
                <p className="text-slate-700 leading-relaxed">{c.text}</p>
                <div className="flex items-center gap-4 mt-1.5 text-[11px] text-slate-500">
                  <button
                    type="button"
                    onClick={() => setCommentInput(`@${c.userName.split(' ')[0]} `)}
                    className="text-blue-600 hover:underline font-medium"
                  >
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLikedCommentIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                    }
                    className={`inline-flex items-center gap-1 hover:text-blue-600 ${
                      likedCommentIds[c.id] ? 'text-blue-600 font-semibold' : ''
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span className="tabular-nums">
                      {(c.likes || 0) + (likedCommentIds[c.id] ? 1 : 0)}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}

        <div className="flex items-center gap-2 pt-2">
          <UserAvatar name={currentUser?.name || 'User'} size="sm" />
          <input
            type="text"
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handlePostComment();
              }
            }}
            placeholder="Add a comment..."
            className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handlePostComment}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition"
          >
            Post
          </button>
        </div>
      </div>
    );
  };

  const renderSubtasksBlock = () => (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900">Subtasks ({subtasks.length})</h3>
        <div className="flex items-center gap-3">
          {subtasks.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="tabular-nums">
                {completedSubtasks} of {subtasks.length} completed
              </span>
              <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${subtaskPct}%` }} />
              </div>
            </div>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setIsAddingSubtask((v) => !v)}
              className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg inline-flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subtask</span>
            </button>
          )}
        </div>
      </div>

      {isAddingSubtask && (
        <form
          onSubmit={handleAddSubtaskSubmit}
          className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
        >
          <input
            type="text"
            required
            autoFocus
            value={newSubtaskName}
            onChange={(e) => setNewSubtaskName(e.target.value)}
            placeholder="Subtask name..."
            className="sm:col-span-5 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <select
            value={newSubtaskAssignee}
            onChange={(e) => setNewSubtaskAssignee(e.target.value)}
            className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
          >
            {project.teamMembers.map((m) => (
              <option key={m.employeeId} value={m.name}>
                {m.name}
              </option>
            ))}
            {project.teamMembers.length === 0 && (
              <option value={task.assignedToName}>{task.assignedToName}</option>
            )}
          </select>
          <input
            type="date"
            value={newSubtaskDueDate}
            onChange={(e) => setNewSubtaskDueDate(e.target.value)}
            className="sm:col-span-2 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <div className="sm:col-span-2 flex items-center gap-1">
            <button
              type="submit"
              className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setIsAddingSubtask(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      {subtasks.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          No subtasks added yet.{canEdit ? ' Click "+ Add Subtask" to break down this task.' : ''}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-y border-slate-200 text-slate-600 font-semibold">
                <th className="py-2 px-2.5 w-8"></th>
                <th className="py-2 px-2">#</th>
                <th className="py-2 px-2">Subtask Name</th>
                <th className="py-2 px-2">Assignee</th>
                <th className="py-2 px-2">Due Date</th>
                <th className="py-2 px-2">Status</th>
                {canEdit && <th className="py-2 px-2 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subtasks.map((sub, idx) => {
                const isDone = sub.status === 'Completed';
                const subBadge =
                  sub.status === 'Completed'
                    ? 'bg-emerald-50 text-emerald-700'
                    : sub.status === 'In Progress'
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-violet-50 text-violet-700';

                return (
                  <tr key={sub.id} className="hover:bg-slate-50/60">
                    <td className="py-2 px-2.5">
                      <input
                        type="checkbox"
                        checked={isDone}
                        disabled={!canEdit}
                        onChange={() => handleToggleSubtask(sub.id)}
                        className="rounded border-slate-300 text-blue-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2 px-2 font-medium text-slate-900">{sub.name}</td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1.5">
                        <UserAvatar name={sub.assigneeName} size="xs" />
                        <span className="text-slate-700 whitespace-nowrap">{sub.assigneeName}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(sub.dueDate)}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${subBadge}`}>
                        {sub.status}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-2 px-2 text-center relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenSubtaskMenuId((curr) => (curr === sub.id ? null : sub.id))
                          }
                          className="p-1 text-slate-400 hover:text-slate-700 rounded"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                        {openSubtaskMenuId === sub.id && (
                          <div className="absolute right-4 top-8 z-20 w-36 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                handleToggleSubtask(sub.id);
                                setOpenSubtaskMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 text-xs"
                            >
                              {isDone ? 'Mark In Progress' : 'Mark Completed'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubtask(sub.id)}
                              className="w-full px-3 py-1.5 hover:bg-rose-50 text-rose-600 text-xs"
                            >
                              Delete Subtask
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderTimeLogsTable = (limit?: number) => {
    const rows = limit ? taskTimeLogs.slice(0, limit) : taskTimeLogs;
    if (rows.length === 0) {
      return (
        <div className="py-6 text-center text-xs text-slate-400">
          No time logs recorded for this task yet.
        </div>
      );
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-y border-slate-200 text-slate-600 font-semibold">
              <th className="py-2 px-2.5">Date</th>
              <th className="py-2 px-2.5">Hours</th>
              <th className="py-2 px-2.5">Work Description</th>
              <th className="py-2 px-2.5">Added By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((ts) => (
              <tr key={ts.id} className="hover:bg-slate-50/50">
                <td className="py-2 px-2.5 text-slate-700 tabular-nums whitespace-nowrap">
                  {formatDisplayDate(ts.date)}
                </td>
                <td className="py-2 px-2.5 font-semibold text-slate-900 tabular-nums">
                  {ts.hours.toFixed(1)}
                </td>
                <td className="py-2 px-2.5 text-slate-600 truncate max-w-[160px]" title={ts.workDescription}>
                  {ts.workDescription}
                </td>
                <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">
                  {getEmployeeName(ts.userId)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  if (isEmployee && task.assignedToId !== currentUser?.id) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-12 bg-white rounded-2xl border border-slate-200 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-500">
          You can only view tasks assigned to you.
        </p>
        <button
          type="button"
          onClick={onBackToTasks}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
        >
          Back to Tasks
        </button>
      </div>
    );
  }

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Breadcrumb & Back to Tasks */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
          <button type="button" onClick={onBackToTasks} className="hover:text-slate-800">
            Projects
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <button
            type="button"
            onClick={() => onOpenProjectDetails && onOpenProjectDetails(project.id)}
            className="hover:text-slate-800"
          >
            {project.name}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <button type="button" onClick={onBackToTasks} className="hover:text-slate-800">
            Tasks
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-900 tabular-nums">{task.id}</span>
        </div>

        <button
          type="button"
          onClick={onBackToTasks}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Tasks</span>
        </button>
      </div>

      {/* Notices */}
      {notice && (
        <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)}>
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
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hero Title Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0 mt-0.5">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 tabular-nums">{task.id}</span>
              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusMeta.badge}`}>
                {statusMeta.label}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-snug">{task.name}</h1>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-500 pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{project.name}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{project.client}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {task.assignedToName}
                  {task.assignedToId === currentUser?.id ? ' (You)' : ''}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {formatDisplayDate(task.startDate)} - {formatDisplayDate(task.dueDate)}
                </span>
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${priorityBadge}`}>
                <Flag className="w-3 h-3" />
                <span>{task.priority}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 relative">
          <button
            type="button"
            onClick={() => setIsLogTimeOpen(true)}
            className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
          >
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Log Time</span>
          </button>

          {canReportIssue && (
            <button
              type="button"
              onClick={() => setIsReportIssueOpen(true)}
              className="h-8 px-3 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              <span>Report Issue</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={handleOpenEditModal}
              className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Edit2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsMoreOpen((v) => !v)}
            className="h-8 w-8 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg inline-flex items-center justify-center transition"
            aria-label="More task actions"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMoreOpen && (
            <div className="absolute right-36 top-10 z-30 w-44 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  if (onOpenProjectDetails) onOpenProjectDetails(project.id);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700"
              >
                Open Project Overview
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentTask}
                  className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 font-medium flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Task</span>
                </button>
              )}
            </div>
          )}

          {canEdit && (
            <button
              type="button"
              disabled={isMutating}
              onClick={handleMarkComplete}
              className={`h-8 px-3.5 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition disabled:opacity-50 ${
                task.status === 'Completed'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{task.status === 'Completed' ? 'Completed' : 'Mark as Complete'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-5 border-b border-slate-200 overflow-x-auto">
        {(
          [
            { id: 'Details', label: 'Details' },
            { id: 'Subtasks', label: `Subtasks (${subtasks.length})` },
            { id: 'Time Logs', label: `Time Logs (${taskTimeLogs.length})` },
            { id: 'Comments', label: `Comments (${comments.length})` },
            { id: 'Attachments', label: `Attachments (${attachments.length})` },
            { id: 'Activity', label: 'Activity' }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`pb-2 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition ${
              activeTab === tab.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* DETAILS TAB: 3-Column Bento Grid */}
      {activeTab === 'Details' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left 9 Columns (Description + Subtasks + Task Information on top, Comments + Time Logs below) */}
          <div className="lg:col-span-9 space-y-3.5">
            <div className="grid grid-cols-1 xl:grid-cols-9 gap-3.5 items-start">
              {/* Left 5 of 9: Task Description & Subtasks */}
              <div className="xl:col-span-5 space-y-3.5">
                {/* Task Description + Acceptance Criteria */}
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">Task Description</h2>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftDesc(task.description || '');
                          setDraftCriteria(criteriaList.join('\n'));
                          setIsEditingDesc((v) => !v);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isEditingDesc ? 'Cancel' : 'Edit'}</span>
                      </button>
                    )}
                  </div>

                  {isEditingDesc ? (
                    <div className="space-y-3">
                      <textarea
                        rows={4}
                        value={draftDesc}
                        onChange={(e) => setDraftDesc(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                        placeholder="Describe task scope and requirements..."
                      />
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Acceptance Criteria (one item per line)
                        </label>
                        <textarea
                          rows={4}
                          value={draftCriteria}
                          onChange={(e) => setDraftCriteria(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                          placeholder="Enter each acceptance criterion on a new line..."
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleSaveDescription}
                          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                        >
                          Save Description
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {task.description || 'No description provided for this task yet.'}
                      </p>

                      {criteriaList.length > 0 && (
                        <div className="pt-1 space-y-2">
                          <h3 className="text-xs font-bold text-slate-900">Acceptance Criteria</h3>
                          <ul className="space-y-2">
                            {criteriaList.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                                <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Subtasks Table Card */}
                {renderSubtasksBlock()}
              </div>

              {/* Middle 4 of 9: Task Information */}
              <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                <h2 className="text-sm font-bold text-slate-900 mb-1">Task Information</h2>

                <div className="space-y-2 text-xs">
                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Task ID</span>
                    <span className="col-span-7 font-semibold text-slate-900 tabular-nums">{task.id}</span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Project</span>
                    <button
                      type="button"
                      onClick={() => onOpenProjectDetails && onOpenProjectDetails(project.id)}
                      className="col-span-7 text-left font-medium text-blue-600 hover:underline truncate"
                    >
                      {project.name}
                    </button>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Client</span>
                    <span className="col-span-7 text-slate-800 truncate">{project.client}</span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Type</span>
                    <span className="col-span-7 text-slate-800">{task.type}</span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Status</span>
                    <div className="col-span-7">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusMeta.badge}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Priority</span>
                    <div className="col-span-7">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${priorityBadge}`}>
                        {task.priority}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Assignee</span>
                    <div className="col-span-7 flex items-center gap-2 min-w-0">
                      <UserAvatar name={task.assignedToName} size="xs" />
                      <span className="font-medium text-slate-900 truncate">{task.assignedToName}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Start Date</span>
                    <span className="col-span-7 text-slate-800 tabular-nums">
                      {formatDisplayDate(task.startDate)}
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Due Date</span>
                    <span className="col-span-7 text-slate-800 tabular-nums">
                      {formatDisplayDate(task.dueDate)}
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Estimated Hours</span>
                    <span className="col-span-7 font-medium text-slate-800 tabular-nums">
                      {task.estimatedHours || 0} hrs
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Logged Hours</span>
                    <span className="col-span-7 font-semibold text-slate-900 tabular-nums">
                      {computedLoggedHours.toFixed(1)} hrs
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Remaining Hours</span>
                    <span className="col-span-7 font-medium text-slate-800 tabular-nums">
                      {remainingHours.toFixed(1)} hrs
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center pt-1">
                    <span className="col-span-5 text-slate-500">Progress</span>
                    <div className="col-span-7 flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${progressPct}%` }} />
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums">{progressPct}%</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-start pt-1">
                    <span className="col-span-5 text-slate-500">Labels</span>
                    <div className="col-span-7 flex flex-wrap gap-1.5">
                      {labels.length === 0 ? (
                        <span className="text-slate-400">None</span>
                      ) : (
                        labels.map((lbl) => (
                          <span
                            key={lbl}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                          >
                            {lbl}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Row of Left 9 Cols: Recent Comments + Time Logs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
              {/* Recent Comments Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Recent Comments ({comments.length})</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Comments')}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    View All
                  </button>
                </div>
                {renderCommentsBlock(2)}
              </div>

              {/* Time Logs Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Time Logs ({taskTimeLogs.length})</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('Time Logs')}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    View All
                  </button>
                </div>
                {renderTimeLogsTable(5)}
              </div>
            </div>
          </div>

          {/* Right 3 Columns Sidebar */}
          <div className="lg:col-span-3 space-y-3.5">
            {/* Related Items */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h2 className="text-sm font-bold text-slate-900">Related Items</h2>
              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={onBackToTasks}
                  className="w-full flex items-center gap-2 text-blue-600 hover:underline text-left font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span>View on Task Board</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProjectDetails && onOpenProjectDetails(project.id)}
                  className="w-full flex items-center gap-2 text-blue-600 hover:underline text-left font-medium"
                >
                  <FolderGit2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span>Project Details</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsClientModalOpen(true)}
                  className="w-full flex items-center gap-2 text-blue-600 hover:underline text-left font-medium"
                >
                  <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span>Client Details</span>
                </button>
              </div>
            </div>

            {/* Team Members */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Team Members</h2>
                <button
                  type="button"
                  onClick={() => setIsTeamModalOpen(true)}
                  className="text-xs font-semibold text-blue-600 hover:underline tabular-nums"
                >
                  View All ({project.teamMembers.length})
                </button>
              </div>

              {project.teamMembers.length === 0 ? (
                <p className="text-xs text-slate-400">No team members assigned.</p>
              ) : (
                <div className="space-y-2">
                  {project.teamMembers.slice(0, 5).map((member) => {
                    const isOwner =
                      member.employeeId === project.projectManagerId ||
                      member.employeeId === task.assignedToId;
                    return (
                      <div key={member.employeeId} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar name={member.name} size="xs" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{member.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">{member.role}</div>
                          </div>
                        </div>
                        {isOwner && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                            Owner
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Due Date & Timeline */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Due Date &amp; Timeline</h2>
              <div className="relative flex items-start justify-between pt-1">
                <div className="absolute top-3.5 left-4 right-4 h-0.5 bg-slate-200" />
                {timelineSteps.map((step) => (
                  <div key={step.label} className="relative z-10 flex flex-col items-center text-center w-1/4">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                        step.active
                          ? 'bg-blue-600 border-blue-200 text-white'
                          : step.done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'bg-slate-200 border-slate-200 text-transparent'
                      }`}
                    >
                      {step.done && !step.active ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 mt-1.5 leading-tight">
                      {step.label}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 tabular-nums">{step.date}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tags */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Tags</h2>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setIsEditingTags((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>{isEditingTags ? 'Done' : 'Edit'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {labels.length === 0 ? (
                  <span className="text-xs text-slate-400">No tags yet.</span>
                ) : (
                  labels.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                    >
                      <span>{tag}</span>
                      {isEditingTags && canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))
                )}
              </div>

              {canEdit && (
                isAddingTag ? (
                  <form onSubmit={handleAddTagSubmit} className="flex items-center gap-1.5 pt-1">
                    <input
                      type="text"
                      autoFocus
                      value={newTagText}
                      onChange={(e) => setNewTagText(e.target.value)}
                      placeholder="New tag..."
                      className="flex-1 px-2.5 py-1 bg-white border border-slate-300 rounded-md text-xs"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 bg-blue-600 text-white text-xs font-semibold rounded-md"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingTag(false)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingTag(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 text-blue-600 text-xs font-semibold rounded-lg transition"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Tag</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* OTHER FULL TABS */}
      {activeTab === 'Subtasks' && renderSubtasksBlock()}

      {activeTab === 'Time Logs' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">All Time Logs ({taskTimeLogs.length})</h2>
            <button
              type="button"
              onClick={() => setIsLogTimeOpen(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Time</span>
            </button>
          </div>
          {renderTimeLogsTable()}
        </div>
      )}

      {activeTab === 'Comments' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">All Comments ({comments.length})</h2>
          {renderCommentsBlock()}
        </div>
      )}

      {activeTab === 'Attachments' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Attachments ({attachments.length})</h2>
          {attachments.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <Paperclip className="w-7 h-7 mx-auto mb-2 text-slate-300" />
              No attachments uploaded for this task or project.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {attachments.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{doc.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {doc.type} · {doc.size} · {doc.uploadedByName}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">{doc.uploadedDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'Activity' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Task Activity</h2>
          {taskActivities.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No activity logged for this task yet.</p>
          ) : (
            <div className="space-y-3">
              {taskActivities.map((act) => (
                <div key={act.id} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0 text-xs">
                  <UserAvatar name={act.userName} size="sm" />
                  <div>
                    <p className="text-slate-800">
                      <span className="font-semibold text-slate-900">{act.userName}</span> {act.description}
                    </p>
                    <span className="text-[11px] text-slate-400">
                      {act.actionType} · {act.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Edit Task */}
      {isEditTaskOpen && canEdit && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Edit Task ({task.id})</h3>
              <button
                type="button"
                onClick={() => setIsEditTaskOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditModal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Task Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as TaskType)}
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
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as 'High' | 'Medium' | 'Low')}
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
                    value={editAssigneeId}
                    onChange={(e) => setEditAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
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
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as Task['status'])}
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
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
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
                    value={editEstHours}
                    onChange={(e) => setEditEstHours(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Progress (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editProgress}
                    onChange={(e) => setEditProgress(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditTaskOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  Save Changes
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
              <h3 className="text-sm font-bold text-slate-900">Log Time — {task.id}</h3>
              <button
                type="button"
                onClick={() => setIsLogTimeOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveLogTime} className="space-y-3">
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
                  value={logDesc}
                  onChange={(e) => setLogDesc(e.target.value)}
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

      {/* Modal: Team Members */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Project Team ({project.teamMembers.length})
              </h3>
              <button type="button" onClick={() => setIsTeamModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {project.teamMembers.map((m) => (
                <div key={m.employeeId} className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar name={m.name} size="sm" />
                    <div>
                      <div className="font-bold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.role}</div>
                    </div>
                  </div>
                  <span className="font-bold text-blue-600 tabular-nums">{m.allocationPercentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Client Details */}
      {isClientModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-xl space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Client Details</h3>
              <button type="button" onClick={() => setIsClientModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Client</span>
                <span className="font-semibold text-slate-900">{clientInfo?.name || project.client}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Industry</span>
                <span className="text-slate-800">{clientInfo?.industry || 'Enterprise'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Contact</span>
                <span className="text-slate-800">{clientInfo?.contactPerson || '—'}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Email</span>
                <span className="text-slate-800">{clientInfo?.email || '—'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Report Task Issue */}
      {isReportIssueOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Report Task Issue — {task.id}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReportIssueOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReportIssue} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
                <select
                  value={issueSeverity}
                  onChange={(e) => setIssueSeverity(e.target.value as 'Medium' | 'High' | 'Urgent')}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                >
                  <option value="Medium">Medium — Needs Manager Attention</option>
                  <option value="High">High — Blocking Progress</option>
                  <option value="Urgent">Urgent — Critical Blocker</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Summary</label>
                <textarea
                  rows={3}
                  required
                  value={issueSummary}
                  onChange={(e) => setIssueSummary(e.target.value)}
                  placeholder="Describe the blocker, technical issue, or dependency delay..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsReportIssueOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !issueSummary.trim()}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {isMutating ? 'Reporting...' : 'Report to Manager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
