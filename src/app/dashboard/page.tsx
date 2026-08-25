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

  // Inline date/time dropdown shown after clicking +
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [pendingTitle, setPendingTitle] = useState('');
  const [pendingDate, setPendingDate] = useState('');
  const [adding, setAdding] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [openDueDateId, setOpenDueDateId] = useState<number | null>(null);

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const todayISO = new Date().toISOString().split('T')[0];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDateDropdown(false);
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

  // Clicking + opens the date/time dropdown instead of saving immediately
  const handlePlusClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setPendingTitle(newTitle.trim());
    setPendingDate('');
    setShowDateDropdown(true);
  };

  // Called when user confirms from the dropdown
  const handleConfirmAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTitle.trim()) return;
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
    } catch (err: any) {
      setError(err.message || 'Failed to add task');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleTodo = async (id: number, currentStatus: 'in_progress' | 'completed') => {
    const nextStatus = currentStatus === 'completed' ? 'in_progress' : 'completed';
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
    try {
      await apiRequest(`/todos/${id}`, 'PATCH', { status: nextStatus });
    } catch (err: any) {
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, status: currentStatus } : t)));
      setError(err.message || 'Failed to update task');
    }
  };

  const handleDeleteTodo = async (id: number) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await apiRequest(`/todos/${id}`, 'DELETE');
    } catch (err: any) {
      setError(err.message || 'Failed to delete task');
      fetchTodos();
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', 'POST');
    } catch {
      // ignore errors — still log out locally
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

  return (
    <div className="min-h-screen bg-[#FDF6ED] flex flex-col items-center justify-center p-4 font-sans">
      {/* Top Bar with Logout */}
      <div className="w-full max-w-md flex justify-end mb-4">
        <button
          onClick={handleLogout}
          className="text-xs font-semibold text-neutral-500 hover:text-red-600 transition"
        >
          Sign Out
        </button>
      </div>

      {/* Main Todo Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-neutral-100 p-8">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">Todo</h1>
          <div className="text-right">
            <p className="text-sm font-bold text-neutral-900 leading-none">Today</p>
            <p className="text-xs text-neutral-400 mt-1">{todayFormatted}</p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 text-xs bg-red-50 border border-red-200 text-red-600 rounded-lg flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
          </div>
        )}

        {/* Add Task Input + Dropdown */}
        <div className="relative mb-6" ref={dropdownRef}>
          <div className="flex gap-2.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                // Allow Enter to also open the dropdown
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (newTitle.trim()) {
                    setPendingTitle(newTitle.trim());
                    setPendingDate('');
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

          {/* Date/time dropdown */}
          {showDateDropdown && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 bg-white border border-neutral-200 rounded-xl shadow-lg p-4">
              <p className="text-xs font-bold text-neutral-700 mb-3">
                Adding: <span className="text-[#4338CA]">{pendingTitle}</span>
              </p>
              <form onSubmit={handleConfirmAdd} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 mb-1">
                    Due date & time <span className="font-normal text-neutral-400">(optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={pendingDate}
                    onChange={(e) => setPendingDate(e.target.value)}
                    min={todayISO}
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
                    onClick={() => setShowDateDropdown(false)}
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
                    <div key={todo.id} className="group flex items-center justify-between p-1 rounded-md hover:bg-neutral-50 transition">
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
                      <button
                        type="button"
                        onClick={() => handleDeleteTodo(todo.id)}
                        className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 text-xs px-2 py-1 transition"
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-neutral-100" />

            {/* ── Completed ── */}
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
                    <div key={todo.id} className="group flex items-center justify-between p-1 rounded-md hover:bg-neutral-50 transition">
                      <div
                        onClick={() => handleToggleTodo(todo.id, todo.status)}
                        className="flex items-center gap-3 cursor-pointer select-none flex-1"
                      >
                        <div className="w-5 h-5 bg-neutral-100 border-2 border-neutral-400 rounded-sm flex items-center justify-center text-neutral-500 text-xs font-bold flex-shrink-0">
                          ✓
                        </div>
                        <span className="text-sm font-medium text-neutral-400 line-through">{todo.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTodo(todo.id)}
                        className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 text-xs px-2 py-1 transition"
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
    </div>
  );
}
