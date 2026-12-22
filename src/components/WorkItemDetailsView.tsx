import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  PriorityLevel,
  Project,
  Task,
  TaskComment,
  TaskCommentAttachment,
  TaskStatus,
  WorkItemAttachment,
  WorkItemHistoryEntry,
  WorkItemLink,
  WorkItemTestCase
} from '../types';
import { canUserManageProject } from '../utils/projectAccess';
import { UserAvatar } from './UserAvatar';
import {
  AlertTriangle,
  Bold,
  BookOpen,
  Bug,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Flag,
  FlaskConical,
  GitBranch,
  History,
  Home,
  Image as ImageIcon,
  Info,
  Italic,
  Layers,
  Link2,
  ListTodo,
  MessageSquare,
  MoreHorizontal,
  Network,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  Smile,
  Tag,
  Trash2,
  Upload,
  User as UserIcon,
  X
} from 'lucide-react';

export type WorkflowState = 'New' | 'Active' | 'Resolved' | 'Closed';

export interface WorkItemEntry {
  project: Project;
  task: Task;
  itemType: 'Story' | 'Bug' | 'Task';
}

interface WorkItemDetailsViewProps {
  project: Project;
  task: Task;
  allWorkItems: WorkItemEntry[];
  onSelectWorkItem: (projectId: string, taskId: string) => void;
  onNavigate: (view: string) => void;
  onSelectProject: (projectId: string, initialTab?: string, initialTaskId?: string | null) => void;
}

const WORKFLOW_STEPS: WorkflowState[] = ['New', 'Active', 'Resolved', 'Closed'];

const STATUS_TO_WORKFLOW: Record<TaskStatus, WorkflowState> = {
  Planned: 'New',
  'In Progress': 'Active',
  Overdue: 'Active',
  'In Review': 'Resolved',
  Completed: 'Closed'
};

const WORKFLOW_TO_STATUS: Record<WorkflowState, TaskStatus> = {
  New: 'Planned',
  Active: 'In Progress',
  Resolved: 'In Review',
  Closed: 'Completed'
};

const WORKFLOW_BADGE: Record<WorkflowState, { badge: string; dot: string }> = {
  New: { badge: 'bg-slate-100 text-slate-700 border border-slate-200', dot: 'bg-slate-400' },
  Active: { badge: 'bg-emerald-100 text-emerald-700 border border-emerald-200', dot: 'bg-emerald-500' },
  Resolved: { badge: 'bg-amber-100 text-amber-800 border border-amber-200', dot: 'bg-amber-500' },
  Closed: { badge: 'bg-blue-100 text-blue-700 border border-blue-200', dot: 'bg-blue-600' }
};

