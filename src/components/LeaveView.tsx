import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  CalendarDays,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Send,
  Calendar
} from 'lucide-react';

interface LeaveApplication {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  appliedOn: string;
  status: 'Approved' | 'Pending' | 'Rejected';
}

const initialLeaves: LeaveApplication[] = [
  { id: '1', type: 'Privilege Leave (PL)', startDate: '10 May 2024', endDate: '10 May 2024', days: 1, reason: 'Family function', appliedOn: '05 May 2024', status: 'Approved' },
  { id: '2', type: 'Casual Leave (CL)', startDate: '28 May 2024', endDate: '29 May 2024', days: 2, reason: 'Personal errands and bank appointments', appliedOn: '18 May 2024', status: 'Pending' },
  { id: '3', type: 'Sick Leave (SL)', startDate: '12 Apr 2024', endDate: '12 Apr 2024', days: 1, reason: 'Viral fever recovery', appliedOn: '12 Apr 2024', status: 'Approved' }
];

export const LeaveView: React.FC = () => {
  const { currentUser, leaves, applyLeave, cancelLeave } = useApp();
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  // Form states
  const [leaveType, setLeaveType] = useState('Privilege Leave (PL)');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  // User-isolated leaves
  const userLeaves = leaves.filter(l => l.userId === currentUser?.id);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) return;

    applyLeave({
      type: leaveType,
      startDate,
      endDate,
      days: 1,
      reason
    });

    setIsApplyModalOpen(false);
    setStartDate('');
    setEndDate('');
    setReason('');
  };

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Title & Top Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">Leave Management</h1>
          <p className="text-xs text-slate-500">
            Track your leave entitlements, apply for time off, and check approval status
          </p>
        </div>

        <button
          onClick={() => setIsApplyModalOpen(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Apply for Leave</span>
        </button>
      </div>

      {/* Leave Balances Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-600">Privilege Leave (PL)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">Annual</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 tabular-nums">12</span>
            <span className="text-xs text-slate-400">/ 18 Available</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div className="bg-blue-600 h-full rounded-full" style={{ width: '66%' }} />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-600">Casual Leave (CL)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700">General</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 tabular-nums">4</span>
            <span className="text-xs text-slate-400">/ 6 Available</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div className="bg-amber-500 h-full rounded-full" style={{ width: '66%' }} />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-600">Sick Leave (SL)</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">Medical</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 tabular-nums">5</span>
            <span className="text-xs text-slate-400">/ 7 Available</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div className="bg-emerald-500 h-full rounded-full" style={{ width: '71%' }} />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-600">Compensatory Off</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700">Earned</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 tabular-nums">2</span>
            <span className="text-xs text-slate-400">Days</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div className="bg-indigo-600 h-full rounded-full" style={{ width: '100%' }} />
          </div>
        </div>
      </div>

      {/* Leave Application History Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-600" />
            <span>Leave Applications History</span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2 px-3">Leave Type</th>
                <th className="py-2 px-3">Dates</th>
                <th className="py-2 px-3">Duration</th>
                <th className="py-2 px-3">Reason</th>
                <th className="py-2 px-3">Applied On</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {userLeaves.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No leave applications found for your account. Click "Apply for Leave" above to request time off.
                  </td>
                </tr>
              ) : (
                userLeaves.map(l => (
                  <tr key={l.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 font-bold text-slate-900">{l.type}</td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium">{l.startDate} to {l.endDate}</td>
                    <td className="py-2.5 px-3 text-slate-600">{l.days} {l.days === 1 ? 'Day' : 'Days'}</td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{l.reason}</td>
                    <td className="py-2.5 px-3 text-slate-400">{l.appliedOn}</td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        l.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        l.status === 'Pending' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {l.status === 'Pending' && (
                        <button
                          onClick={() => cancelLeave(l.id)}
                          className="text-rose-600 hover:text-rose-800 font-semibold hover:underline text-[11px]"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Apply Leave Modal */}
      {isApplyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Apply for Leave</h3>
                <p className="text-[11px] text-slate-500">Submit a leave request for manager approval</p>
              </div>
              <button
                type="button"
                onClick={() => setIsApplyModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApply} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type *</label>
                <select
                  value={leaveType}
                  onChange={e => setLeaveType(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="Privilege Leave (PL)">Privilege Leave (PL) - 12 Available</option>
                  <option value="Casual Leave (CL)">Casual Leave (CL) - 4 Available</option>
                  <option value="Sick Leave (SL)">Sick Leave (SL) - 5 Available</option>
                  <option value="Compensatory Off">Compensatory Off - 2 Available</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">From Date *</label>
                  <input
                    type="text"
                    required
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    placeholder="e.g. 25 May 2024"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">To Date *</label>
                  <input
                    type="text"
                    required
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    placeholder="e.g. 26 May 2024"
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave *</label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="State the reason for your time off..."
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-lg text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs transition shadow-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
