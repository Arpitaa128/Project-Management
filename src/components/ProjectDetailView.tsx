import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Project } from '../types';
import {
  Clock,
  AlertTriangle,
  ExternalLink,
  X,
  Edit2,
  Trash2,
  Save,
  UserPlus
} from 'lucide-react';

import { UserAvatar } from './UserAvatar';
import { TaskDetailView } from './TaskDetailView';
import { ProjectTasksTab } from './project/ProjectTasksTab';
import { ProjectMilestonesTab } from './project/ProjectMilestonesTab';
import { ProjectDocumentsTab } from './project/ProjectDocumentsTab';
import { ProjectJiraIssuesTab } from './project/ProjectJiraIssuesTab';
import { ProjectActivityTab } from './project/ProjectActivityTab';

interface ProjectDetailProps {
  projectId: string;
  onBack: () => void;
  activeSubTab?: string;
  initialTaskId?: string | null;
  onNavigateSubTab?: (tab: string) => void;
}

export const ProjectDetailView: React.FC<ProjectDetailProps> = ({
  projectId,
  onBack,
  activeSubTab = 'Overview',
  initialTaskId = null,
  onNavigateSubTab
}) => {
  const {
    currentUser,
    users,
    projects,
    clients,
    timesheets,
    updateProject,
    addProjectMember,
    updateProjectMember,
    removeProjectMember
  } = useApp();

  const [currentTab, setCurrentTab] = useState(activeSubTab);
  const [fullDetailTaskId, setFullDetailTaskId] = useState<string | null>(initialTaskId);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    setCurrentTab(activeSubTab);
  }, [activeSubTab]);

  useEffect(() => {
    setFullDetailTaskId(initialTaskId || null);
  }, [initialTaskId, projectId]);

  // Edit Project Overview modal
  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editProjName, setEditProjName] = useState('');
  const [editProjClient, setEditProjClient] = useState('');
  const [editProjStatus, setEditProjStatus] = useState<Project['status']>('Active');
  const [editProjPriority, setEditProjPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [editProjStartDate, setEditProjStartDate] = useState('');
  const [editProjEndDate, setEditProjEndDate] = useState('');
  const [editProjDesc, setEditProjDesc] = useState('');

  // Team management state
  const [isAddingTeamMember, setIsAddingTeamMember] = useState(false);
  const [newMemberEmployeeId, setNewMemberEmployeeId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Developer');
  const [newMemberAlloc, setNewMemberAlloc] = useState('50');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberRole, setEditMemberRole] = useState('');
  const [editMemberAlloc, setEditMemberAlloc] = useState('50');

  const role = currentUser?.role || 'EMPLOYEE';
  const isEmployee = role === 'EMPLOYEE';
  const accessibleProjects = projects.filter(p => {
    if (role === 'ADMIN') return true;
    if (role === 'PROJECT_MANAGER') {
      return p.projectManagerId === currentUser?.id || p.teamMembers.some(m => m.employeeId === currentUser?.id);
    }
    return p.teamMembers.some(m => m.employeeId === currentUser?.id);
  });

  const requestedProject = projectId ? projects.find(p => p.id === projectId) : undefined;
  const project = projectId
    ? accessibleProjects.find(p => p.id === projectId) || null
    : accessibleProjects[0] || null;

  if (!project) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-10 bg-white rounded-2xl border border-slate-200 shadow-xs text-center">
        <p className="text-sm font-semibold text-slate-800">
          {requestedProject
            ? 'Access Restricted: You are not assigned to this project.'
            : 'No assigned projects found.'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          {requestedProject
            ? 'Employees can only view projects they are assigned to.'
            : 'Projects assigned to you will appear here.'}
        </p>
        <button onClick={onBack} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold">
          Back to Projects
        </button>
      </div>
    );
  }

  const fullDetailTask = fullDetailTaskId
    ? project.tasks.find(t => t.id === fullDetailTaskId && (!isEmployee || t.assignedToId === currentUser?.id)) || null
    : null;

  if (fullDetailTask) {
    return (
      <TaskDetailView
        key={fullDetailTask.id}
        project={project}
        task={fullDetailTask}
        onBackToTasks={() => setFullDetailTaskId(null)}
        onOpenProjectDetails={() => {
          setFullDetailTaskId(null);
          setCurrentTab('Overview');
          if (onNavigateSubTab) onNavigateSubTab('Overview');
        }}
      />
    );
  }

  const canManageProject =
    role === 'ADMIN' ||
    (role === 'PROJECT_MANAGER' && project.projectManagerId === currentUser?.id);

  // My Tasks snapshot (current user's tasks on this project, or all project tasks for managers with no direct tasks)
  const myAssignedTasks = project.tasks.filter(t => t.assignedToId === currentUser?.id);
  const snapshotTasks = myAssignedTasks.length > 0 || !canManageProject ? myAssignedTasks : project.tasks;
  const myOpenTasksCount = snapshotTasks.filter(t => t.status !== 'Completed').length;
  const myCompletedTasksCount = snapshotTasks.filter(t => t.status === 'Completed').length;

  // Real project timesheets & weekly hours
  const projectTimesheets = timesheets.filter(t => t.projectId === project.id);
  const projectLoggedHours = projectTimesheets.reduce((sum, t) => sum + t.hours, 0);
  const myProjectLoggedHours = projectTimesheets
    .filter(t => t.userId === currentUser?.id)
    .reduce((sum, t) => sum + t.hours, 0);

  // Active member for this user
  const userMember = project.teamMembers.find(m => m.employeeId === currentUser?.id);
  const userRoleInProject =
    userMember?.role ||
    (project.projectManagerId === currentUser?.id ? 'Project Manager' : 'Project Member');
  const userAllocation = userMember?.allocationPercentage ?? project.allocationPercentage ?? 0;
  const allocatedWeeklyHours = Math.max(1, Math.round((userAllocation / 100) * 40));
  const hoursRatioPercent = Math.min(100, Math.round((myProjectLoggedHours / allocatedWeeklyHours) * 100));

  // Client Initials
  const clientInitials = project.name
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleTabChange = (tab: string) => {
    setCurrentTab(tab);
    setActionError(null);
    if (onNavigateSubTab) onNavigateSubTab(tab);
  };

  const handleOpenEditProjectModal = () => {
    if (!canManageProject) return;
    setActionError(null);
    setEditProjName(project.name);
    setEditProjClient(project.client);
    setEditProjStatus(project.status);
    setEditProjPriority(project.priority || 'Medium');
    setEditProjStartDate(project.startDate);
    setEditProjEndDate(project.endDate);
    setEditProjDesc(project.description);
    setIsEditingProject(true);
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageProject || isMutating) return;
    setActionError(null);
    setIsMutating(true);
    try {
      const matchedClient = clients.find(
        c => c.name.trim().toLowerCase() === editProjClient.trim().toLowerCase()
      );
      await updateProject(project.id, {
        name: editProjName.trim(),
        client: matchedClient?.name || editProjClient.trim(),
        clientId: matchedClient?.id,
        status: editProjStatus,
        priority: editProjPriority,
        startDate: editProjStartDate,
        endDate: editProjEndDate,
        description: editProjDesc
      });
      setIsEditingProject(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setIsMutating(false);
    }
  };

  // Team CRUD handlers
  const unassignedEmployees = users.filter(
    u => u.status === 'Active' && !project.teamMembers.some(tm => tm.employeeId === u.id)
  );

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = newMemberEmployeeId.trim();
    if (!trimmedInput || isMutating) return;
    const allocNum = Number(newMemberAlloc);
    if (!Number.isFinite(allocNum) || allocNum < 1 || allocNum > 100) {
      setActionError('Allocation percentage must be between 1% and 100%.');
      return;
    }
    const cleanLower = trimmedInput.toLowerCase();
    const emp = users.find(
      u =>
        u.id.toLowerCase() === cleanLower ||
        u.email.toLowerCase() === cleanLower ||
        u.name.toLowerCase() === cleanLower
    );

    if (emp) {
      if (project.teamMembers.some(tm => tm.employeeId === emp.id)) {
        setActionError('This employee is already assigned to the project.');
        return;
      }
    } else if (project.teamMembers.some(tm => tm.name.trim().toLowerCase() === cleanLower)) {
      setActionError('This team member is already assigned to the project.');
      return;
    }

    setActionError(null);
    setIsMutating(true);
    try {
      await addProjectMember(
        project.id,
        emp
          ? {
              employeeId: emp.id,
              name: emp.name,
              email: emp.email,
              role: newMemberRole.trim() || 'Team Member',
              allocationPercentage: Math.round(allocNum),
              avatar: emp.avatar
            }
          : {
              employeeId: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: trimmedInput,
              email: '',
              role: newMemberRole.trim() || 'Team Member',
              allocationPercentage: Math.round(allocNum),
              avatar: ''
            }
      );
      setNewMemberEmployeeId('');
      setNewMemberRole('Developer');
      setNewMemberAlloc('50');
      setIsAddingTeamMember(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add team member.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveMemberEdit = async (employeeId: string) => {
    const allocNum = Number(editMemberAlloc);
    if (!Number.isFinite(allocNum) || allocNum < 1 || allocNum > 100) {
      setActionError('Allocation percentage must be between 1% and 100%.');
      return;
    }
    setActionError(null);
    setIsMutating(true);
    try {
      await updateProjectMember(project.id, employeeId, {
        role: editMemberRole.trim() || 'Team Member',
        allocationPercentage: Math.round(allocNum)
      });
      setEditingMemberId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update team member.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleRemoveMember = async (employeeId: string) => {
    if (isMutating) return;
    setActionError(null);
    setIsMutating(true);
    try {
      await removeProjectMember(project.id, employeeId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove team member.');
    } finally {
      setIsMutating(false);
    }
  };

  const subTabs = ['Overview', 'Tasks', 'Timesheet', 'Milestones', 'Documents', 'Jira Issues', 'Activity'];

  // Calculate project timeline elapsed days and percentage using current date
  const getTimelineStats = () => {
    try {
      const start = new Date(project.startDate).getTime();
      const end = new Date(project.endDate).getTime();
      const now = Date.now();

      if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
        const total = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
        const elapsed = Math.max(0, Math.min(total, Math.round((now - start) / (1000 * 60 * 60 * 24))));
        const percent = Math.round((elapsed / total) * 100);
        return { totalDays: total, elapsedDays: elapsed, percent };
      }
    } catch {
      // Fallback for missing dates
    }
    return { totalDays: 0, elapsedDays: 0, percent: 0 };
  };

  const { totalDays, elapsedDays, percent: elapsedPercent } = getTimelineStats();

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <span className="cursor-pointer hover:underline" onClick={onBack}>Projects</span>
        <span>/</span>
        <span className="cursor-pointer hover:underline" onClick={onBack}>My Projects</span>
        <span>/</span>
        <span className="font-semibold text-slate-800">{project.name}</span>
        {currentTab !== 'Overview' && (
          <>
            <span>/</span>
            <span className="text-blue-600 font-medium">{currentTab}</span>
          </>
        )}
      </div>

      {/* Project Banner Header */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-extrabold text-base flex items-center justify-center shadow-sm shadow-blue-500/20 shrink-0">
              {clientInitials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">{project.name}</h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                  {project.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">{project.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('Jira Issues')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg transition shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Jira</span>
            </button>
            <button
              onClick={() => handleTabChange('Timesheet')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition shadow-sm shadow-blue-500/20"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Log Time</span>
            </button>
          </div>
        </div>

        {/* 6 Key Metadata items */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2.5 text-xs">
          <div>
            <div className="text-slate-400 font-medium text-[10px]">Client</div>
            <div className="font-semibold text-slate-800 leading-tight">{project.client}</div>
          </div>
          <div>
            <div className="text-slate-400 font-medium text-[10px]">My Role</div>
            <div className="font-semibold text-slate-800 leading-tight">{userRoleInProject}</div>
          </div>
          <div>
            <div className="text-slate-400 font-medium text-[10px]">Start Date</div>
            <div className="font-semibold text-slate-800 leading-tight tabular-nums">{project.startDate}</div>
          </div>
          <div>
            <div className="text-slate-400 font-medium text-[10px]">End Date</div>
            <div className="font-semibold text-slate-800 leading-tight tabular-nums">{project.endDate}</div>
          </div>
          <div>
            <div className="text-slate-400 font-medium text-[10px]">Allocation</div>
            <div className="font-semibold text-slate-800 leading-tight tabular-nums">{userAllocation}%</div>
          </div>
          <div>
            <div className="text-slate-400 font-medium text-[10px]">Team Members</div>
            <div className="font-semibold text-slate-800 leading-tight">{project.teamMembers.length} Members</div>
          </div>
        </div>
      </div>

      {/* Secondary Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        {subTabs.map(tab => (
          <button
            key={tab}
            onClick={() => handleTabChange(tab)}
            className={`px-3.5 py-2 font-semibold text-xs transition border-b-2 whitespace-nowrap ${
              currentTab === tab
                ? 'border-blue-600 text-blue-600 bg-blue-50/40 rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 hover:text-rose-800 font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {currentTab === 'Overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* Left 2 Cols: Project Overview + Progress & Timeline */}
            <div className="lg:col-span-2 space-y-3">
              {/* Project Overview Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900">Project Overview</h3>
                  {canManageProject && (
                    <button
                      type="button"
                      onClick={handleOpenEditProjectModal}
                      className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                  )}
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="grid grid-cols-3 py-1 border-b border-slate-100">
                    <span className="text-slate-400">Project Name</span>
                    <span className="col-span-2 font-medium text-slate-800">{project.name}</span>
                  </div>
                  <div className="grid grid-cols-3 py-1 border-b border-slate-100">
                    <span className="text-slate-400">Client</span>
                    <span className="col-span-2 font-medium text-slate-800">{project.client}</span>
                  </div>
                  <div className="grid grid-cols-3 py-1 border-b border-slate-100">
                    <span className="text-slate-400">Description</span>
                    <span className="col-span-2 text-slate-600">{project.description}</span>
                  </div>
                  <div className="grid grid-cols-3 py-1 border-b border-slate-100">
                    <span className="text-slate-400">Project Manager</span>
                    <span className="col-span-2 font-medium text-slate-800">{project.projectManagerName}</span>
                  </div>
                  <div className="grid grid-cols-3 py-1">
                    <span className="text-slate-400">Status & Priority</span>
                    <div className="col-span-2 flex gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                        {project.status}
                      </span>
                      {project.priority && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                          {project.priority} Priority
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress & Timeline */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <h3 className="text-xs font-bold text-slate-900 mb-3">Progress & Timeline</h3>
                <div className="flex flex-col sm:flex-row items-center gap-5 mb-3.5 pb-3.5 border-b border-slate-100">
                  <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-slate-200"
                        strokeWidth="3.5"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={`transition-all duration-700 ${
                          project.progress >= 60
                            ? 'text-blue-600'
                            : project.progress >= 40
                            ? 'text-emerald-500'
                            : project.progress >= 20
                            ? 'text-amber-500'
                            : 'text-red-500'
                        }`}
                        strokeDasharray={`${project.progress}, 100`}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <span className="text-xl font-bold text-slate-900 tabular-nums">{project.progress}%</span>
                      <span className="text-[9px] text-slate-400 block">Overall</span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2 text-xs w-full">
                    <div className="flex justify-between text-slate-600">
                      <span>Start Date: <strong className="text-slate-800">{project.startDate}</strong></span>
                      <span className="text-right">End Date: <strong className="text-slate-800">{project.endDate}</strong></span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">
                        Days Elapsed: <strong className="text-slate-900">{elapsedDays} / {totalDays}</strong>
                      </span>
                      <span className="font-bold text-emerald-700 text-xs">
                        {elapsedPercent}%
                      </span>
                    </div>

                    {/* Timeline bar: Green portion is elapsed duration, Grey portion is remaining duration */}
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-500 rounded-l-full transition-all duration-500"
                        style={{ width: `${elapsedPercent}%` }}
                        title={`Elapsed: ${elapsedDays} days (${elapsedPercent}%)`}
                      />
                      <div
                        className="h-full bg-slate-200 rounded-r-full transition-all duration-500"
                        style={{ width: `${100 - elapsedPercent}%` }}
                        title={`Remaining: ${totalDays - elapsedDays} days (${100 - elapsedPercent}%)`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                        Elapsed ({elapsedPercent}%)
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
                        Remaining ({100 - elapsedPercent}%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Milestone Stepper */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Milestones Roadmap
                  </div>
                  {project.milestones.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-xs py-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            m.status === 'Completed' ? 'bg-emerald-500' :
                            m.status === 'In Progress' ? 'bg-blue-600' : 'bg-slate-300'
                          }`}
                        />
                        <span className="font-semibold text-slate-800">{m.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400 text-[11px] tabular-nums">{m.dueDate}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                            m.status === 'Completed' ? 'bg-emerald-50 text-emerald-700' :
                            m.status === 'In Progress' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Col: My Tasks + Weekly Hours + Team Members */}
            <div className="space-y-3">
              {/* My Tasks Snapshot */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900">My Tasks</h3>
                  <button onClick={() => handleTabChange('Tasks')} className="text-xs text-blue-600 hover:underline">
                    View All
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 bg-slate-50 rounded-lg text-center">
                    <span className="text-lg font-bold text-blue-600 block tabular-nums leading-tight">{myOpenTasksCount}</span>
                    <span className="text-[11px] text-slate-500">Open Tasks</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg text-center">
                    <span className="text-lg font-bold text-emerald-600 block tabular-nums leading-tight">{myCompletedTasksCount}</span>
                    <span className="text-[11px] text-slate-500">Completed</span>
                  </div>
                </div>
              </div>

              {/* Weekly Hours */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-900">Logged Hours</h3>
                  <button onClick={() => handleTabChange('Timesheet')} className="text-xs text-blue-600 hover:underline">
                    View Timesheet
                  </button>
                </div>
                <div className="flex items-baseline gap-2 mb-1.5">
                  <span className="text-xl font-bold text-slate-900 tabular-nums">
                    {myProjectLoggedHours.toFixed(1)} / {allocatedWeeklyHours} hrs
                  </span>
                  <span className="text-xs text-emerald-600 font-semibold">({hoursRatioPercent}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-1.5">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${hoursRatioPercent}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>My Logged: {myProjectLoggedHours.toFixed(1)} hrs</span>
                  <span>Project Total: {projectLoggedHours.toFixed(1)} hrs</span>
                </div>
              </div>

              {/* Team Members */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-bold text-slate-900">Team Members</h3>
                  <button onClick={() => handleTabChange('Team')} className="text-xs text-blue-600 hover:underline">
                    {canManageProject ? `Manage (${project.teamMembers.length})` : `View (${project.teamMembers.length})`}
                  </button>
                </div>
                {project.teamMembers.length === 0 ? (
                  <p className="text-xs text-slate-400">No team members assigned yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {project.teamMembers.map(m => (
                      <div key={m.employeeId} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar name={m.name} size="xs" />
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 block leading-tight truncate">{m.name}</span>
                            <span className="text-[10px] text-slate-400 truncate block">{m.role}</span>
                          </div>
                        </div>
                        <span className="text-slate-600 font-medium tabular-nums shrink-0">{m.allocationPercentage}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TASKS (matching mockup 20.1.1 & 20.1.2) */}
      {currentTab === 'Tasks' && (
        <ProjectTasksTab
          project={project}
          canManage={canManageProject}
          onOpenTaskDetail={t => setFullDetailTaskId(t.id)}
        />
      )}

      {/* TAB 3: TIMESHEET */}
      {currentTab === 'Timesheet' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Project Timesheets &amp; Logs</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Total Hours Logged: {projectLoggedHours.toFixed(1)} hrs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium bg-slate-50/70">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Task Name</th>
                  <th className="py-2 px-3">Work Description</th>
                  <th className="py-2 px-3">Hours</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projectTimesheets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                      No timesheet entries logged for this project yet.
                    </td>
                  </tr>
                ) : (
                  projectTimesheets.map(entry => (
                    <tr key={entry.id} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 whitespace-nowrap tabular-nums">{entry.date}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">{entry.taskName}</td>
                      <td className="py-2 px-3 text-slate-600">{entry.workDescription}</td>
                      <td className="py-2 px-3 font-bold tabular-nums whitespace-nowrap">{entry.hours.toFixed(1)} hrs</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                          {entry.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TEAM */}
      {currentTab === 'Team' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-xs font-bold text-slate-900">Assigned Team Members ({project.teamMembers.length})</h3>
              <p className="text-[11px] text-slate-500">
                {canManageProject
                  ? 'Manage project roles, allocation percentages, and team assignments'
                  : 'View assigned team members and project roles'}
              </p>
            </div>
            {canManageProject && (
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setIsAddingTeamMember(prev => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Team Member</span>
              </button>
            )}
          </div>

          {canManageProject && isAddingTeamMember && (
            <form
              onSubmit={handleAddTeamMember}
              className="p-3 bg-slate-50 rounded-xl border border-blue-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Employee / Member *</label>
                <input
                  type="text"
                  required
                  list="project-detail-employee-suggestions"
                  value={newMemberEmployeeId}
                  onChange={e => setNewMemberEmployeeId(e.target.value)}
                  placeholder="Select or type member name..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <datalist id="project-detail-employee-suggestions">
                  {unassignedEmployees.map(u => (
                    <option key={u.id} value={u.name}>
                      {u.title || u.department} ({u.email})
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Project Role *</label>
                <input
                  type="text"
                  required
                  value={newMemberRole}
                  onChange={e => setNewMemberRole(e.target.value)}
                  placeholder="e.g. Data Engineer"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Allocation % *</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={newMemberAlloc}
                  onChange={e => setNewMemberAlloc(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isMutating || !newMemberEmployeeId.trim()}
                  className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg disabled:opacity-50"
                >
                  {isMutating ? 'Adding...' : 'Assign'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingTeamMember(false)}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {project.teamMembers.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No team members assigned to this project yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {project.teamMembers.map(member => {
                const isEditingThis = editingMemberId === member.employeeId;
                return (
                  <div
                    key={member.employeeId}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar name={member.name} size="md" />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs truncate">{member.name}</div>
                          <div className="text-[11px] text-blue-600 font-medium truncate">{member.role}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                            Allocation: {member.allocationPercentage}%
                          </div>
                        </div>
                      </div>
                      {canManageProject && !isEditingThis && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemberId(member.employeeId);
                              setEditMemberRole(member.role);
                              setEditMemberAlloc(String(member.allocationPercentage));
                            }}
                            className="p-1 text-slate-400 hover:text-blue-600 rounded"
                            title="Edit Role & Allocation"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member.employeeId)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                            title="Remove Member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditingThis && canManageProject && (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <input
                          type="text"
                          value={editMemberRole}
                          onChange={e => setEditMemberRole(e.target.value)}
                          placeholder="Project role"
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={editMemberAlloc}
                            onChange={e => setEditMemberAlloc(e.target.value)}
                            className="w-20 px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                          />
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleSaveMemberEdit(member.employeeId)}
                            className="px-2.5 py-1 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
                          >
                            <Save className="w-3 h-3" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemberId(null)}
                            className="px-2 py-1 bg-slate-200 text-slate-700 rounded text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MILESTONES */}
      {currentTab === 'Milestones' && (
        <ProjectMilestonesTab
          project={project}
          canManage={canManageProject}
          onJumpToDocuments={() => handleTabChange('Documents')}
        />
      )}

      {/* TAB 6: DOCUMENTS */}
      {currentTab === 'Documents' && (
        <ProjectDocumentsTab project={project} canManage={canManageProject} />
      )}

      {/* TAB 7: JIRA ISSUES */}
      {currentTab === 'Jira Issues' && (
        <ProjectJiraIssuesTab
          project={project}
          canManage={canManageProject}
          onOpenTaskDetail={t => setFullDetailTaskId(t.id)}
        />
      )}

      {/* TAB 8: ACTIVITY */}
      {currentTab === 'Activity' && (
        <ProjectActivityTab
          project={project}
          onJumpToMilestones={() => handleTabChange('Milestones')}
        />
      )}

      {/* Modal: Edit Project */}
      {isEditingProject && canManageProject && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Edit Project Details</h3>
              <button onClick={() => setIsEditingProject(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProjectEdit} className="space-y-3 mt-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  value={editProjName}
                  onChange={e => setEditProjName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
                  <input
                    type="text"
                    required
                    list="detail-client-list"
                    value={editProjClient}
                    onChange={e => setEditProjClient(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                  <datalist id="detail-client-list">
                    {clients.map(c => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editProjStatus}
                    onChange={e => setEditProjStatus(e.target.value as Project['status'])}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editProjPriority}
                    onChange={e => setEditProjPriority(e.target.value as 'High' | 'Medium' | 'Low')}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={editProjStartDate}
                    onChange={e => setEditProjStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={editProjEndDate}
                    onChange={e => setEditProjEndDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editProjDesc}
                  onChange={e => setEditProjDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingProject(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isMutating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
