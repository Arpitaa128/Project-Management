import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Project, Sprint, SprintStatus, Task, TaskStatus } from '../types';
import { canUserAccessProject, canUserManageProject } from '../utils/projectAccess';
import { UserAvatar } from './UserAvatar';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bug,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Columns3,
  Eye,
  Home,
  Kanban,
  ListChecks,
  ListTodo,
  Play,
  Plus,
  Search,
  Timer,
  Trash2,
  X
} from 'lucide-react';

export type SprintBoardMode = 'sprint_list' | 'sprint_planning' | 'boards';

interface SprintManagementViewProps {
  mode: SprintBoardMode;
  onNavigate: (view: string) => void;
}

const BOARD_COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  headerBg: string;
  dotColor: string;
}> = [
  { status: 'Planned', title: 'To Do', headerBg: 'bg-slate-100 text-slate-800', dotColor: 'bg-slate-500' },
  { status: 'In Progress', title: 'In Progress', headerBg: 'bg-blue-50 text-blue-800', dotColor: 'bg-blue-600' },
  { status: 'In Review', title: 'In Review', headerBg: 'bg-amber-50 text-amber-800', dotColor: 'bg-amber-500' },
  { status: 'Completed', title: 'Done', headerBg: 'bg-emerald-50 text-emerald-800', dotColor: 'bg-emerald-600' }
];

const SPRINT_STATUS_STYLE: Record<SprintStatus, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Planning: 'bg-blue-50 text-blue-700 border border-blue-200',
  Completed: 'bg-slate-100 text-slate-700 border border-slate-200'
};

function getItemType(task: Task): 'Story' | 'Bug' | 'Task' {
  if (task.issueType === 'Story') return 'Story';
  if (task.issueType === 'Bug') return 'Bug';
  return 'Task';
}

function renderItemTypeChip(type: 'Story' | 'Bug' | 'Task') {
  if (type === 'Story') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <BookOpen className="w-2.5 h-2.5" />
        <span>Story</span>
      </span>
    );
  }
  if (type === 'Bug') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <Bug className="w-2.5 h-2.5" />
        <span>Bug</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
      <ListTodo className="w-2.5 h-2.5" />
      <span>Task</span>
    </span>
  );
}

