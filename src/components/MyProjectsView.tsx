import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Project } from '../types';
import { canUserAccessProject } from '../utils/projectAccess';
import { CreateProjectModal } from './CreateProjectModal';
import {
  Home,
  ChevronRight,
  Folder,
  Search,
  LayoutGrid,
  List,
  Plus,
  Layers,
  CheckCircle2,
  Flag,
  AlertCircle,
  XCircle,
  CheckSquare,
  MoreHorizontal,
  Calendar,
  Users,
  BarChart2,
  AlertTriangle,
  Edit2,
  Trash2,
  X,
  Eye
} from 'lucide-react';

interface MyProjectsViewProps {
  onSelectProject: (projectId: string) => void;
}

type ProjectHealth = 'On Track' | 'At Risk' | 'Delayed' | 'Completed';
type KpiFilter = 'all' | 'active' | 'on_track' | 'at_risk' | 'delayed' | 'completed';

const BADGE_COLORS = [
  'bg-[#7c3aed]',
  'bg-[#1665ff]',
  'bg-[#15803d]',
  'bg-[#db2777]',
  'bg-[#0284c7]',
  'bg-[#4f46e5]'
];

const PROGRESS_BAR_COLORS = [
  'bg-[#16a34a]',
  'bg-[#1665ff]',
  'bg-[#f59e0b]',
  'bg-[#7c3aed]',
  'bg-[#0284c7]'
];

const AVATAR_BG_COLORS = [
  'bg-[#1d4ed8]',
  'bg-[#0f172a]',
  'bg-[#7c3aed]',
  'bg-[#db2777]',
  'bg-[#0e7490]',
  'bg-[#15803d]'
];

function getProjectKey(name: string): string {
  const words = name
    .replace(/&/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'PRJ';
  const first = words[0].replace(/[^A-Za-z0-9]/g, '');
  if (first.length >= 2 && first.length <= 4 && first === first.toUpperCase()) {
    return first;
  }
  if (words.length >= 2) {
    return words
      .map(w => w.replace(/[^A-Za-z0-9]/g, '')[0] || '')
      .join('')
      .slice(0, 3)
      .toUpperCase();
  }
  return first.slice(0, 3).toUpperCase() || 'PRJ';
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function formatDisplayDate(raw?: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '—';
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let dt: Date;
  if (match) {
    dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  } else {
    const parsed = Date.parse(clean);
    if (Number.isNaN(parsed)) return clean;
    dt = new Date(parsed);
  }
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  });
}

function getProjectHealth(project: Project): ProjectHealth {
  if (project.status === 'Completed' || project.progress >= 100) {
    return 'Completed';
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let endMs = Number.NaN;
  if (project.endDate) {
    const match = project.endDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      endMs = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
    } else {
      endMs = Date.parse(project.endDate);
    }
  }

  const hasOverdueTask = project.tasks.some(t => t.status === 'Overdue');
  const hasOverdueMilestone = project.milestones.some(m => m.status === 'Overdue');
  const isPastDeadline = !Number.isNaN(endMs) && endMs < today.getTime() && project.progress < 100;

  if (hasOverdueTask || hasOverdueMilestone || isPastDeadline) {
    return 'Delayed';
  }

  const hasAtRiskMilestone = project.milestones.some(m => m.status === 'At Risk');
  const daysRemaining = !Number.isNaN(endMs)
    ? (endMs - today.getTime()) / (1000 * 60 * 60 * 24)
    : Number.POSITIVE_INFINITY;
  const isTightDeadline = daysRemaining >= 0 && daysRemaining <= 14 && project.progress < 65;

  if (project.status === 'On Hold' || hasAtRiskMilestone || isTightDeadline) {
    return 'At Risk';
  }

  return 'On Track';
}

function renderHealthBadge(health: ProjectHealth) {
  if (health === 'On Track') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>On Track</span>
      </span>
    );
  }
  if (health === 'At Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>At Risk</span>
      </span>
    );
  }
  if (health === 'Delayed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
        <span>Delayed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
      <span>Completed</span>
    </span>
  );
}

