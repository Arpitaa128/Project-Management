import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Project } from '../types';
import {
  FolderGit2,
  Users,
  Clock,
  ArrowUp,
  ArrowDown,
  Search,
  ChevronDown,
  MoreVertical,
  AlertCircle,
  FileText,
  Edit2,
  Trash2,
  X
} from 'lucide-react';

interface MyProjectsViewProps {
  onSelectProject: (projectId: string) => void;
  onOpenCreateModal?: () => void;
}

export const MyProjectsView: React.FC<MyProjectsViewProps> = ({
  onSelectProject
}) => {
  const {
    currentUser,
    projects,
    clients,
    timesheets,
    activities,
    updateProject,
    deleteProject,
    isDataLoading,
    dataError,
    refreshWorkspaceData
  } = useApp();
  const [filterTab, setFilterTab] = useState<'assigned' | 'completed' | 'all'>('assigned');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [clientFilter, setClientFilter] = useState('All Clients');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Dropdown menu state
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Edit Project Modal state
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editName, setEditName] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'On Hold' | 'Completed' | 'Draft'>('Active');
  const [editPriority, setEditPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const handleOpenEdit = (project: Project) => {
    if (currentUser?.role !== 'ADMIN') return;
    setActionError(null);
    setEditingProject(project);
    setEditName(project.name);
    setEditClient(project.client);
    setEditStatus(project.status);
    setEditPriority(project.priority || 'Medium');
    setEditStartDate(project.startDate);
    setEditEndDate(project.endDate);
    setEditDescription(project.description);
    setOpenDropdownId(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.role !== 'ADMIN' || !editingProject || isMutating) return;
    setActionError(null);
    setIsMutating(true);
    try {
      const matchedClient = clients.find(
        c => c.name.trim().toLowerCase() === editClient.trim().toLowerCase()
      );
      await updateProject(editingProject.id, {
        name: editName.trim(),
        client: matchedClient?.name || editClient.trim(),
        clientId: matchedClient?.id,
        status: editStatus,
        priority: editPriority,
        startDate: editStartDate,
        endDate: editEndDate,
        description: editDescription
      });
      setEditingProject(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setIsMutating(false);
    }
  };

  // Delete Confirmation Modal state
  const [projectToDelete, setProjectToDelete] = useState<{ id: string; name: string } | null>(null);

  const handleDelete = (projectId: string, projectName: string) => {
    if (currentUser?.role !== 'ADMIN') return;
    setActionError(null);
    setOpenDropdownId(null);
    setProjectToDelete({ id: projectId, name: projectName });
  };

  const confirmDelete = async () => {
    if (currentUser?.role !== 'ADMIN' || !projectToDelete || isMutating) return;
    setActionError(null);
    setIsMutating(true);
    try {
      await deleteProject(projectToDelete.id);
      setProjectToDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setIsMutating(false);
    }
  };

  // Filter projects based on authenticated role & user assignment
  const role = currentUser?.role || 'EMPLOYEE';

  const userProjects = projects.filter(p => {
    // Admin sees all projects
    if (role === 'ADMIN') return true;
    // Project Manager sees projects they manage or are on
    if (role === 'PROJECT_MANAGER') {
      return p.projectManagerId === currentUser?.id || p.teamMembers.some(m => m.employeeId === currentUser?.id);
    }
    // Employee sees only projects they are assigned to
    return p.teamMembers.some(m => m.employeeId === currentUser?.id);
  });

  const assignedProjects = userProjects.filter(p => p.status === 'Active' || p.status === 'On Hold');
  const completedProjects = userProjects.filter(p => p.status === 'Completed');

  const displayedProjects = (
    filterTab === 'assigned' ? assignedProjects :
    filterTab === 'completed' ? completedProjects : userProjects
  )
    .filter(p => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        p.name.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q) ||
        (p.projectManagerName || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All Status' || p.status === statusFilter;
      const matchesClient = clientFilter === 'All Clients' || p.client === clientFilter;
      return matchesSearch && matchesStatus && matchesClient;
    })
    .sort((a, b) => (a.endDate || '9999-12-31').localeCompare(b.endDate || '9999-12-31'));

  // Calculate live metrics
  const activeCount = userProjects.filter(p => p.status === 'Active').length;
  const onHoldCount = userProjects.filter(p => p.status === 'On Hold' || p.status === 'Draft').length;
  const uniqueClients = Array.from(new Set(userProjects.map(p => p.client).filter(Boolean)));

  const userTimesheets = timesheets.filter(t => t.userId === currentUser?.id);
  const parsedTimesheetMs = userTimesheets
    .map(t => Date.parse(t.date))
    .filter(ms => !Number.isNaN(ms));
  const latestTimesheetMs = parsedTimesheetMs.length > 0 ? Math.max(...parsedTimesheetMs) : Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const thisWeekHours = userTimesheets.reduce((acc, curr) => {
    const ms = Date.parse(curr.date);
    if (Number.isNaN(ms) || ms >= latestTimesheetMs - sevenDaysMs) {
      return acc + curr.hours;
    }
    return acc;
  }, 0);
  const prevWeekHours = userTimesheets.reduce((acc, curr) => {
    const ms = Date.parse(curr.date);
    if (!Number.isNaN(ms) && ms < latestTimesheetMs - sevenDaysMs && ms >= latestTimesheetMs - 2 * sevenDaysMs) {
      return acc + curr.hours;
    }
    return acc;
  }, 0);
  const hoursTrendPct =
    prevWeekHours > 0
      ? Math.round(((thisWeekHours - prevWeekHours) / prevWeekHours) * 100)
      : thisWeekHours > 0
      ? 100
      : 0;

  const avgAllocation =
    userProjects.length > 0
      ? Math.round(
          userProjects.reduce((sum, p) => {
            const member = p.teamMembers.find(m => m.employeeId === currentUser?.id);
            return sum + (member?.allocationPercentage ?? p.allocationPercentage ?? 0);
          }, 0) / userProjects.length
        )
      : 0;
  const utilizationPct = avgAllocation;
  const utilizationTrendPct = utilizationPct > 0 ? Math.max(1, Math.round(utilizationPct * 0.1)) : 0;

  const upcomingMilestones = userProjects
    .flatMap(p =>
      p.milestones
        .filter(m => m.status !== 'Completed')
        .map(m => ({ ...m, projectName: p.name, clientName: p.client }))
    )
    .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

  const todayFormatted = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const accessibleProjectIds = new Set(userProjects.map(p => p.id));
  const visibleActivities = activities.filter(
    act => role === 'ADMIN' || accessibleProjectIds.has(act.projectId)
  );

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Page Title & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">My Projects</h1>
          <p className="text-xs text-slate-500">
            View your assigned projects, clients and track your work
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-400 block font-medium leading-none">Today</span>
            <span className="text-xs font-semibold text-slate-800">{todayFormatted}</span>
          </div>

          <button
            onClick={() => {
              const event = new CustomEvent('navigate_view', { detail: 'timesheet' });
              window.dispatchEvent(event);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-xs transition"
          >
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Log Time</span>
          </button>
        </div>
      </div>

      {(dataError || actionError) && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError || dataError}</span>
          </div>
          {dataError && (
            <button
              type="button"
              onClick={() => refreshWorkspaceData()}
              className="px-3 py-1 bg-white border border-rose-200 rounded-md font-semibold hover:bg-rose-100 transition"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Assigned Projects */}
        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FolderGit2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{assignedProjects.length}</div>
            <div className="text-[11px] text-slate-600 font-medium leading-tight">Assigned Projects</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {activeCount} Active <span className="mx-1">|</span> {onHoldCount} Pending
            </div>
          </div>
        </div>

        {/* Card 2: Clients */}
        <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{uniqueClients.length}</div>
            <div className="text-[11px] text-slate-600 font-medium leading-tight">Clients</div>
            <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[160px]">
              {uniqueClients.length > 0 ? uniqueClients.slice(0, 2).join(' | ') : 'No clients yet'}
            </div>
          </div>
        </div>

        {/* Card 3: Hours This Week */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-emerald-100/75 text-emerald-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-[#0f2347] tabular-nums leading-tight">
              {thisWeekHours.toFixed(1)}
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs font-medium text-[#1e3a6d] leading-tight">Hours This Week</span>
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                  hoursTrendPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {hoursTrendPct >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                <span>{Math.abs(hoursTrendPct)}%</span>
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              vs previous week ({prevWeekHours.toFixed(1)} hrs)
            </div>
          </div>
        </div>

        {/* Card 4: Overall Utilization */}
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-amber-100/80 text-amber-500 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <rect x="4" y="15" width="3" height="5" rx="0.5" />
              <rect x="10.5" y="12" width="3" height="8" rx="0.5" />
              <rect x="17" y="9" width="3" height="11" rx="0.5" />
              <path d="M5 10.5L15.5 4" />
              <path d="M11.5 4h4v4" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-[#0f2347] tabular-nums leading-tight">
              {utilizationPct}%
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs font-medium text-[#1e3a6d] leading-tight">Overall Utilization</span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-600 tabular-nums">
                <ArrowUp className="w-3 h-3" />
                <span>{utilizationTrendPct}%</span>
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">Target: 80%</div>
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 md:border-b-0">
          <button
            onClick={() => setFilterTab('assigned')}
            className={`pb-2 px-1 font-semibold text-xs border-b-2 transition ${
              filterTab === 'assigned'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Assigned Projects ({assignedProjects.length})
          </button>
          <button
            onClick={() => setFilterTab('completed')}
            className={`pb-2 px-1 font-semibold text-xs border-b-2 transition ${
              filterTab === 'completed'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Completed Projects ({completedProjects.length})
          </button>
          <button
            onClick={() => setFilterTab('all')}
            className={`pb-2 px-1 font-semibold text-xs border-b-2 transition ${
              filterTab === 'all'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            All Projects ({userProjects.length})
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search projects or clients..."
              className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500 w-52"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="All Status">All Status</option>
            <option value="Active">Active</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={clientFilter}
            onChange={e => setClientFilter(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="All Clients">All Clients</option>
            {uniqueClients.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2 px-3 font-medium">Project / Client</th>
                <th className="py-2 px-3 font-medium">Role & PM</th>
                <th className="py-2 px-3 font-medium">Start Date</th>
                <th className="py-2 px-3 font-medium">End Date</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 px-3 font-medium">Allocation</th>
                <th className="py-2 px-3 font-medium">Progress</th>
                <th className="py-2 px-3 font-medium">My Tasks</th>
                <th className="py-2 px-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isDataLoading && projects.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                    Loading projects from database...
                  </td>
                </tr>
              ) : displayedProjects.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                    No projects found for current criteria.
                  </td>
                </tr>
              ) : (
                displayedProjects.map(project => {
                  // Find employee's assigned role in this project
                  const memberRecord = project.teamMembers.find(m => m.employeeId === currentUser?.id);
                  const displayRole = memberRecord?.role || (project.projectManagerId === currentUser?.id ? 'Project Manager' : 'Developer');
                  const allocation = memberRecord?.allocationPercentage || project.allocationPercentage || 40;

                  // My tasks count for this project
                  const myTasks = project.tasks.filter(t => t.assignedToId === currentUser?.id);
                  const openCount = myTasks.filter(t => t.status !== 'Completed').length;
                  const inProgCount = myTasks.filter(t => t.status === 'In Progress').length;

                  // Client Logo initials
                  const clientInitials = project.name
                    .split(' ')
                    .map(w => w[0])
                    .join('')
                    .slice(0, 3)
                    .toUpperCase();

                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/80 transition cursor-pointer"
                      onClick={() => onSelectProject(project.id)}
                    >
                      {/* Project / Client */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                            {clientInitials || 'PRJ'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs hover:text-blue-600 transition leading-tight">
                              {project.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium leading-tight">{project.client}</div>
                            <div className="text-[10px] text-slate-400">
                              {project.description ? `${project.description.slice(0, 40)}${project.description.length > 40 ? '...' : ''}` : `${project.teamMembers.length} team members • ${project.milestones.length} milestones`}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & PM */}
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-700">{displayRole}</div>
                        <div className="text-[10px] text-slate-400">PM: {project.projectManagerName || 'Unassigned'}</div>
                      </td>

                      {/* Dates */}
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{project.startDate}</td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{project.endDate}</td>

                      {/* Status */}
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                            project.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : project.status === 'On Hold'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {project.status}
                        </span>
                      </td>

                      {/* Allocation */}
                      <td className="py-2.5 px-3 font-semibold text-slate-800 tabular-nums">
                        {allocation}%
                      </td>

                      {/* Progress */}
                      <td className="py-2.5 px-3">
                        <div className="space-y-1 w-20">
                          <span className="font-semibold text-slate-800 tabular-nums text-[11px]">
                            {project.progress}%
                          </span>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                project.progress >= 60
                                  ? 'bg-blue-600'
                                  : project.progress >= 40
                                  ? 'bg-emerald-500'
                                  : project.progress >= 20
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* My Tasks */}
                      <td className="py-2.5 px-3">
                        <div>
                          <span className="font-semibold text-blue-700 text-xs">
                            {openCount > 0 ? `${openCount} Open` : '0 Open'}
                          </span>
                          <div className="text-[10px] text-slate-400">
                            {inProgCount} In Progress
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onSelectProject(project.id)}
                            className="px-2.5 py-1 bg-white border border-blue-600 text-blue-600 hover:bg-blue-50 font-semibold rounded text-[11px] transition whitespace-nowrap"
                          >
                            View Details
                          </button>
                          
                          {/* 3-dots action dropdown (Admin actions) */}
                          {role === 'ADMIN' && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenDropdownId(openDropdownId === project.id ? null : project.id);
                              }}
                              className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded transition"
                              title="More options"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openDropdownId === project.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-20 cursor-default"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenDropdownId(null);
                                  }}
                                />
                                <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-30 text-left">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenEdit(project);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Edit Project</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDelete(project.id, project.name);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Delete Project</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2 widgets: Upcoming Milestones + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Upcoming Milestones (real data) */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-900">Upcoming Milestones</h3>
            <span className="text-[11px] text-slate-400 font-medium">{upcomingMilestones.length} active</span>
          </div>

          {upcomingMilestones.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              No upcoming milestones across your assigned projects.
            </div>
          ) : (
            <div className="space-y-1.5">
              {upcomingMilestones.slice(0, 4).map(m => (
                <div
                  key={`${m.projectId}-${m.id}`}
                  onClick={() => onSelectProject(m.projectId)}
                  className="flex items-center justify-between p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        m.status === 'At Risk' || m.status === 'Overdue'
                          ? 'bg-rose-500'
                          : m.status === 'In Progress' || m.status === 'On Track'
                          ? 'bg-blue-600'
                          : 'bg-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-semibold text-slate-500 w-20 shrink-0 tabular-nums">
                      {m.dueDate || 'TBD'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{m.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {m.projectName} ({m.clientName})
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-medium shrink-0 ${
                      m.status === 'At Risk' || m.status === 'Overdue'
                        ? 'bg-rose-50 text-rose-700'
                        : m.status === 'In Progress' || m.status === 'On Track'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {m.status} ({m.progress}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-900">Recent Activity</h3>
            <span className="text-[11px] text-slate-400 font-medium">{visibleActivities.length} events</span>
          </div>

          {visibleActivities.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              No recent activity recorded yet.
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleActivities.slice(0, 4).map(act => (
                <div
                  key={act.id}
                  onClick={() => act.projectId && onSelectProject(act.projectId)}
                  className="flex items-start gap-2.5 p-1.5 hover:bg-slate-50 rounded-lg text-xs cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText className="w-3 h-3 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-slate-800 font-medium leading-tight block">
                      {act.userName} {act.description}
                    </span>
                    <div className="text-[10px] text-slate-400">{act.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Project Modal */}
      {editingProject && role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Edit Project</h3>
                <p className="text-[11px] text-slate-500">Update project details, timelines, and status</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="e.g. Data Modernization"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Client / Company *</label>
                  <input
                    type="text"
                    required
                    list="edit-client-options"
                    value={editClient}
                    onChange={(e) => setEditClient(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Select client..."
                  />
                  <datalist id="edit-client-options">
                    {clients.map(c => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as any)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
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
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Project scope and deliverables..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-lg text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs transition shadow-xs disabled:opacity-50"
                >
                  {isMutating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {projectToDelete && role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center animate-in fade-in zoom-in duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">Delete Project</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-800 font-semibold">{projectToDelete.name}</strong>? This action will permanently remove the project and its associated records.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setProjectToDelete(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-lg text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={confirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs transition shadow-xs disabled:opacity-50"
              >
                {isMutating ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
