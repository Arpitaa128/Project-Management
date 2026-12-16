import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PriorityLevel, Project, Task, TaskStatus, TaskType } from '../types';
import { canUserAccessProject, canUserManageProject } from '../utils/projectAccess';
import { UserAvatar } from './UserAvatar';
import { TaskDetailView } from './TaskDetailView';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  ArrowLeft,
  Bold,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronRight,
  Eye,
  FileSearch,
  Flag,
  GitBranch,
  Home,
  Info,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  Paperclip,
  Plus,
  Redo2,
  RefreshCw,
  Search,
  Strikethrough,
  Table2,
  Tag,
  Underline,
  Undo2,
  User as UserIcon,
  X
} from 'lucide-react';

export type BacklogSubView =
  | 'product_backlog'
  | 'work_item_details'
  | 'create_story'
  | 'create_task'
  | 'create_bug';

interface BacklogWorkItemsViewProps {
  mode: BacklogSubView;
  onNavigate: (view: string) => void;
  onSelectProject: (projectId: string, initialTab?: string, initialTaskId?: string | null) => void;
}

const TASK_CATEGORIES: TaskType[] = [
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

const STATUS_BADGE: Record<string, { badge: string; label: string }> = {
  Planned: { badge: 'bg-slate-100 text-slate-700 border border-slate-200', label: 'To Do' },
  'In Progress': { badge: 'bg-blue-50 text-blue-700 border border-blue-200', label: 'In Progress' },
  'In Review': { badge: 'bg-amber-50 text-amber-700 border border-amber-200', label: 'In Review' },
  Completed: { badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200', label: 'Done' },
  Overdue: { badge: 'bg-rose-50 text-rose-700 border border-rose-200', label: 'Blocked / Overdue' }
};

const PRIORITY_BADGE: Record<string, string> = {
  High: 'text-rose-700 bg-rose-50 border border-rose-200',
  Medium: 'text-amber-700 bg-amber-50 border border-amber-200',
  Low: 'text-emerald-700 bg-emerald-50 border border-emerald-200'
};

function getWorkItemType(task: Task): 'Story' | 'Bug' | 'Task' {
  if (task.issueType === 'Story') return 'Story';
  if (task.issueType === 'Bug') return 'Bug';
  return 'Task';
}

function TypeBadge({ type }: { type: 'Story' | 'Bug' | 'Task' }) {
  if (type === 'Story') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
        <BookOpen className="w-3 h-3 shrink-0" />
        <span>Story</span>
      </span>
    );
  }
  if (type === 'Bug') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
        <Bug className="w-3 h-3 shrink-0" />
        <span>Bug</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
      <ListTodo className="w-3 h-3 shrink-0" />
      <span>Task</span>
    </span>
  );
}

