import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AppNotification, NotificationPriority } from '../types';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  FolderGit2,
  CheckSquare,
  Flag,
  User,
  ExternalLink
} from 'lucide-react';

interface NotificationsViewProps {
  onOpenNotification?: (notification: AppNotification) => void;
}

function formatNotificationDateTime(raw: string): string {
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getPriorityBadgeClass(priority?: NotificationPriority): string {
  if (priority === 'Urgent') {
    return 'bg-rose-100 text-rose-700 border border-rose-200';
  }
  if (priority === 'Important') {
    return 'bg-amber-100 text-amber-800 border border-amber-200';
  }
  return 'bg-blue-50 text-blue-700 border border-blue-200';
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onOpenNotification }) => {
  const {
    currentUser,
    notifications,
    unreadNotificationCount,
    isNotificationsLoading,
    notificationError,
    refreshNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
  } = useApp();

  const isManager = currentUser?.role === 'PROJECT_MANAGER';
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const readCount = notifications.filter(n => n.isRead).length;

  const visibleNotifications = isManager
    ? filter === 'unread'
      ? notifications.filter(n => !n.isRead)
      : filter === 'read'
      ? notifications.filter(n => n.isRead)
      : notifications
    : filter === 'unread'
    ? notifications.filter(n => !n.isRead)
    : notifications;

  if (!isManager) {
    return (
      <div className="px-5 py-3 max-w-6xl mx-auto space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">Notifications</h1>
            <p className="text-xs text-slate-500">
              Stay updated on project, task, and milestone activity
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => refreshNotifications()}
              disabled={isNotificationsLoading}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition shadow-xs disabled:opacity-50"
            >
              {isNotificationsLoading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => markAllNotificationsAsRead()}
              disabled={unreadNotificationCount === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All as Read</span>
            </button>
          </div>
        </div>

        {notificationError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
            {notificationError}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`pb-1 text-xs font-semibold border-b-2 transition ${
                  filter === 'all'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`pb-1 text-xs font-semibold border-b-2 transition ${
                  filter === 'unread'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Unread ({unreadNotificationCount})
              </button>
            </div>
          </div>

          {visibleNotifications.length === 0 ? (
            <div className="py-10 px-5 text-center">
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-700">You&apos;re all caught up!</p>
              <p className="text-xs text-slate-400 mt-1">
                {filter === 'unread'
                  ? 'No unread notifications right now.'
                  : 'New project, task, and milestone updates will appear here.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleNotifications.map(n => (
                <div
                  key={n.id}
                  className={`px-4 py-3 flex items-start justify-between gap-3 transition ${
                    !n.isRead ? 'bg-blue-50/30' : 'bg-white hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        !n.isRead ? 'bg-blue-600' : 'bg-slate-300'
                      }`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            !n.isRead
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {!n.isRead ? 'Unread' : 'Read'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                        <span>{formatNotificationDateTime(n.createdAt)}</span>
                        {n.projectName && (
                          <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                            <FolderGit2 className="w-3 h-3 text-slate-400" />
                            {n.projectName}
                          </span>
                        )}
                        {n.milestoneName && (
                          <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                            <Flag className="w-3 h-3 text-slate-400" />
                            {n.milestoneName}
                          </span>
                        )}
                        {n.taskName && (
                          <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                            <CheckSquare className="w-3 h-3 text-slate-400" />
                            {n.taskName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markNotificationAsRead(n.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-blue-50 hover:border-blue-200 text-blue-700 rounded-lg text-[11px] font-semibold transition"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark as Read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteNotification(n.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      title="Delete notification"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 py-3 max-w-6xl mx-auto space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">
            Manager Notifications
          </h1>
          <p className="text-xs text-slate-500">
            Track task updates, deadlines, team assignments, and approval requests for your managed projects
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refreshNotifications()}
            disabled={isNotificationsLoading}
            className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition shadow-xs disabled:opacity-50"
          >
            {isNotificationsLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => markAllNotificationsAsRead()}
            disabled={unreadNotificationCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark All as Read</span>
          </button>
        </div>
      </div>

      {notificationError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
          {notificationError}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-2 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`pb-1 text-xs font-semibold border-b-2 transition ${
                filter === 'all'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`pb-1 text-xs font-semibold border-b-2 transition ${
                filter === 'unread'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Unread ({unreadNotificationCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('read')}
              className={`pb-1 text-xs font-semibold border-b-2 transition ${
                filter === 'read'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Read ({readCount})
            </button>
          </div>
        </div>

        {visibleNotifications.length === 0 ? (
          <div className="py-12 px-5 text-center">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
              <Bell className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {filter === 'unread'
                ? 'No unread notifications'
                : filter === 'read'
                ? 'No read notifications yet'
                : 'No notifications right now'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {filter === 'unread'
                ? 'All caught up on your managed projects and approvals.'
                : 'Real-time task, project, team, and approval alerts will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleNotifications.map(n => (
              <div
                key={n.id}
                onClick={() => {
                  if (onOpenNotification) {
                    onOpenNotification(n);
                  } else if (!n.isRead) {
                    markNotificationAsRead(n.id);
                  }
                }}
                className={`px-4 py-3.5 flex items-start justify-between gap-3 cursor-pointer border-l-2 transition ${
                  !n.isRead
                    ? 'border-l-blue-600 bg-blue-50/40 hover:bg-blue-50/70'
                    : 'border-l-transparent bg-white hover:bg-slate-50/80'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      !n.isRead ? 'bg-blue-600' : 'bg-slate-300'
                    }`}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs ${
                          !n.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                        }`}
                      >
                        {n.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getPriorityBadgeClass(
                          n.priority
                        )}`}
                      >
                        {n.priority || 'Normal'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          !n.isRead
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {!n.isRead ? 'Unread' : 'Read'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                      <span className="text-slate-400">{formatNotificationDateTime(n.createdAt)}</span>
                      {n.employeeName && (
                        <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                          <User className="w-3 h-3 text-slate-500" />
                          {n.employeeName}
                        </span>
                      )}
                      {n.projectName && (
                        <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                          <FolderGit2 className="w-3 h-3 text-slate-500" />
                          {n.projectName}
                        </span>
                      )}
                      {n.milestoneName && (
                        <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                          <Flag className="w-3 h-3 text-slate-500" />
                          {n.milestoneName}
                        </span>
                      )}
                      {n.taskName && (
                        <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-medium text-slate-700">
                          <CheckSquare className="w-3 h-3 text-slate-500" />
                          {n.taskName}
                        </span>
                      )}
                      {n.projectId && (
                        <span className="inline-flex items-center gap-1 text-blue-600 font-semibold">
                          <ExternalLink className="w-3 h-3" />
                          Open
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-2 shrink-0"
                  onClick={e => e.stopPropagation()}
                >
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationAsRead(n.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-blue-50 hover:border-blue-200 text-blue-700 rounded-lg text-[11px] font-semibold transition"
                    >
                      <Check className="w-3 h-3" />
                      <span>Mark as Read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNotification(n.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