const PRIORITY_META: Record<PriorityLevel, { text: string; badge: string; flag: string }> = {
  High: { text: 'High', badge: 'bg-rose-50 text-rose-700 border border-rose-200', flag: 'text-rose-600' },
  Medium: { text: 'Medium', badge: 'bg-amber-50 text-amber-700 border border-amber-200', flag: 'text-amber-500' },
  Low: { text: 'Low', badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200', flag: 'text-emerald-600' }
};

const SEVERITY_BADGE: Record<string, string> = {
  Critical: 'bg-rose-100 text-rose-800 border border-rose-300',
  High: 'bg-orange-50 text-orange-700 border border-orange-200',
  Medium: 'bg-amber-50 text-amber-700 border border-amber-200',
  Low: 'bg-slate-100 text-slate-700 border border-slate-200'
};

const TEST_STATUS_BADGE: Record<WorkItemTestCase['status'], string> = {
  Passed: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  Failed: 'bg-rose-100 text-rose-700 border border-rose-200',
  Blocked: 'bg-amber-100 text-amber-800 border border-amber-200',
  'Not Run': 'bg-slate-100 text-slate-700 border border-slate-200'
};

const QUICK_EMOJIS = ['👍', '✅', '🚀', '👀', '🐛', '🎉', '⚠️', '🙏'];

function formatDisplayId(id: string): string {
  return id.startsWith('#') ? id : `#${id}`;
}

function getWorkItemTypeLabel(task: Task): 'User Story' | 'Bug' | 'Task' {
  if (task.issueType === 'Story') return 'User Story';
  if (task.issueType === 'Bug') return 'Bug';
  return 'Task';
}

function getShortType(task: Task): 'Story' | 'Bug' | 'Task' {
  if (task.issueType === 'Story') return 'Story';
  if (task.issueType === 'Bug') return 'Bug';
  return 'Task';
}

function formatDateTime(raw?: string): string {
  if (!raw) return '—';
  const parsed = Date.parse(raw.includes('T') || raw.includes(' ') ? raw : `${raw}T09:00:00`);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatShortDate(raw?: string): string {
  if (!raw) return '—';
  const parsed = Date.parse(raw.includes('T') ? raw : `${raw}T00:00:00`);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  });
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getFileExtension(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : 'FILE';
}

function isImageExtension(extOrName: string): boolean {
  const lower = extOrName.toLowerCase();
  return (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.gif') ||
    lower === 'png' ||
    lower === 'jpg' ||
    lower === 'jpeg' ||
    lower === 'webp' ||
    lower === 'gif'
  );
}

export const WorkItemDetailsView: React.FC<WorkItemDetailsViewProps> = ({
  project,
  task,
  allWorkItems,
  onSelectWorkItem,
  onNavigate,
  onSelectProject
}) => {
  const {
    currentUser,
    users,
    activities,
    updateTask,
    updateTaskStatus,
    addTask,
    deleteTask,
    addTaskComment,
    editTaskComment,
    deleteTaskComment
  } = useApp();

  const role = currentUser?.role || 'EMPLOYEE';
  const isEmployee = role === 'EMPLOYEE';
  const canManage = canUserManageProject(project, currentUser);
  const canComment =
    !isEmployee ||
    task.assignedToId === currentUser?.id ||
    project.teamMembers.some((m) => m.employeeId === currentUser?.id);

  type DetailTab = 'Details' | 'Tasks' | 'Bugs' | 'Tests' | 'Attachments' | 'Comments' | 'History';
  const [activeTab, setActiveTab] = useState<DetailTab>('Details');

  const [isMutating, setIsMutating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Header Menus & Modals
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<WorkItemAttachment | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // Details inline editing
  const [isEditingDetailsBody, setIsEditingDetailsBody] = useState(false);
  const [draftDescription, setDraftDescription] = useState(task.description || '');
  const [draftCriteriaList, setDraftCriteriaList] = useState<string[]>(task.acceptanceCriteria || []);
  const [newCriterionText, setNewCriterionText] = useState('');

  // Right Details panel inline sprint / story points editing
  const [isEditingSprint, setIsEditingSprint] = useState(false);
  const [draftSprint, setDraftSprint] = useState(task.sprint || '');
  const [isEditingPoints, setIsEditingPoints] = useState(false);
  const [draftPoints, setDraftPoints] = useState(String(task.storyPoints ?? 0));

  // Edit Modal form state
  const [editTitle, setEditTitle] = useState(task.name);
  const [editIssueType, setEditIssueType] = useState<'Story' | 'Task' | 'Bug'>(getShortType(task));
  const [editWorkflow, setEditWorkflow] = useState<WorkflowState>(STATUS_TO_WORKFLOW[task.status] || 'New');
  const [editPriority, setEditPriority] = useState<PriorityLevel>(task.priority || 'Medium');
  const [editSeverity, setEditSeverity] = useState<'Critical' | 'High' | 'Medium' | 'Low'>(task.severity || 'High');
  const [editAssigneeId, setEditAssigneeId] = useState(task.assignedToId || '');
  const [editMilestoneId, setEditMilestoneId] = useState(task.milestoneId || '');
  const [editSprint, setEditSprint] = useState(task.sprint || '');
  const [editStoryPoints, setEditStoryPoints] = useState(String(task.storyPoints ?? 8));
  const [editEstimatedHours, setEditEstimatedHours] = useState(String(task.estimatedHours ?? 8));
  const [editStartDate, setEditStartDate] = useState(task.startDate || '');
  const [editDueDate, setEditDueDate] = useState(task.dueDate || '');
  const [editDesc, setEditDesc] = useState(task.description || '');
  const [editCriteriaText, setEditCriteriaText] = useState((task.acceptanceCriteria || []).join('\n'));

  // Child Task / Bug creation forms
  const [isAddingChildTask, setIsAddingChildTask] = useState(false);
  const [newChildTitle, setNewChildTitle] = useState('');
  const [newChildAssigneeId, setNewChildAssigneeId] = useState(
    task.assignedToId || project.teamMembers[0]?.employeeId || currentUser?.id || ''
  );
  const [newChildPriority, setNewChildPriority] = useState<PriorityLevel>('Medium');
  const newChildDueDate = task.dueDate || project.endDate || '';

  const [isAddingBug, setIsAddingBug] = useState(false);
  const [newBugTitle, setNewBugTitle] = useState('');
  const [newBugSeverity, setNewBugSeverity] = useState<'Critical' | 'High' | 'Medium' | 'Low'>('High');
  const [newBugPriority, setNewBugPriority] = useState<PriorityLevel>('High');
  const [newBugAssigneeId, setNewBugAssigneeId] = useState(
    task.assignedToId || project.teamMembers[0]?.employeeId || currentUser?.id || ''
  );
  const [newBugDesc, setNewBugDesc] = useState('');

  // Tests tab state
  const [isAddingTest, setIsAddingTest] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [testTitle, setTestTitle] = useState('');
  const [testSteps, setTestSteps] = useState('');
  const [testExpected, setTestExpected] = useState('');
  const [testStatus, setTestStatus] = useState<WorkItemTestCase['status']>('Not Run');

  // Links modal state
  const [linkTypeInput, setLinkTypeInput] = useState<WorkItemLink['linkType']>('Related Task');
  const [linkSearchQuery, setLinkSearchQuery] = useState('');
  const [customParentFeatureId, setCustomParentFeatureId] = useState('');
  const [customParentFeatureTitle, setCustomParentFeatureTitle] = useState('');

  // Comments state
  const [commentText, setCommentText] = useState('');
  const [commentAttachments, setCommentAttachments] = useState<TaskCommentAttachment[]>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [openCommentMenuId, setOpenCommentMenuId] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const commentInputRef = useRef<HTMLInputElement>(null);
  const commentFileRef = useRef<HTMLInputElement>(null);

  // Attachments upload refs
  const attachmentFileRef = useRef<HTMLInputElement>(null);
  const referenceImgFileRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Reset transient state when switching work items
  useEffect(() => {
    setIsEditingDetailsBody(false);
    setDraftDescription(task.description || '');
    setDraftCriteriaList(task.acceptanceCriteria || []);
    setDraftSprint(task.sprint || '');
    setDraftPoints(String(task.storyPoints ?? 0));
    setIsEditingSprint(false);
    setIsEditingPoints(false);
    setIsAddingChildTask(false);
    setIsAddingBug(false);
    setIsAddingTest(false);
    setEditingTestId(null);
    setEditingCommentId(null);
    setOpenCommentMenuId(null);
    setIsMoreOpen(false);
    setNotice(null);
    setErrorMsg(null);
  }, [project.id, task.id, task.description, task.acceptanceCriteria, task.sprint, task.storyPoints]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentWorkflow: WorkflowState = STATUS_TO_WORKFLOW[task.status] || 'New';
  const currentWorkflowIdx = WORKFLOW_STEPS.indexOf(currentWorkflow);
  const shortType = getShortType(task);
  const fullTypeLabel = getWorkItemTypeLabel(task);

  const projectMembers = useMemo(() => {
    if (project.teamMembers.length > 0) {
      return project.teamMembers.map((m) => ({
        id: m.employeeId,
        name: m.name,
        role: m.role,
        avatar: m.avatar
      }));
    }
    return users
      .filter((u) => u.status === 'Active')
      .map((u) => ({ id: u.id, name: u.name, role: u.title, avatar: u.avatar }));
  }, [project.teamMembers, users]);

  const criteriaItems = useMemo(() => {
    if (task.acceptanceCriteria && task.acceptanceCriteria.length > 0) {
      return task.acceptanceCriteria;
    }
    return [];
  }, [task.acceptanceCriteria]);

  const criteriaChecks = useMemo(() => {
    return criteriaItems.map((_, idx) => Boolean(task.acceptanceCriteriaChecks?.[idx]));
  }, [criteriaItems, task.acceptanceCriteriaChecks]);

  const workItemLinks = useMemo(() => task.workItemLinks || [], [task.workItemLinks]);
  const testCases = useMemo(() => task.testCases || [], [task.testCases]);
  const attachments = useMemo(() => task.attachments || [], [task.attachments]);
  const comments = useMemo(() => task.comments || [], [task.comments]);

  // Resolve Child Tasks: linked Child/Related Tasks + tasks referencing sourceTaskId === task.id
  const childTasks = useMemo(() => {
    const linkedIds = new Set(
      workItemLinks
        .filter((l) => l.linkType === 'Child Task' || l.linkType === 'Related Task')
        .map((l) => l.targetId)
    );
    return allWorkItems.filter(
      (item) =>
        item.task.id !== task.id &&
        item.itemType !== 'Bug' &&
        (linkedIds.has(item.task.id) || item.task.sourceTaskId === task.id)
    );
  }, [allWorkItems, workItemLinks, task.id]);

  // Resolve Related Bugs: linked Related Bugs + bugs with sourceTaskId === task.id
  const relatedBugs = useMemo(() => {
    const linkedIds = new Set(
      workItemLinks.filter((l) => l.linkType === 'Related Bug').map((l) => l.targetId)
    );
    return allWorkItems.filter(
      (item) =>
        item.task.id !== task.id &&
        (item.itemType === 'Bug' && (linkedIds.has(item.task.id) || item.task.sourceTaskId === task.id))
    );
  }, [allWorkItems, workItemLinks, task.id]);

  // Combined History (explicit task.history + project activities matching task.id)
  const historyEntries = useMemo(() => {
    const recorded = task.history || [];
    const activityMapped: WorkItemHistoryEntry[] = activities
      .filter(
        (a) =>
          a.projectId === project.id &&
          (a.targetRef === task.id || a.description.toLowerCase().includes(task.id.toLowerCase()))
      )
      .map((a) => ({
        id: `act_${a.id}`,
        field: a.actionType,
        action: a.description,
        userId: a.userId,
        userName: a.userName,
        userRole: a.userRole,
        timestamp: a.createdAt || a.timestamp
      }));

    const merged = [...recorded, ...activityMapped];
    if (merged.length === 0) {
      merged.push({
        id: `init_${task.id}`,
        field: 'Created',
        newValue: currentWorkflow,
        action: `Created ${fullTypeLabel} ${formatDisplayId(task.id)}`,
        userId: project.projectManagerId || '',
        userName: task.reporterName || project.projectManagerName || 'System',
        timestamp: task.startDate || new Date().toISOString()
      });
    }
    return merged.sort((a, b) => {
      const ta = Date.parse(a.timestamp) || 0;
      const tb = Date.parse(b.timestamp) || 0;
      return tb - ta;
    });
  }, [task.history, task.id, task.reporterName, task.startDate, activities, project.id, project.projectManagerId, project.projectManagerName, currentWorkflow, fullTypeLabel]);

  const referencePreviewImage = useMemo(() => {
    if (task.referenceImageUrl) return task.referenceImageUrl;
    const imgAtt = attachments.find((a) => a.dataUrl && isImageExtension(a.fileType || a.name));
    return imgAtt?.dataUrl || null;
  }, [task.referenceImageUrl, attachments]);

  const makeHistoryEntry = (
    field: string,
    action: string,
    oldValue?: string,
    newValue?: string
  ): WorkItemHistoryEntry => ({
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    field,
    oldValue,
    newValue,
    action,
    userId: currentUser?.id || '',
    userName: currentUser?.name || 'System',
    userRole: currentUser?.title || role,
    timestamp: new Date().toISOString()
  });

  const appendHistoryAndSave = async (
    updates: Partial<Task>,
    entries: WorkItemHistoryEntry[],
    successText: string
  ) => {
    setErrorMsg(null);
    setNotice(null);
    setIsMutating(true);
    try {
      const nextHistory = [...entries, ...(task.history || [])];
      await updateTask(project.id, task.id, {
        ...updates,
        history: nextHistory,
        updatedAt: new Date().toISOString()
      });
      setNotice(successText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setIsMutating(false);
    }
  };

  // =========================================================================
  // Workflow & Right Details Handlers
  // =========================================================================
  const handleWorkflowChange = async (targetState: WorkflowState) => {
    if (!canManage || isMutating) return;
    if (targetState === currentWorkflow && task.status !== 'Overdue') return;
    const nextStatus = WORKFLOW_TO_STATUS[targetState];
    setErrorMsg(null);
    setNotice(null);
    setIsMutating(true);
    try {
      await updateTaskStatus(project.id, task.id, nextStatus);
      const entry = makeHistoryEntry(
        'State',
        `Changed state from ${currentWorkflow} to ${targetState}`,
        currentWorkflow,
        targetState
      );
      await updateTask(project.id, task.id, {
        history: [entry, ...(task.history || [])],
        updatedAt: new Date().toISOString()
      });
      setNotice(`State updated to ${targetState}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update workflow status.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleQuickFieldUpdate = async (
    fieldLabel: string,
    updates: Partial<Task>,
    oldVal: string,
    newVal: string
  ) => {
    if (!canManage || isMutating || oldVal === newVal) return;
    const entry = makeHistoryEntry(fieldLabel, `Updated ${fieldLabel} from "${oldVal}" to "${newVal}"`, oldVal, newVal);
    await appendHistoryAndSave(updates, [entry], `${fieldLabel} updated to ${newVal}.`);
  };

  // =========================================================================
  // Details Description & Acceptance Criteria Handlers
  // =========================================================================
  const handleToggleCriterionCheck = async (idx: number) => {
    if (!canManage || isMutating) return;
    const nextChecks = criteriaItems.map((_, i) => (i === idx ? !criteriaChecks[i] : criteriaChecks[i]));
    const label = criteriaItems[idx] || `Criterion ${idx + 1}`;
    const entry = makeHistoryEntry(
      'Acceptance Criteria',
      `${nextChecks[idx] ? 'Verified' : 'Unchecked'} acceptance criterion "${label.slice(0, 45)}"`,
      criteriaChecks[idx] ? 'Checked' : 'Unchecked',
      nextChecks[idx] ? 'Checked' : 'Unchecked'
    );
    await appendHistoryAndSave(
      { acceptanceCriteriaChecks: nextChecks },
      [entry],
      `Acceptance criterion ${nextChecks[idx] ? 'marked complete' : 'unchecked'}.`
    );
  };

  const handleSaveDetailsBody = async () => {
    if (!canManage || isMutating) return;
    const cleanedCriteria = draftCriteriaList.map((c) => c.trim()).filter(Boolean);
    const nextChecks = cleanedCriteria.map((_, idx) => Boolean(criteriaChecks[idx]));
    const entries: WorkItemHistoryEntry[] = [];
    if (draftDescription.trim() !== (task.description || '').trim()) {
      entries.push(makeHistoryEntry('Description', 'Updated work item description'));
    }
    if (JSON.stringify(cleanedCriteria) !== JSON.stringify(criteriaItems)) {
      entries.push(
        makeHistoryEntry(
          'Acceptance Criteria',
          `Updated acceptance criteria (${cleanedCriteria.length} item${cleanedCriteria.length === 1 ? '' : 's'})`
        )
      );
    }
    if (entries.length === 0) {
      setIsEditingDetailsBody(false);
      return;
    }
    await appendHistoryAndSave(
      {
        description: draftDescription.trim(),
        acceptanceCriteria: cleanedCriteria,
        acceptanceCriteriaChecks: nextChecks
      },
      entries,
      'Details and acceptance criteria saved.'
    );
    setIsEditingDetailsBody(false);
  };

  const handleQuickAddCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !newCriterionText.trim() || isMutating) return;
    const cleaned = newCriterionText.trim();
    const nextCriteria = [...criteriaItems, cleaned];
    const nextChecks = [...criteriaChecks, false];
    const entry = makeHistoryEntry('Acceptance Criteria', `Added criterion "${cleaned}"`);
    await appendHistoryAndSave(
      { acceptanceCriteria: nextCriteria, acceptanceCriteriaChecks: nextChecks },
      [entry],
      'Added acceptance criterion.'
    );
    setNewCriterionText('');
  };

  // =========================================================================
  // Header Actions: Edit Modal, Clone, Copy ID, Delete
  // =========================================================================
  const openEditModal = () => {
    if (!canManage) return;
    setEditTitle(task.name);
    setEditIssueType(getShortType(task));
    setEditWorkflow(STATUS_TO_WORKFLOW[task.status] || 'New');
    setEditPriority(task.priority || 'Medium');
    setEditSeverity(task.severity || 'High');
    setEditAssigneeId(task.assignedToId || '');
    setEditMilestoneId(task.milestoneId || '');
    setEditSprint(task.sprint || '');
    setEditStoryPoints(String(task.storyPoints ?? 8));
    setEditEstimatedHours(String(task.estimatedHours ?? 8));
    setEditStartDate(task.startDate || '');
    setEditDueDate(task.dueDate || '');
    setEditDesc(task.description || '');
    setEditCriteriaText((task.acceptanceCriteria || []).join('\n'));
    setIsEditModalOpen(true);
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isMutating) return;
    if (!editTitle.trim()) {
      setErrorMsg('Work Item title is required.');
      return;
    }

    const assigneeObj =
      projectMembers.find((m) => m.id === editAssigneeId) ||
      users.find((u) => u.id === editAssigneeId);
    const mappedStatus = WORKFLOW_TO_STATUS[editWorkflow];
    const parsedCriteria = editCriteriaText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const nextChecks = parsedCriteria.map((_, idx) => Boolean(criteriaChecks[idx]));

    const entries: WorkItemHistoryEntry[] = [];
    if (editTitle.trim() !== task.name) {
      entries.push(makeHistoryEntry('Title', `Renamed from "${task.name}" to "${editTitle.trim()}"`, task.name, editTitle.trim()));
    }
    if (editIssueType !== shortType) {
      entries.push(makeHistoryEntry('Type', `Changed type from ${shortType} to ${editIssueType}`, shortType, editIssueType));
    }
    if (editWorkflow !== currentWorkflow) {
      entries.push(makeHistoryEntry('State', `Changed state from ${currentWorkflow} to ${editWorkflow}`, currentWorkflow, editWorkflow));
    }
    if (editPriority !== task.priority) {
      entries.push(makeHistoryEntry('Priority', `Changed priority from ${task.priority} to ${editPriority}`, task.priority, editPriority));
    }
    if ((assigneeObj?.name || '') !== task.assignedToName) {
      entries.push(makeHistoryEntry('Assignee', `Reassigned from ${task.assignedToName} to ${assigneeObj?.name || 'Unassigned'}`, task.assignedToName, assigneeObj?.name || 'Unassigned'));
    }
    if (editSprint.trim() !== (task.sprint || '').trim()) {
      entries.push(makeHistoryEntry('Sprint', `Moved sprint to ${editSprint.trim() || 'Backlog'}`, task.sprint || 'Backlog', editSprint.trim() || 'Backlog'));
    }
    if (entries.length === 0) {
      entries.push(makeHistoryEntry('Details', 'Updated work item details'));
    }

    await appendHistoryAndSave(
      {
        name: editTitle.trim(),
        issueType: editIssueType,
        isJiraIssue: true,
        status: mappedStatus,
        priority: editPriority,
        severity: editIssueType === 'Bug' ? editSeverity : task.severity,
        assignedToId: editAssigneeId,
        assignedToName: assigneeObj?.name || task.assignedToName,
        assignedToAvatar: assigneeObj?.avatar || task.assignedToAvatar,
        milestoneId: editMilestoneId || task.milestoneId,
        sprint: editSprint.trim() || undefined,
        storyPoints: editIssueType === 'Story' ? Math.max(0, Number(editStoryPoints) || 0) : task.storyPoints,
        estimatedHours: Math.max(0, Number(editEstimatedHours) || 0),
        startDate: editStartDate || task.startDate,
        dueDate: editDueDate || task.dueDate,
        description: editDesc.trim(),
        acceptanceCriteria: parsedCriteria,
        acceptanceCriteriaChecks: nextChecks
      },
      entries,
      `Saved updates to ${formatDisplayId(task.id)}.`
    );
    setIsEditModalOpen(false);
  };

  const handleCloneWorkItem = async () => {
    if (!canManage || isMutating) return;
    setIsMutating(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const cloned = await addTask(project.id, {
        projectId: project.id,
        milestoneId: task.milestoneId,
        name: `${task.name} (Copy)`,
        description: task.description,
        type: task.type,
        priority: task.priority,
        assignedToId: task.assignedToId,
        assignedToName: task.assignedToName,
        assignedToAvatar: task.assignedToAvatar,
        startDate: new Date().toISOString().slice(0, 10),
        dueDate: task.dueDate || project.endDate,
        status: 'Planned',
        progress: 0,
        estimatedHours: task.estimatedHours,
        loggedHours: 0,
        labels: [...(task.labels || [])],
        acceptanceCriteria: task.acceptanceCriteria ? [...task.acceptanceCriteria] : undefined,
        acceptanceCriteriaChecks: task.acceptanceCriteria ? task.acceptanceCriteria.map(() => false) : undefined,
        isJiraIssue: true,
        issueType: shortType,
        sprint: task.sprint,
        storyPoints: task.storyPoints,
        severity: task.severity,
        reporterName: currentUser?.name || 'System',
        testCases: task.testCases ? task.testCases.map((tc) => ({ ...tc, id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, status: 'Not Run' })) : undefined,
        history: [
          makeHistoryEntry(
            'Cloned',
            `Cloned from ${formatDisplayId(task.id)} – ${task.name}`,
            formatDisplayId(task.id),
            'New'
          )
        ]
      });
      if (cloned && cloned.id) {
        onSelectWorkItem(project.id, cloned.id);
        setNotice(`Cloned work item as ${formatDisplayId(cloned.id)}.`);
      } else {
        setNotice('Cloned work item created in project backlog.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clone work item.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleCopyId = async () => {
    setIsMoreOpen(false);
    try {
      await navigator.clipboard.writeText(formatDisplayId(task.id));
      setNotice(`Copied ${formatDisplayId(task.id)} to clipboard.`);
    } catch {
      setNotice(`Work Item ID: ${formatDisplayId(task.id)}`);
    }
  };

  const handleDeleteWorkItem = () => {
    setIsMoreOpen(false);
    if (!canManage) return;
    setConfirmState({
      title: 'Delete Work Item',
      message: `Are you sure you want to permanently delete ${formatDisplayId(task.id)} – "${task.name}"? This action cannot be undone.`,
      confirmLabel: 'Delete Work Item',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          await deleteTask(project.id, task.id);
          setConfirmState(null);
          onNavigate('product_backlog');
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to delete work item.');
        } finally {
          setIsMutating(false);
        }
      }
    });
  };

  // =========================================================================
  // Child Tasks & Bugs Creation / Linking Handlers
  // =========================================================================
  const handleCreateChildTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isMutating) return;
    if (!newChildTitle.trim()) {
      setErrorMsg('Please enter a child task title.');
      return;
    }
    setIsMutating(true);
    setErrorMsg(null);
    try {
      const assigneeObj =
        projectMembers.find((m) => m.id === newChildAssigneeId) ||
        users.find((u) => u.id === newChildAssigneeId);

      const created = await addTask(project.id, {
        projectId: project.id,
        milestoneId: task.milestoneId,
        name: newChildTitle.trim(),
        description: `Child task for ${formatDisplayId(task.id)} – ${task.name}`,
        type: 'Development',
        priority: newChildPriority,
        assignedToId: newChildAssigneeId || task.assignedToId,
        assignedToName: assigneeObj?.name || task.assignedToName,
        assignedToAvatar: assigneeObj?.avatar || '',
        startDate: new Date().toISOString().slice(0, 10),
        dueDate: newChildDueDate || task.dueDate || project.endDate,
        status: 'Planned',
        progress: 0,
        estimatedHours: 8,
        loggedHours: 0,
        labels: [formatDisplayId(task.id)],
        isJiraIssue: true,
        issueType: 'Task',
        sprint: task.sprint,
        sourceTaskId: task.id,
        reporterName: currentUser?.name || 'System'
      });

      const createdId = created?.id || `TSK-${Date.now()}`;
      const newLink: WorkItemLink = {
        id: `lnk_${Date.now()}`,
        linkType: 'Child Task',
        targetId: createdId,
        targetProjectId: project.id,
        targetTitle: newChildTitle.trim(),
        targetType: 'Task',
        targetStatus: 'New'
      };
      await updateTask(project.id, task.id, {
        workItemLinks: [...workItemLinks, newLink],
        history: [
          makeHistoryEntry('Tasks', `Created & linked child task ${formatDisplayId(createdId)} – ${newChildTitle.trim()}`),
          ...(task.history || [])
        ],
        updatedAt: new Date().toISOString()
      });
      setNewChildTitle('');
      setIsAddingChildTask(false);
      setNotice(`Created child task ${formatDisplayId(createdId)}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create child task.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleCreateRelatedBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isMutating) return;
    if (!newBugTitle.trim()) {
      setErrorMsg('Please enter a bug title.');
      return;
    }
    setIsMutating(true);
    setErrorMsg(null);
    try {
      const assigneeObj =
        projectMembers.find((m) => m.id === newBugAssigneeId) ||
        users.find((u) => u.id === newBugAssigneeId);

      const created = await addTask(project.id, {
        projectId: project.id,
        milestoneId: task.milestoneId,
        name: newBugTitle.trim(),
        description: newBugDesc.trim() || `Bug reported against ${formatDisplayId(task.id)} – ${task.name}`,
        type: 'Testing',
        priority: newBugPriority,
        severity: newBugSeverity,
        assignedToId: newBugAssigneeId || task.assignedToId,
        assignedToName: assigneeObj?.name || task.assignedToName,
        assignedToAvatar: assigneeObj?.avatar || '',
        startDate: new Date().toISOString().slice(0, 10),
        dueDate: task.dueDate || project.endDate,
        status: 'Planned',
        progress: 0,
        estimatedHours: 4,
        loggedHours: 0,
        labels: ['Bug', formatDisplayId(task.id)],
        isJiraIssue: true,
        issueType: 'Bug',
        sprint: task.sprint,
        sourceTaskId: task.id,
        reporterName: currentUser?.name || 'System'
      });

      const createdId = created?.id || `BUG-${Date.now()}`;
      const newLink: WorkItemLink = {
        id: `lnk_${Date.now()}`,
        linkType: 'Related Bug',
        targetId: createdId,
        targetProjectId: project.id,
        targetTitle: newBugTitle.trim(),
        targetType: 'Bug',
        targetStatus: 'New'
      };
      await updateTask(project.id, task.id, {
        workItemLinks: [...workItemLinks, newLink],
        history: [
          makeHistoryEntry('Bugs', `Reported & linked bug ${formatDisplayId(createdId)} – ${newBugTitle.trim()}`),
          ...(task.history || [])
        ],
        updatedAt: new Date().toISOString()
      });
      setNewBugTitle('');
      setNewBugDesc('');
      setIsAddingBug(false);
      setNotice(`Reported and linked bug ${formatDisplayId(createdId)}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create bug.');
    } finally {
      setIsMutating(false);
    }
  };

  // =========================================================================
  // Tests Tab Handlers
  // =========================================================================
  const handleSaveTestCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isMutating) return;
    if (!testTitle.trim()) {
      setErrorMsg('Test case title is required.');
      return;
    }

    let nextTests: WorkItemTestCase[];
    let entry: WorkItemHistoryEntry;
    if (editingTestId) {
      nextTests = testCases.map((tc) =>
        tc.id === editingTestId
          ? {
              ...tc,
              title: testTitle.trim(),
              steps: testSteps.trim(),
              expectedResult: testExpected.trim(),
              status: testStatus,
              executedBy: testStatus !== 'Not Run' ? currentUser?.name : tc.executedBy,
              executedAt: testStatus !== 'Not Run' ? new Date().toISOString() : tc.executedAt
            }
          : tc
      );
      entry = makeHistoryEntry('Tests', `Updated test case "${testTitle.trim()}" (${testStatus})`);
    } else {
      const newTc: WorkItemTestCase = {
        id: `TC-${testCases.length + 101}`,
        title: testTitle.trim(),
        steps: testSteps.trim(),
        expectedResult: testExpected.trim(),
        status: testStatus,
        executedBy: testStatus !== 'Not Run' ? currentUser?.name : undefined,
        executedAt: testStatus !== 'Not Run' ? new Date().toISOString() : undefined
      };
      nextTests = [...testCases, newTc];
      entry = makeHistoryEntry('Tests', `Added test case ${newTc.id} "${newTc.title}"`);
    }

    await appendHistoryAndSave(
      { testCases: nextTests },
      [entry],
      editingTestId ? 'Test case updated.' : 'Test case added.'
    );
    setTestTitle('');
    setTestSteps('');
    setTestExpected('');
    setTestStatus('Not Run');
    setEditingTestId(null);
    setIsAddingTest(false);
  };

  const handleUpdateTestStatus = async (tcId: string, nextStatus: WorkItemTestCase['status']) => {
    if (!canManage || isMutating) return;
    const target = testCases.find((t) => t.id === tcId);
    if (!target) return;
    const nextTests = testCases.map((tc) =>
      tc.id === tcId
        ? {
            ...tc,
            status: nextStatus,
            executedBy: currentUser?.name || 'System',
            executedAt: new Date().toISOString()
          }
        : tc
    );
    const entry = makeHistoryEntry(
      'Tests',
      `Marked test ${tcId} "${target.title}" as ${nextStatus}`,
      target.status,
      nextStatus
    );
    await appendHistoryAndSave({ testCases: nextTests }, [entry], `Test ${tcId} marked ${nextStatus}.`);
  };

  const handleDeleteTestCase = (tc: WorkItemTestCase) => {
    if (!canManage) return;
    setConfirmState({
      title: 'Delete Test Case',
      message: `Remove test case ${tc.id} "${tc.title}"?`,
      confirmLabel: 'Remove Test',
      onConfirm: async () => {
        const nextTests = testCases.filter((t) => t.id !== tc.id);
        const entry = makeHistoryEntry('Tests', `Removed test case ${tc.id} "${tc.title}"`);
        await appendHistoryAndSave({ testCases: nextTests }, [entry], `Removed test case ${tc.id}.`);
        setConfirmState(null);
      }
    });
  };

  // =========================================================================
  // Attachments & Reference Image Handlers
  // =========================================================================
  const processUploadedFiles = (files: FileList | null, asReferenceImage = false) => {
    if (!files || files.length === 0 || !canManage) return;
    setErrorMsg(null);
    const fileArr = Array.from(files);

    fileArr.forEach((file) => {
      if (file.size > 25 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" exceeds the 25 MB limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
        const ext = getFileExtension(file.name);
        const newAtt: WorkItemAttachment = {
          id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          fileType: ext,
          sizeLabel: formatFileSize(file.size),
          uploadedBy: currentUser?.name || 'System',
          uploadedAt: new Date().toISOString(),
          dataUrl,
          isReferenceImage: asReferenceImage || isImageExtension(ext)
        };
        const nextAtts = [...(task.attachments || []), newAtt];
        const entry = makeHistoryEntry('Attachments', `Uploaded attachment ${file.name} (${newAtt.sizeLabel})`);
        await appendHistoryAndSave(
          {
            attachments: nextAtts,
            ...(asReferenceImage && dataUrl ? { referenceImageUrl: dataUrl } : {})
          },
          [entry],
          `Attached "${file.name}".`
        );
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDownloadAttachment = (att: WorkItemAttachment) => {
    if (att.dataUrl) {
      const a = document.createElement('a');
      a.href = att.dataUrl;
      a.download = att.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      const blob = new Blob([`Attachment: ${att.name}\nUploaded by: ${att.uploadedBy}\nSize: ${att.sizeLabel}`], {
        type: 'text/plain;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleRemoveAttachment = (att: WorkItemAttachment) => {
    if (!canManage) return;
    setConfirmState({
      title: 'Remove Attachment',
      message: `Are you sure you want to remove "${att.name}"?`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        const nextAtts = attachments.filter((a) => a.id !== att.id);
        const clearRef = task.referenceImageUrl && task.referenceImageUrl === att.dataUrl ? '' : task.referenceImageUrl;
        const entry = makeHistoryEntry('Attachments', `Removed attachment "${att.name}"`);
        await appendHistoryAndSave(
          { attachments: nextAtts, referenceImageUrl: clearRef },
          [entry],
          `Removed attachment "${att.name}".`
        );
        setConfirmState(null);
      }
    });
  };

  // =========================================================================
  // Links Panel & Link Modal Handlers
  // =========================================================================
  const filteredLinkCandidates = useMemo(() => {
    const q = linkSearchQuery.trim().toLowerCase();
    const existingTargets = new Set(workItemLinks.map((l) => l.targetId));
    return allWorkItems
      .filter((item) => item.task.id !== task.id && !existingTargets.has(item.task.id))
      .filter((item) => {
        if (!q) return true;
        return (
          item.task.id.toLowerCase().includes(q) ||
          item.task.name.toLowerCase().includes(q) ||
          item.project.name.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [allWorkItems, linkSearchQuery, task.id, workItemLinks]);

  const handleAssociateExistingWorkItem = async (candidate: WorkItemEntry) => {
    if (!canManage || isMutating) return;
    const resolvedLinkType: WorkItemLink['linkType'] =
      linkTypeInput === 'Related Task' && candidate.itemType === 'Bug'
        ? 'Related Bug'
        : linkTypeInput;

    const newLink: WorkItemLink = {
      id: `lnk_${Date.now()}`,
      linkType: resolvedLinkType,
      targetId: candidate.task.id,
      targetProjectId: candidate.project.id,
      targetTitle: candidate.task.name,
      targetType: candidate.itemType,
      targetStatus: STATUS_TO_WORKFLOW[candidate.task.status] || 'New'
    };

    const entry = makeHistoryEntry(
      'Links',
      `Linked ${resolvedLinkType}: ${formatDisplayId(candidate.task.id)} – ${candidate.task.name}`
    );
    await appendHistoryAndSave(
      { workItemLinks: [...workItemLinks, newLink] },
      [entry],
      `Linked ${formatDisplayId(candidate.task.id)} as ${resolvedLinkType}.`
    );
    setIsLinkModalOpen(false);
    setLinkSearchQuery('');
  };

  const handleAddParentFeatureLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || isMutating || !customParentFeatureTitle.trim()) return;
    const refId = (customParentFeatureId.trim() || `FTR-${Math.floor(4000 + Math.random() * 900)}`).replace(/^#/, '');
    const newLink: WorkItemLink = {
      id: `lnk_${Date.now()}`,
      linkType: 'Parent Feature',
      targetId: refId,
      targetTitle: customParentFeatureTitle.trim(),
      targetType: 'Feature'
    };
    const entry = makeHistoryEntry(
      'Links',
      `Linked Parent Feature: ${formatDisplayId(refId)} – ${customParentFeatureTitle.trim()}`
    );
    await appendHistoryAndSave(
      { workItemLinks: [...workItemLinks, newLink] },
      [entry],
      `Linked Parent Feature ${formatDisplayId(refId)}.`
    );
    setCustomParentFeatureId('');
    setCustomParentFeatureTitle('');
    setIsLinkModalOpen(false);
  };

  const handleRemoveLink = (link: WorkItemLink) => {
    if (!canManage) return;
    setConfirmState({
      title: 'Remove Link',
      message: `Remove ${link.linkType} link to ${formatDisplayId(link.targetId)} – "${link.targetTitle}"?`,
      confirmLabel: 'Remove Link',
      onConfirm: async () => {
        const nextLinks = workItemLinks.filter((l) => l.id !== link.id);
        const entry = makeHistoryEntry(
          'Links',
          `Removed ${link.linkType} link to ${formatDisplayId(link.targetId)}`
        );
        await appendHistoryAndSave({ workItemLinks: nextLinks }, [entry], 'Removed work item link.');
        setConfirmState(null);
      }
    });
  };

  const handleOpenLinkedItem = (link: WorkItemLink) => {
    const target = allWorkItems.find(
      (i) => i.task.id === link.targetId && (!link.targetProjectId || i.project.id === link.targetProjectId)
    );
    if (target) {
      onSelectWorkItem(target.project.id, target.task.id);
    } else {
      setNotice(`${link.linkType}: ${formatDisplayId(link.targetId)} – ${link.targetTitle}`);
    }
  };

  // =========================================================================
  // Comments Handlers
  // =========================================================================
  const handlePostComment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canComment || !commentText.trim()) return;
    addTaskComment(
      project.id,
      task.id,
      commentText.trim(),
      commentAttachments.length > 0 ? commentAttachments : undefined
    );
    setCommentText('');
    setCommentAttachments([]);
    setShowMentionMenu(false);
    setShowEmojiMenu(false);
  };

  const handleAttachToComment = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (file.size > 25 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" exceeds the 25 MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
        setCommentAttachments((prev) => [
          ...prev,
          {
            id: `catt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            name: file.name,
            sizeLabel: formatFileSize(file.size),
            fileType: getFileExtension(file.name),
            dataUrl
          }
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveEditedComment = (commentId: string) => {
    if (!editingCommentText.trim()) return;
    editTaskComment(project.id, task.id, commentId, editingCommentText.trim());
    setEditingCommentId(null);
    setEditingCommentText('');
    setNotice('Comment updated.');
  };

  const handleDeleteComment = (comment: TaskComment) => {
    setOpenCommentMenuId(null);
    setConfirmState({
      title: 'Delete Comment',
      message: `Delete comment by ${comment.userName}?`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        deleteTaskComment(project.id, task.id, comment.id);
        setConfirmState(null);
        setNotice('Comment deleted.');
      }
    });
  };

  // Render Comments Card (reused below Details tab and inside Comments tab)
  const renderCommentsSection = () => (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-blue-600 shrink-0" />
          <h2 className="text-[15px] font-bold text-slate-900">
            Comments ({comments.length})
          </h2>
        </div>
      </div>

      {/* Composer */}
      {canComment ? (
        <form onSubmit={handlePostComment} className="space-y-2">
          <div className="flex items-center gap-3">
            <UserAvatar name={currentUser?.name || 'User'} size="sm" />

            <div className="flex-1 flex items-center bg-slate-50/70 border border-slate-200 rounded-lg px-3 py-1.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/20 focus-within:border-blue-600 transition relative">
              <input
                ref={commentInputRef}
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-transparent text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none min-w-0"
              />

              <div className="flex items-center gap-1 pl-2 border-l border-slate-200 text-slate-500 shrink-0">
                <button
                  type="button"
                  title="Bold"
                  onClick={() => setCommentText((prev) => `${prev}${prev ? ' ' : ''}**bold**`)}
                  className="p-1 rounded hover:bg-slate-200/70 hover:text-slate-900 transition"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Italic"
                  onClick={() => setCommentText((prev) => `${prev}${prev ? ' ' : ''}*italic*`)}
                  className="p-1 rounded hover:bg-slate-200/70 hover:text-slate-900 transition"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Attach file"
                  onClick={() => commentFileRef.current?.click()}
                  className="p-1 rounded hover:bg-slate-200/70 hover:text-slate-900 transition"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={commentFileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleAttachToComment(e.target.files)}
                />
                <button
                  type="button"
                  title="Mention teammate"
                  onClick={() => {
                    setShowMentionMenu((v) => !v);
                    setShowEmojiMenu(false);
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-200/70 hover:text-slate-900 text-xs font-bold transition"
                >
                  @
                </button>
                <button
                  type="button"
                  title="Insert emoji"
                  onClick={() => {
                    setShowEmojiMenu((v) => !v);
                    setShowMentionMenu(false);
                  }}
                  className="p-1 rounded hover:bg-slate-200/70 hover:text-slate-900 transition"
                >
                  <Smile className="w-3.5 h-3.5" />
                </button>
              </div>

              {showMentionMenu && (
                <div className="absolute right-8 top-10 z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1 max-h-48 overflow-y-auto">
                  {projectMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setCommentText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${m.name} `);
                        setShowMentionMenu(false);
                        commentInputRef.current?.focus();
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-blue-50 flex items-center gap-2"
                    >
                      <UserAvatar name={m.name} size="xs" />
                      <span className="truncate font-medium text-slate-800">{m.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {showEmojiMenu && (
                <div className="absolute right-0 top-10 z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-2 flex items-center gap-1">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setCommentText((prev) => `${prev}${em}`);
                        setShowEmojiMenu(false);
                        commentInputRef.current?.focus();
                      }}
                      className="p-1.5 hover:bg-slate-100 rounded text-sm"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!commentText.trim()}
              aria-label="Send comment"
              className="h-9 w-10 rounded-lg bg-[#d90429] hover:bg-[#b80322] disabled:opacity-45 text-white flex items-center justify-center shadow-xs transition shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {commentAttachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pl-10">
              {commentAttachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700"
                >
                  <Paperclip className="w-3 h-3 text-slate-500" />
                  <span>
                    {att.name} ({att.sizeLabel})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCommentAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </form>
      ) : (
        <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          Comments are restricted to project team members and assigned owners.
        </div>
      )}

      {/* Comments Feed */}
      <div className="divide-y divide-slate-100">
        {comments.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No comments yet. Add a comment above to start collaborating.
          </p>
        ) : (
          [...comments].reverse().map((c) => {
            const canModifyComment = canManage || c.userId === currentUser?.id;
            const isEditingThis = editingCommentId === c.id;

            return (
              <div key={c.id} className="py-3.5 first:pt-1 last:pb-0 flex items-start gap-3">
                <UserAvatar name={c.userName} size="sm" />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-[13px] font-bold text-slate-900">{c.userName}</span>
                      <span className="text-[11px] text-slate-400">{formatDateTime(c.timestamp)}</span>
                      {c.updatedAt && <span className="text-[10px] text-slate-400 italic">(edited)</span>}
                    </div>

                    {canModifyComment && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentMenuId((curr) => (curr === c.id ? null : c.id))
                          }
                          className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
                          aria-label="Comment options"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {openCommentMenuId === c.id && (
                          <div className="absolute right-0 top-7 z-20 w-32 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id);
                                setEditingCommentText(c.text);
                                setOpenCommentMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-1.5"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c)}
                              className="w-full px-3 py-1.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditingThis ? (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={editingCommentText}
                        onChange={(e) => setEditingCommentText(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEditedComment(c.id)}
                        className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCommentId(null)}
                        className="px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {c.text}
                    </p>
                  )}

                  {c.attachments && c.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {c.attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() =>
                            handleDownloadAttachment({
                              id: att.id,
                              name: att.name,
                              fileType: att.fileType || getFileExtension(att.name),
                              sizeLabel: att.sizeLabel,
                              uploadedBy: c.userName,
                              uploadedAt: c.timestamp,
                              dataUrl: att.dataUrl
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-xs font-medium text-slate-800 transition"
                        >
                          <Paperclip className="w-3 h-3 text-slate-500" />
                          <span>
                            {att.name} ({att.sizeLabel})
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="px-5 py-4 max-w-[1520px] mx-auto space-y-3.5">
      {/* 1. Breadcrumb + Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-1 hover:text-slate-900 transition"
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
          <span className="font-bold text-slate-900 tabular-nums">{formatDisplayId(task.id)}</span>
        </div>

        {allWorkItems.length > 1 && (
          <div className="flex items-center gap-2">
            <label htmlFor="work-item-switcher" className="text-[11px] font-medium text-slate-500">
              Work Item:
            </label>
            <select
              id="work-item-switcher"
              value={`${project.id}::${task.id}`}
              onChange={(e) => {
                const [pId, tId] = e.target.value.split('::');
                if (pId && tId) onSelectWorkItem(pId, tId);
              }}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              {allWorkItems.map((entry) => (
                <option key={`${entry.project.id}::${entry.task.id}`} value={`${entry.project.id}::${entry.task.id}`}>
                  [{entry.itemType}] {formatDisplayId(entry.task.id)} – {entry.task.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Feedback Banners */}
      {notice && (
        <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-700 hover:text-rose-900">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Work Item Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {shortType === 'Story' ? (
              <BookOpen className="w-6 h-6 text-blue-600 shrink-0" />
            ) : shortType === 'Bug' ? (
              <Bug className="w-6 h-6 text-rose-600 shrink-0" />
            ) : (
              <CheckSquare className="w-6 h-6 text-blue-600 shrink-0" />
            )}
            <h1 className="text-xl sm:text-[22px] font-bold text-slate-900 tracking-tight leading-snug truncate">
              {formatDisplayId(task.id)} – {task.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold ${
                shortType === 'Bug'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              {shortType === 'Story' ? (
                <BookOpen className="w-3 h-3" />
              ) : shortType === 'Bug' ? (
                <Bug className="w-3 h-3" />
              ) : (
                <CheckSquare className="w-3 h-3" />
              )}
              <span>{fullTypeLabel}</span>
            </span>

            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${WORKFLOW_BADGE[currentWorkflow].badge}`}>
              {currentWorkflow}
            </span>

            {task.status === 'Overdue' && (
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-[11px]">
                Overdue
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium pl-0.5">
              <GitBranch className="w-3.5 h-3.5 text-slate-500" />
              <span>{task.sprint || 'Backlog (No Sprint Assigned)'}</span>
            </span>
          </div>
        </div>

        {/* Header Functional Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 relative" ref={moreMenuRef}>
          {canManage && (
            <>
              <button
                type="button"
                onClick={openEditModal}
                disabled={isMutating}
                className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-500" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={handleCloneWorkItem}
                disabled={isMutating}
                className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Clone</span>
              </button>

              <button
                type="button"
                onClick={() => setIsLinkModalOpen(true)}
                disabled={isMutating}
                className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Link</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsMoreOpen((v) => !v)}
            aria-label="More options"
            className="h-8 w-8 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-lg inline-flex items-center justify-center shadow-2xs transition cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMoreOpen && (
            <div className="absolute right-0 top-9 z-30 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs">
              <button
                type="button"
                onClick={handleCopyId}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-2"
              >
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Copy Work Item ID</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  onSelectProject(project.id, 'Overview');
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-700 flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                <span>Open Project Overview</span>
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={handleDeleteWorkItem}
                  className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2 border-t border-slate-100 mt-1 pt-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Work Item</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (Tabs + Content + Comments) */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            {/* Tab Strip */}
            <div className="px-5 pt-1 border-b border-slate-200 flex items-center gap-5 overflow-x-auto">
              {(
                [
                  { id: 'Details', label: 'Details' },
                  { id: 'Tasks', label: `Tasks (${childTasks.length})` },
                  { id: 'Bugs', label: `Bugs (${relatedBugs.length})` },
                  { id: 'Tests', label: `Tests (${testCases.length})` },
                  { id: 'Attachments', label: `Attachments (${attachments.length})` },
                  { id: 'Comments', label: `Comments (${comments.length})` },
                  { id: 'History', label: 'History' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 text-[13px] border-b-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === tab.id
                      ? 'border-[#d90429] text-[#d90429] font-bold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB: DETAILS */}
            {activeTab === 'Details' && (
              <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Description & Acceptance Criteria */}
                <div className="xl:col-span-7 space-y-5">
                  {/* Description */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <h2 className="text-[15px] font-bold text-slate-900">Description</h2>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftDescription(task.description || '');
                            setDraftCriteriaList(criteriaItems);
                            setIsEditingDetailsBody((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>{isEditingDetailsBody ? 'Cancel' : 'Edit'}</span>
                        </button>
                      )}
                    </div>

                    {isEditingDetailsBody ? (
                      <div className="space-y-3">
                        <textarea
                          rows={4}
                          value={draftDescription}
                          onChange={(e) => setDraftDescription(e.target.value)}
                          placeholder="Enter detailed user story, task scope, or bug context..."
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                        />
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-800">
                            Acceptance Criteria
                          </label>
                          {draftCriteriaList.map((crit, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={crit}
                                onChange={(e) =>
                                  setDraftCriteriaList((prev) =>
                                    prev.map((item, i) => (i === idx ? e.target.value : item))
                                  )
                                }
                                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftCriteriaList((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => setDraftCriteriaList((prev) => [...prev, ''])}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline pt-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Criterion Line</span>
                          </button>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setIsEditingDetailsBody(false)}
                            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={handleSaveDetailsBody}
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                          >
                            {isMutating ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {task.description || 'No description provided for this work item yet.'}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-100" />

                  {/* Acceptance Criteria */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <h2 className="text-[15px] font-bold text-slate-900">Acceptance Criteria</h2>
                      </div>
                      {criteriaItems.length > 0 && (
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          {criteriaChecks.filter(Boolean).length}/{criteriaItems.length} verified
                        </span>
                      )}
                    </div>

                    {criteriaItems.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No acceptance criteria added yet.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {criteriaItems.map((criterion, idx) => {
                          const isChecked = criteriaChecks[idx];
                          return (
                            <li key={idx} className="flex items-start gap-2.5">
                              <button
                                type="button"
                                disabled={!canManage || isMutating}
                                onClick={() => handleToggleCriterionCheck(idx)}
                                aria-label={`Toggle acceptance criterion ${idx + 1}`}
                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 transition ${
                                  isChecked
                                    ? 'bg-emerald-600 text-white border border-emerald-600'
                                    : 'bg-white border border-slate-300 hover:border-blue-500'
                                } ${canManage ? 'cursor-pointer' : 'cursor-default'}`}
                              >
                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                              <span
                                className={`text-xs sm:text-[13px] leading-snug ${
                                  isChecked ? 'text-slate-800 font-medium' : 'text-slate-600'
                                }`}
                              >
                                {criterion}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {canManage && !isEditingDetailsBody && (
                      <form onSubmit={handleQuickAddCriterion} className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newCriterionText}
                          onChange={(e) => setNewCriterionText(e.target.value)}
                          placeholder="Add acceptance criterion..."
                          className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          disabled={!newCriterionText.trim() || isMutating}
                          className="px-2.5 py-1.5 bg-white hover:bg-blue-50 border border-slate-200 text-blue-600 rounded-lg text-xs font-semibold disabled:opacity-45 transition"
                        >
                          + Add
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Reference Image / Visual Preview Card */}
                <div className="xl:col-span-5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider inline-flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                        <span>Reference Preview</span>
                      </span>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => referenceImgFileRef.current?.click()}
                            className="text-[11px] font-semibold text-blue-600 hover:underline"
                          >
                            {referencePreviewImage ? 'Replace Image' : 'Upload Image'}
                          </button>
                          <input
                            ref={referenceImgFileRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => processUploadedFiles(e.target.files, true)}
                          />
                        </>
                      )}
                    </div>

                    {referencePreviewImage ? (
                      <div
                        onClick={() =>
                          setPreviewAttachment({
                            id: 'ref_preview',
                            name: `${formatDisplayId(task.id)} Reference Preview.png`,
                            fileType: 'PNG',
                            sizeLabel: 'Preview',
                            uploadedBy: task.reporterName || project.projectManagerName || 'Team',
                            uploadedAt: task.updatedAt || task.startDate || '',
                            dataUrl: referencePreviewImage
                          })
                        }
                        className="rounded-lg overflow-hidden border border-slate-200 bg-white cursor-pointer group relative"
                      >
                        <img
                          src={referencePreviewImage}
                          alt="Work item reference"
                          className="w-full h-48 object-contain bg-slate-50 group-hover:scale-[1.01] transition"
                        />
                      </div>
                    ) : (
                      <div
                        onClick={() => canManage && referenceImgFileRef.current?.click()}
                        className={`rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center space-y-2 ${
                          canManage ? 'cursor-pointer hover:border-blue-400 hover:bg-blue-50/20' : ''
                        }`}
                      >
                        <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold text-slate-700">No Reference Image</p>
                        <p className="text-[11px] text-slate-400">
                          {canManage
                            ? 'Click to attach a UI mockup or screenshot for this work item.'
                            : 'Attach reference screenshots in the Attachments tab.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: TASKS */}
            {activeTab === 'Tasks' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Child & Related Tasks ({childTasks.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Tasks associated with {formatDisplayId(task.id)} in {project.name}.
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLinkTypeInput('Child Task');
                          setIsLinkModalOpen(true);
                        }}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Link Existing Task</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingChildTask((v) => !v)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Child Task</span>
                      </button>
                    </div>
                  )}
                </div>

                {isAddingChildTask && (
                  <form
                    onSubmit={handleCreateChildTask}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Task Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={newChildTitle}
                        onChange={(e) => setNewChildTitle(e.target.value)}
                        placeholder="e.g., Implement token refresh handler..."
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Assignee
                      </label>
                      <select
                        value={newChildAssigneeId}
                        onChange={(e) => setNewChildAssigneeId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      >
                        {projectMembers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Priority
                      </label>
                      <select
                        value={newChildPriority}
                        onChange={(e) => setNewChildPriority(e.target.value as PriorityLevel)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <button
                        type="submit"
                        disabled={isMutating}
                        className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                      >
                        {isMutating ? 'Saving...' : 'Create'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingChildTask(false)}
                        className="p-1.5 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                )}

                {childTasks.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                    <ListTodo className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">No child tasks yet</p>
                    <p className="text-[11px] text-slate-400">
                      Create or link a task to break down this work item.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">ID</th>
                          <th className="py-2.5 px-3">Title</th>
                          <th className="py-2.5 px-3">Assignee</th>
                          <th className="py-2.5 px-3">Priority</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {childTasks.map((entry) => {
                          const wf = STATUS_TO_WORKFLOW[entry.task.status] || 'New';
                          return (
                            <tr key={`${entry.project.id}:${entry.task.id}`} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 font-mono font-semibold text-blue-600 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="hover:underline"
                                >
                                  {formatDisplayId(entry.task.id)}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="text-left hover:text-blue-600 transition"
                                >
                                  {entry.task.name}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <UserAvatar name={entry.task.assignedToName || 'Unassigned'} size="xs" />
                                  <span className="text-slate-700">{entry.task.assignedToName || 'Unassigned'}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                    PRIORITY_META[entry.task.priority]?.badge || PRIORITY_META.Medium.badge
                                  }`}
                                >
                                  {entry.task.priority}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {canManage ? (
                                  <select
                                    value={wf}
                                    onChange={(e) =>
                                      updateTaskStatus(
                                        entry.project.id,
                                        entry.task.id,
                                        WORKFLOW_TO_STATUS[e.target.value as WorkflowState]
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold focus:outline-none ${WORKFLOW_BADGE[wf].badge}`}
                                  >
                                    {WORKFLOW_STEPS.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${WORKFLOW_BADGE[wf].badge}`}>
                                    {wf}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-700"
                                >
                                  Open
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
            )}

            {/* TAB: BUGS */}
            {activeTab === 'Bugs' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Related Bugs ({relatedBugs.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Defects linked to {formatDisplayId(task.id)}.
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLinkTypeInput('Related Bug');
                          setIsLinkModalOpen(true);
                        }}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Link Bug</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingBug((v) => !v)}
                        className="px-3 py-1.5 bg-[#d90429] hover:bg-[#b80322] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Bug className="w-3.5 h-3.5" />
                        <span>Create Bug</span>
                      </button>
                    </div>
                  )}
                </div>

                {isAddingBug && (
                  <form
                    onSubmit={handleCreateRelatedBug}
                    className="p-3.5 rounded-xl bg-rose-50/40 border border-rose-200 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Bug Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={newBugTitle}
                          onChange={(e) => setNewBugTitle(e.target.value)}
                          placeholder="e.g., Session timeout dialog not appearing..."
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Severity
                        </label>
                        <select
                          value={newBugSeverity}
                          onChange={(e) =>
                            setNewBugSeverity(e.target.value as 'Critical' | 'High' | 'Medium' | 'Low')
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        >
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Priority
                        </label>
                        <select
                          value={newBugPriority}
                          onChange={(e) => setNewBugPriority(e.target.value as PriorityLevel)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        >
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Assign To
                        </label>
                        <select
                          value={newBugAssigneeId}
                          onChange={(e) => setNewBugAssigneeId(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        >
                          {projectMembers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={newBugDesc}
                        onChange={(e) => setNewBugDesc(e.target.value)}
                        placeholder="Steps to reproduce or expected vs actual behavior..."
                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <button
                        type="submit"
                        disabled={isMutating}
                        className="px-3.5 py-1.5 bg-[#d90429] hover:bg-[#b80322] text-white text-xs font-semibold rounded-lg"
                      >
                        {isMutating ? 'Saving...' : 'Save Bug'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingBug(false)}
                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {relatedBugs.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                    <Bug className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">No bugs linked</p>
                    <p className="text-[11px] text-slate-400">
                      Create or link a bug if an issue is discovered during implementation or testing.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Bug ID</th>
                          <th className="py-2.5 px-3">Title</th>
                          <th className="py-2.5 px-3">Severity</th>
                          <th className="py-2.5 px-3">Priority</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {relatedBugs.map((entry) => {
                          const wf = STATUS_TO_WORKFLOW[entry.task.status] || 'New';
                          const sev = entry.task.severity || 'High';
                          return (
                            <tr key={`${entry.project.id}:${entry.task.id}`} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 font-mono font-semibold text-rose-600 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="hover:underline"
                                >
                                  {formatDisplayId(entry.task.id)}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="text-left hover:text-blue-600 transition"
                                >
                                  {entry.task.name}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${SEVERITY_BADGE[sev] || SEVERITY_BADGE.High}`}>
                                  {sev}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                    PRIORITY_META[entry.task.priority]?.badge || PRIORITY_META.Medium.badge
                                  }`}
                                >
                                  {entry.task.priority}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${WORKFLOW_BADGE[wf].badge}`}>
                                  {wf}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onSelectWorkItem(entry.project.id, entry.task.id)}
                                  className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-700"
                                >
                                  Open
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
            )}

            {/* TAB: TESTS */}
            {activeTab === 'Tests' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 mr-2">
                      Test Cases ({testCases.length})
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                      Passed: {testCases.filter((t) => t.status === 'Passed').length}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-semibold">
                      Failed: {testCases.filter((t) => t.status === 'Failed').length}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      Not Run: {testCases.filter((t) => t.status === 'Not Run').length}
                    </span>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTestId(null);
                        setTestTitle('');
                        setTestSteps('');
                        setTestExpected('');
                        setTestStatus('Not Run');
                        setIsAddingTest((v) => !v);
                      }}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Test Case</span>
                    </button>
                  )}
                </div>

                {isAddingTest && (
                  <form
                    onSubmit={handleSaveTestCase}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-8">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Test Case Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={testTitle}
                          onChange={(e) => setTestTitle(e.target.value)}
                          placeholder="e.g., Verify valid credentials login & redirect"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Execution Status
                        </label>
                        <select
                          value={testStatus}
                          onChange={(e) => setTestStatus(e.target.value as WorkItemTestCase['status'])}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        >
                          <option value="Not Run">Not Run</option>
                          <option value="Passed">Passed</option>
                          <option value="Failed">Failed</option>
                          <option value="Blocked">Blocked</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Test Steps
                        </label>
                        <textarea
                          rows={2}
                          value={testSteps}
                          onChange={(e) => setTestSteps(e.target.value)}
                          placeholder="1. Enter email & password 2. Click Sign In"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Expected Result
                        </label>
                        <textarea
                          rows={2}
                          value={testExpected}
                          onChange={(e) => setTestExpected(e.target.value)}
                          placeholder="User is authenticated and redirected to Dashboard."
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingTest(false);
                          setEditingTestId(null);
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isMutating}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                      >
                        {isMutating ? 'Saving...' : editingTestId ? 'Update Test' : 'Save Test Case'}
                      </button>
                    </div>
                  </form>
                )}

                {testCases.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                    <FlaskConical className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">No test cases defined</p>
                    <p className="text-[11px] text-slate-400">
                      Add QA test cases to track verification and execution status.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {testCases.map((tc) => (
                      <div
                        key={tc.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] font-bold text-slate-500">{tc.id}</span>
                            <span className="text-xs sm:text-[13px] font-bold text-slate-900">{tc.title}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${TEST_STATUS_BADGE[tc.status]}`}>
                              {tc.status}
                            </span>
                          </div>

                          {canManage && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateTestStatus(tc.id, 'Passed')}
                                title="Mark Passed"
                                className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold"
                              >
                                Pass
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateTestStatus(tc.id, 'Failed')}
                                title="Mark Failed"
                                className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold"
                              >
                                Fail
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateTestStatus(tc.id, 'Blocked')}
                                title="Mark Blocked"
                                className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold"
                              >
                                Block
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTestId(tc.id);
                                  setTestTitle(tc.title);
                                  setTestSteps(tc.steps || '');
                                  setTestExpected(tc.expectedResult || '');
                                  setTestStatus(tc.status);
                                  setIsAddingTest(true);
                                }}
                                title="Edit Test Case"
                                className="p-1.5 text-slate-400 hover:text-blue-600 rounded"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTestCase(tc)}
                                title="Delete Test Case"
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {(tc.steps || tc.expectedResult) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                            <div>
                              <span className="font-semibold text-slate-700 block text-[11px]">Steps:</span>
                              <span>{tc.steps || '—'}</span>
                            </div>
                            <div>
                              <span className="font-semibold text-slate-700 block text-[11px]">Expected:</span>
                              <span>{tc.expectedResult || '—'}</span>
                            </div>
                          </div>
                        )}

                        {tc.executedBy && (
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                            <Play className="w-3 h-3" />
                            <span>
                              Last updated by {tc.executedBy} on {formatDateTime(tc.executedAt)}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: ATTACHMENTS */}
            {activeTab === 'Attachments' && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Attachments ({attachments.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Upload specifications, screenshots, or test reports (max 25 MB per file).
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => attachmentFileRef.current?.click()}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload File</span>
                    </button>
                  )}
                </div>

                {canManage && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                      processUploadedFiles(e.dataTransfer.files);
                    }}
                    onClick={() => attachmentFileRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition ${
                      isDragOver
                        ? 'border-blue-500 bg-blue-50/40'
                        : 'border-slate-300 bg-slate-50/50 hover:border-blue-400'
                    }`}
                  >
                    <input
                      ref={attachmentFileRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => processUploadedFiles(e.target.files)}
                    />
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Paperclip className="w-4 h-4 text-slate-500" />
                      <span>Drag and drop files here or</span>
                      <span className="text-blue-600 font-semibold">Browse</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Supports: JPG, PNG, PDF, DOCX, XLSX, CSV, TXT (Max 25 MB)
                    </p>
                  </div>
                )}

                {attachments.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No files attached to {formatDisplayId(task.id)} yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Filename</th>
                          <th className="py-2.5 px-3">Type</th>
                          <th className="py-2.5 px-3">Size</th>
                          <th className="py-2.5 px-3">Uploaded By</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attachments.map((att) => (
                          <tr key={att.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              <button
                                type="button"
                                onClick={() => setPreviewAttachment(att)}
                                className="inline-flex items-center gap-2 hover:text-blue-600 text-left"
                              >
                                {isImageExtension(att.fileType || att.name) ? (
                                  <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                                ) : att.fileType === 'XLSX' || att.fileType === 'CSV' ? (
                                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                                )}
                                <span>{att.name}</span>
                              </button>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                                {att.fileType}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 tabular-nums">{att.sizeLabel}</td>
                            <td className="py-2.5 px-3 text-slate-600">
                              <div>{att.uploadedBy}</div>
                              <div className="text-[10px] text-slate-400">{formatDateTime(att.uploadedAt)}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPreviewAttachment(att)}
                                  className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadAttachment(att)}
                                  title="Download"
                                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveAttachment(att)}
                                    title="Remove"
                                    className="p-1.5 rounded border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB: COMMENTS */}
            {activeTab === 'Comments' && (
              <div className="p-1">{renderCommentsSection()}</div>
            )}

            {/* TAB: HISTORY */}
            {activeTab === 'History' && (
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Chronological Activity History ({historyEntries.length})
                    </h2>
                  </div>
                </div>

                <div className="space-y-3">
                  {historyEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/50"
                    >
                      <UserAvatar name={entry.userName} size="sm" />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">{entry.userName}</span>
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                              {entry.field}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{entry.action}</p>
                        {(entry.oldValue || entry.newValue) && (
                          <div className="flex items-center gap-2 text-[11px] pt-0.5 flex-wrap">
                            {entry.oldValue && (
                              <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-600 line-through">
                                {entry.oldValue}
                              </span>
                            )}
                            {entry.oldValue && entry.newValue && (
                              <span className="text-slate-400">→</span>
                            )}
                            {entry.newValue && (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                                {entry.newValue}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Below Main Card on Details Tab: Comments Card (Matches Reference Screenshot) */}
          {activeTab === 'Details' && renderCommentsSection()}
        </div>

        {/* RIGHT SIDEBAR (Status & Workflow + Details + Links) */}
        <div className="lg:col-span-4 space-y-4">
          {/* 1. Status & Workflow Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-blue-600 shrink-0" />
                <h2 className="text-[15px] font-bold text-slate-900">Status & Workflow</h2>
              </div>
              {!canManage && (
                <span className="text-[10px] font-semibold text-slate-400">Read-only</span>
              )}
            </div>

            <div className="relative pt-1 pb-1">
              {/* Connecting track line */}
              <div className="absolute top-[19px] left-6 right-6 h-0.5 bg-slate-200" />
              <div
                className={`absolute top-[19px] left-6 h-0.5 bg-emerald-500 transition-all duration-300 ${
                  currentWorkflowIdx <= 0
                    ? 'w-0'
                    : currentWorkflowIdx === 1
                    ? 'w-[28%]'
                    : currentWorkflowIdx === 2
                    ? 'w-[55%]'
                    : 'w-[82%]'
                }`}
              />

              <div className="relative grid grid-cols-4 gap-1">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const isCompletedOrCurrent = idx <= currentWorkflowIdx;
                  const isCurrent = idx === currentWorkflowIdx;

                  return (
                    <button
                      key={step}
                      type="button"
                      disabled={!canManage || isMutating}
                      onClick={() => handleWorkflowChange(step)}
                      title={
                        canManage
                          ? `Set status to ${step}`
                          : 'Only Administrators and Project Managers can update status'
                      }
                      className={`flex flex-col items-center gap-1.5 py-1.5 px-1 rounded-lg transition ${
                        isCurrent ? 'bg-emerald-50/90' : ''
                      } ${canManage ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center relative z-10 transition ${
                          isCompletedOrCurrent
                            ? 'bg-emerald-500 text-white shadow-xs'
                            : 'bg-white border-2 border-slate-400 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <span
                        className={`text-xs leading-tight ${
                          isCurrent
                            ? 'font-bold text-slate-900'
                            : isCompletedOrCurrent
                            ? 'font-semibold text-slate-700'
                            : 'font-medium text-slate-600'
                        }`}
                      >
                        {step}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Details Panel Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                <h2 className="text-[15px] font-bold text-slate-900">Details</h2>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Edit All
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {/* Work Item Type */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Work Item Type</span>
                <div className="col-span-7 flex items-center gap-1.5 text-slate-900 font-medium">
                  {shortType === 'Story' ? (
                    <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  ) : shortType === 'Bug' ? (
                    <Bug className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  ) : (
                    <CheckSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                  {canManage ? (
                    <select
                      aria-label="Work Item Type"
                      value={shortType}
                      disabled={isMutating}
                      onChange={(e) => {
                        const nextType = e.target.value as 'Story' | 'Task' | 'Bug';
                        const labelMap = { Story: 'User Story', Task: 'Task', Bug: 'Bug' };
                        handleQuickFieldUpdate(
                          'Work Item Type',
                          { issueType: nextType, isJiraIssue: true },
                          fullTypeLabel,
                          labelMap[nextType]
                        );
                      }}
                      className="bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-slate-50 rounded py-0.5 cursor-pointer"
                    >
                      <option value="Story">User Story</option>
                      <option value="Task">Task</option>
                      <option value="Bug">Bug</option>
                    </select>
                  ) : (
                    <span>{fullTypeLabel}</span>
                  )}
                </div>
              </div>

              {/* State */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">State</span>
                <div className="col-span-7 flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${WORKFLOW_BADGE[currentWorkflow].dot}`} />
                  {canManage ? (
                    <select
                      aria-label="Work Item State"
                      value={currentWorkflow}
                      disabled={isMutating}
                      onChange={(e) => handleWorkflowChange(e.target.value as WorkflowState)}
                      className="bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-slate-50 rounded py-0.5 cursor-pointer"
                    >
                      {WORKFLOW_STEPS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-medium text-slate-900">{currentWorkflow}</span>
                  )}
                </div>
              </div>

              {/* Priority */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Priority</span>
                <div className="col-span-7 flex items-center gap-1.5">
                  <Flag
                    className={`w-3.5 h-3.5 shrink-0 ${
                      PRIORITY_META[task.priority]?.flag || 'text-amber-500'
                    }`}
                  />
                  {canManage ? (
                    <select
                      aria-label="Work Item Priority"
                      value={task.priority}
                      disabled={isMutating}
                      onChange={(e) =>
                        handleQuickFieldUpdate(
                          'Priority',
                          { priority: e.target.value as PriorityLevel },
                          task.priority,
                          e.target.value
                        )
                      }
                      className="bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-slate-50 rounded py-0.5 cursor-pointer"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  ) : (
                    <span className="font-medium text-slate-900">{task.priority}</span>
                  )}
                </div>
              </div>

              {/* Severity (when Bug) */}
              {shortType === 'Bug' && (
                <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                  <span className="col-span-5 text-slate-500 font-medium">Severity</span>
                  <div className="col-span-7">
                    {canManage ? (
                      <select
                        aria-label="Bug Severity"
                        value={task.severity || 'High'}
                        disabled={isMutating}
                        onChange={(e) =>
                          handleQuickFieldUpdate(
                            'Severity',
                            { severity: e.target.value as Task['severity'] },
                            task.severity || 'High',
                            e.target.value
                          )
                        }
                        className="bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-slate-50 rounded py-0.5 cursor-pointer"
                      >
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    ) : (
                      <span className="font-medium text-slate-900">{task.severity || 'High'}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Assigned To */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Assigned To</span>
                <div className="col-span-7 flex items-center gap-1.5 min-w-0">
                  <UserAvatar name={task.assignedToName || 'Unassigned'} size="xs" />
                  {canManage ? (
                    <select
                      aria-label="Assigned To"
                      value={task.assignedToId || ''}
                      disabled={isMutating}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const member =
                          projectMembers.find((m) => m.id === nextId) ||
                          users.find((u) => u.id === nextId);
                        handleQuickFieldUpdate(
                          'Assignee',
                          {
                            assignedToId: nextId,
                            assignedToName: member?.name || 'Unassigned',
                            assignedToAvatar: member?.avatar || ''
                          },
                          task.assignedToName || 'Unassigned',
                          member?.name || 'Unassigned'
                        );
                      }}
                      className="flex-1 min-w-0 bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-slate-50 rounded py-0.5 truncate cursor-pointer"
                    >
                      <option value="">Unassigned</option>
                      {projectMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-medium text-slate-900 truncate">
                      {task.assignedToName || 'Unassigned'}
                    </span>
                  )}
                </div>
              </div>

              {/* Area Path */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Area Path</span>
                <div className="col-span-7 flex items-center gap-1.5 min-w-0">
                  <Network className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id, 'Overview')}
                    className="font-medium text-slate-900 hover:text-blue-600 hover:underline truncate text-left"
                  >
                    {project.name}
                  </button>
                </div>
              </div>

              {/* Iteration / Sprint */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Iteration / Sprint</span>
                <div className="col-span-7 flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  {isEditingSprint && canManage ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        type="text"
                        value={draftSprint}
                        onChange={(e) => setDraftSprint(e.target.value)}
                        placeholder="e.g., Sprint 5 (Nov 23 – Dec 06)"
                        className="flex-1 min-w-0 px-2 py-0.5 border border-blue-400 rounded text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await handleQuickFieldUpdate(
                            'Sprint',
                            { sprint: draftSprint.trim() || undefined },
                            task.sprint || 'Backlog',
                            draftSprint.trim() || 'Backlog'
                          );
                          setIsEditingSprint(false);
                        }}
                        className="text-emerald-600 hover:text-emerald-700"
                        title="Save Sprint"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftSprint(task.sprint || '');
                          setIsEditingSprint(false);
                        }}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => canManage && setIsEditingSprint(true)}
                      className={`truncate text-left font-medium ${
                        canManage ? 'text-slate-900 hover:text-blue-600 cursor-pointer' : 'text-slate-900 cursor-default'
                      }`}
                    >
                      {task.sprint || 'Backlog'}
                    </button>
                  )}
                </div>
              </div>

              {/* Story Points (shown for User Stories or when set) */}
              {(shortType === 'Story' || task.storyPoints !== undefined) && (
                <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                  <span className="col-span-5 text-slate-500 font-medium">Story Points</span>
                  <div className="col-span-7 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    {isEditingPoints && canManage ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={draftPoints}
                          onChange={(e) => setDraftPoints(e.target.value)}
                          className="w-16 px-2 py-0.5 border border-blue-400 rounded text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const nextPts = Math.max(0, Number(draftPoints) || 0);
                            await handleQuickFieldUpdate(
                              'Story Points',
                              { storyPoints: nextPts },
                              String(task.storyPoints ?? 0),
                              String(nextPts)
                            );
                            setIsEditingPoints(false);
                          }}
                          className="text-emerald-600 hover:text-emerald-700"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => canManage && setIsEditingPoints(true)}
                        className={`font-semibold tabular-nums ${
                          canManage ? 'text-slate-900 hover:text-blue-600 cursor-pointer' : 'text-slate-900 cursor-default'
                        }`}
                      >
                        {task.storyPoints ?? 0}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Created By */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Created By</span>
                <div className="col-span-7 flex items-center gap-1.5 min-w-0 text-slate-800">
                  <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    {task.reporterName || project.projectManagerName || 'System'}
                  </span>
                </div>
              </div>

              {/* Created Date */}
              <div className="py-2.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Created Date</span>
                <div className="col-span-7 flex items-center gap-1.5 text-slate-800 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{formatShortDate(task.startDate)}</span>
                </div>
              </div>

              {/* Last Updated */}
              <div className="py-2.5 pb-0.5 grid grid-cols-12 items-center gap-2">
                <span className="col-span-5 text-slate-500 font-medium">Last Updated</span>
                <div className="col-span-7 flex items-center gap-1.5 text-slate-800 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{formatDateTime(task.updatedAt || task.startDate)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Links Panel Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                <h2 className="text-[15px] font-bold text-slate-900">Links</h2>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setIsLinkModalOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              )}
            </div>

            {workItemLinks.length === 0 ? (
              <div className="py-4 text-center border border-dashed border-slate-200 rounded-lg space-y-1.5">
                <p className="text-xs text-slate-500">No linked work items yet.</p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setIsLinkModalOpen(true)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    + Associate Parent Feature, Task or Bug
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {workItemLinks.map((lnk) => {
                  const iconEl =
                    lnk.linkType === 'Parent Feature' ? (
                      <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    ) : lnk.linkType === 'Related Bug' ? (
                      <Bug className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    ) : (
                      <ListTodo className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    );

                  return (
                    <div
                      key={lnk.id}
                      className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-2 text-xs group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {iconEl}
                        <span className="font-semibold text-slate-700 whitespace-nowrap shrink-0">
                          {lnk.linkType}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenLinkedItem(lnk)}
                          className="text-blue-600 hover:underline font-medium truncate text-left"
                        >
                          {formatDisplayId(lnk.targetId)} – {lnk.targetTitle}
                        </button>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenLinkedItem(lnk)}
                          title="Open linked work item"
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLink(lnk)}
                            title="Remove link"
                            className="p-1 text-slate-300 hover:text-rose-600 rounded transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          EDIT WORK ITEM MODAL
      ===================================================================== */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Edit Work Item {formatDisplayId(task.id)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditModal} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Work Item Type</label>
                  <select
                    value={editIssueType}
                    onChange={(e) => setEditIssueType(e.target.value as 'Story' | 'Task' | 'Bug')}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Story">User Story</option>
                    <option value="Task">Task</option>
                    <option value="Bug">Bug</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">State</label>
                  <select
                    value={editWorkflow}
                    onChange={(e) => setEditWorkflow(e.target.value as WorkflowState)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {WORKFLOW_STEPS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Assigned To</label>
                  <select
                    value={editAssigneeId}
                    onChange={(e) => setEditAssigneeId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Unassigned</option>
                    {projectMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Iteration / Sprint</label>
                  <input
                    type="text"
                    value={editSprint}
                    onChange={(e) => setEditSprint(e.target.value)}
                    placeholder="e.g., Sprint 5 (Nov 23 – Dec 06, 2026)"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {editIssueType === 'Story' ? (
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Story Points</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editStoryPoints}
                      onChange={(e) => setEditStoryPoints(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                ) : editIssueType === 'Bug' ? (
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Severity</label>
                    <select
                      value={editSeverity}
                      onChange={(e) =>
                        setEditSeverity(e.target.value as 'Critical' | 'High' | 'Medium' | 'Low')
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Estimated Hours</label>
                    <input
                      type="number"
                      min={0}
                      value={editEstimatedHours}
                      onChange={(e) => setEditEstimatedHours(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={editStartDate.slice(0, 10)}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={editDueDate.slice(0, 10)}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {project.milestones.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Milestone</label>
                  <select
                    value={editMilestoneId}
                    onChange={(e) => setEditMilestoneId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">General Milestone</option>
                    {project.milestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.milestoneNumber ? `${m.milestoneNumber} — ` : ''}
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Acceptance Criteria (one item per line)
                </label>
                <textarea
                  rows={3}
                  value={editCriteriaText}
                  onChange={(e) => setEditCriteriaText(e.target.value)}
                  placeholder="User can sign in with valid credentials..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
                >
                  {isMutating ? 'Saving...' : 'Save Work Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          LINK WORK ITEM MODAL
      ===================================================================== */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Link Work Item to {formatDisplayId(task.id)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">Relationship Type</label>
                <select
                  value={linkTypeInput}
                  onChange={(e) => setLinkTypeInput(e.target.value as WorkItemLink['linkType'])}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
                >
                  <option value="Parent Feature">Parent Feature</option>
                  <option value="Child Task">Child Task</option>
                  <option value="Related Task">Related Task</option>
                  <option value="Related Bug">Related Bug</option>
                  <option value="Duplicate">Duplicate</option>
                  <option value="Blocked By">Blocked By</option>
                </select>
              </div>

              {linkTypeInput === 'Parent Feature' && (
                <form
                  onSubmit={handleAddParentFeatureLink}
                  className="p-3 rounded-xl bg-purple-50/50 border border-purple-200 space-y-2.5"
                >
                  <div className="font-bold text-purple-900">Link Parent Feature Reference</div>
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={customParentFeatureId}
                      onChange={(e) => setCustomParentFeatureId(e.target.value)}
                      placeholder="#4480"
                      className="col-span-4 px-2.5 py-1.5 bg-white border border-purple-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={customParentFeatureTitle}
                      onChange={(e) => setCustomParentFeatureTitle(e.target.value)}
                      placeholder="Feature title (e.g., User Access & Security)"
                      className="col-span-8 px-2.5 py-1.5 bg-white border border-purple-200 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isMutating}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold"
                    >
                      Link Parent Feature
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                <label className="block font-bold text-slate-800">
                  Search Existing Work Items
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={linkSearchQuery}
                    onChange={(e) => setLinkSearchQuery(e.target.value)}
                    placeholder="Search by ID, title, or project..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {filteredLinkCandidates.length === 0 ? (
                    <div className="p-4 text-center text-slate-400">
                      No matching work items available to link.
                    </div>
                  ) : (
                    filteredLinkCandidates.map((cand) => (
                      <button
                        key={`${cand.project.id}:${cand.task.id}`}
                        type="button"
                        disabled={isMutating}
                        onClick={() => handleAssociateExistingWorkItem(cand)}
                        className="w-full px-3 py-2.5 text-left hover:bg-blue-50 flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            <span className="font-mono text-blue-600 mr-1.5">
                              {formatDisplayId(cand.task.id)}
                            </span>
                            {cand.task.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {cand.itemType} • {cand.project.name}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-semibold shrink-0">
                          Link
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          ATTACHMENT PREVIEW MODAL
      ===================================================================== */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">{previewAttachment.name}</h3>
                <p className="text-[11px] text-slate-500">
                  {previewAttachment.fileType} • {previewAttachment.sizeLabel} • Uploaded by {previewAttachment.uploadedBy}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 bg-slate-50 flex flex-col items-center justify-center min-h-[260px]">
              {previewAttachment.dataUrl && isImageExtension(previewAttachment.fileType || previewAttachment.name) ? (
                <img
                  src={previewAttachment.dataUrl}
                  alt={previewAttachment.name}
                  className="max-h-[60vh] rounded-lg border border-slate-200 bg-white object-contain"
                />
              ) : (
                <div className="text-center space-y-2 py-6">
                  <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">{previewAttachment.name}</p>
                  <p className="text-[11px] text-slate-500">
                    Click Download to open this {previewAttachment.fileType} file locally.
                  </p>
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadAttachment(previewAttachment)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          DESTRUCTIVE ACTION CONFIRMATION MODAL
      ===================================================================== */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">{confirmState.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{confirmState.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={confirmState.onConfirm}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold"
              >
                {isMutating ? 'Processing...' : confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