export const BacklogWorkItemsView: React.FC<BacklogWorkItemsViewProps> = ({
  mode,
  onNavigate,
  onSelectProject
}) => {
  const {
    currentUser,
    users,
    projects,
    sprints,
    selectedProjectId,
    setSelectedProjectId,
    selectedWorkItemKey,
    setSelectedWorkItemKey,
    addTask,
    updateTask,
    updateTaskStatus
  } = useApp();

  const role = currentUser?.role || 'EMPLOYEE';
  const isEmployee = role === 'EMPLOYEE';

  const accessibleProjects = useMemo(
    () => projects.filter((p) => canUserAccessProject(p, currentUser)),
    [projects, currentUser]
  );

  const manageableProjects = useMemo(
    () => accessibleProjects.filter((p) => canUserManageProject(p, currentUser)),
    [accessibleProjects, currentUser]
  );

  // Backlog filter state
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Story' | 'Task' | 'Bug'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [sprintFilter, setSprintFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Flatten all accessible work items
  const allWorkItems = useMemo(() => {
    const items: Array<{ project: Project; task: Task; itemType: 'Story' | 'Bug' | 'Task' }> = [];
    for (const proj of accessibleProjects) {
      const canManageProj = canUserManageProject(proj, currentUser);
      for (const t of proj.tasks) {
        if (isEmployee && !canManageProj && t.assignedToId !== currentUser?.id) continue;
        items.push({ project: proj, task: t, itemType: getWorkItemType(t) });
      }
    }
    return items;
  }, [accessibleProjects, currentUser, isEmployee]);

  // Available sprint names for filter/assignment
  const sprintNamesByProject = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const proj of accessibleProjects) {
      const set = new Set<string>();
      sprints
        .filter((s) => s.projectId === proj.id)
        .forEach((s) => {
          if (s.name.trim()) set.add(s.name.trim());
        });
      proj.tasks.forEach((t) => {
        if (t.sprint && t.sprint.trim()) set.add(t.sprint.trim());
      });
      map.set(proj.id, Array.from(set));
    }
    return map;
  }, [accessibleProjects, sprints]);

  const allSprintNames = useMemo(() => {
    const set = new Set<string>();
    sprintNamesByProject.forEach((names) => names.forEach((n) => set.add(n)));
    return Array.from(set);
  }, [sprintNamesByProject]);

  const filteredBacklogItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allWorkItems.filter(({ project, task, itemType }) => {
      if (projectFilter !== 'ALL' && project.id !== projectFilter) return false;
      if (typeFilter !== 'All' && itemType !== typeFilter) return false;
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
      const tSprint = (task.sprint || '').trim();
      if (sprintFilter === 'BACKLOG_ONLY' && tSprint !== '') return false;
      if (sprintFilter !== 'All' && sprintFilter !== 'BACKLOG_ONLY' && tSprint !== sprintFilter) {
        return false;
      }
      if (
        q &&
        !task.id.toLowerCase().includes(q) &&
        !task.name.toLowerCase().includes(q) &&
        !project.name.toLowerCase().includes(q) &&
        !(task.assignedToName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allWorkItems, projectFilter, typeFilter, statusFilter, priorityFilter, sprintFilter, searchTerm]);

  const backlogStats = useMemo(() => {
    const scoped =
      projectFilter === 'ALL'
        ? allWorkItems
        : allWorkItems.filter((item) => item.project.id === projectFilter);
    return {
      total: scoped.length,
      stories: scoped.filter((i) => i.itemType === 'Story').length,
      tasks: scoped.filter((i) => i.itemType === 'Task').length,
      bugs: scoped.filter((i) => i.itemType === 'Bug').length,
      unassigned: scoped.filter((i) => !(i.task.sprint || '').trim()).length
    };
  }, [allWorkItems, projectFilter]);

  const handleOpenDetails = (projectId: string, taskId: string) => {
    setSelectedWorkItemKey({ projectId, taskId });
    setSelectedProjectId(projectId);
    onNavigate('work_item_details');
  };

  const handleInlineSprintAssign = async (project: Project, task: Task, nextSprint: string) => {
    setActionError(null);
    try {
      await updateTask(project.id, task.id, {
        sprint: nextSprint,
        isJiraIssue: true,
        issueType: getWorkItemType(task)
      });
      setActionNotice(
        nextSprint
          ? `Moved ${task.id} to ${nextSprint}.`
          : `Moved ${task.id} back to Product Backlog.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update sprint.');
    }
  };

  const handleInlineStatusUpdate = async (project: Project, task: Task, nextStatus: TaskStatus) => {
    setActionError(null);
    try {
      await updateTaskStatus(project.id, task.id, nextStatus);
      setActionNotice(`Updated ${task.id} status to ${STATUS_BADGE[nextStatus]?.label || nextStatus}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  // =========================================================================
  // Create Story / Task / Bug Form State
  // =========================================================================
  const createType: 'Story' | 'Task' | 'Bug' =
    mode === 'create_story' ? 'Story' : mode === 'create_bug' ? 'Bug' : 'Task';

  const defaultFormProject = useMemo(() => {
    if (selectedProjectId && manageableProjects.some((p) => p.id === selectedProjectId)) {
      return selectedProjectId;
    }
    return manageableProjects[0]?.id || accessibleProjects[0]?.id || '';
  }, [selectedProjectId, manageableProjects, accessibleProjects]);

  const [formProjectId, setFormProjectId] = useState<string>(defaultFormProject);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [descHistory, setDescHistory] = useState<string[]>(['']);
  const [descHistoryIdx, setDescHistoryIdx] = useState(0);
  const [descBlockStyle, setDescBlockStyle] = useState('Paragraph');
  const [formMilestoneId, setFormMilestoneId] = useState('');
  const [formPriority, setFormPriority] = useState<PriorityLevel>('High');
  const [formSeverity, setFormSeverity] = useState<'Critical' | 'High' | 'Medium' | 'Low'>('High');
  const [formStoryPoints, setFormStoryPoints] = useState<string>('8');
  const [formTaskCategory, setFormTaskCategory] = useState<TaskType>('Development');
  const [formEstimatedHours, setFormEstimatedHours] = useState<string>('8');
  const [formSprint, setFormSprint] = useState<string>('');
  const [formAssigneeId, setFormAssigneeId] = useState<string>('');
  const [formStartDate, setFormStartDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formDueDate, setFormDueDate] = useState<string>('');
  const [criteriaItems, setCriteriaItems] = useState<Array<{ id: string; text: string; checked: boolean }>>([
    { id: 'ac_1', text: '', checked: false },
    { id: 'ac_2', text: '', checked: false },
    { id: 'ac_3', text: '', checked: false }
  ]);
  const [formEnvironment, setFormEnvironment] = useState<string>('');
  const [formStepsToReproduce, setFormStepsToReproduce] = useState<string>('');
  const [formTags, setFormTags] = useState<string[]>(['UI', 'Authentication', 'Portal']);
  const [tagInput, setTagInput] = useState<string>('');
  const [attachments, setAttachments] = useState<Array<{ id: string; name: string; sizeLabel: string }>>([]);
  const [isDragOverFiles, setIsDragOverFiles] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const descTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<{ projectId: string; taskId: string; title: string } | null>(null);

  useEffect(() => {
    if (!formProjectId || !manageableProjects.some((p) => p.id === formProjectId)) {
      setFormProjectId(defaultFormProject);
    }
  }, [defaultFormProject, formProjectId, manageableProjects]);

  const activeFormProject = useMemo(
    () => manageableProjects.find((p) => p.id === formProjectId) || null,
    [manageableProjects, formProjectId]
  );

  useEffect(() => {
    if (!activeFormProject) return;
    if (!formDueDate && activeFormProject.endDate) {
      setFormDueDate(activeFormProject.endDate);
    }
    if (!formAssigneeId) {
      setFormAssigneeId(activeFormProject.teamMembers[0]?.employeeId || currentUser?.id || '');
    }
  }, [activeFormProject, formDueDate, formAssigneeId, currentUser?.id]);

  useEffect(() => {
    setActionError(null);
    setActionNotice(null);
    setCreatedResult(null);
  }, [mode]);

  const formProjectMembers = useMemo(() => {
    if (!activeFormProject) return users.filter((u) => u.status === 'Active');
    if (activeFormProject.teamMembers.length > 0) {
      return activeFormProject.teamMembers.map((m) => ({
        id: m.employeeId,
        name: m.name,
        role: m.role,
        avatar: m.avatar
      }));
    }
    return users
      .filter((u) => u.status === 'Active')
      .map((u) => ({ id: u.id, name: u.name, role: u.title, avatar: u.avatar }));
  }, [activeFormProject, users]);

  const updateDescriptionWithHistory = (nextVal: string) => {
    setFormDescription(nextVal);
    setDescHistory((prev) => [...prev.slice(0, descHistoryIdx + 1), nextVal]);
    setDescHistoryIdx((prev) => prev + 1);
  };

  const handleUndoDesc = () => {
    if (descHistoryIdx <= 0) return;
    const nextIdx = descHistoryIdx - 1;
    setDescHistoryIdx(nextIdx);
    setFormDescription(descHistory[nextIdx] || '');
  };

  const handleRedoDesc = () => {
    if (descHistoryIdx >= descHistory.length - 1) return;
    const nextIdx = descHistoryIdx + 1;
    setDescHistoryIdx(nextIdx);
    setFormDescription(descHistory[nextIdx] || '');
  };

  const applyDescFormatting = (prefix: string, suffix = '', fallbackText = 'text') => {
    const el = descTextareaRef.current;
    if (!el) {
      updateDescriptionWithHistory(`${formDescription}${formDescription ? '\n' : ''}${prefix}${fallbackText}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? formDescription.length;
    const end = el.selectionEnd ?? formDescription.length;
    const selected = formDescription.slice(start, end) || fallbackText;
    const updated = `${formDescription.slice(0, start)}${prefix}${selected}${suffix}${formDescription.slice(end)}`;
    updateDescriptionWithHistory(updated);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleAttachFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: Array<{ id: string; name: string; sizeLabel: string }> = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > 25 * 1024 * 1024) {
        setActionError(`"${f.name}" exceeds the 25 MB file limit.`);
        continue;
      }
      const sizeKb = f.size / 1024;
      const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(sizeKb))} KB`;
      added.push({
        id: `att_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        name: f.name,
        sizeLabel
      });
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
  };

  const handleAddTag = (raw: string) => {
    const clean = raw.replace(/,/g, '').trim();
    if (!clean) return;
    if (!formTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setFormTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFormProject || isSubmitting) return;
    if (!formTitle.trim()) {
      setActionError(`Please enter a ${createType.toLowerCase()} title.`);
      return;
    }

    const criteriaLines = criteriaItems
      .map((item) => item.text.trim())
      .filter(Boolean);

    if (createType === 'Story' && criteriaLines.length === 0) {
      setActionError('Please enter at least one acceptance criterion.');
      return;
    }

    setActionError(null);
    setActionNotice(null);
    setIsSubmitting(true);

    try {
      const matchedMember = formProjectMembers.find((m) => m.id === formAssigneeId);
      const matchedUser = users.find((u) => u.id === formAssigneeId);
      const assigneeName = matchedMember?.name || matchedUser?.name || currentUser?.name || 'Unassigned';
      const assigneeAvatar = matchedMember?.avatar || matchedUser?.avatar || '';

      let fullDescription = formDescription.trim();
      if (createType === 'Bug') {
        const bugParts = [
          fullDescription,
          formEnvironment.trim() ? `Environment: ${formEnvironment.trim()}` : '',
          formStepsToReproduce.trim() ? `Steps to Reproduce:\n${formStepsToReproduce.trim()}` : ''
        ].filter(Boolean);
        fullDescription = bugParts.join('\n\n');
      }
      if (attachments.length > 0) {
        const attNote = `Attachments: ${attachments.map((a) => `${a.name} (${a.sizeLabel})`).join(', ')}`;
        fullDescription = fullDescription ? `${fullDescription}\n\n${attNote}` : attNote;
      }

      const parsedLabels = [...formTags];
      if (parsedLabels.length === 0) {
        parsedLabels.push(createType === 'Story' ? 'User Story' : createType === 'Bug' ? 'Bug' : 'Task');
      }

      const created = await addTask(activeFormProject.id, {
        projectId: activeFormProject.id,
        milestoneId: formMilestoneId || undefined,
        name: formTitle.trim(),
        description: fullDescription || `${createType} created in ${activeFormProject.name}`,
        type: createType === 'Story' ? 'Analytics' : createType === 'Bug' ? 'Testing' : formTaskCategory,
        priority: formPriority,
        assignedToId: formAssigneeId || currentUser?.id || '',
        assignedToName: assigneeName,
        assignedToAvatar: assigneeAvatar,
        startDate: formStartDate || new Date().toISOString().slice(0, 10),
        dueDate: formDueDate || activeFormProject.endDate || new Date().toISOString().slice(0, 10),
        status: 'Planned',
        progress: 0,
        estimatedHours: Number(formEstimatedHours) || 8,
        loggedHours: 0,
        labels: parsedLabels,
        acceptanceCriteria: criteriaLines.length > 0 ? criteriaLines : undefined,
        isJiraIssue: true,
        issueType: createType,
        sprint: formSprint.trim() || undefined,
        storyPoints: createType === 'Story' ? Number(formStoryPoints) || 8 : undefined,
        severity: createType === 'Bug' ? formSeverity : undefined,
        reporterName: currentUser?.name || 'System'
      });

      const createdId = created?.id || 'NEW';
      setCreatedResult({
        projectId: activeFormProject.id,
        taskId: createdId,
        title: formTitle.trim()
      });
      setActionNotice(
        `${createType === 'Story' ? 'User Story' : createType} ${createdId !== 'NEW' ? createdId : ''} created successfully.`
      );
      setFormTitle('');
      setFormDescription('');
      setDescHistory(['']);
      setDescHistoryIdx(0);
      setCriteriaItems([
        { id: 'ac_1', text: '', checked: false },
        { id: 'ac_2', text: '', checked: false },
        { id: 'ac_3', text: '', checked: false }
      ]);
      setFormEnvironment('');
      setFormStepsToReproduce('');
      setAttachments([]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Failed to create ${createType.toLowerCase()}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // Work Item Details resolution
  // =========================================================================
  const activeDetailItem = useMemo(() => {
    if (selectedWorkItemKey) {
      const found = allWorkItems.find(
        (i) => i.project.id === selectedWorkItemKey.projectId && i.task.id === selectedWorkItemKey.taskId
      );
      if (found) return found;
    }
    return allWorkItems[0] || null;
  }, [allWorkItems, selectedWorkItemKey]);

  // =========================================================================
  // Render: Work Item Details
  // =========================================================================
  if (mode === 'work_item_details') {
    return (
      <div className="px-5 py-4 max-w-[1600px] mx-auto space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('product_backlog')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Product Backlog</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <FileSearch className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="font-semibold text-slate-900">Work Item Details</span>
            </div>
          </div>

          {allWorkItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-medium text-slate-500" htmlFor="work-item-selector">
                Select Work Item:
              </label>
              <select
                id="work-item-selector"
                value={activeDetailItem ? `${activeDetailItem.project.id}::${activeDetailItem.task.id}` : ''}
                onChange={(e) => {
                  const [pId, tId] = e.target.value.split('::');
                  if (pId && tId) {
                    setSelectedWorkItemKey({ projectId: pId, taskId: tId });
                    setSelectedProjectId(pId);
                  }
                }}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {allWorkItems.map(({ project, task, itemType }) => (
                  <option key={`${project.id}::${task.id}`} value={`${project.id}::${task.id}`}>
                    [{itemType}] {task.id} — {task.name} ({project.name})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!activeDetailItem ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <FileSearch className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">No Work Items Available</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create a user story, task, or bug in one of your projects to view its detailed specification, subtasks, and sprint tracking.
            </p>
            {!isEmployee && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('create_story')}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition"
                >
                  Create User Story
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('create_task')}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition"
                >
                  Create Task
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <TypeBadge type={activeDetailItem.itemType} />
                <span className="font-mono font-semibold text-slate-700">{activeDetailItem.task.id}</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-600">
                  Project: <strong className="text-slate-900">{activeDetailItem.project.name}</strong>
                </span>
                {activeDetailItem.task.storyPoints !== undefined && (
                  <>
                    <span className="text-slate-300">/</span>
                    <span className="text-slate-600 tabular-nums">
                      Story Points: <strong className="text-slate-900">{activeDetailItem.task.storyPoints}</strong>
                    </span>
                  </>
                )}
                {activeDetailItem.task.severity && (
                  <>
                    <span className="text-slate-300">/</span>
                    <span className="text-slate-600">
                      Severity: <strong className="text-rose-700">{activeDetailItem.task.severity}</strong>
                    </span>
                  </>
                )}
              </div>

              {canUserManageProject(activeDetailItem.project, currentUser) && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">Sprint:</span>
                  <select
                    value={activeDetailItem.task.sprint || ''}
                    onChange={(e) =>
                      handleInlineSprintAssign(activeDetailItem.project, activeDetailItem.task, e.target.value)
                    }
                    className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600"
                  >
                    <option value="">Backlog (Unassigned)</option>
                    {(sprintNamesByProject.get(activeDetailItem.project.id) || []).map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <TaskDetailView
              key={`${activeDetailItem.project.id}:${activeDetailItem.task.id}`}
              project={activeDetailItem.project}
              task={activeDetailItem.task}
              onBackToTasks={() => onNavigate('product_backlog')}
              onOpenProjectDetails={(projId) => onSelectProject(projId, 'Overview')}
            />
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // Render: Create User Stories / Create Task / Create Bugs
  // =========================================================================
  if (mode === 'create_story' || mode === 'create_task' || mode === 'create_bug') {
    const heading =
      createType === 'Story'
        ? 'Create User Story'
        : createType === 'Bug'
        ? 'Create Bug'
        : 'Create Task';
    const subtitle =
      createType === 'Story'
        ? "Add a new user story to capture a user's need, value and acceptance criteria."
        : createType === 'Bug'
        ? 'Log a defect with severity, steps to reproduce, and assign it to a sprint or team member.'
        : 'Create a work task with technical details, estimates, and sprint assignment.';
    const ctaLabel =
      createType === 'Story'
        ? 'Create User Story'
        : createType === 'Bug'
        ? 'Create Bug'
        : 'Create Task';

    const projectSprintOptions = sprints.filter((s) => s.projectId === formProjectId);
    const adHocSprints = (sprintNamesByProject.get(formProjectId) || []).filter(
      (name) => !projectSprintOptions.some((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase())
    );

    return (
      <div className="px-6 py-4 max-w-[1440px] mx-auto space-y-4">
        {/* Top Breadcrumb + Page Title + Action Buttons */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-slate-900 inline-flex items-center gap-1 transition"
            >
              <Home className="w-3.5 h-3.5 text-blue-600" />
              <span>Home</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => onNavigate('product_backlog')}
              className="hover:text-slate-900 transition"
            >
              Work Items
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-900">{heading}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-1 text-blue-600 shrink-0">
                {createType === 'Story' ? (
                  <BookOpen className="w-6 h-6" />
                ) : createType === 'Bug' ? (
                  <Bug className="w-6 h-6 text-rose-600" />
                ) : (
                  <ListTodo className="w-6 h-6" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight leading-tight">
                  {heading}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('product_backlog')}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold transition whitespace-nowrap"
              >
                Cancel
              </button>
              {!isEmployee && manageableProjects.length > 0 && (
                <button
                  type="submit"
                  form="create-work-item-form"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#d90429] hover:bg-[#b80322] disabled:opacity-60 text-white rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving...' : ctaLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {isEmployee || manageableProjects.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
            <div className="text-sm font-bold text-slate-900">
              {isEmployee ? 'Manager or Admin Access Required' : 'No Manageable Projects Found'}
            </div>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {isEmployee
                ? 'Work item creation is restricted to Project Managers and Administrators. You can inspect assigned items in the Product Backlog and Task Board.'
                : 'Ask an Administrator to assign you as Project Manager on a project before adding backlog items.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('product_backlog')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition"
            >
              Open Product Backlog
            </button>
          </div>
        ) : (
          <form
            id="create-work-item-form"
            onSubmit={handleCreateSubmit}
            className="space-y-4"
          >
            {actionError && (
              <div className="px-4 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {actionError}
              </div>
            )}

            {actionNotice && (
              <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionNotice}</span>
                </div>
                {createdResult && (
                  <div className="flex items-center gap-2">
                    {createdResult.taskId !== 'NEW' && (
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(createdResult.projectId, createdResult.taskId)}
                        className="px-2.5 py-1 bg-white border border-emerald-300 rounded text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        Open Details
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('product_backlog')}
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-semibold hover:bg-emerald-700 transition"
                    >
                      View Backlog
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Title, Description, Acceptance Criteria, Attachments */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 space-y-5">
                {/* Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">
                    Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={
                      createType === 'Story'
                        ? 'As a user, I want to ...'
                        : createType === 'Bug'
                        ? 'Summarize the defect or unexpected behavior...'
                        : 'Enter task title...'
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                {/* Description with Rich Editor Toolbar */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">
                    Description
                  </label>
                  <div className="rounded-xl border border-slate-200 overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600/20 focus-within:border-blue-600">
                    {/* Toolbar */}
                    <div className="px-2.5 py-1.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-1 text-slate-600">
                      <button
                        type="button"
                        onClick={handleUndoDesc}
                        disabled={descHistoryIdx <= 0}
                        title="Undo"
                        className="p-1.5 rounded hover:bg-slate-200/70 disabled:opacity-40 transition"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleRedoDesc}
                        disabled={descHistoryIdx >= descHistory.length - 1}
                        title="Redo"
                        className="p-1.5 rounded hover:bg-slate-200/70 disabled:opacity-40 transition"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-200 mx-1" />

                      <select
                        value={descBlockStyle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDescBlockStyle(val);
                          if (val === 'Heading') applyDescFormatting('### ', '', 'Section Heading');
                          if (val === 'Quote') applyDescFormatting('> ', '', 'Business value note');
                        }}
                        className="px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium text-slate-700 focus:outline-none"
                      >
                        <option value="Paragraph">Paragraph</option>
                        <option value="Heading">Heading</option>
                        <option value="Quote">Quote</option>
                      </select>

                      <div className="h-4 w-px bg-slate-200 mx-1" />

                      <button
                        type="button"
                        onClick={() => applyDescFormatting('**', '**', 'bold text')}
                        title="Bold"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('*', '*', 'italic text')}
                        title="Italic"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('<u>', '</u>', 'underlined text')}
                        title="Underline"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Underline className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('~~', '~~', 'strikethrough')}
                        title="Strikethrough"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Strikethrough className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-200 mx-1" />

                      <button
                        type="button"
                        onClick={() => applyDescFormatting('\n- ', '', 'List item')}
                        title="Bullet List"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('\n1. ', '', 'Step 1')}
                        title="Numbered List"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('\n', '', '')}
                        title="Align Left"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <AlignLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDescFormatting('\n  ', '', '')}
                        title="Indent"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <AlignCenter className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-200 mx-1" />

                      <button
                        type="button"
                        onClick={() => applyDescFormatting('[', '](https://)', 'Reference Link')}
                        title="Insert Link"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyDescFormatting('\n| Column 1 | Column 2 |\n| --- | --- |\n| Value 1 | Value 2 |\n', '', '')
                        }
                        title="Insert Table"
                        className="p-1.5 rounded hover:bg-slate-200/70 transition"
                      >
                        <Table2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <textarea
                      ref={descTextareaRef}
                      rows={5}
                      value={formDescription}
                      onChange={(e) => updateDescriptionWithHistory(e.target.value)}
                      placeholder={
                        createType === 'Story'
                          ? 'Enter the user story details, business value and context...'
                          : createType === 'Bug'
                          ? 'Describe expected behavior vs actual behavior...'
                          : 'Outline implementation details, dependencies, and technical context...'
                      }
                      className="w-full p-3.5 text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none resize-y min-h-[140px]"
                    />
                  </div>
                </div>

                {/* Bug-specific Environment & Steps */}
                {createType === 'Bug' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-900 mb-1.5">
                        Environment
                      </label>
                      <input
                        type="text"
                        value={formEnvironment}
                        onChange={(e) => setFormEnvironment(e.target.value)}
                        placeholder="e.g., Production / Chrome 131"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-900 mb-1.5">
                        Steps to Reproduce
                      </label>
                      <input
                        type="text"
                        value={formStepsToReproduce}
                        onChange={(e) => setFormStepsToReproduce(e.target.value)}
                        placeholder="1. Open page 2. Click submit..."
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>
                  </div>
                )}

                {/* Acceptance Criteria Checklist */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">
                    Acceptance Criteria {createType === 'Story' && <span className="text-rose-500">*</span>}
                  </label>
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-white">
                    {criteriaItems.map((item, idx) => (
                      <div key={item.id} className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) =>
                            setCriteriaItems((prev) =>
                              prev.map((c) => (c.id === item.id ? { ...c, checked: e.target.checked } : c))
                            )
                          }
                          aria-label={`Mark acceptance criteria ${idx + 1} verified`}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) =>
                            setCriteriaItems((prev) =>
                              prev.map((c) => (c.id === item.id ? { ...c, text: e.target.value } : c))
                            )
                          }
                          placeholder={`Enter acceptance criteria ${idx + 1}...`}
                          className="flex-1 text-xs text-slate-800 placeholder-slate-400 py-1 border-b border-transparent focus:border-slate-200 focus:outline-none"
                        />
                        {criteriaItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCriteriaItems((prev) => prev.filter((c) => c.id !== item.id))
                            }
                            aria-label="Remove criterion"
                            className="p-1 text-slate-300 hover:text-rose-500 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setCriteriaItems((prev) => [
                          ...prev,
                          { id: `ac_${Date.now()}_${prev.length + 1}`, text: '', checked: false }
                        ])
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 pt-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Criteria</span>
                    </button>
                  </div>
                </div>

                {/* Attachments */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">
                    Attachments
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOverFiles(true);
                    }}
                    onDragLeave={() => setIsDragOverFiles(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOverFiles(false);
                      handleAttachFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition ${
                      isDragOverFiles
                        ? 'border-blue-500 bg-blue-50/50'
                        : 'border-slate-300 bg-slate-50/40 hover:border-blue-400 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.pdf,.docx,.xlsx"
                      onChange={(e) => handleAttachFiles(e.target.files)}
                      className="hidden"
                    />
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Paperclip className="w-4 h-4 text-slate-500" />
                      <span>
                        Drag and drop files here or{' '}
                        <span className="text-blue-600 font-semibold hover:underline">Browse</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Supports: JPG, PNG, PDF, DOCX, XLSX (Max 25 MB)
                    </div>
                  </div>

                  {attachments.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {attachments.map((att) => (
                        <span
                          key={att.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700"
                        >
                          <Paperclip className="w-3 h-3 text-slate-500" />
                          <span className="font-medium truncate max-w-[180px]">{att.name}</span>
                          <span className="text-slate-400 text-[11px]">({att.sizeLabel})</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAttachments((prev) => prev.filter((a) => a.id !== att.id));
                            }}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Details Panel */}
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <Info className="w-5 h-5 text-blue-600 shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">Details</h2>
                </div>

                {/* Work Item Type */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Work Item Type <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-blue-600 pointer-events-none">
                      {createType === 'Story' ? (
                        <BookOpen className="w-4 h-4" />
                      ) : createType === 'Bug' ? (
                        <Bug className="w-4 h-4 text-rose-600" />
                      ) : (
                        <ListTodo className="w-4 h-4" />
                      )}
                    </span>
                    <select
                      value={mode}
                      onChange={(e) => onNavigate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      <option value="create_story">User Story</option>
                      <option value="create_task">Task</option>
                      <option value="create_bug">Bug</option>
                    </select>
                  </div>
                </div>

                {/* Area Path (Project) */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Area Path <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <GitBranch className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                    <select
                      value={formProjectId}
                      onChange={(e) => {
                        setFormProjectId(e.target.value);
                        setFormMilestoneId('');
                        setFormSprint('');
                        setFormAssigneeId('');
                      }}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      {manageableProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Iteration / Sprint */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Iteration / Sprint
                  </label>
                  <div className="relative">
                    <RefreshCw className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                    <select
                      value={formSprint}
                      onChange={(e) => setFormSprint(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      <option value="">Product Backlog (Unassigned)</option>
                      {projectSprintOptions.map((sp) => (
                        <option key={sp.id} value={sp.name}>
                          {sp.name}
                          {sp.startDate && sp.endDate ? ` (${sp.startDate} – ${sp.endDate})` : ''}
                        </option>
                      ))}
                      {adHocSprints.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Priority <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Flag
                      className={`w-4 h-4 absolute left-3 top-2.5 pointer-events-none ${
                        formPriority === 'High'
                          ? 'text-rose-600'
                          : formPriority === 'Medium'
                          ? 'text-amber-500'
                          : 'text-emerald-600'
                      }`}
                    />
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as PriorityLevel)}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>

                {/* Assigned To */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Assigned To
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                    <select
                      value={formAssigneeId}
                      onChange={(e) => setFormAssigneeId(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      <option value="">Select user</option>
                      {formProjectMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Story Points / Estimated Hours / Severity */}
                {createType === 'Story' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      Story Points
                    </label>
                    <div className="relative">
                      <Tag className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formStoryPoints}
                        onChange={(e) => setFormStoryPoints(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                  </div>
                )}

                {createType === 'Task' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-900 mb-1">
                        Category
                      </label>
                      <select
                        value={formTaskCategory}
                        onChange={(e) => setFormTaskCategory(e.target.value as TaskType)}
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
                      >
                        {TASK_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-900 mb-1">
                        Est. Hours
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={formEstimatedHours}
                        onChange={(e) => setFormEstimatedHours(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {createType === 'Bug' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">
                      Severity
                    </label>
                    <select
                      value={formSeverity}
                      onChange={(e) =>
                        setFormSeverity(e.target.value as 'Critical' | 'High' | 'Medium' | 'Low')
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900"
                    >
                      <option value="Critical">Critical (Blocker)</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                )}

                {/* Tags Chip Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">
                    Tags
                  </label>
                  <div className="rounded-lg border border-slate-200 p-2.5 space-y-2 bg-white">
                    {formTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {formTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-medium"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              onClick={() => setFormTags((prev) => prev.filter((t) => t !== tag))}
                              aria-label={`Remove tag ${tag}`}
                              className="text-indigo-500 hover:text-indigo-900"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          handleAddTag(tagInput);
                        }
                      }}
                      onBlur={() => {
                        if (tagInput.trim()) handleAddTag(tagInput);
                      }}
                      placeholder="Add tag..."
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-800"
                    />
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    );
  }

  // =========================================================================
  // Render: Product Backlog (Default)
  // =========================================================================
  return (
    <div className="px-5 py-4 max-w-[1600px] mx-auto space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-slate-900 inline-flex items-center gap-1 transition"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-slate-900">Product Backlog</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            <span>Product Backlog & Work Items</span>
          </h1>
        </div>

        {!isEmployee && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('create_story')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold transition whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              <span>Create User Story</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create_task')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold transition whitespace-nowrap"
            >
              <ListTodo className="w-3.5 h-3.5 text-blue-600" />
              <span>Create Task</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create_bug')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
            >
              <Bug className="w-3.5 h-3.5" />
              <span>Create Bug</span>
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Total Work Items</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{backlogStats.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">User Stories</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">{backlogStats.stories}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Tasks</div>
          <div className="text-xl font-bold text-blue-700 tabular-nums mt-0.5">{backlogStats.tasks}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Bugs</div>
          <div className="text-xl font-bold text-rose-700 tabular-nums mt-0.5">{backlogStats.bugs}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Unassigned to Sprint</div>
          <div className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">{backlogStats.unassigned}</div>
        </div>
      </div>

      {actionError && (
        <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by key, title, project, or assignee..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="ALL">All Projects</option>
          {accessibleProjects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'All' | 'Story' | 'Task' | 'Bug')}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Types</option>
          <option value="Story">User Stories</option>
          <option value="Task">Tasks</option>
          <option value="Bug">Bugs</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Statuses</option>
          <option value="Planned">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="In Review">In Review</option>
          <option value="Completed">Done</option>
          <option value="Overdue">Blocked / Overdue</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={sprintFilter}
          onChange={(e) => setSprintFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Sprints & Backlog</option>
          <option value="BACKLOG_ONLY">Backlog Only (Unassigned)</option>
          {allSprintNames.map((sp) => (
            <option key={sp} value={sp}>
              {sp}
            </option>
          ))}
        </select>
      </div>

      {/* Backlog Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredBacklogItems.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <Layers className="w-9 h-9 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">No work items match the current filters</div>
            <p className="text-xs text-slate-500">
              Try clearing your filters or create a new user story, task, or bug for your project backlog.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Key</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-3">Work Item Title</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Project</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Pts / Est</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Sprint</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Assignee</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBacklogItems.map(({ project, task, itemType }) => {
                  const canManageProj = canUserManageProject(project, currentUser);
                  const statusMeta = STATUS_BADGE[task.status] || STATUS_BADGE.Planned;
                  const projectSprints = sprintNamesByProject.get(project.id) || [];

                  return (
                    <tr
                      key={`${project.id}:${task.id}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(project.id, task.id)}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {task.id}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <TypeBadge type={itemType} />
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(project.id, task.id)}
                          className="text-left font-semibold text-slate-900 hover:text-blue-600 transition line-clamp-1"
                        >
                          {task.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project.id, 'Overview')}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {project.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.Medium
                          }`}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {task.storyPoints !== undefined ? `${task.storyPoints} pts` : `${task.estimatedHours || 0}h`}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {canManageProj ? (
                          <select
                            value={task.sprint || ''}
                            onChange={(e) => handleInlineSprintAssign(project, task, e.target.value)}
                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700 focus:outline-none focus:border-blue-600 max-w-[140px]"
                          >
                            <option value="">Backlog</option>
                            {projectSprints.map((sp) => (
                              <option key={sp} value={sp}>
                                {sp}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] text-slate-600">{task.sprint || 'Backlog'}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <UserAvatar
                            name={task.assignedToName || 'Unassigned'}
                            size="xs"
                          />
                          <span className="text-slate-700 truncate max-w-[110px]">
                            {task.assignedToName || 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {canManageProj ? (
                          <select
                            value={task.status}
                            onChange={(e) =>
                              handleInlineStatusUpdate(project, task, e.target.value as TaskStatus)
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold focus:outline-none ${statusMeta.badge}`}
                          >
                            <option value="Planned">To Do</option>
                            <option value="In Progress">In Progress</option>
                            <option value="In Review">In Review</option>
                            <option value="Completed">Done</option>
                            <option value="Overdue">Blocked / Overdue</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusMeta.badge}`}>
                            {statusMeta.label}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(project.id, task.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