export const MyProjectsView: React.FC<MyProjectsViewProps> = ({
  onSelectProject
}) => {
  const {
    currentUser,
    projects,
    clients,
    updateProject,
    deleteProject,
    isDataLoading,
    dataError,
    refreshWorkspaceData
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [bottomTab, setBottomTab] = useState<'list' | 'analytics'>('list');
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>('all');
  const [clientFilter, setClientFilter] = useState('All Clients');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Dropdown menu state (unique keys for cards vs table rows)
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);

  // Edit Project Modal state
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editName, setEditName] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'On Hold' | 'Completed' | 'Draft'>('Active');
  const [editPriority, setEditPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Delete Confirmation Modal state
  const [projectToDelete, setProjectToDelete] = useState<{ id: string; name: string } | null>(null);

  // Create New Project Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createSuccessMessage, setCreateSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!createSuccessMessage) return;
    const timer = window.setTimeout(() => {
      setCreateSuccessMessage(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [createSuccessMessage]);

  const handleOpenCreateModal = () => {
    if (currentUser?.role !== 'ADMIN') return;
    setActionError(null);
    setCreateSuccessMessage(null);
    setIsCreateModalOpen(true);
  };

  const navigateToAppView = (path: string) => {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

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
    setOpenDropdownKey(null);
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

  const handleDelete = (projectId: string, projectName: string) => {
    if (currentUser?.role !== 'ADMIN') return;
    setActionError(null);
    setOpenDropdownKey(null);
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

  // Strict role-based & per-account project scoping
  const userProjects = useMemo(
    () => projects.filter(p => canUserAccessProject(p, currentUser)),
    [projects, currentUser]
  );

  const enrichedProjects = useMemo(
    () =>
      userProjects.map(project => ({
        project,
        health: getProjectHealth(project),
        key: getProjectKey(project.name)
      })),
    [userProjects]
  );

  const uniqueClients = useMemo(
    () => Array.from(new Set(userProjects.map(p => p.client).filter(Boolean))),
    [userProjects]
  );

  const metrics = useMemo(() => {
    const total = enrichedProjects.length;
    const active = enrichedProjects.filter(item => item.project.status === 'Active').length;
    const onTrack = enrichedProjects.filter(item => item.health === 'On Track').length;
    const atRisk = enrichedProjects.filter(item => item.health === 'At Risk').length;
    const delayed = enrichedProjects.filter(item => item.health === 'Delayed').length;
    const completed = enrichedProjects.filter(item => item.health === 'Completed').length;
    return { total, active, onTrack, atRisk, delayed, completed };
  }, [enrichedProjects]);

  const displayedProjects = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedProjects.filter(({ project, health, key }) => {
      const matchesSearch =
        !q ||
        project.name.toLowerCase().includes(q) ||
        project.client.toLowerCase().includes(q) ||
        key.toLowerCase().includes(q) ||
        (project.description || '').toLowerCase().includes(q) ||
        (project.projectManagerName || '').toLowerCase().includes(q);

      const matchesClient = clientFilter === 'All Clients' || project.client === clientFilter;

      let matchesKpi = true;
      if (kpiFilter === 'active') matchesKpi = project.status === 'Active';
      else if (kpiFilter === 'on_track') matchesKpi = health === 'On Track';
      else if (kpiFilter === 'at_risk') matchesKpi = health === 'At Risk';
      else if (kpiFilter === 'delayed') matchesKpi = health === 'Delayed';
      else if (kpiFilter === 'completed') matchesKpi = health === 'Completed';

      return matchesSearch && matchesClient && matchesKpi;
    });
  }, [enrichedProjects, searchTerm, clientFilter, kpiFilter]);

  const analyticsStats = useMemo(() => {
    const scopedHoursByProject = new Map<string, number>();
    let totalLoggedHours = 0;

    userProjects.forEach(p => {
      const relevantTasks =
        currentUser?.role === 'EMPLOYEE'
          ? p.tasks.filter(t => t.assignedToId === currentUser.id)
          : p.tasks;
      const projHours = relevantTasks.reduce((sum, t) => sum + (Number(t.loggedHours) || 0), 0);
      totalLoggedHours += projHours;
      scopedHoursByProject.set(p.id, projHours);
    });

    const totalWorkItems = userProjects.reduce(
      (sum, p) => sum + p.tasks.length + p.milestones.length,
      0
    );
    const completedTasks = userProjects.reduce(
      (sum, p) => sum + p.tasks.filter(t => t.status === 'Completed').length,
      0
    );
    const avgProgress =
      userProjects.length > 0
        ? Math.round(userProjects.reduce((sum, p) => sum + p.progress, 0) / userProjects.length)
        : 0;

    return {
      totalLoggedHours,
      totalWorkItems,
      completedTasks,
      avgProgress,
      scopedHoursByProject
    };
  }, [userProjects, currentUser]);

  const toggleKpiFilter = (target: KpiFilter) => {
    setKpiFilter(prev => (prev === target ? 'all' : target));
  };

  const hasActiveFilters = kpiFilter !== 'all' || searchTerm.trim() !== '' || clientFilter !== 'All Clients';

  const getProjectMembersForCard = (project: Project) => {
    if (project.teamMembers.length > 0) {
      return project.teamMembers.map(m => ({
        id: m.employeeId || m.name,
        name: m.name
      }));
    }
    if (project.projectManagerName) {
      return [{ id: project.projectManagerId || 'pm', name: project.projectManagerName }];
    }
    return [];
  };

  const renderActionPopover = (project: Project, menuKey: string) => {
    const isOpen = openDropdownKey === menuKey;
    return (
      <div className="relative" onClick={e => e.stopPropagation()}>
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setOpenDropdownKey(isOpen ? null : menuKey);
          }}
          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
          aria-label={`Actions for ${project.name}`}
          title="Project actions"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-20 cursor-default"
              onClick={e => {
                e.stopPropagation();
                setOpenDropdownKey(null);
              }}
            />
            <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-30 text-left">
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setOpenDropdownKey(null);
                  onSelectProject(project.id);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                <span>View Project</span>
              </button>

              {currentUser?.role === 'ADMIN' && (
                <>
                  <button
                    type="button"
                    onClick={e => {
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
                    onClick={e => {
                      e.stopPropagation();
                      handleDelete(project.id, project.name);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Delete Project</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="px-6 py-4 max-w-[1600px] mx-auto space-y-4 min-h-full bg-[#f4f7fb]">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => navigateToAppView('/dashboard')}
          className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 font-medium transition cursor-pointer"
        >
          <Home className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>Home</span>
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="font-bold text-[#0f172a]">Projects</span>
      </nav>

      {/* Page Title & Toolbar Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 flex items-center justify-center shrink-0 text-[#5b21b6]">
            <Folder className="w-9 h-9 stroke-[1.75]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-[#0f172a] tracking-tight leading-tight">
              Projects
            </h1>
            <p className="text-xs text-slate-600 mt-0.5 truncate">
              Manage, track and monitor all projects in KAN DevOps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Search Projects */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search projects..."
              className="h-9 w-56 sm:w-64 pl-9 pr-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            />
          </div>

          {/* Grid / List View Switcher */}
          <div
            className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5 h-9 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            role="group"
            aria-label="Project layout view"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              title="Card & List View"
              className={`h-full px-2.5 rounded-md flex items-center justify-center transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('list');
                setBottomTab('list');
              }}
              aria-pressed={viewMode === 'list'}
              title="Compact List View"
              className={`h-full px-2.5 rounded-md flex items-center justify-center transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Action Button */}
          {currentUser?.role === 'ADMIN' ? (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="h-9 px-4 bg-[#1665ff] hover:bg-[#0f54db] text-white font-semibold text-xs rounded-lg shadow-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.25]" />
              <span>New Project</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateToAppView('/tasks')}
              className="h-9 px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs rounded-lg shadow-2xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
              <span>Task Board</span>
            </button>
          )}
        </div>
      </div>

      {/* Success Alert */}
      {createSuccessMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{createSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateSuccessMessage(null)}
            aria-label="Dismiss success message"
            className="text-emerald-600 hover:text-emerald-900 p-0.5 rounded transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error / Action Alert */}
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

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            id: 'all' as KpiFilter,
            label: 'Total Projects',
            value: metrics.total,
            icon: <Layers className="w-5 h-5 text-blue-600" />,
            iconBg: 'bg-blue-50'
          },
          {
            id: 'active' as KpiFilter,
            label: 'Active Projects',
            value: metrics.active,
            icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
            iconBg: 'bg-emerald-50'
          },
          {
            id: 'on_track' as KpiFilter,
            label: 'On Track',
            value: metrics.onTrack,
            icon: <Flag className="w-5 h-5 text-purple-600" />,
            iconBg: 'bg-purple-50'
          },
          {
            id: 'at_risk' as KpiFilter,
            label: 'At Risk',
            value: metrics.atRisk,
            icon: <AlertCircle className="w-5 h-5 text-orange-500" />,
            iconBg: 'bg-orange-50'
          },
          {
            id: 'delayed' as KpiFilter,
            label: 'Delayed',
            value: metrics.delayed,
            icon: <XCircle className="w-5 h-5 text-rose-600" />,
            iconBg: 'bg-rose-50'
          },
          {
            id: 'completed' as KpiFilter,
            label: 'Completed',
            value: metrics.completed,
            icon: <CheckSquare className="w-5 h-5 text-blue-600" />,
            iconBg: 'bg-blue-50'
          }
        ].map(card => {
          const isSelected = kpiFilter === card.id && card.id !== 'all';
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => toggleKpiFilter(card.id)}
              className={`bg-white rounded-xl border px-3.5 py-3 flex items-center gap-3 text-left transition cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                isSelected
                  ? 'border-blue-500 ring-2 ring-blue-500/15'
                  : 'border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}
              >
                {card.icon}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                  {card.label}
                </div>
                <div className="text-xl font-bold text-[#0f172a] tabular-nums leading-tight mt-0.5">
                  {card.value}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 4 Featured Project Cards (Grid Mode) */}
      {viewMode === 'grid' && bottomTab === 'list' && (
        <>
          {isDataLoading && projects.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {[0, 1, 2, 3].map(idx => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200/90 p-4 h-[218px] animate-pulse space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 bg-slate-100 rounded" />
                      <div className="h-3 w-full bg-slate-100 rounded" />
                    </div>
                  </div>
                  <div className="h-5 w-20 bg-slate-100 rounded-full" />
                  <div className="h-2 w-full bg-slate-100 rounded-full" />
                </div>
              ))}
            </div>
          ) : displayedProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {displayedProjects.slice(0, 4).map(({ project, health, key }, idx) => {
                const members = getProjectMembersForCard(project);
                const visibleMembers = members.slice(0, 3);
                const extraCount = Math.max(0, members.length - 3);
                const badgeBg = BADGE_COLORS[idx % BADGE_COLORS.length];
                const barColor =
                  health === 'Delayed'
                    ? 'bg-rose-500'
                    : health === 'At Risk'
                    ? 'bg-amber-500'
                    : PROGRESS_BAR_COLORS[idx % PROGRESS_BAR_COLORS.length];

                return (
                  <div
                    key={project.id}
                    onClick={() => onSelectProject(project.id)}
                    className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-md hover:border-slate-300 transition flex flex-col justify-between cursor-pointer"
                  >
                    {/* Card Header */}
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl ${badgeBg} text-white font-bold text-sm flex items-center justify-center shrink-0 tracking-tight shadow-2xs`}
                          >
                            {key.slice(0, 3)}
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-sm font-bold text-[#0f172a] leading-snug truncate">
                              {project.name}
                            </h2>
                            <p className="text-[11px] text-slate-500 leading-snug line-clamp-2 mt-0.5 min-h-[30px]">
                              {project.description?.trim()
                                ? project.description
                                : `${project.client} · PM: ${project.projectManagerName || 'Unassigned'}`}
                            </p>
                          </div>
                        </div>

                        {renderActionPopover(project, `card-${project.id}`)}
                      </div>

                      {/* Health Badge */}
                      <div className="mt-3">{renderHealthBadge(health)}</div>

                      {/* Progress */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-500 font-medium">Progress</span>
                          <span className="font-bold text-[#0f172a] tabular-nums">
                            {project.progress}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card Footer: Dates & Members */}
                    <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {formatDisplayDate(project.startDate)} – {formatDisplayDate(project.endDate)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {members.length} {members.length === 1 ? 'Member' : 'Members'}
                          </span>
                        </div>

                        {members.length > 0 && (
                          <div className="flex items-center -space-x-1.5 shrink-0">
                            {visibleMembers.map((member, mIdx) => (
                              <span
                                key={`${project.id}-${member.id}-${mIdx}`}
                                title={member.name}
                                className={`w-6 h-6 rounded-full ${
                                  AVATAR_BG_COLORS[(idx + mIdx) % AVATAR_BG_COLORS.length]
                                } text-white text-[9px] font-bold flex items-center justify-center border-2 border-white`}
                              >
                                {getInitials(member.name)}
                              </span>
                            ))}
                            {extraCount > 0 && (
                              <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-[9px] font-bold flex items-center justify-center border-2 border-white tabular-nums">
                                +{extraCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      )}

      {/* Bottom Tabbed Card: Project List & Project Analytics */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Tabs Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setBottomTab('list')}
              className={`inline-flex items-center gap-2 py-3 text-xs font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
                bottomTab === 'list'
                  ? 'border-[#1665ff] text-[#1665ff]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Project List</span>
            </button>

            <button
              type="button"
              onClick={() => setBottomTab('analytics')}
              className={`inline-flex items-center gap-2 py-3 text-xs font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
                bottomTab === 'analytics'
                  ? 'border-[#1665ff] text-[#1665ff]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart2 className="w-4 h-4 shrink-0" />
              <span>Project Analytics</span>
            </button>
          </div>

          <div className="flex items-center gap-2 py-1.5">
            {uniqueClients.length > 1 && (
              <select
                value={clientFilter}
                onChange={e => setClientFilter(e.target.value)}
                aria-label="Filter by client"
                className="h-7 px-2.5 bg-slate-50 border border-slate-200 rounded-md text-[11px] font-medium text-slate-700 focus:outline-none focus:border-blue-500"
              >
                <option value="All Clients">All Clients</option>
                {uniqueClients.map(clientName => (
                  <option key={clientName} value={clientName}>
                    {clientName}
                  </option>
                ))}
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setKpiFilter('all');
                  setSearchTerm('');
                  setClientFilter('All Clients');
                }}
                className="h-7 px-2.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-md transition whitespace-nowrap cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Project List Table */}
        {bottomTab === 'list' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold w-10">#</th>
                  <th className="py-2.5 px-3 font-semibold">Project Name</th>
                  <th className="py-2.5 px-3 font-semibold">Key</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Progress</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Start Date</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">End Date</th>
                  <th className="py-2.5 px-3 font-semibold">Team</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Work Items</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isDataLoading && projects.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                      Loading projects...
                    </td>
                  </tr>
                ) : displayedProjects.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center">
                      <div className="text-slate-500 text-xs font-medium mb-2">
                        {hasActiveFilters
                          ? 'No projects match the active search or status filter.'
                          : 'No projects are assigned to your account yet.'}
                      </div>
                      {hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={() => {
                            setKpiFilter('all');
                            setSearchTerm('');
                            setClientFilter('All Clients');
                          }}
                          className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg text-xs transition"
                        >
                          Clear Filters
                        </button>
                      ) : currentUser?.role === 'ADMIN' ? (
                        <button
                          type="button"
                          onClick={handleOpenCreateModal}
                          className="px-3.5 py-1.5 bg-[#1665ff] hover:bg-[#0f54db] text-white font-semibold rounded-lg text-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create First Project</span>
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ) : (
                  displayedProjects.map(({ project, health, key }, idx) => {
                    const teamCount = getProjectMembersForCard(project).length;
                    const workItemsCount = project.tasks.length + project.milestones.length;
                    const rowBarColor =
                      health === 'Delayed'
                        ? 'bg-rose-500'
                        : health === 'At Risk'
                        ? 'bg-amber-500'
                        : PROGRESS_BAR_COLORS[idx % PROGRESS_BAR_COLORS.length];

                    return (
                      <tr
                        key={project.id}
                        onClick={() => onSelectProject(project.id)}
                        className="hover:bg-slate-50/80 transition cursor-pointer"
                      >
                        <td className="py-3 px-4 text-slate-500 font-medium tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#0f172a] hover:text-blue-600 transition">
                          {project.name}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-600 uppercase tabular-nums">
                          {key}
                        </td>
                        <td className="py-3 px-3">{renderHealthBadge(health)}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3 min-w-[136px]">
                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden shrink-0">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${rowBarColor}`}
                                style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                              />
                            </div>
                            <span className="font-bold text-[#0f172a] tabular-nums">
                              {project.progress}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(project.startDate)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(project.endDate)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="inline-flex items-center gap-1.5 text-slate-700 font-medium tabular-nums">
                            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{teamCount}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="inline-flex items-center gap-1.5 text-slate-700 font-medium tabular-nums">
                            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{workItemsCount}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex justify-end">
                            {renderActionPopover(project, `row-${project.id}`)}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Tab 2: Project Analytics */
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-semibold text-slate-500">Average Progress</div>
                <div className="text-xl font-bold text-[#0f172a] tabular-nums mt-1">
                  {analyticsStats.avgProgress}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-semibold text-slate-500">Total Work Items</div>
                <div className="text-xl font-bold text-[#0f172a] tabular-nums mt-1">
                  {analyticsStats.totalWorkItems}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-semibold text-slate-500">Completed Tasks</div>
                <div className="text-xl font-bold text-[#0f172a] tabular-nums mt-1">
                  {analyticsStats.completedTasks}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-semibold text-slate-500">Logged Hours</div>
                <div className="text-xl font-bold text-[#0f172a] tabular-nums mt-1">
                  {analyticsStats.totalLoggedHours.toFixed(1)} hrs
                </div>
              </div>
            </div>

            {displayedProjects.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                No projects match the current filter criteria.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#0f172a]">
                    Completion & Work Items by Project
                  </h3>
                  <div className="space-y-3">
                    {displayedProjects.map(({ project, health }, idx) => {
                      const completedCount = project.tasks.filter(
                        t => t.status === 'Completed'
                      ).length;
                      const loggedHrs = analyticsStats.scopedHoursByProject.get(project.id) || 0;
                      const barColor =
                        health === 'Delayed'
                          ? 'bg-rose-500'
                          : health === 'At Risk'
                          ? 'bg-amber-500'
                          : PROGRESS_BAR_COLORS[idx % PROGRESS_BAR_COLORS.length];

                      return (
                        <button
                          key={project.id}
                          type="button"
                          onClick={() => onSelectProject(project.id)}
                          className="w-full text-left space-y-1.5 hover:bg-slate-50 p-2 -mx-2 rounded-lg transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0f172a] truncate">
                              {project.name}
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                              {completedCount}/{project.tasks.length} tasks · {loggedHrs.toFixed(1)}h ·{' '}
                              <strong className="text-[#0f172a]">{project.progress}%</strong>
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#0f172a]">Health Breakdown</h3>
                  <div className="space-y-2.5">
                    {[
                      { label: 'On Track', count: metrics.onTrack, color: 'bg-emerald-600' },
                      { label: 'At Risk', count: metrics.atRisk, color: 'bg-amber-500' },
                      { label: 'Delayed', count: metrics.delayed, color: 'bg-rose-500' },
                      { label: 'Completed', count: metrics.completed, color: 'bg-blue-600' }
                    ].map(row => {
                      const pct = metrics.total > 0 ? Math.round((row.count / metrics.total) * 100) : 0;
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700">{row.label}</span>
                            <span className="font-semibold text-[#0f172a] tabular-nums">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Project Modal */}
      {editingProject && currentUser?.role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Edit Project</h3>
                <p className="text-[11px] text-slate-500">
                  Update project details, timelines, and status
                </p>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="e.g. Data Modernization"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Client / Company *
                  </label>
                  <input
                    type="text"
                    required
                    list="edit-client-options"
                    value={editClient}
                    onChange={e => setEditClient(e.target.value)}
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
                    onChange={e => setEditStatus(e.target.value as any)}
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
                    onChange={e => setEditPriority(e.target.value as any)}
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
                    onChange={e => setEditStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={e => setEditEndDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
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
                  className="px-4 py-2 bg-[#1665ff] hover:bg-[#0f54db] text-white font-semibold rounded-lg text-xs transition shadow-xs disabled:opacity-50"
                >
                  {isMutating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {projectToDelete && currentUser?.role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center animate-in fade-in zoom-in duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1.5">Delete Project</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Are you sure you want to delete{' '}
              <strong className="text-slate-800 font-semibold">{projectToDelete.name}</strong>? This
              action will permanently remove the project and its associated records.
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
      {/* Create New Project Modal (Azure DevOps style) */}
      {currentUser?.role === 'ADMIN' && (
        <CreateProjectModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onCreated={createdProject => {
            setIsCreateModalOpen(false);
            setCreateSuccessMessage(`Project "${createdProject.name}" created successfully.`);
            if (kpiFilter !== 'all') setKpiFilter('all');
          }}
        />
      )}
    </div>
  );
};