export const SprintManagementView: React.FC<SprintManagementViewProps> = ({
  mode,
  onNavigate
}) => {
  const {
    currentUser,
    projects,
    sprints,
    createSprint,
    updateSprint,
    deleteSprint,
    updateTask,
    updateTaskStatus,
    selectedProjectId,
    setSelectedProjectId,
    setSelectedWorkItemKey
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

  // Filters & selection
  const [projectScopeId, setProjectScopeId] = useState<string>(() => {
    if (selectedProjectId && accessibleProjects.some((p) => p.id === selectedProjectId)) {
      return selectedProjectId;
    }
    return accessibleProjects[0]?.id || 'ALL';
  });
  const [statusFilter, setStatusFilter] = useState<'All' | SprintStatus>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSprintId, setSelectedSprintId] = useState<string>('');
  const [boardTypeFilter, setBoardTypeFilter] = useState<'All' | 'Story' | 'Task' | 'Bug'>('All');
  const [boardAssigneeFilter, setBoardAssigneeFilter] = useState<string>('All');
  const [boardSprintFilter, setBoardSprintFilter] = useState<string>('ALL_ITEMS');
  const [draggedCard, setDraggedCard] = useState<{ projectId: string; taskId: string } | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Sprint Modal
  const [isCreateSprintOpen, setIsCreateSprintOpen] = useState(false);
  const [newSprintProjectId, setNewSprintProjectId] = useState<string>(
    manageableProjects[0]?.id || accessibleProjects[0]?.id || ''
  );
  const [newSprintName, setNewSprintName] = useState('');
  const [newSprintGoal, setNewSprintGoal] = useState('');
  const [newSprintStart, setNewSprintStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [newSprintEnd, setNewSprintEnd] = useState(() => {
    const dt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 10);
  });
  const [newSprintCapacity, setNewSprintCapacity] = useState('30');

  useEffect(() => {
    if (projectScopeId !== 'ALL' && !accessibleProjects.some((p) => p.id === projectScopeId)) {
      setProjectScopeId(accessibleProjects[0]?.id || 'ALL');
    }
  }, [accessibleProjects, projectScopeId]);

  useEffect(() => {
    if (!newSprintProjectId && manageableProjects[0]?.id) {
      setNewSprintProjectId(manageableProjects[0].id);
    }
  }, [manageableProjects, newSprintProjectId]);

  // Combine formal Sprint objects with any ad-hoc sprint tags found on tasks
  const combinedSprints = useMemo(() => {
    const accessibleIds = new Set(accessibleProjects.map((p) => p.id));
    const list: Sprint[] = sprints.filter((s) => accessibleIds.has(s.projectId));
    const knownKeys = new Set(list.map((s) => `${s.projectId}:${s.name.trim().toLowerCase()}`));

    for (const proj of accessibleProjects) {
      for (const task of proj.tasks) {
        const sp = (task.sprint || '').trim();
        if (!sp) continue;
        const key = `${proj.id}:${sp.toLowerCase()}`;
        if (!knownKeys.has(key)) {
          knownKeys.add(key);
          list.push({
            id: `derived_${proj.id}_${sp}`,
            projectId: proj.id,
            name: sp,
            goal: 'Tracked sprint from project work items',
            startDate: proj.startDate || '',
            endDate: proj.endDate || '',
            status: 'Active',
            capacityPoints: 30
          });
        }
      }
    }
    return list;
  }, [sprints, accessibleProjects]);

  const scopedSprints = useMemo(() => {
    return combinedSprints.filter((s) => {
      if (projectScopeId !== 'ALL' && s.projectId !== projectScopeId) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const projName = accessibleProjects.find((p) => p.id === s.projectId)?.name || '';
        if (
          !s.name.toLowerCase().includes(q) &&
          !s.goal.toLowerCase().includes(q) &&
          !projName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [combinedSprints, projectScopeId, statusFilter, searchTerm, accessibleProjects]);

  // Ensure a valid sprint is selected in Sprint Planning mode
  useEffect(() => {
    if (scopedSprints.length === 0) {
      setSelectedSprintId('');
      return;
    }
    if (!selectedSprintId || !scopedSprints.some((s) => s.id === selectedSprintId)) {
      const activeFirst = scopedSprints.find((s) => s.status === 'Active') || scopedSprints[0];
      setSelectedSprintId(activeFirst.id);
    }
  }, [scopedSprints, selectedSprintId]);

  const activePlanningSprint = useMemo(
    () => scopedSprints.find((s) => s.id === selectedSprintId) || scopedSprints[0] || null,
    [scopedSprints, selectedSprintId]
  );

  const openCreateSprintModal = (presetProjId?: string) => {
    setErrorMsg(null);
    const targetProj =
      presetProjId && presetProjId !== 'ALL'
        ? presetProjId
        : manageableProjects[0]?.id || '';
    const existingCount = combinedSprints.filter((s) => s.projectId === targetProj).length;
    setNewSprintProjectId(targetProj);
    setNewSprintName(`Sprint ${existingCount + 1}`);
    setNewSprintGoal('');
    setIsCreateSprintOpen(true);
  };

  const handleCreateSprint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSprintProjectId || !newSprintName.trim()) {
      setErrorMsg('Project and Sprint Name are required.');
      return;
    }
    const created = createSprint({
      projectId: newSprintProjectId,
      name: newSprintName.trim(),
      goal: newSprintGoal.trim() || 'Deliver prioritized sprint backlog items',
      startDate: newSprintStart,
      endDate: newSprintEnd,
      status: 'Planning',
      capacityPoints: Number(newSprintCapacity) || 30
    });
    setIsCreateSprintOpen(false);
    setSelectedSprintId(created.id);
    setProjectScopeId(created.projectId);
    setNotice(`Created "${created.name}".`);
  };

  const handleAssignItemToSprint = async (project: Project, task: Task, sprintName: string) => {
    setErrorMsg(null);
    try {
      await updateTask(project.id, task.id, {
        sprint: sprintName,
        isJiraIssue: true,
        issueType: getItemType(task)
      });
      setNotice(
        sprintName
          ? `Added ${task.id} to ${sprintName}.`
          : `Removed ${task.id} back to Product Backlog.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update sprint assignment.');
    }
  };

  const handleOpenWorkItem = (projectId: string, taskId: string) => {
    setSelectedProjectId(projectId);
    setSelectedWorkItemKey({ projectId, taskId });
    onNavigate('work_item_details');
  };

  const handleBoardDrop = async (targetStatus: TaskStatus) => {
    setDragOverColumn(null);
    if (!draggedCard) return;
    const { projectId, taskId } = draggedCard;
    setDraggedCard(null);
    const proj = accessibleProjects.find((p) => p.id === projectId);
    if (!proj || !canUserManageProject(proj, currentUser)) {
      setErrorMsg('Only Administrators and the Project Manager can move items across columns.');
      return;
    }
    try {
      await updateTaskStatus(projectId, taskId, targetStatus);
      setNotice(`Moved ${taskId} to ${BOARD_COLUMNS.find((c) => c.status === targetStatus)?.title || targetStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to move work item.');
    }
  };

  const sprintModal = isCreateSprintOpen && (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Create New Sprint</h2>
          <button
            type="button"
            onClick={() => setIsCreateSprintOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreateSprint} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
            <select
              value={newSprintProjectId}
              onChange={(e) => setNewSprintProjectId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
            >
              {manageableProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sprint Name</label>
            <input
              type="text"
              required
              value={newSprintName}
              onChange={(e) => setNewSprintName(e.target.value)}
              placeholder="e.g., Sprint 1 - Core API"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sprint Goal</label>
            <textarea
              rows={2}
              value={newSprintGoal}
              onChange={(e) => setNewSprintGoal(e.target.value)}
              placeholder="What outcome should this sprint achieve?"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={newSprintStart}
                onChange={(e) => setNewSprintStart(e.target.value)}
                className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={newSprintEnd}
                onChange={(e) => setNewSprintEnd(e.target.value)}
                className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity (pts)</label>
              <input
                type="number"
                min="1"
                max="500"
                value={newSprintCapacity}
                onChange={(e) => setNewSprintCapacity(e.target.value)}
                className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCreateSprintOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
            >
              Create Sprint
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // =========================================================================
  // Mode: Boards (Agile Sprint & Work Item Kanban Board)
  // =========================================================================
  if (mode === 'boards') {
    const boardItems = accessibleProjects
      .filter((p) => projectScopeId === 'ALL' || p.id === projectScopeId)
      .flatMap((proj) => {
        const canManageProj = canUserManageProject(proj, currentUser);
        return proj.tasks
          .filter((t) => {
            if (isEmployee && !canManageProj && t.assignedToId !== currentUser?.id) return false;
            const iType = getItemType(t);
            if (boardTypeFilter !== 'All' && iType !== boardTypeFilter) return false;
            if (boardAssigneeFilter !== 'All' && (t.assignedToId || t.assignedToName) !== boardAssigneeFilter) {
              return false;
            }
            const tSprint = (t.sprint || '').trim();
            if (boardSprintFilter === 'ACTIVE_SPRINTS') {
              const activeNames = new Set(
                combinedSprints
                  .filter((s) => s.projectId === proj.id && s.status === 'Active')
                  .map((s) => s.name.trim())
              );
              if (!activeNames.has(tSprint)) return false;
            } else if (boardSprintFilter === 'BACKLOG') {
              if (tSprint !== '') return false;
            } else if (boardSprintFilter !== 'ALL_ITEMS') {
              if (tSprint !== boardSprintFilter) return false;
            }
            if (searchTerm.trim()) {
              const q = searchTerm.trim().toLowerCase();
              if (
                !t.id.toLowerCase().includes(q) &&
                !t.name.toLowerCase().includes(q) &&
                !(t.assignedToName || '').toLowerCase().includes(q)
              ) {
                return false;
              }
            }
            return true;
          })
          .map((t) => ({ project: proj, task: t, itemType: getItemType(t) }));
      });

    const boardAssignees = Array.from(
      new Map<string, string>(
        accessibleProjects
          .flatMap((p) => p.tasks)
          .filter((t) => t.assignedToId || t.assignedToName)
          .map((t) => [t.assignedToId || t.assignedToName, t.assignedToName || 'Unassigned'])
      ).entries()
    ).map(([id, name]) => ({ id, name }));

    const uniqueSprintNames = Array.from(new Set(combinedSprints.map((s) => s.name)));

    return (
      <div className="px-5 py-4 max-w-[1600px] mx-auto space-y-4">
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
              <span className="font-semibold text-slate-900">Boards</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Columns3 className="w-5 h-5 text-blue-600" />
              <span>Agile & Sprint Boards</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('task_board')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold transition whitespace-nowrap"
            >
              <Kanban className="w-3.5 h-3.5 text-blue-600" />
              <span>Open Task Board</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sprint_planning')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition whitespace-nowrap"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Sprint Planning</span>
            </button>
          </div>
        </div>

        {/* Filter toolbar */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter board cards..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>

          <select
            value={projectScopeId}
            onChange={(e) => setProjectScopeId(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
          >
            <option value="ALL">All Projects</option>
            {accessibleProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={boardSprintFilter}
            onChange={(e) => setBoardSprintFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
          >
            <option value="ALL_ITEMS">All Sprints & Backlog</option>
            <option value="ACTIVE_SPRINTS">Active Sprints Only</option>
            <option value="BACKLOG">Backlog (Unassigned)</option>
            {uniqueSprintNames.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <select
            value={boardTypeFilter}
            onChange={(e) => setBoardTypeFilter(e.target.value as 'All' | 'Story' | 'Task' | 'Bug')}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
          >
            <option value="All">All Types</option>
            <option value="Story">User Stories</option>
            <option value="Task">Tasks</option>
            <option value="Bug">Bugs</option>
          </select>

          <select
            value={boardAssigneeFilter}
            onChange={(e) => setBoardAssigneeFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
          >
            <option value="All">All Assignees</option>
            {boardAssignees.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold">
              Dismiss
            </button>
          </div>
        )}

        {/* Kanban Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {BOARD_COLUMNS.map((col) => {
            const colCards = boardItems.filter(({ task }) => {
              if (col.status === 'In Progress' && task.status === 'Overdue') return true;
              return task.status === col.status;
            });

            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColumn(col.status);
                }}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={() => handleBoardDrop(col.status)}
                className={`rounded-xl border p-3 min-h-[380px] transition ${
                  dragOverColumn === col.status
                    ? 'bg-blue-50/70 border-blue-400'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className={`px-3 py-2 rounded-lg flex items-center justify-between mb-3 ${col.headerBg}`}>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span>{col.title}</span>
                  </div>
                  <span className="text-xs font-bold tabular-nums">{colCards.length}</span>
                </div>

                <div className="space-y-2.5">
                  {colCards.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white/60">
                      No work items
                    </div>
                  ) : (
                    colCards.map(({ project, task, itemType }) => {
                      const canManageProj = canUserManageProject(project, currentUser);
                      return (
                        <div
                          key={`${project.id}:${task.id}`}
                          draggable={canManageProj}
                          onDragStart={() => setDraggedCard({ projectId: project.id, taskId: task.id })}
                          onDragEnd={() => {
                            setDraggedCard(null);
                            setDragOverColumn(null);
                          }}
                          className="bg-white rounded-lg border border-slate-200 p-3 space-y-2 shadow-2xs hover:border-blue-300 transition cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between gap-2">
                            {renderItemTypeChip(itemType)}
                            <span className="font-mono text-[10px] font-semibold text-slate-500">
                              {task.id}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenWorkItem(project.id, task.id)}
                            className="text-left text-xs font-semibold text-slate-900 hover:text-blue-600 transition line-clamp-2 block w-full"
                          >
                            {task.name}
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            <span className="truncate max-w-[130px] font-medium text-slate-600">
                              {project.name}
                            </span>
                            {task.sprint && (
                              <>
                                <span>·</span>
                                <span className="text-blue-700 font-medium">{task.sprint}</span>
                              </>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <UserAvatar
                                name={task.assignedToName || 'Unassigned'}
                                size="xs"
                              />
                              <span className="text-[11px] text-slate-600 truncate">
                                {task.assignedToName || 'Unassigned'}
                              </span>
                            </div>

                            {canManageProj ? (
                              <select
                                value={task.status}
                                onChange={(e) =>
                                  updateTaskStatus(project.id, task.id, e.target.value as TaskStatus)
                                }
                                className="px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-semibold text-slate-700"
                              >
                                <option value="Planned">To Do</option>
                                <option value="In Progress">In Progress</option>
                                <option value="In Review">In Review</option>
                                <option value="Completed">Done</option>
                                <option value="Overdue">Blocked</option>
                              </select>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                                {task.storyPoints ? `${task.storyPoints} pts` : `${task.estimatedHours || 0}h`}
                              </span>
                            )}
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
      </div>
    );
  }

  // =========================================================================
  // Mode: Sprint Planning
  // =========================================================================
  if (mode === 'sprint_planning') {
    const planningProject = activePlanningSprint
      ? accessibleProjects.find((p) => p.id === activePlanningSprint.projectId) || null
      : accessibleProjects.find((p) => p.id === projectScopeId) || accessibleProjects[0] || null;

    const canManagePlanningProj = planningProject
      ? canUserManageProject(planningProject, currentUser)
      : false;

    const backlogItems = planningProject
      ? planningProject.tasks.filter((t) => !(t.sprint || '').trim())
      : [];

    const sprintItems =
      planningProject && activePlanningSprint
        ? planningProject.tasks.filter(
            (t) => (t.sprint || '').trim().toLowerCase() === activePlanningSprint.name.trim().toLowerCase()
          )
        : [];

    const totalSprintPoints = sprintItems.reduce((sum, t) => sum + (t.storyPoints ?? 3), 0);
    const capacityPoints = activePlanningSprint?.capacityPoints || 30;
    const capacityPct = Math.min(100, Math.round((totalSprintPoints / Math.max(1, capacityPoints)) * 100));

    return (
      <div className="px-5 py-4 max-w-[1600px] mx-auto space-y-4">
        {sprintModal}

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
              <button
                type="button"
                onClick={() => onNavigate('sprint_list')}
                className="hover:text-slate-900 transition"
              >
                Sprint Management
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900">Sprint Planning</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-blue-600" />
              <span>Sprint Planning</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('sprint_list')}
              className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 transition"
            >
              View Sprint List
            </button>
            {!isEmployee && manageableProjects.length > 0 && (
              <button
                type="button"
                onClick={() => openCreateSprintModal(projectScopeId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Sprint</span>
              </button>
            )}
          </div>
        </div>

        {/* Selector Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={projectScopeId}
              onChange={(e) => setProjectScopeId(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
            >
              <option value="ALL">All Accessible Projects</option>
              {accessibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={activePlanningSprint?.id || ''}
              onChange={(e) => setSelectedSprintId(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 min-w-[210px]"
            >
              {scopedSprints.length === 0 ? (
                <option value="">No sprints created yet</option>
              ) : (
                scopedSprints.map((s) => {
                  const pName = accessibleProjects.find((p) => p.id === s.projectId)?.name || '';
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.status}) — {pName}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {activePlanningSprint && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${SPRINT_STATUS_STYLE[activePlanningSprint.status]}`}>
                {activePlanningSprint.status}
              </span>
              <span className="text-slate-600 tabular-nums">
                Load: <strong className="text-slate-900">{totalSprintPoints}</strong> / {capacityPoints} pts ({capacityPct}%)
              </span>
              {canManagePlanningProj && !activePlanningSprint.id.startsWith('derived_') && (
                <>
                  {activePlanningSprint.status === 'Planning' && (
                    <button
                      type="button"
                      onClick={() => updateSprint(activePlanningSprint.id, { status: 'Active' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                    >
                      <Play className="w-3 h-3" />
                      <span>Start Sprint</span>
                    </button>
                  )}
                  {activePlanningSprint.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => updateSprint(activePlanningSprint.id, { status: 'Completed' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Complete Sprint</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold">
              Dismiss
            </button>
          </div>
        )}

        {!activePlanningSprint || !planningProject ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
            <CalendarRange className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">No Sprint Selected for Planning</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create your first sprint to start pulling user stories, tasks, and bugs from the Product Backlog into an iteration.
            </p>
            {!isEmployee && manageableProjects.length > 0 && (
              <button
                type="button"
                onClick={() => openCreateSprintModal(projectScopeId)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                Create First Sprint
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Left: Product Backlog */}
            <div className="bg-white rounded-xl border border-slate-200 flex flex-col">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Product Backlog ({planningProject.name})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Unassigned items ready to be pulled into {activePlanningSprint.name}
                  </p>
                </div>
                <span className="text-xs font-bold text-slate-700 tabular-nums">
                  {backlogItems.length} items
                </span>
              </div>

              <div className="p-3 space-y-2 flex-1 max-h-[520px] overflow-y-auto">
                {backlogItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    All work items in {planningProject.name} are assigned to sprints.
                  </div>
                ) : (
                  backlogItems.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-lg border border-slate-200 hover:border-blue-300 bg-slate-50/40 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          {renderItemTypeChip(getItemType(task))}
                          <span className="font-mono text-[11px] font-semibold text-slate-600">
                            {task.id}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {task.storyPoints ?? 3} pts
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenWorkItem(planningProject.id, task.id)}
                          className="text-xs font-semibold text-slate-900 hover:text-blue-600 text-left truncate block max-w-full"
                        >
                          {task.name}
                        </button>
                      </div>

                      {canManagePlanningProj && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignItemToSprint(planningProject, task, activePlanningSprint.name)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[11px] font-semibold shrink-0 transition"
                        >
                          <span>Add</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right: Target Sprint Scope */}
            <div className="bg-white rounded-xl border border-slate-200 flex flex-col">
              <div className="px-4 py-3 border-b border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{activePlanningSprint.name}</h2>
                    <p className="text-[11px] text-slate-500">{activePlanningSprint.goal}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardSprintFilter(activePlanningSprint.name);
                      onNavigate('boards');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-[11px] font-semibold text-slate-700"
                  >
                    <Columns3 className="w-3 h-3" />
                    <span>Open Board</span>
                  </button>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      totalSprintPoints > capacityPoints ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${capacityPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3 space-y-2 flex-1 max-h-[520px] overflow-y-auto">
                {sprintItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No work items assigned to {activePlanningSprint.name} yet. Add items from the Product Backlog on the left.
                  </div>
                ) : (
                  sprintItems.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          {renderItemTypeChip(getItemType(task))}
                          <span className="font-mono text-[11px] font-semibold text-slate-600">
                            {task.id}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {task.storyPoints ?? 3} pts
                          </span>
                          <span className="text-[11px] text-slate-500">· {task.assignedToName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenWorkItem(planningProject.id, task.id)}
                          className="text-xs font-semibold text-slate-900 hover:text-blue-600 text-left truncate block max-w-full"
                        >
                          {task.name}
                        </button>
                      </div>

                      {canManagePlanningProj && (
                        <button
                          type="button"
                          onClick={() => handleAssignItemToSprint(planningProject, task, '')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-md text-[11px] font-semibold shrink-0 transition"
                        >
                          <ArrowLeft className="w-3 h-3" />
                          <span>Backlog</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // Mode: Sprint List (Default)
  // =========================================================================
  return (
    <div className="px-5 py-4 max-w-[1600px] mx-auto space-y-4">
      {sprintModal}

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
            <span className="font-semibold text-slate-900">Sprint List</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-blue-600" />
            <span>Sprint Management & List</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('sprint_planning')}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold transition"
          >
            <CalendarRange className="w-3.5 h-3.5 text-blue-600" />
            <span>Sprint Planning</span>
          </button>
          {!isEmployee && manageableProjects.length > 0 && (
            <button
              type="button"
              onClick={() => openCreateSprintModal(projectScopeId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Sprint</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search sprints by name, goal, or project..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900"
          />
        </div>

        <select
          value={projectScopeId}
          onChange={(e) => setProjectScopeId(e.target.value)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
        >
          <option value="ALL">All Projects</option>
          {accessibleProjects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | SprintStatus)}
          className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Planning">Planning</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {notice && (
        <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Sprint Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {scopedSprints.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Timer className="w-9 h-9 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">No Sprints Found</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create a sprint to organize user stories, tasks, and bugs into timeboxed iterations.
            </p>
            {!isEmployee && manageableProjects.length > 0 && (
              <button
                type="button"
                onClick={() => openCreateSprintModal(projectScopeId)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                Create Sprint
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Sprint Name</th>
                  <th className="py-2.5 px-3">Project</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Schedule</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Work Items</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Completion</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {scopedSprints.map((sprint) => {
                  const proj = accessibleProjects.find((p) => p.id === sprint.projectId);
                  const canManageProj = proj ? canUserManageProject(proj, currentUser) : false;
                  const sprintTasks = proj
                    ? proj.tasks.filter(
                        (t) => (t.sprint || '').trim().toLowerCase() === sprint.name.trim().toLowerCase()
                      )
                    : [];
                  const doneCount = sprintTasks.filter((t) => t.status === 'Completed').length;
                  const completionPct =
                    sprintTasks.length > 0 ? Math.round((doneCount / sprintTasks.length) * 100) : 0;

                  return (
                    <tr key={sprint.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{sprint.name}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{sprint.goal}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        {proj?.name || 'Project'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {sprint.startDate || 'TBD'} — {sprint.endDate || 'TBD'}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${SPRINT_STATUS_STYLE[sprint.status]}`}>
                          {sprint.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {doneCount}/{sprintTasks.length} done
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${completionPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-slate-800 tabular-nums w-8 text-right">
                            {completionPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setProjectScopeId(sprint.projectId);
                              setSelectedSprintId(sprint.id);
                              onNavigate('sprint_planning');
                            }}
                            className="px-2.5 py-1 border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700"
                          >
                            Plan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProjectScopeId(sprint.projectId);
                              setBoardSprintFilter(sprint.name);
                              onNavigate('boards');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Board</span>
                          </button>
                          {canManageProj && !sprint.id.startsWith('derived_') && (
                            <>
                              {sprint.status === 'Planning' && (
                                <button
                                  type="button"
                                  onClick={() => updateSprint(sprint.id, { status: 'Active' })}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold"
                                >
                                  Start
                                </button>
                              )}
                              {sprint.status === 'Active' && (
                                <button
                                  type="button"
                                  onClick={() => updateSprint(sprint.id, { status: 'Completed' })}
                                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold"
                                >
                                  Complete
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => deleteSprint(sprint.id)}
                                title="Delete sprint"
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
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
    </div>
  );
};
