import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Milestone, Project } from '../../types';
import { UserAvatar } from '../UserAvatar';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  FileSpreadsheet,
  FileText,
  Flag,
  MoreVertical,
  PlayCircle,
  Plus,
  Trash2,
  X
} from 'lucide-react';

interface ProjectMilestonesTabProps {
  project: Project;
  canManage: boolean;
  onJumpToDocuments: () => void;
}

const MS_STATUS_STYLE: Record<string, { badge: string; dot: string; label: string }> = {
  Completed: { badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', label: 'Completed' },
  'In Progress': { badge: 'bg-blue-50 text-blue-700', dot: 'bg-blue-600', label: 'In Progress' },
  'On Track': { badge: 'bg-blue-50 text-blue-700', dot: 'bg-blue-600', label: 'In Progress' },
  'Not Started': { badge: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500', label: 'Not Started' },
  Planned: { badge: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500', label: 'Not Started' },
  Overdue: { badge: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500', label: 'Overdue' },
  'At Risk': { badge: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500', label: 'Overdue' }
};

function formatMsDate(val?: string): string {
  if (!val) return '—';
  const parsed = new Date(val.includes('T') ? val : `${val}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function normalizeStatusKey(status: Milestone['status']): 'Completed' | 'In Progress' | 'Not Started' | 'Overdue' {
  if (status === 'Completed') return 'Completed';
  if (status === 'In Progress' || status === 'On Track') return 'In Progress';
  if (status === 'Overdue' || status === 'At Risk') return 'Overdue';
  return 'Not Started';
}

export const ProjectMilestonesTab: React.FC<ProjectMilestonesTabProps> = ({
  project,
  canManage,
  onJumpToDocuments
}) => {
  const { currentUser, users, addMilestone, updateMilestone, deleteMilestone } = useApp();

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMs, setEditingMs] = useState<Milestone | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formStatus, setFormStatus] = useState<Milestone['status']>('Not Started');
  const [formProgress, setFormProgress] = useState('0');
  const [formOwnerId, setFormOwnerId] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const list = project.milestones;
    const total = list.length;
    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;
    let overdue = 0;

    for (const m of list) {
      const key = normalizeStatusKey(m.status);
      if (key === 'Completed') completed += 1;
      else if (key === 'In Progress') inProgress += 1;
      else if (key === 'Overdue') overdue += 1;
      else notStarted += 1;
    }

    const overallPct =
      total > 0
        ? Math.round(
            list.reduce((sum, m) => sum + (m.status === 'Completed' ? 100 : m.progress || 0), 0) / total
          )
        : 0;

    return { total, completed, inProgress, notStarted, overdue, overallPct };
  }, [project.milestones]);

  const upcomingMilestones = useMemo(() => {
    return project.milestones.filter((m) => normalizeStatusKey(m.status) !== 'Completed');
  }, [project.milestones]);

  const keyDocuments = project.documents || [];

  const openAddModal = () => {
    setErrorMsg(null);
    setEditingMs(null);
    setFormName('');
    setFormDesc('');
    setFormStartDate(new Date().toISOString().split('T')[0]);
    setFormDueDate(project.endDate || '');
    setFormStatus('Not Started');
    setFormProgress('0');
    setFormOwnerId(project.teamMembers[0]?.employeeId || currentUser?.id || '');
    setIsModalOpen(true);
  };

  const openEditModal = (m: Milestone) => {
    setErrorMsg(null);
    setEditingMs(m);
    setFormName(m.name);
    setFormDesc(m.description || '');
    setFormStartDate(m.startDate || '');
    setFormDueDate(m.dueDate || '');
    setFormStatus(m.status);
    setFormProgress(String(m.progress ?? 0));
    setFormOwnerId(m.ownerId || project.teamMembers[0]?.employeeId || '');
    setOpenMenuId(null);
    setIsModalOpen(true);
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || isMutating) return;
    setIsMutating(true);
    setErrorMsg(null);
    try {
      const ownerObj =
        project.teamMembers.find((m) => m.employeeId === formOwnerId) ||
        users.find((u) => u.id === formOwnerId);

      if (editingMs) {
        await updateMilestone(project.id, editingMs.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          startDate: formStartDate,
          dueDate: formDueDate,
          status: formStatus,
          progress: formStatus === 'Completed' ? 100 : Math.max(0, Math.min(100, Number(formProgress) || 0)),
          ownerId: formOwnerId || editingMs.ownerId,
          ownerName: ownerObj?.name || editingMs.ownerName,
          ownerAvatar: ownerObj?.avatar || editingMs.ownerAvatar
        });
      } else {
        await addMilestone(project.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          startDate: formStartDate,
          dueDate: formDueDate || project.endDate,
          ownerId: formOwnerId || currentUser?.id,
          ownerName: ownerObj?.name || currentUser?.name
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save milestone.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleQuickStatus = async (m: Milestone, nextStatus: Milestone['status']) => {
    setOpenMenuId(null);
    const nextProgress =
      nextStatus === 'Completed' ? 100 : nextStatus === 'In Progress' ? Math.max(25, m.progress || 50) : m.progress;
    await updateMilestone(project.id, m.id, { status: nextStatus, progress: nextProgress });
  };

  const handleDeleteMs = async (milestoneId: string) => {
    setOpenMenuId(null);
    await deleteMilestone(project.id, milestoneId);
  };

  const docIconBadge = (type: string) => {
    if (type === 'XLSX') return { bg: 'bg-emerald-50 text-emerald-600', Icon: FileSpreadsheet };
    if (type === 'DOCX') return { bg: 'bg-blue-50 text-blue-600', Icon: FileText };
    return { bg: 'bg-rose-50 text-rose-600', Icon: FileText };
  };

  return (
    <div className="space-y-3">
      {errorMsg && (
        <div className="px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left 8 Columns: 5 KPI Cards + Milestone Timeline + Milestones Table */}
        <div className="lg:col-span-8 space-y-3">
          {/* 5 KPI Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Flag className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.total}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">Total Milestones</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.completed}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">Completed</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <PlayCircle className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.inProgress}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">In Progress</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.notStarted}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">Not Started</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.overdue}</div>
                <div className="text-[10px] text-slate-500 font-medium truncate">Overdue</div>
              </div>
            </div>
          </div>

          {/* Milestone Timeline Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900">Milestone Timeline</h3>
            {project.milestones.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Add milestones below to visualize your delivery roadmap.
              </div>
            ) : (
              <div className="overflow-x-auto pb-1">
                <div className="relative flex items-start justify-between min-w-[560px] pt-2">
                  <div className="absolute top-4 left-8 right-8 h-0.5 bg-slate-200" />
                  {project.milestones.map((m, idx) => {
                    const key = normalizeStatusKey(m.status);
                    const isDone = key === 'Completed';
                    const isActive = key === 'In Progress';
                    const isOverdue = key === 'Overdue';
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => canManage && openEditModal(m)}
                        className="relative z-10 flex flex-col items-center text-center flex-1 px-1.5 group"
                      >
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition ${
                            isDone
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : isActive
                              ? 'bg-blue-600 border-blue-200 text-white ring-2 ring-blue-100'
                              : isOverdue
                              ? 'bg-rose-500 border-rose-200 text-white'
                              : 'bg-slate-200 border-slate-200 text-transparent'
                          }`}
                        >
                          {isDone ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 mt-2">
                          {m.milestoneNumber || `M${idx + 1}`}
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 group-hover:text-blue-600 leading-tight mt-0.5 line-clamp-2">
                          {m.name}
                        </span>
                        <span className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                          {formatMsDate(m.dueDate)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Milestones Table Card */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900">
                Milestones ({project.milestones.length})
              </h3>
              {canManage && (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="h-7 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Milestone</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2 px-2.5">#</th>
                    <th className="py-2 px-2.5">Milestone Name</th>
                    <th className="py-2 px-2.5">Description</th>
                    <th className="py-2 px-2.5 whitespace-nowrap">Start Date</th>
                    <th className="py-2 px-2.5 whitespace-nowrap">Due Date</th>
                    <th className="py-2 px-2.5">Status</th>
                    <th className="py-2 px-2.5">Progress</th>
                    <th className="py-2 px-2.5">Owner</th>
                    <th className="py-2 px-2.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {project.milestones.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-slate-400">
                        No milestones added to this project yet.
                      </td>
                    </tr>
                  ) : (
                    project.milestones.map((m, idx) => {
                      const statusKey = normalizeStatusKey(m.status);
                      const style = MS_STATUS_STYLE[statusKey] || MS_STATUS_STYLE['Not Started'];
                      const pct = statusKey === 'Completed' ? 100 : m.progress || 0;
                      const ownerDisplay = m.ownerName || project.projectManagerName || 'Unassigned';

                      return (
                        <tr key={m.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-2 px-2.5 font-semibold text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap">{m.name}</td>
                          <td className="py-2 px-2.5 text-slate-600 max-w-[180px]">
                            <div className="line-clamp-1" title={m.description}>
                              {m.description || 'Milestone delivery checkpoint'}
                            </div>
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap tabular-nums">
                            {formatMsDate(m.startDate)}
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap tabular-nums">
                            {formatMsDate(m.dueDate)}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${style.badge}`}>
                              {style.label}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct === 100 ? 'bg-emerald-500' : 'bg-blue-600'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-semibold text-slate-700 tabular-nums">{pct}%</span>
                            </div>
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <UserAvatar name={ownerDisplay} size="xs" />
                              <span className="text-slate-700">{ownerDisplay}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center relative">
                            <button
                              type="button"
                              onClick={() => setOpenMenuId((curr) => (curr === m.id ? null : m.id))}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                            {openMenuId === m.id && (
                              <div className="absolute right-5 top-9 z-30 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-xs">
                                {canManage ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(m)}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Edit Milestone</span>
                                    </button>
                                    {statusKey !== 'Completed' && (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickStatus(m, 'Completed')}
                                        className="w-full px-3 py-1.5 hover:bg-emerald-50 text-emerald-700 flex items-center gap-2"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Mark Completed</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMs(m.id)}
                                      className="w-full px-3 py-1.5 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete</span>
                                    </button>
                                  </>
                                ) : (
                                  <div className="px-3 py-1.5 text-slate-400">Read-only access</div>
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
        </div>

        {/* Right 4 Columns: Overall Milestone Progress, Upcoming Milestones, Key Documents */}
        <div className="lg:col-span-4 space-y-3">
          {/* Overall Milestone Progress */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900">Overall Milestone Progress</h3>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${stats.overallPct}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-900 tabular-nums">{stats.overallPct}%</span>
            </div>

            <div className="space-y-1.5 pt-1 text-xs">
              {[
                { label: 'Completed', count: stats.completed, dot: 'bg-emerald-500' },
                { label: 'In Progress', count: stats.inProgress, dot: 'bg-blue-600' },
                { label: 'Not Started', count: stats.notStarted, dot: 'bg-violet-500' },
                { label: 'Overdue', count: stats.overdue, dot: 'bg-rose-500' }
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                    <span>{row.label}</span>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Milestones */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Upcoming Milestones</h3>
              {canManage && (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  + Add
                </button>
              )}
            </div>
            {upcomingMilestones.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">All milestones are completed.</p>
            ) : (
              <div className="space-y-2">
                {upcomingMilestones.slice(0, 4).map((m) => {
                  const key = normalizeStatusKey(m.status);
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-2.5 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                            key === 'In Progress'
                              ? 'bg-blue-100 text-blue-600'
                              : key === 'Overdue'
                              ? 'bg-rose-100 text-rose-600'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            Due: {formatMsDate(m.dueDate)}
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-slate-800 tabular-nums shrink-0">{m.progress || 0}%</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Key Documents */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Key Documents</h3>
              <button
                type="button"
                onClick={onJumpToDocuments}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All
              </button>
            </div>
            {keyDocuments.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">No documents uploaded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {keyDocuments.slice(0, 4).map((doc) => {
                  const { bg, Icon } = docIconBadge(doc.type);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={onJumpToDocuments}
                      className="w-full flex items-center gap-2.5 text-left p-1 -mx-1 rounded-lg hover:bg-slate-50 transition"
                    >
                      <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-blue-600 truncate">{doc.name}</div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {doc.size} | {doc.uploadedDate}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Milestone Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 border border-slate-200 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingMs ? `Edit Milestone — ${editingMs.name}` : 'Add New Milestone'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMilestone} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Milestone Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. UAT & Training"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Scope and deliverables..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              {editingMs && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as Milestone['status'])}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Overdue">Overdue</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Progress (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formProgress}
                      onChange={(e) => setFormProgress(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs tabular-nums"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Owner</label>
                <select
                  value={formOwnerId}
                  onChange={(e) => setFormOwnerId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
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
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  {editingMs ? 'Save Changes' : 'Create Milestone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
