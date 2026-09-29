'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api';

interface Todo {
  id: number;
  title: string;
  status: 'in_progress' | 'completed';
  dueDate?: string | null;
  userId?: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View Mode: 'list' | 'calendar'
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarDate, setCalendarDate] = useState(new Date());

  // Inline date/time dropdown state for list view
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [pendingTitle, setPendingTitle] = useState('');
  const [pendingDate, setPendingDate] = useState('');
  const [adding, setAdding] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Quick Add modal for calendar view cell cli
const [calendarQuickAddDate, setCalendarQuickAddDate] = useState<string | null>(null);
const [quickAddTitle, setQuickAddTitle] = useState('');
const [quickAddTime, setQuickAddTime] = useState('09:00'); // default time or empty string ''
const [quickAddWarning, setQuickAddWarning] = useState<string | null>(null);

  // Edit / Details States
  const [openDueDateId, setOpenDueDateId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [showTitleWarning, setShowTitleWarning] = useState(false);
  const [dateWarning, setDateWarning] = useState<string | null>(null);
  const [editDateWarning, setEditDateWarning] = useState<string | null>(null);

  

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const getMinDateTimeLocal = () => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  };

  const minDateTime = getMinDateTimeLocal();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDateDropdown(false);
        setDateWarning(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchTodos = async () => {
    try {
      const data = await apiRequest('/todos', 'GET');
      setTodos(Array.isArray(data) ? data : []);
    } catch (err: any) {
      if (err.message?.includes('401') || err.message?.toLowerCase().includes('unauthorized')) {
        router.push('/');
      } else {
        setError(err.message || 'Failed to load todos');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/');
      return;
    }
    fetchTodos();
  }, []);

  // Creation & Edit Handlers
  const handlePendingDateChange = (val: string) => {
    if (val && new Date(val).getTime() < Date.now()) {
      setDateWarning('Cannot choose a past date or time.');
      setPendingDate('');
    } else {
      setDateWarning(null);
      setPendingDate(val);
    }
  };

  const handleEditDateChange = (val: string) => {
    if (val && new Date(val).getTime() < Date.now()) {
      setEditDateWarning('Cannot choose a past date or time.');
      setEditDate('');
    } else {
      setEditDateWarning(null);
      setEditDate(val);
    }
  };

  const handlePlusClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setShowTitleWarning(true);
      return;
    }
    setShowTitleWarning(false);
    setDateWarning(null);
    setPendingTitle(newTitle.trim());
    setPendingDate('');
    setShowDateDropdown(true);
  };

  const handleConfirmAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTitle.trim()) return;

    if (pendingDate && new Date(pendingDate).getTime() < Date.now()) {
      setDateWarning('Cannot create a todo with a past date.');
      return;
    }

    setAdding(true);
    try {
      const body: { title: string; dueDate?: string } = { title: pendingTitle.trim() };
      if (pendingDate) body.dueDate = new Date(pendingDate).toISOString();
      const created = await apiRequest('/todos', 'POST', body);
      setTodos((prev) => [...prev, created]);
      setNewTitle('');
      setPendingTitle('');
      setPendingDate('');
      setShowDateDropdown(false);
      setDateWarning(null);
    } catch (err: any) {
      setError(err.message || 'Failed to add task');
    } finally {
      setAdding(false);
    }
  };

  // Quick-Add from Calendar Tile Hover
  // Add quickAddTime state alongside quickAddTitle

