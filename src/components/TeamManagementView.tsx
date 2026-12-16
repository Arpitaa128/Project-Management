import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Project, TeamMemberAssignment } from '../types';
import { canUserAccessProject, canUserManageProject } from '../utils/projectAccess';
import { UserAvatar } from './UserAvatar';
import {
  ChevronRight,
  Edit2,
  Home,
  Search,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';

interface TeamManagementViewProps {
  onNavigate: (view: string) => void;
  onSelectProject: (projectId: string, initialTab?: string) => void;
}

export const TeamManagementView: React.FC<TeamManagementViewProps> = ({
  onNavigate,
  onSelectProject
}) => {
  const {
    currentUser,
    users,
    projects,
    addProjectMember,
    updateProjectMember,
    removeProjectMember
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

  const [activeTab, setActiveTab] = useState<'assignments' | 'capacity'>('assignments');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Assign member modal
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [assignProjectId, setAssignProjectId] = useState<string>(manageableProjects[0]?.id || '');
  const [assignMemberInput, setAssignMemberInput] = useState('');
  const [assignRole, setAssignRole] = useState('Developer');
  const [assignAllocation, setAssignAllocation] = useState('50');

  // Edit member modal
  const [editingEntry, setEditingEntry] = useState<{
    project: Project;
    member: TeamMemberAssignment;
  } | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editAllocation, setEditAllocation] = useState('50');

  const assignmentRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const rows: Array<{
      project: Project;
      member: TeamMemberAssignment;
      taskCount: number;
      canManageProj: boolean;
    }> = [];

    for (const proj of accessibleProjects) {
      if (projectFilter !== 'ALL' && proj.id !== projectFilter) continue;
      const canManageProj = canUserManageProject(proj, currentUser);
      for (const member of proj.teamMembers) {
        if (
          q &&
          !member.name.toLowerCase().includes(q) &&
          !(member.email || '').toLowerCase().includes(q) &&
          !member.role.toLowerCase().includes(q) &&
          !proj.name.toLowerCase().includes(q)
        ) {
          continue;
        }
        const taskCount = proj.tasks.filter(
          (t) =>
            t.assignedToId === member.employeeId ||
            (t.assignedToName || '').trim().toLowerCase() === member.name.trim().toLowerCase()
        ).length;
        rows.push({ project: proj, member, taskCount, canManageProj });
      }
    }
    return rows;
  }, [accessibleProjects, projectFilter, searchTerm, currentUser]);

  const capacityRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users
      .filter((u) => u.status === 'Active')
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q) ||
          u.title.toLowerCase().includes(q)
      )
      .map((u) => {
        const memberProjects = accessibleProjects.filter((p) =>
          p.teamMembers.some((m) => m.employeeId === u.id)
        );
        const totalAllocation = memberProjects.reduce((sum, p) => {
          const m = p.teamMembers.find((tm) => tm.employeeId === u.id);
          return sum + (m?.allocationPercentage || 0);
        }, 0);
        const openTasks = accessibleProjects.reduce(
          (sum, p) =>
            sum + p.tasks.filter((t) => t.assignedToId === u.id && t.status !== 'Completed').length,
          0
        );
        return { user: u, memberProjects, totalAllocation, openTasks };
      });
  }, [users, accessibleProjects, searchTerm]);

  const stats = useMemo(() => {
    const totalAssignments = assignmentRows.length;
    const uniqueMemberKeys = new Set(
      assignmentRows.map((r) => r.member.employeeId || r.member.name.toLowerCase())
    );
    const avgAllocation =
      totalAssignments > 0
        ? Math.round(
            assignmentRows.reduce((sum, r) => sum + (r.member.allocationPercentage || 0), 0) /
              totalAssignments
          )
        : 0;
    const availableUsers = capacityRows.filter((c) => c.totalAllocation < 100).length;
    return {
      totalAssignments,
      uniqueMembers: uniqueMemberKeys.size,
      avgAllocation,
      availableUsers
    };
  }, [assignmentRows, capacityRows]);

  const openAssignModal = (presetUserId?: string) => {
    setErrorMsg(null);
    setAssignProjectId(
      projectFilter !== 'ALL' && manageableProjects.some((p) => p.id === projectFilter)
        ? projectFilter
        : manageableProjects[0]?.id || ''
    );
    setAssignMemberInput(presetUserId || '');
    setAssignRole('Developer');
    setAssignAllocation('50');
    setIsAssignOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProj = manageableProjects.find((p) => p.id === assignProjectId);
    const trimmedInput = assignMemberInput.trim();
    if (!targetProj || !trimmedInput || isMutating) return;

    const alloc = Number(assignAllocation);
    if (!Number.isFinite(alloc) || alloc < 1 || alloc > 100) {
      setErrorMsg('Allocation must be between 1% and 100%.');
      return;
    }

    const lower = trimmedInput.toLowerCase();
    const matchedUser = users.find(
      (u) =>
        u.id.toLowerCase() === lower ||
        u.email.toLowerCase() === lower ||
        u.name.toLowerCase() === lower
    );

    if (
      matchedUser &&
      targetProj.teamMembers.some((m) => m.employeeId === matchedUser.id)
    ) {
      setErrorMsg(`${matchedUser.name} is already assigned to ${targetProj.name}.`);
      return;
    }

    setErrorMsg(null);
    setIsMutating(true);
    try {
      await addProjectMember(
        targetProj.id,
        matchedUser
          ? {
              employeeId: matchedUser.id,
              name: matchedUser.name,
              email: matchedUser.email,
              role: assignRole.trim() || 'Team Member',
              allocationPercentage: Math.round(alloc),
              avatar: matchedUser.avatar
            }
          : {
              employeeId: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: trimmedInput,
              email: '',
              role: assignRole.trim() || 'Team Member',
              allocationPercentage: Math.round(alloc),
              avatar: ''
            }
      );
      setIsAssignOpen(false);
      setNotice(`Assigned ${matchedUser?.name || trimmedInput} to ${targetProj.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to assign team member.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveEditMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || isMutating) return;
    const alloc = Number(editAllocation);
    if (!Number.isFinite(alloc) || alloc < 1 || alloc > 100) {
      setErrorMsg('Allocation must be between 1% and 100%.');
      return;
    }
    setErrorMsg(null);
    setIsMutating(true);
    try {
      await updateProjectMember(editingEntry.project.id, editingEntry.member.employeeId, {
        role: editRole.trim() || editingEntry.member.role,
        allocationPercentage: Math.round(alloc)
      });
      setNotice(`Updated ${editingEntry.member.name} on ${editingEntry.project.name}.`);
      setEditingEntry(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update team member.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleRemoveMember = async (project: Project, member: TeamMemberAssignment) => {
    if (isMutating) return;
    setErrorMsg(null);
    setIsMutating(true);
    try {
      await removeProjectMember(project.id, member.employeeId);
      setNotice(`Removed ${member.name} from ${project.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove team member.');
    } finally {
      setIsMutating(false);
    }
  };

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
            <span className="font-semibold text-slate-900">Team Management</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>Team Management & Allocation</span>
          </h1>
        </div>

        {!isEmployee && manageableProjects.length > 0 && (
          <button
            type="button"
            onClick={() => openAssignModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Assign Team Member</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Project Assignments</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
            {stats.totalAssignments}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Unique Members</div>
          <div className="text-xl font-bold text-blue-700 tabular-nums mt-0.5">
            {stats.uniqueMembers}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Average Allocation</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
            {stats.avgAllocation}%
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Members With Capacity</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
            {stats.availableUsers}
          </div>
        </div>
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

      {/* Filter & View Switcher */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('assignments')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              activeTab === 'assignments'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Project Assignments
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('capacity')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              activeTab === 'capacity'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Member Capacity & Workload
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
          <div className="relative min-w-[220px] max-w-xs flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search member, role, department, or project..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>

          {activeTab === 'assignments' && (
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
            >
              <option value="ALL">All Projects</option>
              {accessibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Table Content */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {activeTab === 'assignments' ? (
          assignmentRows.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <Users className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-800">No Team Assignments Found</div>
              <p className="text-xs text-slate-500">
                Assign team members to your projects to track capacity and work item ownership.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Team Member</th>
                    <th className="py-2.5 px-3">Project</th>
                    <th className="py-2.5 px-3">Project Role</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Allocation</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Assigned Items</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {assignmentRows.map(({ project, member, taskCount, canManageProj }) => (
                    <tr
                      key={`${project.id}:${member.employeeId}:${member.name}`}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={member.name} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{member.name}</div>
                            {member.email && (
                              <div className="text-[11px] text-slate-500 truncate">{member.email}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project.id, 'Team')}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {project.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{member.role}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${Math.min(100, member.allocationPercentage)}%` }}
                            />
                          </div>
                          <span className="font-mono font-semibold text-slate-800 tabular-nums w-9 text-right">
                            {member.allocationPercentage}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {taskCount}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {canManageProj ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                setEditingEntry({ project, member });
                                setEditRole(member.role);
                                setEditAllocation(String(member.allocationPercentage));
                              }}
                              title="Edit allocation and role"
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(project, member)}
                              title="Remove from project"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectProject(project.id, 'Team')}
                            className="text-[11px] font-semibold text-slate-600 hover:text-blue-600"
                          >
                            View Team
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Employee</th>
                  <th className="py-2.5 px-3">Title & Department</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Projects</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Open Work Items</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Allocation</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {capacityRows.map(({ user, memberProjects, totalAllocation, openTasks }) => (
                  <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={user.name} size="sm" role={user.role} />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{user.name}</div>
                          <div className="text-[11px] text-slate-500">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <div>{user.title}</div>
                      <div className="text-[11px] text-slate-500">{user.department}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {user.role === 'ADMIN'
                        ? 'Admin'
                        : user.role === 'PROJECT_MANAGER'
                        ? 'Project Manager'
                        : 'Employee'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {memberProjects.length}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {openTasks}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          totalAllocation > 100
                            ? 'text-rose-600'
                            : totalAllocation >= 80
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {totalAllocation}%
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {!isEmployee && manageableProjects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openAssignModal(user.id)}
                          className="px-2.5 py-1 border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700"
                        >
                          Assign to Project
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assign Member Modal */}
      {isAssignOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Assign Team Member</h2>
              <button
                type="button"
                onClick={() => setIsAssignOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
                <select
                  value={assignProjectId}
                  onChange={(e) => setAssignProjectId(e.target.value)}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Employee (Select or Type Name)
                </label>
                <input
                  type="text"
                  list="team-management-users-list"
                  required
                  value={assignMemberInput}
                  onChange={(e) => setAssignMemberInput(e.target.value)}
                  placeholder="Select employee ID, email, or type full name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
                />
                <datalist id="team-management-users-list">
                  {users
                    .filter((u) => u.status === 'Active')
                    .map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.title} ({u.email})
                      </option>
                    ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Project Role
                  </label>
                  <input
                    type="text"
                    required
                    value={assignRole}
                    onChange={(e) => setAssignRole(e.target.value)}
                    placeholder="e.g., Full-Stack Developer"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Allocation %
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={assignAllocation}
                    onChange={(e) => setAssignAllocation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold"
                >
                  {isMutating ? 'Assigning...' : 'Assign Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Edit {editingEntry.member.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditMember} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Role
                </label>
                <input
                  type="text"
                  required
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Allocation %
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={editAllocation}
                  onChange={(e) => setEditAllocation(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 tabular-nums"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold"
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
