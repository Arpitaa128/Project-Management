import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Download,
  PlayCircle,
  StopCircle,
  Timer
} from 'lucide-react';

interface AttendanceRecord {
  id: string;
  date: string;
  day: string;
  punchIn: string;
  punchOut: string;
  breakDuration: string;
  workingHours: string;
  status: 'Present' | 'Late' | 'Half Day' | 'On Leave' | 'Holiday';
}

const initialRecords: AttendanceRecord[] = [
  { id: '1', date: '20 May 2024', day: 'Monday', punchIn: '09:15 AM', punchOut: '--:--', breakDuration: '45 mins', workingHours: '5h 45m', status: 'Present' },
  { id: '2', date: '17 May 2024', day: 'Friday', punchIn: '09:05 AM', punchOut: '06:15 PM', breakDuration: '1h 00m', workingHours: '8h 10m', status: 'Present' },
  { id: '3', date: '16 May 2024', day: 'Thursday', punchIn: '09:42 AM', punchOut: '06:45 PM', breakDuration: '50 mins', workingHours: '8h 13m', status: 'Late' },
  { id: '4', date: '15 May 2024', day: 'Wednesday', punchIn: '09:10 AM', punchOut: '06:10 PM', breakDuration: '1h 00m', workingHours: '8h 00m', status: 'Present' },
  { id: '5', date: '14 May 2024', day: 'Tuesday', punchIn: '09:00 AM', punchOut: '01:30 PM', breakDuration: '30 mins', workingHours: '4h 00m', status: 'Half Day' },
  { id: '6', date: '13 May 2024', day: 'Monday', punchIn: '09:12 AM', punchOut: '06:30 PM', breakDuration: '1h 10m', workingHours: '8h 08m', status: 'Present' },
  { id: '7', date: '10 May 2024', day: 'Friday', punchIn: '--:--', punchOut: '--:--', breakDuration: '0m', workingHours: '0h 00m', status: 'On Leave' },
  { id: '8', date: '09 May 2024', day: 'Thursday', punchIn: '09:02 AM', punchOut: '06:10 PM', breakDuration: '55 mins', workingHours: '8h 13m', status: 'Present' }
];

export const AttendanceView: React.FC = () => {
  const { currentUser, attendance, clockIn, clockOut, isClockedIn } = useApp();
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());
  const [filterMonth, setFilterMonth] = useState('May 2024');

  // Filter attendance records specifically for the currently authenticated user
  const userRecords = attendance.filter(a => a.userId === currentUser?.id);
  const activeRecord = userRecords.find(a => a.punchOut === '--:--');
  const clockInTime = activeRecord ? activeRecord.punchIn : (userRecords[0]?.punchIn || '09:15 AM');

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleClock = () => {
    if (isClockedIn) {
      clockOut();
    } else {
      clockIn();
    }
  };

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Title & Today Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">Attendance & Time Tracking</h1>
          <p className="text-xs text-slate-500">
            Monitor daily punch records, office timings, and monthly attendance logs
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition">
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Log</span>
          </button>
        </div>
      </div>

      {/* Clock In / Out Widget & Monthly Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Real-time Punch Card */}
        <div className="bg-gradient-to-br from-blue-700 to-indigo-800 rounded-xl p-4 text-white shadow-md flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-blue-200 text-xs font-semibold mb-1">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-300" />
                <span>Live Time</span>
              </span>
              <span>Mon, 20 May 2024</span>
            </div>
            <div className="text-2xl font-extrabold tracking-tight font-mono">{currentTime}</div>
            <div className="mt-2.5 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs">
              <div>
                <span className="text-blue-200 block text-[11px]">Today's Punch In</span>
                <span className="font-bold text-white text-xs">{clockInTime}</span>
              </div>
              <div>
                <span className="text-blue-200 block text-[11px]">Status</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {isClockedIn ? 'Active / On Duty' : 'Clocked Out'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={handleToggleClock}
              className={`w-full py-2 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-md ${
                isClockedIn 
                  ? 'bg-rose-500 hover:bg-rose-600 text-white' 
                  : 'bg-emerald-500 hover:bg-emerald-600 text-white'
              }`}
            >
              {isClockedIn ? (
                <>
                  <StopCircle className="w-4 h-4" />
                  <span>Clock Out for Day</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Clock In Now</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Monthly Attendance Stats */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500">Working Days</span>
            <div className="text-xl font-bold text-slate-900 my-1 tabular-nums">22</div>
            <span className="text-[11px] text-slate-400">Total in May</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500">Present</span>
            <div className="text-xl font-bold text-emerald-600 my-1 tabular-nums">18</div>
            <span className="text-[11px] text-emerald-600 font-medium">94.7% attendance</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500">Late Marks</span>
            <div className="text-xl font-bold text-amber-600 my-1 tabular-nums">1</div>
            <span className="text-[11px] text-amber-600 font-medium">&lt; 30 mins grace</span>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500">Leaves & Offs</span>
            <div className="text-xl font-bold text-blue-600 my-1 tabular-nums">2</div>
            <span className="text-[11px] text-slate-400">Approved leaves</span>
          </div>
        </div>
      </div>

      {/* Attendance Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <h3 className="text-xs font-bold text-slate-900">Attendance Log - {filterMonth}</h3>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="text-xs px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="May 2024">May 2024</option>
              <option value="April 2024">April 2024</option>
              <option value="March 2024">March 2024</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Day</th>
                <th className="py-2 px-3">Punch In</th>
                <th className="py-2 px-3">Punch Out</th>
                <th className="py-2 px-3">Break Time</th>
                <th className="py-2 px-3">Total Working Hours</th>
                <th className="py-2 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {userRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No attendance punch records yet for your account. Click "Clock In Now" to log today's time.
                  </td>
                </tr>
              ) : (
                userRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2 px-3 font-semibold text-slate-900">{r.date}</td>
                    <td className="py-2 px-3 text-slate-600">{r.day}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{r.punchIn}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{r.punchOut}</td>
                    <td className="py-2 px-3 text-slate-500">{r.breakDuration}</td>
                    <td className="py-2 px-3 font-bold text-slate-800">{r.workingHours}</td>
                    <td className="py-2 px-3 text-right">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        r.status === 'Present' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        r.status === 'Late' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        r.status === 'Half Day' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