// Updated Submit Handler
const handleCalendarTileAdd = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!quickAddTitle.trim() || !calendarQuickAddDate) return;

  // Combine selected date and time
  const fullDateTimeString = quickAddTime 
    ? `${calendarQuickAddDate}T${quickAddTime}:00` 
    : `${calendarQuickAddDate}T09:00:00`;

  const targetDate = new Date(fullDateTimeString);
  
  // Guard against past time if scheduling for today
  if (targetDate.getTime() < Date.now()) {
    setQuickAddWarning('Cannot schedule a task for a time in the past.');
    return;
  }

  try {
    const created = await apiRequest('/todos', 'POST', {
      title: quickAddTitle.trim(),
      dueDate: targetDate.toISOString(),
    });
    setTodos((prev) => [...prev, created]);
    setQuickAddTitle('');
    setQuickAddTime('09:00');
    setCalendarQuickAddDate(null);
    setQuickAddWarning(null);
  } catch (err: any) {
    setError(err.message || 'Failed to add task');
  }
};

  const handleEditTodo = async (e: React.FormEvent, id: number) => {
    e.preventDefault();
    if (!editTitle.trim()) return;

    if (editDate && new Date(editDate).getTime() < Date.now()) {
      setEditDateWarning('Cannot update a todo to a past date.');
      return;
    }

    try {
      const body: { title: string; dueDate?: string | null } = { title: editTitle.trim() };
      body.dueDate = editDate ? new Date(editDate).toISOString() : null;
      const updated = await apiRequest(`/todos/${id}`, 'PATCH', body);
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, ...updated } : t)));
      setEditingId(null);
      setEditDateWarning(null);
    } catch (err: any) {
      setError(err.message || 'Failed to update task');
    }
  };

  // Mark a task as completed.
  // The backend locks completed tasks, so this is the only transition allowed.
  const handleToggleTodo = async (id: number, status: Todo['status']) => {
    if (status === 'completed') {
      setError('Completed tasks are locked and cannot be uncompleted.');
      return;
    }

    try {
      const updated = await apiRequest(`/todos/${id}/toggle`, 'PATCH');
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, ...updated } : t)));
    } catch (err: any) {
      setError(err.message || 'Failed to update task');
    }
  };

  const handleDeleteTodo = async (id: number) => {
    try {
      await apiRequest(`/todos/${id}`, 'DELETE');
      setTodos((prev) => prev.filter((t) => t.id !== id));
      setEditingId((prev) => (prev === id ? null : prev));
      setOpenDueDateId((prev) => (prev === id ? null : prev));
    } catch (err: any) {
      setError(err.message || 'Failed to delete task');
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', 'POST');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('token');
      router.push('/');
    }
  };

  const activeTodos = todos.filter((t) => t.status === 'in_progress');
  const completedTodos = todos.filter((t) => t.status === 'completed');

  const isAlmostDue = (dueDate: string) => {
    const due = new Date(dueDate).getTime();
    const now = Date.now();
    const hoursUntilDue = (due - now) / (1000 * 60 * 60);
    return hoursUntilDue <= 24;
  };

  // ─── Timezone-Safe Calendar Engine ───────────────────────────────────────────
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(calendarDate);

  // First day of current month
  const firstDayOfMonth = new Date(year, month, 1);
  // Monday = 0, Tuesday = 1 ... Sunday = 6
  const startingDayIndex = (firstDayOfMonth.getDay() + 6) % 7;

  // Helper to format Date to local 'YYYY-MM-DD' without UTC shift
  const formatLocalYYYYMMDD = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const calendarCells = [];

  // Start date from the grid's top-left cell
  const startDate = new Date(year, month, 1 - startingDayIndex);

  // 42 cells guarantee a complete 6-row grid
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);

    const isCurrentMonth = cellDate.getMonth() === month;
    const dateStr = formatLocalYYYYMMDD(cellDate);

    // Compare directly against today's start of day
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cellMidnight = new Date(cellDate);
    cellMidnight.setHours(0, 0, 0, 0);

    const isPast = cellMidnight.getTime() < today.getTime();

    calendarCells.push({
      day: cellDate.getDate(),
      dateStr,
      currentMonth: isCurrentMonth,
      isPast,
    });
  }

  return (
    <div className="min-h-screen bg-[#FDF6ED] flex flex-col items-center justify-center p-4 font-sans">
      {/* Top Bar with Logout */}
      <div className="w-full max-w-4xl flex justify-end mb-4">
        <button
          onClick={handleLogout}
          className="text-xs font-semibold text-neutral-500 hover:text-red-600 transition"
        >
          Sign Out
        </button>
      </div>

      {/* Main Card */}
      <div className={`w-full ${viewMode === 'calendar' ? 'max-w-4xl' : 'max-w-md'} bg-white rounded-2xl shadow-sm border border-neutral-100 p-8 transition-all duration-300`}>
        
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">
              {viewMode === 'calendar' ? 'Calendar' : 'Todo'}
            </h1>
            {viewMode === 'calendar' && (
              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={() => setCalendarDate(new Date(year, month - 1, 1))}
                  className="px-2 py-0.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded text-neutral-600 font-bold"
                >
                  ‹
                </button>
                <span className="text-sm font-semibold text-neutral-700">{monthName}</span>
                <button
                  onClick={() => setCalendarDate(new Date(year, month + 1, 1))}
                  className="px-2 py-0.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded text-neutral-600 font-bold"
                >
                  ›
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-right">
            <div>
              <p className="text-sm font-bold text-neutral-900 leading-none">Today</p>
              <p className="text-xs text-neutral-400 mt-1">{todayFormatted}</p>
            </div>

            {/* Calendar View Toggle Button */}
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}
              title={viewMode === 'list' ? 'Switch to Calendar View' : 'Switch to List View'}
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm transition ${
                viewMode === 'calendar' ? 'bg-indigo-700 ring-2 ring-indigo-300' : 'bg-[#4338CA] hover:bg-[#3730A3]'
              }`}
            >
              {viewMode === 'list' ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="mb-4 p-3 text-xs bg-red-50 border border-red-200 text-red-600 rounded-lg flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
          </div>
        )}

        {/* ── CALENDAR VIEW ── */}
        {viewMode === 'calendar' ? (
          <div>
            {/* Weekday Labels */}
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-neutral-400 mb-2">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>

            {/* Month Days Grid */}
            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((cell, idx) => {
                const dayTasks = todos.filter((t) => t.dueDate && t.dueDate.startsWith(cell.dateStr));
                const isPast = cell.isPast;

                return (
                  <div
                    key={idx}
                    className={`group relative min-h-[90px] p-2 rounded-xl border transition flex flex-col justify-between ${
                      cell.currentMonth ? 'bg-white border-neutral-200 hover:border-indigo-300' : 'bg-neutral-50/50 border-neutral-100 opacity-40'
                    } ${isPast ? 'bg-neutral-50/30' : ''}`}
                  >

                    {/* Date Number + Cell Hover '+' Button */}
                  <div className="flex justify-between items-start">
                  <span
                  className={`text-xs font-semibold ${
                  cell.currentMonth ? 'text-neutral-800' : 'text-neutral-300'
                    }`}
                  >
                  {cell.day}
                 </span>

  {/* Only show the plus button if:
      1. It is NOT in the past
      2. It belongs to the current month being viewed */}
  {!cell.isPast && cell.currentMonth && (
    <button
      type="button"
      onClick={() => setCalendarQuickAddDate(cell.dateStr)}
      className="opacity-0 group-hover:opacity-100 text-xs font-bold bg-[#4338CA] hover:bg-[#3730A3] text-white w-5 h-5 rounded-md flex items-center justify-center transition"
      title={`Add task for ${cell.dateStr}`}
    >
      +
    </button>
  )}
</div>

                    {/* Task Chips */}
                    <div className="space-y-1 mt-1 overflow-y-auto max-h-[50px]">
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className={`text-[10px] px-1.5 py-0.5 rounded truncate ${
                            t.status === 'completed'
                              ? 'bg-neutral-100 text-neutral-400 line-through'
                              : 'bg-indigo-50 text-indigo-700 font-medium'
                          }`}
                          title={t.title}
                        >
                          {t.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Add Popover Modal for Selected Day */}
        {calendarQuickAddDate && (
  <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl border border-neutral-100 p-6 w-full max-w-sm">
      <h3 className="text-sm font-bold text-neutral-800 mb-1">
        Add Task for {calendarQuickAddDate}
      </h3>
      <p className="text-xs text-neutral-400 mb-4">
        Enter title and scheduled time.
      </p>

      {quickAddWarning && (
        <div className="mb-3 p-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg flex items-center gap-1.5">
          <span>⚠️</span>
          <span>{quickAddWarning}</span>
        </div>
      )}

      <form onSubmit={handleCalendarTileAdd} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">
            Task Title
          </label>
          <input
            type="text"
            autoFocus
            required
            value={quickAddTitle}
            onChange={(e) => {
              setQuickAddTitle(e.target.value);
              setQuickAddWarning(null);
            }}
            placeholder="e.g. Project presentation"
            className="w-full px-3 py-2 text-sm text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">
            Time
          </label>
          <input
            type="time"
            value={quickAddTime}
            onChange={(e) => {
              setQuickAddTime(e.target.value);
              setQuickAddWarning(null);
            }}
            className="w-full px-3 py-2 text-sm text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
          />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 py-2 bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-semibold rounded-lg transition"
          >
            Save Task
          </button>
          <button
            type="button"
            onClick={() => {
              setCalendarQuickAddDate(null);
              setQuickAddTitle('');
              setQuickAddWarning(null);
            }}
            className="px-4 py-2 text-xs font-semibold text-neutral-500 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  </div>
)}
          </div>
        ) : (
          /* ── LIST VIEW ── */
          <div>
            {/* Add Task Input Bar */}
            <div className="relative mb-6" ref={dropdownRef}>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => { setNewTitle(e.target.value); setShowTitleWarning(false); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newTitle.trim()) {
                        setPendingTitle(newTitle.trim());
                        setPendingDate('');
                        setDateWarning(null);
                        setShowDateDropdown(true);
                      }
                    }
                  }}
                  placeholder="Add a new task"
                  className="flex-1 px-4 py-2.5 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-lg placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#4338CA] focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={handlePlusClick}
                  aria-label="Add task"
                  className="w-11 h-11 bg-[#4338CA] hover:bg-[#3730A3] text-white rounded-lg flex items-center justify-center font-semibold text-2xl transition duration-150 shadow-sm"
                >
                  +
                </button>
              </div>

              {showTitleWarning && (
                <p className="text-xs text-red-500 mt-1.5 pl-1">⚠ Please type a task before clicking +</p>
              )}

              {/* Date/Time Dropdown */}
              {showDateDropdown && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 bg-white border border-neutral-200 rounded-xl shadow-lg p-4">
                  <p className="text-xs font-bold text-neutral-700 mb-3">
                    Adding: <span className="text-[#4338CA]">{pendingTitle}</span>
                  </p>

                  {dateWarning && (
                    <div className="mb-3 p-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg flex items-center gap-1.5">
                      <span>⚠</span>
                      <span>{dateWarning}</span>
                    </div>
                  )}

                  <form onSubmit={handleConfirmAdd} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-500 mb-1">
                        Due date & time <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="datetime-local"
                        value={pendingDate}
                        onChange={(e) => handlePendingDateChange(e.target.value)}
                        min={minDateTime}
                        className="w-full px-3 py-2 text-sm text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4338CA] focus:border-transparent"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={adding}
                        className="flex-1 py-2 bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
                      >
                        {adding ? 'Adding...' : 'Add Task'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowDateDropdown(false); setDateWarning(null); }}
                        className="px-4 py-2 text-xs font-semibold text-neutral-500 hover:text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Task Lists */}
            {loading ? (
              <p className="text-center text-xs text-neutral-400 py-6">Loading tasks...</p>
            ) : todos.length === 0 ? (
              <p className="text-xs text-neutral-400 text-center py-4">No tasks yet. Create one above!</p>
            ) : (
              <div className="space-y-4">
                {/* ── In Progress ── */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">In Progress</span>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-50 text-indigo-500 rounded-full">
                      {activeTodos.length}
                    </span>
                  </div>
                  <div className="space-y-3.5">
                    {activeTodos.length === 0 ? (
                      <p className="text-xs text-neutral-300 pl-1">Nothing in progress — nice work!</p>
                    ) : (
                      activeTodos.map((todo) => (
                        <div key={todo.id}>
                          <div className="group flex items-center justify-between p-1 rounded-md hover:bg-neutral-50 transition">
                            <div
                              onClick={() => handleToggleTodo(todo.id, todo.status)}
                              className="flex items-center gap-3 cursor-pointer select-none flex-1"
                            >
                              <div className="w-5 h-5 border-2 border-[#4338CA] rounded-sm flex items-center justify-center flex-shrink-0" />
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-medium text-neutral-800">{todo.title}</span>
                                  {todo.dueDate && (
                                    <div className="relative">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenDueDateId(openDueDateId === todo.id ? null : todo.id);
                                        }}
                                        className="text-indigo-400 hover:text-indigo-600 transition leading-none"
                                        aria-label="View due date"
                                      >
                                        📅
                                      </button>
                                      {openDueDateId === todo.id && (
                                        <div className="absolute left-0 top-6 z-20 bg-white border border-neutral-100 rounded-xl shadow-lg px-4 py-3 text-xs text-neutral-700 whitespace-nowrap">
                                          <p className="font-bold text-neutral-800 mb-1">📅 Due Date & Time</p>
                                          <p>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(todo.dueDate))}</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                                {todo.dueDate && isAlmostDue(todo.dueDate) && (
                                  <p className="text-xs text-red-500 font-semibold mt-0.5">
                                    {new Date(todo.dueDate).getTime() < Date.now()
                                      ? '🔴 This todo is overdue!'
                                      : '⚠ Your todo is almost due.'}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* In-Progress Controls */}
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(todo.id);
                                  setEditTitle(todo.title);
                                  setEditDate(todo.dueDate ? new Date(todo.dueDate).toISOString().slice(0, 16) : '');
                                  setEditDateWarning(null);
                                }}
                                className="text-neutral-400 hover:text-indigo-500 text-xs px-2 py-1"
                                aria-label="Edit task"
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTodo(todo.id)}
                                className="text-neutral-400 hover:text-red-500 text-xs px-2 py-1"
                                aria-label="Delete task"
                              >
                                ✕
                              </button>
                            </div>
                          </div>

                          {/* Inline Edit Panel */}
                          {editingId === todo.id && (
                            <form
                              onSubmit={(e) => handleEditTodo(e, todo.id)}
                              className="mt-1 mb-2 p-3 bg-indigo-50 border border-indigo-100 rounded-xl space-y-2"
                            >
                              {editDateWarning && (
                                <div className="p-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg flex items-center gap-1.5">
                                  <span>⚠</span>
                                  <span>{editDateWarning}</span>
                                </div>
                              )}
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Task title"
                                required
                                className="w-full px-3 py-2 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                              />
                              <input
                                type="datetime-local"
                                value={editDate}
                                onChange={(e) => handleEditDateChange(e.target.value)}
                                min={minDateTime}
                                className="w-full px-3 py-2 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="submit"
                                  className="flex-1 py-1.5 bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-semibold rounded-lg transition"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setEditingId(null); setEditDateWarning(null); }}
                                  className="px-4 py-1.5 text-xs font-semibold text-neutral-500 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-100 transition"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-neutral-100" />

                {/* ── Completed (Locked) ── */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Completed</span>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-green-50 text-green-500 rounded-full">
                      {completedTodos.length}
                    </span>
                  </div>
                  <div className="space-y-3.5">
                    {completedTodos.length === 0 ? (
                      <p className="text-xs text-neutral-300 pl-1">No completed tasks yet.</p>
                    ) : (
                      completedTodos.map((todo) => (
                        <div
                          key={todo.id}
                          className="group flex items-center justify-between p-1 rounded-md hover:bg-neutral-50 transition"
                        >
                          <div
                            className="flex items-center gap-3 select-none flex-1 cursor-not-allowed opacity-75"
                            title="Completed tasks are locked and cannot be edited or uncompleted."
                          >
                            <div className="w-5 h-5 bg-neutral-100 border-2 border-neutral-300 rounded-sm flex items-center justify-center text-neutral-500 text-xs font-bold flex-shrink-0">
                              ✓
                            </div>
                            <span className="text-sm font-medium text-neutral-400 line-through">
                              {todo.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTodo(todo.id)}
                            className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 text-xs px-2 py-1 transition"
                            aria-label="Delete task"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}