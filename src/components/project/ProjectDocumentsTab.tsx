import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Project, ProjectDocument } from '../../types';
import { UserAvatar } from '../UserAvatar';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Lock,
  MoreHorizontal,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  Upload,
  Users,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';

interface ProjectDocumentsTabProps {
  project: Project;
  canManage: boolean;
}

function getFileTypeBadge(type: ProjectDocument['type']) {
  switch (type) {
    case 'XLSX':
      return { bg: 'bg-emerald-50 text-emerald-600', Icon: FileSpreadsheet };
    case 'DOCX':
      return { bg: 'bg-blue-50 text-blue-600', Icon: FileText };
    case 'PPTX':
      return { bg: 'bg-amber-50 text-amber-600', Icon: FileText };
    case 'ZIP':
      return { bg: 'bg-slate-100 text-slate-600', Icon: FileArchive };
    case 'PNG':
      return { bg: 'bg-indigo-50 text-indigo-600', Icon: FileImage };
    default:
      return { bg: 'bg-rose-50 text-rose-600', Icon: FileText };
  }
}

export const ProjectDocumentsTab: React.FC<ProjectDocumentsTabProps> = ({ project, canManage }) => {
  const { currentUser, updateProject } = useApp();
  const docs = project.documents || [];

  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(() => docs[0]?.id || null);
  const [inspectorTab, setInspectorTab] = useState<'Details' | 'Version History' | 'Activity'>('Details');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals & notices
  const [notice, setNotice] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [previewDoc, setPreviewDoc] = useState<ProjectDocument | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(100);
  const [uploadedFileMap, setUploadedFileMap] = useState<
    Record<string, { url: string; mime: string; text?: string }>
  >({});
  const [pendingFileData, setPendingFileData] = useState<{
    url: string;
    mime: string;
    text?: string;
  } | null>(null);

  // Upload form
  const [upName, setUpName] = useState('');
  const [upType, setUpType] = useState<ProjectDocument['type']>('PDF');
  const [upSize, setUpSize] = useState('1.4 MB');
  const [upFolder, setUpFolder] = useState('Project Initiation');
  const [upAccess, setUpAccess] = useState<'Project Team' | 'Restricted' | 'Shared'>('Project Team');
  const [upDesc, setUpDesc] = useState('');
  const [upTags, setUpTags] = useState('Plan, Client');

  const activeDocs = useMemo(() => docs.filter((d) => !d.inTrash), [docs]);
  const trashedDocs = useMemo(() => docs.filter((d) => d.inTrash), [docs]);

  const folderList = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of activeDocs) {
      const f = d.folder || 'General';
      map.set(f, (map.get(f) || 0) + 1);
    }
    for (const cf of customFolders) {
      if (!map.has(cf)) map.set(cf, 0);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [activeDocs, customFolders]);

  const stats = useMemo(() => {
    const sharedWithMe = activeDocs.filter((d) => d.sharedWithMe || d.uploadedById !== currentUser?.id).length;
    const sharedByMe = activeDocs.filter((d) => d.sharedByMe || d.uploadedById === currentUser?.id).length;
    const restricted = activeDocs.filter((d) => d.access === 'Restricted').length;
    return {
      total: activeDocs.length,
      folders: folderList.length,
      sharedWithMe,
      sharedByMe,
      restricted
    };
  }, [activeDocs, folderList.length, currentUser?.id]);

  const visibleDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return docs.filter((d) => {
      if (selectedFolder === 'RECYCLE_BIN') {
        if (!d.inTrash) return false;
      } else {
        if (d.inTrash) return false;
        if (selectedFolder === 'SHARED_WITH_ME') {
          if (!d.sharedWithMe && d.uploadedById === currentUser?.id) return false;
        } else if (selectedFolder !== 'ALL') {
          if ((d.folder || 'General') !== selectedFolder) return false;
        }
      }
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q) ||
        d.uploadedByName.toLowerCase().includes(q) ||
        (d.folder || '').toLowerCase().includes(q)
      );
    });
  }, [docs, selectedFolder, searchTerm, currentUser?.id]);

  const totalPages = Math.max(1, Math.ceil(visibleDocs.length / pageSize));
  const pagedDocs = visibleDocs.slice((page - 1) * pageSize, page * pageSize);

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || visibleDocs[0] || null,
    [docs, selectedDocId, visibleDocs]
  );

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !upName.trim() || !currentUser) return;
    const newDoc: ProjectDocument = {
      id: `doc_${Date.now()}`,
      projectId: project.id,
      name: upName.trim(),
      type: upType,
      size: upSize.trim() || '1.0 MB',
      uploadedById: currentUser.id,
      uploadedByName: currentUser.name,
      uploadedByAvatar: currentUser.avatar,
      uploadedDate: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      folder: upFolder || 'General',
      access: upAccess,
      sharedByMe: true,
      description: upDesc.trim() || `Project deliverable stored in ${upFolder || 'General'}.`,
      tags: upTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    await updateProject(project.id, { documents: [newDoc, ...docs] });
    if (pendingFileData) {
      setUploadedFileMap((prev) => ({ ...prev, [newDoc.id]: pendingFileData }));
      setPendingFileData(null);
    }
    setSelectedDocId(newDoc.id);
    setUpName('');
    setUpDesc('');
    setIsUploadOpen(false);
    setNotice(`Uploaded "${newDoc.name}".`);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    if (!customFolders.includes(trimmed) && !folderList.some((f) => f.name === trimmed)) {
      setCustomFolders((prev) => [...prev, trimmed]);
    }
    setSelectedFolder(trimmed);
    setNewFolderName('');
    setIsNewFolderOpen(false);
    setNotice(`Created folder "${trimmed}".`);
  };

  const handleToggleTrash = async (doc: ProjectDocument) => {
    if (!canManage) return;
    setOpenMenuId(null);
    const updated = docs.map((d) => (d.id === doc.id ? { ...d, inTrash: !d.inTrash } : d));
    await updateProject(project.id, { documents: updated });
    setNotice(doc.inTrash ? `Restored "${doc.name}".` : `Moved "${doc.name}" to Recycle Bin.`);
  };

  const handleDeletePermanent = async (docId: string) => {
    if (!canManage) return;
    setOpenMenuId(null);
    await updateProject(project.id, { documents: docs.filter((d) => d.id !== docId) });
    if (selectedDocId === docId) setSelectedDocId(null);
    setNotice('Document permanently deleted.');
  };

  const handleOpenDoc = (doc: ProjectDocument) => {
    setSelectedDocId(doc.id);
    setPreviewDoc(doc);
    setPreviewZoom(100);
  };

  const handleDownloadDoc = (doc: ProjectDocument) => {
    const uploaded = uploadedFileMap[doc.id];
    if (uploaded) {
      const a = document.createElement('a');
      a.href = uploaded.url;
      a.download = doc.name;
      a.click();
      setNotice(`Downloaded "${doc.name}".`);
      return;
    }
    const content = `Document: ${doc.name}\nProject: ${project.name} (${project.client})\nUploaded By: ${doc.uploadedByName}\nDate: ${doc.uploadedDate}\nFolder: ${doc.folder || 'General'}\nSize: ${doc.size}\n\nDescription:\n${doc.description || `Project deliverable stored in ${doc.folder || 'General'}.`}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Prepared download for "${doc.name}".`);
  };

  const handleShareDoc = async (doc: ProjectDocument) => {
    if (!canManage) return;
    const updated = docs.map((d) =>
      d.id === doc.id ? { ...d, access: 'Shared' as const, sharedByMe: true } : d
    );
    await updateProject(project.id, { documents: updated });
    setNotice(`Updated sharing settings for "${doc.name}".`);
  };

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

      {/* Top Row: 5 KPI Cards + Search documents */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(220px,1.5fr)] gap-2.5 items-center">
        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.total}</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Total Documents</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Folder className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.folders}</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Folders</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Share2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.sharedWithMe}</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Shared with Me</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.sharedByMe}</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Shared by Me</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900 tabular-nums leading-tight">{stats.restricted}</div>
            <div className="text-[11px] text-slate-500 font-medium truncate">Restricted</div>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search documents..."
              className="w-full pl-8 pr-3 h-9 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* 3-Column Documents Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left: Folders Sidebar */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Folders</h3>
            {canManage && (
              <button
                type="button"
                onClick={() => setIsNewFolderOpen(true)}
                className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
            )}
          </div>

          <div className="space-y-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setSelectedFolder('ALL');
                setPage(1);
              }}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition ${
                selectedFolder === 'ALL'
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Folder className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">All Documents</span>
              </span>
              <span className="tabular-nums text-[11px]">{activeDocs.length}</span>
            </button>

            {folderList.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => {
                  setSelectedFolder(f.name);
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition ${
                  selectedFolder === f.name
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-400">{f.count}</span>
              </button>
            ))}

            <div className="pt-1.5 mt-1.5 border-t border-slate-100 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedFolder('SHARED_WITH_ME');
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition ${
                  selectedFolder === 'SHARED_WITH_ME'
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Shared with Me</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-400">{stats.sharedWithMe}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedFolder('RECYCLE_BIN');
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition ${
                  selectedFolder === 'RECYCLE_BIN'
                    ? 'bg-rose-50 text-rose-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Archive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Recycle Bin</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-400">{trashedDocs.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Center: Documents Table / Grid */}
        <div
          className={`bg-white rounded-xl border border-slate-200 overflow-hidden ${
            selectedDoc ? 'lg:col-span-7' : 'lg:col-span-10'
          }`}
        >
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              {selectedFolder === 'ALL'
                ? `All Documents (${visibleDocs.length})`
                : selectedFolder === 'SHARED_WITH_ME'
                ? `Shared with Me (${visibleDocs.length})`
                : selectedFolder === 'RECYCLE_BIN'
                ? `Recycle Bin (${visibleDocs.length})`
                : `${selectedFolder} (${visibleDocs.length})`}
            </h3>

            <div className="flex items-center gap-2">
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setUpFolder(
                        selectedFolder !== 'ALL' && selectedFolder !== 'SHARED_WITH_ME' && selectedFolder !== 'RECYCLE_BIN'
                          ? selectedFolder
                          : folderList[0]?.name || 'General'
                      );
                      setIsUploadOpen(true);
                    }}
                    className="h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNewFolderOpen(true)}
                    className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>New Folder</span>
                  </button>
                </>
              )}

              <div className="flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1 rounded ${
                    viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="List view"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1 rounded ${
                    viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'list' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={pagedDocs.length > 0 && pagedDocs.every((d) => checkedIds.includes(d.id))}
                        onChange={(e) =>
                          setCheckedIds(e.target.checked ? pagedDocs.map((d) => d.id) : [])
                        }
                        className="rounded border-slate-300 text-blue-600"
                      />
                    </th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-2.5">Type</th>
                    <th className="py-2 px-2.5">Size</th>
                    <th className="py-2 px-2.5">Uploaded By</th>
                    <th className="py-2 px-2.5 whitespace-nowrap">Date Modified</th>
                    <th className="py-2 px-2.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedDocs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                        No documents found in this view.{canManage ? ' Click Upload to add project files.' : ''}
                      </td>
                    </tr>
                  ) : (
                    pagedDocs.map((doc) => {
                      const { bg, Icon } = getFileTypeBadge(doc.type);
                      const isSel = selectedDoc?.id === doc.id;
                      return (
                        <tr
                          key={doc.id}
                          onClick={() => setSelectedDocId(doc.id)}
                          className={`cursor-pointer transition ${
                            isSel ? 'bg-blue-50/50' : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checkedIds.includes(doc.id)}
                              onChange={(e) =>
                                setCheckedIds((prev) =>
                                  e.target.checked ? [...prev, doc.id] : prev.filter((i) => i !== doc.id)
                                )
                              }
                              className="rounded border-slate-300 text-blue-600"
                            />
                          </td>
                          <td
                            className="py-2 px-3 cursor-pointer group"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDoc(doc);
                            }}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDoc(doc);
                              }}
                              className="flex items-center gap-2.5 text-left w-full"
                              title={`Open ${doc.name}`}
                            >
                              <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <span className="font-semibold text-slate-900 group-hover:text-blue-600 group-hover:underline truncate max-w-[180px] transition-colors">
                                {doc.name}
                              </span>
                            </button>
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 font-medium">{doc.type}</td>
                          <td className="py-2 px-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                            {doc.size}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <UserAvatar name={doc.uploadedByName} size="xs" />
                              <span className="text-slate-700">{doc.uploadedByName}</span>
                            </div>
                          </td>
                          <td className="py-2 px-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                            {doc.uploadedDate}
                          </td>
                          <td
                            className="py-2 px-2.5 text-center relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenMenuId((curr) => (curr === doc.id ? null : doc.id))}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                            {openMenuId === doc.id && (
                              <div className="absolute right-4 top-8 z-30 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleOpenDoc(doc);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                >
                                  <Eye className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Open Document</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleDownloadDoc(doc);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                >
                                  <Download className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Download</span>
                                </button>
                                {canManage && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        handleShareDoc(doc);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                    >
                                      <Share2 className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Share</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleTrash(doc)}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2"
                                    >
                                      {doc.inTrash ? (
                                        <>
                                          <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                          <span>Restore</span>
                                        </>
                                      ) : (
                                        <>
                                          <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                          <span>Move to Trash</span>
                                        </>
                                      )}
                                    </button>
                                    {doc.inTrash && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePermanent(doc.id)}
                                        className="w-full px-3 py-1.5 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete Forever</span>
                                      </button>
                                    )}
                                  </>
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
          ) : (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {pagedDocs.map((doc) => {
                const { bg, Icon } = getFileTypeBadge(doc.type);
                const isSel = selectedDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition space-y-2.5 ${
                      isSel ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {doc.type}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 truncate">{doc.name}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {doc.size} · {doc.uploadedDate}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-4 py-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {visibleDocs.length === 0 ? 0 : (page - 1) * pageSize + 1} to{' '}
              {Math.min(page * pageSize, visibleDocs.length)} of {visibleDocs.length} entries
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

        {/* Right: Document Details Inspector Drawer */}
        {selectedDoc && (
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg ${getFileTypeBadge(selectedDoc.type).bg} flex items-center justify-center shrink-0`}
                >
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{selectedDoc.name}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {selectedDoc.size} · {selectedDoc.type}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDocId(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 border-b border-slate-200 text-xs">
              {(['Details', 'Version History', 'Activity'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInspectorTab(tab)}
                  className={`pb-1.5 font-semibold border-b-2 whitespace-nowrap transition ${
                    inspectorTab === tab
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab === 'Version History' ? 'Version History (1)' : tab}
                </button>
              ))}
            </div>

            {inspectorTab === 'Details' && (
              <div className="space-y-3 text-xs">
                {/* Document Cover Preview Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-blue-600">{project.name}</div>
                  <div className="text-sm font-bold text-slate-900 leading-snug">{selectedDoc.name}</div>
                  <div className="text-[11px] text-slate-500">{project.client}</div>
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-12">
                    <span className="col-span-5 text-slate-500">File Name</span>
                    <span className="col-span-7 font-medium text-slate-900 truncate">{selectedDoc.name}</span>
                  </div>
                  <div className="grid grid-cols-12">
                    <span className="col-span-5 text-slate-500">File Type</span>
                    <span className="col-span-7 text-slate-800">{selectedDoc.type}</span>
                  </div>
                  <div className="grid grid-cols-12">
                    <span className="col-span-5 text-slate-500">File Size</span>
                    <span className="col-span-7 text-slate-800 tabular-nums">{selectedDoc.size}</span>
                  </div>
                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Uploaded By</span>
                    <div className="col-span-7 flex items-center gap-1.5 min-w-0">
                      <UserAvatar name={selectedDoc.uploadedByName} size="xs" />
                      <span className="font-medium text-slate-900 truncate">{selectedDoc.uploadedByName}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-12">
                    <span className="col-span-5 text-slate-500">Uploaded On</span>
                    <span className="col-span-7 text-slate-800 tabular-nums">{selectedDoc.uploadedDate}</span>
                  </div>
                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-5 text-slate-500">Access</span>
                    <div className="col-span-7">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                        {selectedDoc.access || 'Project Team'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-12">
                    <span className="col-span-5 text-slate-500">Description</span>
                    <p className="col-span-7 text-slate-600 leading-relaxed">
                      {selectedDoc.description || `Project document stored in ${selectedDoc.folder || 'General'}.`}
                    </p>
                  </div>
                  <div className="grid grid-cols-12 items-start">
                    <span className="col-span-5 text-slate-500">Tags</span>
                    <div className="col-span-7 flex flex-wrap gap-1">
                      {(selectedDoc.tags && selectedDoc.tags.length > 0
                        ? selectedDoc.tags
                        : [selectedDoc.folder || 'Project', selectedDoc.type]
                      ).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {inspectorTab === 'Version History' && (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>v1.0 (Current)</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{selectedDoc.uploadedDate}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Uploaded by {selectedDoc.uploadedByName}</div>
                </div>
              </div>
            )}

            {inspectorTab === 'Activity' && (
              <div className="space-y-2 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-lg text-slate-700">
                  <span className="font-semibold text-slate-900">{selectedDoc.uploadedByName}</span> uploaded{' '}
                  {selectedDoc.name} on {selectedDoc.uploadedDate}.
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleDownloadDoc(selectedDoc)}
                className="flex-1 h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Download</span>
              </button>
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => handleShareDoc(selectedDoc)}
                    className="flex-1 h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Share2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleTrash(selectedDoc)}
                    className="h-8 w-8 bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-600 rounded-lg inline-flex items-center justify-center transition"
                    title="Move to Recycle Bin"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {isUploadOpen && canManage && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Upload Project Document</h3>
              <button type="button" onClick={() => setIsUploadOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Choose File</label>
                <input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUpName(file.name);
                    setUpSize(`${Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)} MB`);
                    const ext = file.name.split('.').pop()?.toUpperCase();
                    if (ext === 'XLSX' || ext === 'DOCX' || ext === 'PPTX' || ext === 'ZIP' || ext === 'PNG') {
                      setUpType(ext);
                    } else {
                      setUpType('PDF');
                    }
                    const objectUrl = URL.createObjectURL(file);
                    if (file.type.startsWith('text/') || file.name.endsWith('.csv') || file.name.endsWith('.md')) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        setPendingFileData({
                          url: objectUrl,
                          mime: file.type,
                          text: typeof reader.result === 'string' ? reader.result : undefined
                        });
                      };
                      reader.readAsText(file);
                    } else {
                      setPendingFileData({ url: objectUrl, mime: file.type });
                    }
                  }}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Document Name *</label>
                <input
                  type="text"
                  required
                  value={upName}
                  onChange={(e) => setUpName(e.target.value)}
                  placeholder="e.g. Architecture Diagram v2.pdf"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={upType}
                    onChange={(e) => setUpType(e.target.value as ProjectDocument['type'])}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="PDF">PDF</option>
                    <option value="XLSX">XLSX</option>
                    <option value="DOCX">DOCX</option>
                    <option value="PPTX">PPTX</option>
                    <option value="ZIP">ZIP</option>
                    <option value="PNG">PNG</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Folder</label>
                  <input
                    type="text"
                    value={upFolder}
                    onChange={(e) => setUpFolder(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Access Level</label>
                  <select
                    value={upAccess}
                    onChange={(e) => setUpAccess(e.target.value as 'Project Team' | 'Restricted' | 'Shared')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Project Team">Project Team</option>
                    <option value="Shared">Shared</option>
                    <option value="Restricted">Restricted</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tags</label>
                  <input
                    type="text"
                    value={upTags}
                    onChange={(e) => setUpTags(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={upDesc}
                  onChange={(e) => setUpDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  Upload Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Viewer / Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Viewer Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg ${getFileTypeBadge(previewDoc.type).bg} flex items-center justify-center shrink-0`}
                >
                  {(() => {
                    const { Icon } = getFileTypeBadge(previewDoc.type);
                    return <Icon className="w-4 h-4" />;
                  })()}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{previewDoc.name}</h3>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {previewDoc.type} · {previewDoc.size} · Uploaded by {previewDoc.uploadedByName} on {previewDoc.uploadedDate}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(75, z - 15))}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums w-10 text-center">
                  {previewZoom}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(150, z + 15))}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadDoc(previewDoc)}
                  className="ml-1.5 h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  title="Close viewer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Viewer Body */}
            <div className="flex-1 overflow-auto bg-slate-100 p-6">
              {uploadedFileMap[previewDoc.id] ? (
                uploadedFileMap[previewDoc.id].mime.startsWith('image/') ? (
                  <div className="flex justify-center">
                    <img
                      src={uploadedFileMap[previewDoc.id].url}
                      alt={previewDoc.name}
                      style={{ width: `${previewZoom}%` }}
                      className="max-w-full rounded-lg shadow-md bg-white"
                    />
                  </div>
                ) : uploadedFileMap[previewDoc.id].text !== undefined ? (
                  <pre
                    style={{ fontSize: `${Math.round(12 * (previewZoom / 100))}px` }}
                    className="bg-white border border-slate-200 rounded-xl p-5 font-mono text-slate-800 whitespace-pre-wrap shadow-xs"
                  >
                    {uploadedFileMap[previewDoc.id].text}
                  </pre>
                ) : (
                  <iframe
                    src={uploadedFileMap[previewDoc.id].url}
                    title={previewDoc.name}
                    className="w-full h-[65vh] rounded-xl border border-slate-200 bg-white shadow-xs"
                  />
                )
              ) : (
                <div
                  className="mx-auto bg-white border border-slate-200 rounded-xl shadow-sm p-8 space-y-6 transition-all"
                  style={{ maxWidth: `${Math.round(720 * (previewZoom / 100))}px` }}
                >
                  {/* Document Header Page */}
                  <div className="border-b border-slate-200 pb-5 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                        {project.name} · {project.client}
                      </div>
                      <h4 className="text-xl font-bold text-slate-900 mt-1">{previewDoc.name}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {previewDoc.description || `Official project deliverable in folder "${previewDoc.folder || 'General'}".`}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold shrink-0">
                      {previewDoc.access || 'Project Team'}
                    </span>
                  </div>

                  {/* Type-specific rich content */}
                  {previewDoc.type === 'XLSX' ? (
                    <div className="space-y-3">
                      <div className="text-xs font-bold text-slate-800">Spreadsheet Preview — Sheet 1 (Summary)</div>
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-emerald-50/70 text-slate-700 font-semibold border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-3 border-r border-slate-200">#</th>
                              <th className="py-2 px-3 border-r border-slate-200">Deliverable / Milestone</th>
                              <th className="py-2 px-3 border-r border-slate-200">Owner</th>
                              <th className="py-2 px-3 border-r border-slate-200">Target Date</th>
                              <th className="py-2 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {(project.milestones.length > 0 ? project.milestones : [
                              { id: '1', milestoneNumber: 'M1', name: 'Project Kickoff', ownerName: previewDoc.uploadedByName, dueDate: previewDoc.uploadedDate, status: 'Completed', progress: 100 }
                            ]).map((m, i) => (
                              <tr key={m.id}>
                                <td className="py-2 px-3 border-r border-slate-200 text-slate-500 tabular-nums">{i + 1}</td>
                                <td className="py-2 px-3 border-r border-slate-200 font-medium text-slate-800">{m.name}</td>
                                <td className="py-2 px-3 border-r border-slate-200 text-slate-600">{m.ownerName || project.projectManagerName}</td>
                                <td className="py-2 px-3 border-r border-slate-200 text-slate-600 tabular-nums">{m.dueDate}</td>
                                <td className="py-2 px-3 font-semibold text-slate-700">{m.status} ({m.progress}%)</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <div className="text-[10px] text-slate-400 font-semibold uppercase">Project Manager</div>
                          <div className="font-semibold text-slate-800 mt-0.5">{project.projectManagerName}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-semibold uppercase">Folder</div>
                          <div className="font-semibold text-slate-800 mt-0.5">{previewDoc.folder || 'General'}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-semibold uppercase">Author</div>
                          <div className="font-semibold text-slate-800 mt-0.5">{previewDoc.uploadedByName}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-semibold uppercase">Version</div>
                          <div className="font-semibold text-slate-800 mt-0.5">v1.0 ({previewDoc.uploadedDate})</div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">1. Executive Summary</h5>
                        <p>
                          This document captures the scope, technical specifications, and delivery checkpoints for{' '}
                          <span className="font-semibold text-slate-900">{project.name}</span> ({project.client}).
                          {project.description ? ` ${project.description}` : ''}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">2. Key Tracked Scope & Tasks</h5>
                        <ul className="list-disc pl-5 space-y-1">
                          {project.tasks.slice(0, 5).map((t) => (
                            <li key={t.id}>
                              <span className="font-semibold text-slate-800">{t.id}</span> — {t.name} ({t.status},{' '}
                              {t.progress}%)
                            </li>
                          ))}
                          {project.tasks.length === 0 && (
                            <li>Initial scope baseline and stakeholder sign-off criteria documented.</li>
                          )}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <h5 className="text-xs font-bold text-slate-900">3. Sign-off & Governance</h5>
                        <p className="text-slate-600">
                          Reviewed by {project.projectManagerName} and project stakeholders. Access level is currently set to{' '}
                          <span className="font-semibold">{previewDoc.access || 'Project Team'}</span>.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {isNewFolderOpen && canManage && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Create Folder</h3>
              <button type="button" onClick={() => setIsNewFolderOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name (e.g. UAT Sign-off)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewFolderOpen(false)}
                  className="px-3.5 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
