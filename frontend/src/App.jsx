
import {
  Home,
  ListTodo,
  CalendarDays,
  ChartNoAxesCombined,
  Plus,
  Search,
  Bell,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Menu,
  X,
  Trash2,
  Pencil,
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  LogOut,
  User,
  Sun,
  Moon,
  Timer,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Settings,
  CheckCheck
} from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://todolist-9dlg.onrender.com";
const API_URL = `${API_BASE_URL}/api/tasks/`;
const AUTH_URL = `${API_BASE_URL}/api/auth/`;
const POMODORO_URL = `${API_BASE_URL}/api/pomodoro/preferences/`;
const FOCUS_SESSION_URL = `${API_BASE_URL}/api/focus-sessions/`;
const NOTIFICATION_URL = `${API_BASE_URL}/api/notifications/`;
const NOTIFICATION_PREFERENCE_URL = `${API_BASE_URL}/api/notifications/preferences/`;

const defaultPomodoroPreferences = {
  focus_minutes: 25,
  short_break_minutes: 5,
  long_break_minutes: 15,
  sessions_before_long_break: 4,
  automatic_breaks: true,
  automatic_focus: false,
  sound_enabled: true,
  notifications_enabled: true,
};

const defaultNotificationPreferences = {
  notifications_enabled: true,
  browser_notifications_enabled: false,
  default_reminder_minutes: 30,
  overdue_alerts_enabled: true,
  daily_summary_enabled: false,
  daily_summary_time: "09:00",
};

const readSavedPomodoroTimer = () => {
  try {
    return JSON.parse(localStorage.getItem("pomodoro_timer")) || {};
  } catch {
    return {};
  }
};

const getAuthHeaders = () => {
  const saved = localStorage.getItem("todo_user");
  const user = saved ? JSON.parse(saved) : null;
  return {
    "Content-Type": "application/json",
    ...(user?.access ? { Authorization: `Bearer ${user.access}` } : {})
  };
};

const normalizeTimeInput = (value) => {
  if (/^\d{2}:\d{2}$/.test(value || "")) return value;
  const match = (value || "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "";
  let hours = Number(match[1]);
  if (match[3].toUpperCase() === "PM" && hours !== 12) hours += 12;
  if (match[3].toUpperCase() === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
};

const formatTimeLabel = (value) => {
  if (!/^\d{2}:\d{2}$/.test(value || "")) return value || "Anytime";
  const [hours, minutes] = value.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
};

const getTimeInMinutes = (value) => {
  const normalized = normalizeTimeInput(value);
  const match = normalized.match(/^(\d{2}):(\d{2})$/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return (Number(match[1]) * 60) + Number(match[2]);
};

function App() {

  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [focusStats, setFocusStats] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("todo_theme") || "system");
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [activeView, setActiveView] = useState("Overview");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  const [authUser, setAuthUser] = useState(() => {
    const saved = localStorage.getItem("todo_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [form, setForm] = useState({
    title: "",
    category: "General",
    priority: "Medium",
    time: "09:00",
    due_date: ""
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const resolvedTheme = theme === "system"
        ? (mediaQuery.matches ? "dark" : "light")
        : theme;
      document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
      document.documentElement.style.colorScheme = resolvedTheme;
      localStorage.setItem("todo_theme", theme);
    };

    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, [theme]);

  const cycleTheme = () => {
    setTheme(previous => previous === "light"
      ? "dark"
      : previous === "dark"
        ? "system"
        : "light");
  };

  const ThemeIcon = theme === "dark"
    ? Moon
    : theme === "light"
      ? Sun
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? Moon : Sun);

  useEffect(() => {
    if (!authUser) return;
    fetch(API_URL, { headers: getAuthHeaders() })
      .then(response => {
        if (!response.ok) throw new Error("Could not load tasks");
        return response.json();
      })
      .then(data => setTasks(Array.isArray(data) ? data : data.results || []))
      .catch(() => setError("Start the Django server to load and save tasks."));
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    fetch(NOTIFICATION_URL, { headers: getAuthHeaders() })
      .then(response => response.ok ? response.json() : [])
      .then(data => setNotifications(Array.isArray(data) ? data : data.results || []))
      .catch(() => setNotifications([]));
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    fetch(`${FOCUS_SESSION_URL}stats/`, { headers: getAuthHeaders() })
      .then(response => response.ok ? response.json() : null)
      .then(data => setFocusStats(data))
      .catch(() => setFocusStats(null));
  }, [authUser]);

  const signOut = async () => {
    try {
      await fetch(`${AUTH_URL}signout/`, {
        method: "POST",
        headers: getAuthHeaders()
      });
    } finally {
      localStorage.removeItem("todo_user");
      setAuthUser(null);
    }
  };

  const completed = tasks.filter(
    task => task.completed
  ).length;

  const progress = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0;
  const unreadNotifications = notifications.filter(notification => !notification.is_read).length;

  const toggleTask = async (id) => {
    const task = tasks.find(item => item.id === id);
    if (!task) return;

    try {
      const response = await fetch(`${API_URL}${id}/`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({
        completed: !task.completed,
        completed_at: !task.completed
          ? (() => {
              const today = new Date();
              return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
            })()
          : null
      })
      });
      if (!response.ok) throw new Error("Could not update task");
      const updated = await response.json();
      setTasks(previous => previous.map(item => item.id === id ? updated : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ title: "", category: "General", priority: "Medium", time: "09:00", due_date: "" });
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      category: task.category,
      priority: task.priority,
      time: normalizeTimeInput(task.time),
      due_date: task.due_date || ""
    });
    setModalOpen(true);
  };

  const saveTask = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) return;

    try {
      const response = await fetch(editingId ? `${API_URL}${editingId}/` : API_URL, {
        method: editingId ? "PATCH" : "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...form, title: form.title.trim(), time: formatTimeLabel(form.time) })
      });
      if (!response.ok) throw new Error(editingId ? "Could not update task" : "Could not add task");
      const saved = await response.json();
      setTasks(previous => editingId
        ? previous.map(task => task.id === editingId ? saved : task)
        : [saved, ...previous]);
      setForm({ title: "", category: "General", priority: "Medium", time: "09:00", due_date: "" });
      setEditingId(null);
      setModalOpen(false);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteTask = async (id) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      const response = await fetch(`${API_URL}${id}/`, {
        method: "DELETE",
        headers: getAuthHeaders()
      });
      if (!response.ok) throw new Error("Could not delete task");
      setTasks(previous => previous.filter(task => task.id !== id));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const visibleTasks = tasks
    .filter(task => {
      const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase()) ||
        task.category.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "All" ||
        (filter === "Completed" && task.completed) ||
        (filter === "Pending" && !task.completed);
      return matchesSearch && matchesFilter;
    })
    .sort((first, second) => {
      const timeDifference = getTimeInMinutes(first.time) - getTimeInMinutes(second.time);
      if (timeDifference !== 0) return timeDifference;

      const priorityRank = { High: 0, Medium: 1, Low: 2 };
      const priorityDifference = (priorityRank[first.priority] ?? 3) - (priorityRank[second.priority] ?? 3);
      if (priorityDifference !== 0) return priorityDifference;

      return second.id - first.id;
    });

  const navigation = [
    { name: "Overview", icon: Home },
    { name: "My Tasks", icon: ListTodo },
    { name: "Calendar", icon: CalendarDays },
    { name: "Insights", icon: ChartNoAxesCombined },
    { name: "Focus Mode", icon: Timer },
    { name: "Notifications", icon: Bell },
    { name: "Settings", icon: Settings }
  ];

  if (!authUser) {
    return <AuthLanding onAuthenticated={(user) => {
      localStorage.setItem("todo_user", JSON.stringify(user));
      setAuthUser(user);
    }} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F6FC] text-gray-800">

      {/* Desktop sidebar */}

      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-100 p-6 flex-col">

        <div className="flex items-center gap-3 mb-12">
          <div className="bg-violet-600 text-white p-2 rounded-xl">
            <CheckCircle2 size={25} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            To Do List
          </h1>
        </div>

        <p className="text-xs uppercase tracking-wider text-gray-400 mb-4">
          Workspace
        </p>

        <nav className="space-y-2">

          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveView(item.name)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition ${
                activeView === item.name
                  ? "bg-violet-50 text-violet-700 font-semibold"
                  : "text-gray-500 hover:bg-gray-50"
              }`}
            >
              <item.icon size={20} />
              {item.name}
            </button>
          ))}

        </nav>

        <div className="mt-auto bg-violet-50 p-4 rounded-2xl">
          <Sparkles className="text-violet-600 mb-3" />
          <p className="font-semibold text-sm">
            Stay consistent!
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Small steps lead to big achievements.
          </p>
        </div>

      </aside>

      {/* Mobile header */}

      <header className="md:hidden flex justify-between items-center p-5 bg-white border-b">

        <div className="flex items-center gap-2">
          <div className="bg-violet-600 text-white p-2 rounded-lg">
            <CheckCircle2 size={21} />
          </div>
          <span className="font-bold text-xl">To Do List</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveView("Notifications")}
            className="relative rounded-lg p-2 text-gray-500"
            aria-label="Open notifications"
          >
            <Bell size={20} />
            {unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-violet-600" />
            )}
          </button>
          <button
            onClick={cycleTheme}
            className="rounded-lg p-2 text-gray-500"
            aria-label={`Theme: ${theme}`}
            title={`Theme: ${theme}`}
          >
            <ThemeIcon size={20} />
          </button>
          <button onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>

      </header>

      {menuOpen && (
        <div className="md:hidden bg-white p-4 border-b space-y-2">
          {navigation.map(item => (
            <button
              key={item.name}
              onClick={() => { setActiveView(item.name); setMenuOpen(false); }}
              className="flex gap-3 p-3 w-full text-gray-600"
            >
              <item.icon size={20} />
              {item.name}
            </button>
          ))}
        </div>
      )}

      {/* Main content */}

      <main className="md:ml-64 p-5 md:p-10 pb-28 md:pb-10">

        {/* Top bar */}

        <div className="flex justify-between items-center mb-10">

          <div>
            <h2 className="text-2xl md:text-3xl font-bold">
              {activeView === "Overview" ? "Good morning! 👋" : activeView}
            </h2>
            <p className="text-gray-500 mt-2">
              Make today count. One task at a time.
            </p>
          </div>

          <div className="hidden md:flex gap-3 items-center">
            <button
              onClick={cycleTheme}
              className="p-3 bg-white rounded-xl border"
              aria-label={`Theme: ${theme}`}
              title={`Theme: ${theme}`}
            >
              <ThemeIcon size={19} />
            </button>
            <button onClick={() => setActiveView("My Tasks")} className="p-3 bg-white rounded-xl border" aria-label="Search tasks">
              <Search size={19} />
            </button>
            <button onClick={() => setActiveView("Notifications")} className="relative p-3 bg-white rounded-xl border" aria-label="Open notifications">
              <Bell size={19} />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 rounded-full border border-gray-100 bg-white p-1.5 pr-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 font-bold text-violet-700">
                {(authUser.name || "U").charAt(0).toUpperCase()}
              </div>
              <button onClick={signOut} className="text-gray-400 hover:text-red-500" aria-label="Sign out">
                <LogOut size={18} />
              </button>
            </div>
          </div>

        </div>

        {activeView === "Overview" && (
          <>
        {/* Statistics */}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">

          <StatCard
            title="Total Tasks"
            value={tasks.length}
            icon={ListTodo}
            color="violet"
          />

          <StatCard
            title="Completed"
            value={completed}
            icon={CheckCircle2}
            color="green"
          />

          <StatCard
            title="Pending"
            value={tasks.length - completed}
            icon={Clock}
            color="orange"
          />

          <StatCard
            title="Daily Streak"
            value="5 Days"
            icon={Flame}
            color="pink"
          />

        </section>

        {/* Productivity card */}

        <section className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-6 md:p-8 rounded-3xl mb-8">

          <div className="flex flex-col md:flex-row justify-between gap-6">

            <div>
              <p className="text-violet-100 text-sm">
                YOUR PRODUCTIVITY
              </p>

              <h2 className="text-3xl font-bold mt-3">
                {progress}% Completed
              </h2>

              <p className="text-violet-100 mt-2">
                You're doing great. Keep it up!
              </p>
            </div>

            <div className="flex items-center gap-4">

              <div className="w-24 h-24 rounded-full border-8 border-violet-300 flex items-center justify-center">
                <span className="text-xl font-bold">
                  {progress}%
                </span>
              </div>

              <div>
                <p className="font-semibold">
                  Daily Goal
                </p>
                <p className="text-sm text-violet-100">
                  {completed} of {tasks.length} tasks
                </p>
              </div>

            </div>

          </div>

          <div className="mt-7 bg-violet-400/40 h-2 rounded-full overflow-hidden">
            <div
              className="bg-white h-full rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

        </section>

          </>
        )}

        {(activeView === "Overview" || activeView === "My Tasks") && (
        <section className="bg-white rounded-3xl p-5 md:p-7 shadow-sm border border-gray-100">

          <div className="flex justify-between items-center mb-6">

            <div>
              <h2 className="text-xl font-bold">
                Today's Tasks
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                Manage your daily activities.
              </p>
            </div>

            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-3 rounded-xl text-sm font-semibold"
            >
              <Plus size={18} />
              <span className="hidden sm:inline">Add Task</span>
            </button>

          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <label className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search tasks"
                className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 outline-none focus:border-violet-400"
              />
            </label>
            <select
              value={filter}
              onChange={event => setFilter(event.target.value)}
              className="rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none"
            >
              <option>All</option>
              <option>Pending</option>
              <option>Completed</option>
            </select>
          </div>

          {error && (
            <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
          )}

          <div className="space-y-3">

            {visibleTasks.map(task => (

              <div
                key={task.id}
                className="flex items-center gap-3 p-4 border border-gray-100 rounded-2xl hover:bg-gray-50 transition"
              >

                <button
                  onClick={() => toggleTask(task.id)}
                  aria-label={`Mark ${task.title} ${
                    task.completed ? "pending" : "completed"
                  }`}
                >
                  {task.completed
                    ? <CheckCircle2 className="text-green-500" />
                    : <Circle className="text-gray-300" />
                  }
                </button>

                <div className="flex-1 min-w-0">

                  <p className={`font-semibold text-sm ${
                    task.completed
                      ? "line-through text-gray-400"
                      : "text-gray-800"
                  }`}>
                    {task.title}
                  </p>

                  <p className="text-xs text-gray-400 mt-1">
                    {task.category} · {task.time}
                  </p>

                </div>

                <span className={`hidden sm:block text-xs px-3 py-1 rounded-full ${
                  task.priority === "High"
                    ? "bg-red-50 text-red-600"
                    : task.priority === "Medium"
                    ? "bg-orange-50 text-orange-600"
                    : "bg-green-50 text-green-600"
                }`}>
                  {task.priority}
                </span>

                <button
                  onClick={() => openEditModal(task)}
                  className="p-2 text-gray-300 hover:text-violet-600 transition"
                  aria-label={`Edit ${task.title}`}
                >
                  <Pencil size={18} />
                </button>

                <button
                  onClick={() => {
                    try {
                      const saved = JSON.parse(localStorage.getItem("pomodoro_timer")) || {};
                      localStorage.setItem("pomodoro_timer", JSON.stringify({
                        ...saved,
                        selectedTaskId: String(task.id),
                      }));
                    } catch {
                      localStorage.setItem("pomodoro_timer", JSON.stringify({ selectedTaskId: String(task.id) }));
                    }
                    setActiveView("Focus Mode");
                  }}
                  className="p-2 text-gray-300 hover:text-violet-600 transition"
                  aria-label={`Focus on ${task.title}`}
                >
                  <Timer size={18} />
                </button>

                <button
                  onClick={() => deleteTask(task.id)}
                  className="p-2 text-gray-300 hover:text-red-500 transition"
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 size={18} />
                </button>

              </div>

            ))}

          </div>

          {visibleTasks.length === 0 && (
            <p className="text-center text-gray-400 py-8">
              {tasks.length === 0 ? "No tasks yet. Add your first task!" : "No tasks match this view."}
            </p>
          )}

        </section>
        )}

        {activeView === "Calendar" && (
          <section className="rounded-3xl border border-gray-100 bg-white p-5 md:p-7 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Calendar</h2>
                <p className="mt-1 text-sm text-gray-400">Tasks scheduled by due date.</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))} className="rounded-lg border px-3 py-2">Prev</button>
                <button onClick={() => setCalendarMonth(new Date())} className="rounded-lg border px-3 py-2">Today</button>
                <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))} className="rounded-lg border px-3 py-2">Next</button>
              </div>
            </div>

            <h3 className="mb-4 text-lg font-bold">
              {calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h3>

            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-gray-100 bg-gray-100">
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => (
                <div key={day} className="bg-gray-50 p-2 text-center text-xs font-semibold text-gray-500">{day}</div>
              ))}
              {Array.from({ length: 42 }, (_, index) => {
                const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
                const date = new Date(first.getFullYear(), first.getMonth(), index - first.getDay() + 1);
                const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                const dayTasks = tasks.filter(task => task.due_date === dateKey);
                const finishedTasks = tasks.filter(task => task.completed_at === dateKey);
                const inMonth = date.getMonth() === calendarMonth.getMonth();
                return (
                  <button
                    key={dateKey}
                    onClick={() => setSelectedDate(dateKey)}
                    className={`min-h-24 bg-white p-2 text-left align-top ${inMonth ? "text-gray-800" : "text-gray-300"} ${selectedDate === dateKey ? "ring-2 ring-inset ring-violet-500" : ""}`}
                  >
                    <span className="text-xs font-semibold">{date.getDate()}</span>
                    <div className="mt-1 space-y-1">
                      {finishedTasks.slice(0, 2).map(task => (
                        <div key={`finished-${task.id}`} className="truncate rounded bg-green-50 px-1.5 py-1 text-[10px] text-green-700">✓ {task.title}</div>
                      ))}
                      {dayTasks.slice(0, Math.max(0, 3 - finishedTasks.length)).map(task => (
                        <div key={task.id} className="truncate rounded bg-violet-50 px-1.5 py-1 text-[10px] text-violet-700">{task.title}</div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const [year, month, day] = selectedDate.split("-").map(Number);
              const selectedLabel = new Date(year, month - 1, day).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
              });
              const finished = tasks.filter(task => task.completed_at === selectedDate);
              const scheduled = tasks.filter(task => task.due_date === selectedDate);

              return (
                <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
                  <div className="rounded-2xl border border-green-100 bg-green-50/60 p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase text-green-600">Work finished</p>
                        <h3 className="mt-1 font-bold text-gray-900">{selectedLabel}</h3>
                      </div>
                      <span className="rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">{finished.length}</span>
                    </div>

                    {finished.length === 0 ? (
                      <p className="rounded-xl bg-white/70 px-4 py-5 text-sm text-gray-400">No work was marked complete on this day.</p>
                    ) : (
                      <div className="space-y-2">
                        {finished.map(task => (
                          <div key={task.id} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3">
                            <CheckCircle2 size={18} className="text-green-500" />
                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{task.title}</p><p className="mt-1 text-xs text-gray-400">{task.category} · {task.priority} priority</p></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase text-violet-600">Scheduled</p>
                        <h3 className="mt-1 font-bold text-gray-900">Tasks for this day</h3>
                      </div>
                      <button
                        onClick={() => {
                          setEditingId(null);
                          setForm({ title: "", category: "General", priority: "Medium", time: "09:00", due_date: selectedDate });
                          setModalOpen(true);
                        }}
                        className="flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold text-white"
                      >
                        <Plus size={14} /> Add
                      </button>
                    </div>

                    {scheduled.length === 0 ? (
                      <p className="rounded-xl bg-white/70 px-4 py-5 text-sm text-gray-400">No tasks are scheduled for this day.</p>
                    ) : (
                      <div className="space-y-2">
                        {scheduled.map(task => (
                          <button key={task.id} onClick={() => openEditModal(task)} className="flex w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-left">
                            {task.completed ? <CheckCircle2 size={18} className="text-green-500" /> : <Circle size={18} className="text-gray-300" />}
                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{task.title}</p><p className="mt-1 text-xs text-gray-400">{task.time} · {task.priority}</p></div>
                            <Pencil size={15} className="text-gray-300" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>
        )}

        {activeView === "Insights" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <StatCard title="Completion Rate" value={`${progress}%`} icon={ChartNoAxesCombined} color="violet" />
              <StatCard title="Completed" value={completed} icon={CheckCircle2} color="green" />
              <StatCard title="Still Pending" value={tasks.length - completed} icon={Clock} color="orange" />
            </div>
            {focusStats && (
              <>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <StatCard title="Focus Sessions" value={focusStats.total_focus_sessions} icon={Timer} color="violet" />
                  <StatCard title="Today" value={`${Math.round(focusStats.daily_focus_seconds / 60)} min`} icon={Clock} color="green" />
                  <StatCard title="This Week" value={`${Math.round(focusStats.weekly_focus_seconds / 60)} min`} icon={ChartNoAxesCombined} color="orange" />
                  <StatCard title="This Month" value={`${Math.round(focusStats.monthly_focus_seconds / 60)} min`} icon={CalendarDays} color="pink" />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl border border-gray-100 bg-white p-5 md:p-7 shadow-sm">
                    <h2 className="text-xl font-bold">Focus outcomes</h2>
                    <p className="mt-2 text-sm text-gray-400">{focusStats.completed_sessions} completed · {focusStats.interrupted_sessions} interrupted</p>
                    <p className="mt-4 text-sm"><span className="font-semibold">Most productive day:</span> {focusStats.most_productive_day || "Not enough data"}</p>
                  </div>
                  <div className="rounded-3xl border border-gray-100 bg-white p-5 md:p-7 shadow-sm">
                    <h2 className="text-xl font-bold">Focus time per task</h2>
                    <div className="mt-4 space-y-2">
                      {focusStats.focus_time_per_task.map(item => (
                        <div key={item.task_id} className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-sm">
                          <span className="font-semibold">{item.task_title}</span>
                          <span className="text-gray-500">{Math.round(item.focus_seconds / 60)} min</span>
                        </div>
                      ))}
                      {focusStats.focus_time_per_task.length === 0 && <p className="text-sm text-gray-400">No task-linked focus sessions yet.</p>}
                    </div>
                  </div>
                </div>
              </>
            )}
            <div className="rounded-3xl border border-gray-100 bg-white p-5 md:p-7 shadow-sm">
              <h2 className="mb-6 text-xl font-bold">Tasks by priority</h2>
              {["High", "Medium", "Low"].map(priority => {
                const count = tasks.filter(task => task.priority === priority).length;
                const share = tasks.length ? Math.round((count / tasks.length) * 100) : 0;
                return (
                  <div key={priority} className="mb-5">
                    <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">{priority}</span><span className="text-gray-400">{count} tasks</span></div>
                    <div className="h-3 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-violet-500" style={{ width: `${share}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeView === "Focus Mode" && (
          <PomodoroTimer tasks={tasks} />
        )}

        {activeView === "Notifications" && (
          <NotificationCenter
            notifications={notifications}
            setNotifications={setNotifications}
            setActiveView={setActiveView}
          />
        )}

        {activeView === "Settings" && (
          <NotificationSettings />
        )}

        {/* Bottom navigation for mobile */}

        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex justify-around p-3 z-50">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveView(item.name)}
              className={`p-2 ${activeView === item.name ? "text-violet-600" : "text-gray-400"}`}
              aria-label={item.name}
            >
              <item.icon size={21} />
            </button>
          ))}
          <button onClick={openCreateModal} className="rounded-full bg-violet-600 p-2 text-white" aria-label="Add task">
            <Plus size={21} />
          </button>
        </nav>

      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/35 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-task-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-violet-600">{editingId ? "Edit task" : "New task"}</p>
                <h2 id="add-task-title" className="mt-1 text-xl font-bold text-gray-900">{editingId ? "Update your task" : "Add to your list"}</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveTask} className="space-y-4">
              <label className="block text-sm font-semibold text-gray-700">
                Task name
                <input
                  autoFocus
                  required
                  value={form.title}
                  onChange={event => setForm(previous => ({ ...previous, title: event.target.value }))}
                  placeholder="What needs to be done?"
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 font-normal outline-none focus:border-violet-400"
                />
              </label>

              <label className="block text-sm font-semibold text-gray-700">
                Due date
                <input
                  type="date"
                  value={form.due_date}
                  onChange={event => setForm(previous => ({ ...previous, due_date: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 font-normal outline-none focus:border-violet-400"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-semibold text-gray-700">
                  Category
                  <input
                    value={form.category}
                    onChange={event => setForm(previous => ({ ...previous, category: event.target.value }))}
                    className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 font-normal outline-none focus:border-violet-400"
                  />
                </label>

                <label className="text-sm font-semibold text-gray-700">
                  Time
                  <input
                    type="time"
                    step="300"
                    value={form.time}
                    onChange={event => setForm(previous => ({ ...previous, time: event.target.value }))}
                    className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 font-normal outline-none focus:border-violet-400"
                  />
                </label>
              </div>

              <label className="block text-sm font-semibold text-gray-700">
                Priority
                <select
                  value={form.priority}
                  onChange={event => setForm(previous => ({ ...previous, priority: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 font-normal outline-none focus:border-violet-400"
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white hover:bg-violet-700"
              >
                {editingId ? "Save changes" : "Create task"}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

function AuthLanding({ onAuthenticated }) {
  const [mode, setMode] = useState("signup");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${AUTH_URL}${mode}/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not continue");
      onAuthenticated(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  return (
    <main className="landing-shell min-h-screen bg-[#F7F8FC] text-[#25243A]">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between px-5 py-5 md:px-8">
        <button onClick={() => switchMode("signup")} className="flex items-center gap-2" aria-label="To Do List home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6957D9] text-white shadow-lg shadow-violet-200">
            <CheckCircle2 size={22} />
          </span>
          <span className="text-xl font-bold tracking-tight">To Do List</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => switchMode("signin")}
            className={`hidden rounded-xl px-4 py-2.5 text-sm font-semibold sm:block ${mode === "signin" ? "bg-white shadow-sm" : "text-gray-500 hover:text-gray-900"}`}
          >
            Sign in
          </button>
          <button
            onClick={() => switchMode("signup")}
            className="rounded-xl bg-[#6957D9] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-200"
          >
            Get started
          </button>
        </div>
      </header>

      <section className="mx-auto grid max-w-[1180px] items-center gap-12 px-5 pb-10 pt-8 md:px-8 lg:grid-cols-[1.08fr_.92fr] lg:pb-16 lg:pt-12">
        <div className="landing-copy">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-[#6957D9] shadow-sm">
            <Sparkles size={15} /> One place for everything that matters
          </div>
          <h1 className="max-w-[650px] text-[42px] font-extrabold leading-[1.05] tracking-tight md:text-[64px]">
            Turn your plans into <span className="text-[#6957D9]">progress.</span>
          </h1>
          <p className="mt-5 max-w-[540px] text-base leading-7 text-gray-500 md:text-lg">
            Organize daily tasks, track priorities, plan your calendar, and see exactly how much you are accomplishing.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {["Simple daily planning", "Clear progress insights", "Calendar scheduling"].map(feature => (
              <span key={feature} className="flex items-center gap-2 rounded-xl border border-gray-100 bg-white px-3 py-2.5 text-sm font-semibold text-gray-600 shadow-sm">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-100 text-green-600"><CheckCircle2 size={13} /></span>
                {feature}
              </span>
            ))}
          </div>

          <div className="landing-preview mt-10 hidden max-w-[620px] md:block">
            <div className="rounded-[24px] border border-white bg-white/90 p-4 shadow-[0_28px_80px_rgba(76,64,130,.14)]">
              <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
                <div><p className="text-[10px] font-bold uppercase text-violet-500">Today</p><p className="mt-1 text-sm font-bold">Good morning!</p></div>
                <div className="flex gap-2"><span className="h-8 w-8 rounded-full bg-orange-100" /><span className="h-8 w-8 rounded-full bg-violet-100" /></div>
              </div>
              <div className="grid grid-cols-[repeat(3,1fr)] gap-3">
                {[{n:"8",l:"Total",c:"bg-violet-50"},{n:"5",l:"Done",c:"bg-green-50"},{n:"3",l:"Pending",c:"bg-orange-50"}].map(item => (
                  <div key={item.l} className={`rounded-xl ${item.c} p-3`}><p className="text-lg font-extrabold">{item.n}</p><p className="mt-1 text-[10px] text-gray-500">{item.l}</p></div>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                {["Plan the week", "Review project notes", "Finish design draft"].map((title, index) => (
                  <div key={title} className="flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-2.5 text-xs">
                    {index === 0 ? <CheckCircle2 size={16} className="text-green-500" /> : <Circle size={16} className="text-gray-300" />}
                    <span className={index === 0 ? "text-gray-400 line-through" : "font-semibold"}>{title}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-violet-100/60 blur-2xl" />
          <div className="relative mx-auto w-full max-w-[440px] rounded-[28px] border border-white bg-white p-6 shadow-[0_24px_70px_rgba(55,48,90,.12)] md:p-8">
            <div className="mb-7 flex rounded-xl bg-gray-100 p-1">
              <button onClick={() => switchMode("signup")} className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === "signup" ? "bg-white text-gray-900 shadow-sm" : "text-gray-400"}`}>Create account</button>
              <button onClick={() => switchMode("signin")} className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === "signin" ? "bg-white text-gray-900 shadow-sm" : "text-gray-400"}`}>Sign in</button>
            </div>

            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6957D9]">{mode === "signup" ? "Start for free" : "Welcome back"}</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{mode === "signup" ? "Create your account" : "Sign in to continue"}</h2>
              <p className="mt-2 text-sm text-gray-400">{mode === "signup" ? "A clearer, calmer day starts here." : "Pick up right where you left off."}</p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <label className="block text-sm font-semibold text-gray-700">
                  Full name
                  <div className="mt-2 flex items-center rounded-xl border border-gray-200 px-3 focus-within:border-violet-400">
                    <User size={17} className="text-gray-400" />
                    <input required value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))} placeholder="Alex Morgan" className="w-full px-3 py-3 text-sm font-normal outline-none" />
                  </div>
                </label>
              )}

              <label className="block text-sm font-semibold text-gray-700">
                Email address
                <input required type="email" value={form.email} onChange={event => setForm(previous => ({ ...previous, email: event.target.value }))} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-normal outline-none focus:border-violet-400" />
              </label>

              <label className="block text-sm font-semibold text-gray-700">
                Password
                <div className="mt-2 flex items-center rounded-xl border border-gray-200 px-3 focus-within:border-violet-400">
                  <input required type={showPassword ? "text" : "password"} value={form.password} onChange={event => setForm(previous => ({ ...previous, password: event.target.value }))} placeholder="At least 6 characters" className="w-full py-3 text-sm font-normal outline-none" />
                  <button type="button" onClick={() => setShowPassword(previous => !previous)} className="text-gray-400" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </label>

              {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

              <button disabled={loading} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6957D9] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-[#5947C7] disabled:opacity-60">
                {loading ? "Please wait..." : mode === "signup" ? "Create free account" : "Sign in"}
                {!loading && <ArrowRight size={17} />}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-gray-400">
              {mode === "signup" ? "Already have an account? " : "New to To Do List? "}
              <button onClick={() => switchMode(mode === "signup" ? "signin" : "signup")} className="font-bold text-[#6957D9]">
                {mode === "signup" ? "Sign in" : "Create account"}
              </button>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function NotificationCenter({ notifications, setNotifications, setActiveView }) {
  const refresh = async () => {
    const response = await fetch(NOTIFICATION_URL, { headers: getAuthHeaders() });
    if (response.ok) {
      const data = await response.json();
      setNotifications(Array.isArray(data) ? data : data.results || []);
    }
  };

  const markRead = async (notification) => {
    await fetch(`${NOTIFICATION_URL}${notification.id}/mark_read/`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    await refresh();
  };

  const markAllRead = async () => {
    await fetch(`${NOTIFICATION_URL}mark_all_read/`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    await refresh();
  };

  const deleteNotification = async (notification) => {
    await fetch(`${NOTIFICATION_URL}${notification.id}/delete_notification/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    await refresh();
  };

  const clearAll = async () => {
    await fetch(`${NOTIFICATION_URL}clear_all/`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    await refresh();
  };

  return (
    <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm md:p-7">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Notifications</h2>
          <p className="mt-1 text-sm text-gray-400">{notifications.filter(item => !item.is_read).length} unread</p>
        </div>
        <div className="flex gap-2">
          <button onClick={markAllRead} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold">
            <CheckCheck size={17} /> Mark all read
          </button>
          <button onClick={clearAll} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold">
            <Trash2 size={17} /> Clear all
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {notifications.map(notification => (
          <div
            key={notification.id}
            className={`rounded-2xl border p-4 ${notification.is_read ? "border-gray-100" : "border-violet-200 bg-violet-50/40"}`}
          >
            <button
              onClick={() => {
                if (!notification.is_read) markRead(notification);
                if (notification.task) setActiveView("My Tasks");
              }}
              className="w-full text-left"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{notification.title}</p>
                  <p className="mt-1 text-sm text-gray-500">{notification.description}</p>
                  {notification.task_title && (
                    <p className="mt-2 text-xs font-semibold text-violet-600">Task: {notification.task_title}</p>
                  )}
                  <p className="mt-2 text-xs text-gray-400">{new Date(notification.created_at).toLocaleString()}</p>
                </div>
                {!notification.is_read && <span className="mt-1 h-2.5 w-2.5 rounded-full bg-violet-600" />}
              </div>
            </button>
            <div className="mt-3 flex gap-2">
              {!notification.is_read && (
                <button onClick={() => markRead(notification)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Mark read</button>
              )}
              <button onClick={() => deleteNotification(notification)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-red-500">Delete</button>
            </div>
          </div>
        ))}
        {notifications.length === 0 && (
          <p className="rounded-2xl border border-gray-100 px-4 py-10 text-center text-sm text-gray-400">No notifications yet.</p>
        )}
      </div>
    </section>
  );
}

function NotificationSettings() {
  const [preferences, setPreferences] = useState(defaultNotificationPreferences);
  const [permission, setPermission] = useState(() =>
    "Notification" in window ? Notification.permission : "unsupported");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    fetch(NOTIFICATION_PREFERENCE_URL, { headers: getAuthHeaders() })
      .then(response => response.ok ? response.json() : defaultNotificationPreferences)
      .then(data => setPreferences(previous => ({ ...previous, ...data })))
      .catch(() => {});
  }, []);

  const update = async (patch) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setSaved("");
    const response = await fetch(NOTIFICATION_PREFERENCE_URL, {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(patch),
    });
    if (response.ok) setSaved("Notification settings saved.");
  };

  const requestBrowserPermission = async () => {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    update({ browser_notifications_enabled: result === "granted" });
  };

  return (
    <section className="max-w-3xl rounded-3xl border border-gray-100 bg-white p-5 shadow-sm md:p-7">
      <h2 className="text-xl font-bold">Notification settings</h2>
      {saved && <p className="mt-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">{saved}</p>}
      <div className="mt-6 space-y-4">
        {[
          ["notifications_enabled", "Enable notifications"],
          ["browser_notifications_enabled", "Enable browser notifications"],
          ["overdue_alerts_enabled", "Enable overdue alerts"],
          ["daily_summary_enabled", "Enable daily productivity summary"],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center justify-between rounded-2xl border border-gray-100 px-4 py-4 font-semibold">
            {label}
            <input
              type="checkbox"
              checked={Boolean(preferences[key])}
              onChange={event => update({ [key]: event.target.checked })}
            />
          </label>
        ))}

        <label className="flex items-center justify-between rounded-2xl border border-gray-100 px-4 py-4 font-semibold">
          Default reminder
          <select
            value={preferences.default_reminder_minutes}
            onChange={event => update({ default_reminder_minutes: Number(event.target.value) })}
            className="rounded-xl border border-gray-200 px-3 py-2"
          >
            <option value={0}>At the due time</option>
            <option value={5}>5 minutes before</option>
            <option value={15}>15 minutes before</option>
            <option value={30}>30 minutes before</option>
            <option value={60}>1 hour before</option>
            <option value={1440}>1 day before</option>
          </select>
        </label>

        <label className="flex items-center justify-between rounded-2xl border border-gray-100 px-4 py-4 font-semibold">
          Daily summary time
          <input
            type="time"
            value={preferences.daily_summary_time}
            onChange={event => update({ daily_summary_time: event.target.value })}
            className="rounded-xl border border-gray-200 px-3 py-2"
          />
        </label>

        <div className="rounded-2xl border border-gray-100 px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">Browser permission</p>
              <p className="mt-1 text-sm text-gray-400">Status: {permission}</p>
            </div>
            <button onClick={requestBrowserPermission} className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white">
              Request permission
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function PomodoroTimer({ tasks }) {
  const initialTimer = readSavedPomodoroTimer();
  const [preferences, setPreferences] = useState(defaultPomodoroPreferences);
  const [sessionType, setSessionType] = useState(initialTimer.sessionType || "focus");
  const [status, setStatus] = useState(initialTimer.status || "idle");
  const [remainingMs, setRemainingMs] = useState(initialTimer.remainingMs || 25 * 60 * 1000);
  const [endAt, setEndAt] = useState(initialTimer.endAt || null);
  const [selectedTaskId, setSelectedTaskId] = useState(initialTimer.selectedTaskId || "");
  const [focusCount, setFocusCount] = useState(initialTimer.focusCount || 0);
  const backendSessionId = useRef(null);
  const completionHandled = useRef(false);
  const completeSessionRef = useRef(null);

  const durationFor = useCallback((type, prefs = preferences) =>
    (type === "focus"
      ? prefs.focus_minutes
      : type === "short_break"
        ? prefs.short_break_minutes
        : prefs.long_break_minutes) * 60 * 1000,
  [preferences]);

  useEffect(() => {
    fetch(POMODORO_URL, { headers: getAuthHeaders() })
      .then(response => response.ok ? response.json() : defaultPomodoroPreferences)
      .then(prefs => setPreferences(prefs))
      .catch(() => {});
  }, []);

  useEffect(() => {
    localStorage.setItem("pomodoro_timer", JSON.stringify({
      sessionType,
      status,
      remainingMs,
      endAt,
      selectedTaskId,
      focusCount,
    }));
  }, [sessionType, status, remainingMs, endAt, selectedTaskId, focusCount]);

  useEffect(() => {
    if (status !== "running" || !endAt) return undefined;

    const tick = () => {
      const nextRemaining = Math.max(0, endAt - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining === 0 && !completionHandled.current) {
        completionHandled.current = true;
        completeSessionRef.current?.("completed");
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [status, endAt]);

  const updatePreferences = async (patch) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    if (status === "idle") {
      setRemainingMs(durationFor(sessionType, next));
    }
    try {
      await fetch(POMODORO_URL, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(patch),
      });
    } catch {
      // Keep the settings usable locally if the API is temporarily unavailable.
    }
  };

  const startBackendSession = useCallback(async () => {
    try {
      const response = await fetch(`${FOCUS_SESSION_URL}start/`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          task: selectedTaskId || null,
          session_type: sessionType,
          planned_duration_seconds: Math.round(durationFor(sessionType) / 1000),
        }),
      });
      if (response.ok) {
        const session = await response.json();
        backendSessionId.current = session.id;
      }
    } catch {
      backendSessionId.current = null;
    }
  }, [durationFor, selectedTaskId, sessionType]);

  const finishBackendSession = useCallback(async (outcome) => {
    if (!backendSessionId.current) return;
    const elapsedSeconds = sessionType === "focus"
      ? Math.round((durationFor("focus") - remainingMs) / 1000)
      : 0;
    try {
      await fetch(`${FOCUS_SESSION_URL}${backendSessionId.current}/finish/`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ outcome, elapsed_seconds: elapsedSeconds }),
      });
    } catch {
      // The local timer remains accurate even when the API is unavailable.
    }
    backendSessionId.current = null;
  }, [durationFor, remainingMs, sessionType]);

  const nextSessionType = useCallback((completedFocusCount) => {
    if (sessionType === "focus") {
      return completedFocusCount % preferences.sessions_before_long_break === 0
        ? "long_break"
        : "short_break";
    }
    return "focus";
  }, [preferences.sessions_before_long_break, sessionType]);

  async function completeSession(outcome) {
    await finishBackendSession(outcome);
    const nextFocusCount = outcome === "completed" && sessionType === "focus"
      ? focusCount + 1
      : focusCount;
    if (outcome === "completed" && sessionType === "focus") {
      setFocusCount(nextFocusCount);
    }

    if (preferences.sound_enabled) {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.frequency.value = 660;
      gain.gain.value = 0.08;
      oscillator.start();
      oscillator.stop(context.currentTime + 0.25);
    }

    if (preferences.notifications_enabled && "Notification" in window && Notification.permission === "granted") {
      new Notification(outcome === "completed" ? "Pomodoro session complete" : "Pomodoro session skipped", {
        body: sessionType === "focus" ? "Time for a break." : "Ready for your next focus session.",
      });
    }

    const nextType = nextSessionType(nextFocusCount);
    setSessionType(nextType);
    setRemainingMs(durationFor(nextType));
    setEndAt(null);

    const shouldAutoStart = nextType === "focus"
      ? preferences.automatic_focus
      : preferences.automatic_breaks;
    if (shouldAutoStart) {
      completionHandled.current = false;
      setStatus("running");
      setEndAt(Date.now() + durationFor(nextType));
      startBackendSession();
    } else {
      setStatus("idle");
    }
  }

  useEffect(() => {
    completeSessionRef.current = completeSession;
  });

  const start = () => {
    completionHandled.current = false;
    const duration = remainingMs > 0 ? remainingMs : durationFor(sessionType);
    setRemainingMs(duration);
    setEndAt(Date.now() + duration);
    setStatus("running");
    startBackendSession();
  };

  const pause = () => {
    if (endAt) setRemainingMs(Math.max(0, endAt - Date.now()));
    setStatus("paused");
  };

  const resume = () => {
    const duration = remainingMs > 0 ? remainingMs : durationFor(sessionType);
    completionHandled.current = false;
    setRemainingMs(duration);
    setEndAt(Date.now() + duration);
    setStatus("running");
  };

  const reset = () => {
    setStatus("idle");
    setEndAt(null);
    setRemainingMs(durationFor(sessionType));
  };

  const skip = () => {
    completionHandled.current = false;
    completeSession("interrupted");
  };

  const minutes = Math.floor(remainingMs / 60000);
  const seconds = Math.floor((remainingMs % 60000) / 1000);
  const selectedTask = tasks.find(task => String(task.id) === String(selectedTaskId));
  const progress = durationFor(sessionType)
    ? Math.max(0, Math.min(100, 100 - (remainingMs / durationFor(sessionType) * 100)))
    : 0;

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="rounded-3xl border border-gray-100 bg-white p-6 text-center shadow-sm md:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-600">
          {sessionType === "focus" ? "Focus session" : sessionType === "short_break" ? "Short break" : "Long break"}
        </p>
        <div
          className="mx-auto mt-8 flex h-64 w-64 items-center justify-center rounded-full border-[12px] border-violet-100 md:h-72 md:w-72"
          style={{ background: `conic-gradient(#6957D9 ${progress}%, #ede9fe ${progress}% 100%)` }}
        >
          <div className="flex h-[calc(100%-16px)] w-[calc(100%-16px)] flex-col items-center justify-center rounded-full bg-white">
            <span className="text-6xl font-extrabold tracking-tight md:text-7xl">
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </span>
            <span className="mt-3 text-sm font-semibold capitalize text-gray-400">{status}</span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {status === "idle" && (
            <button onClick={start} className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">
              <Play size={18} /> Start
            </button>
          )}
          {status === "running" && (
            <button onClick={pause} className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">
              <Pause size={18} /> Pause
            </button>
          )}
          {status === "paused" && (
            <button onClick={resume} className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">
              <Play size={18} /> Resume
            </button>
          )}
          <button onClick={reset} className="flex items-center gap-2 rounded-xl border px-5 py-3 font-bold">
            <RotateCcw size={18} /> Reset
          </button>
          <button onClick={skip} className="flex items-center gap-2 rounded-xl border px-5 py-3 font-bold">
            <SkipForward size={18} /> Skip
          </button>
        </div>

        <div className="mt-8 flex justify-center gap-2">
          {Array.from({ length: preferences.sessions_before_long_break }, (_, index) => (
            <span key={index} className={`h-2.5 w-8 rounded-full ${index < focusCount % preferences.sessions_before_long_break ? "bg-violet-600" : "bg-violet-100"}`} />
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
          <h3 className="font-bold">Focus task</h3>
          <select
            value={selectedTaskId}
            onChange={event => setSelectedTaskId(event.target.value)}
            className="mt-3 w-full rounded-xl border border-gray-200 px-3 py-3 text-sm"
          >
            <option value="">No task selected</option>
            {tasks.filter(task => !task.completed).map(task => (
              <option key={task.id} value={task.id}>{task.title}</option>
            ))}
          </select>
          {selectedTask && (
            <div className="mt-4 rounded-2xl bg-violet-50 p-4">
              <p className="font-semibold">{selectedTask.title}</p>
              <p className="mt-1 text-xs text-gray-500">{selectedTask.priority} priority · Due {selectedTask.due_date || "not set"}</p>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
          <h3 className="mb-4 font-bold">Timer settings</h3>
          {[
            ["focus_minutes", "Focus", preferences.focus_minutes],
            ["short_break_minutes", "Short break", preferences.short_break_minutes],
            ["long_break_minutes", "Long break", preferences.long_break_minutes],
          ].map(([key, label, value]) => (
            <label key={key} className="mb-3 flex items-center justify-between text-sm">
              {label}
              <input
                type="number"
                min="1"
                max="180"
                value={value}
                onChange={event => updatePreferences({ [key]: Number(event.target.value) })}
                className="w-20 rounded-lg border border-gray-200 px-2 py-2 text-right"
              />
            </label>
          ))}
          <label className="mt-2 flex items-center justify-between text-sm">
            Automatic breaks
            <input type="checkbox" checked={preferences.automatic_breaks} onChange={event => updatePreferences({ automatic_breaks: event.target.checked })} />
          </label>
          <label className="mt-3 flex items-center justify-between text-sm">
            Automatic focus
            <input type="checkbox" checked={preferences.automatic_focus} onChange={event => updatePreferences({ automatic_focus: event.target.checked })} />
          </label>
          <label className="mt-3 flex items-center justify-between text-sm">
            Completion sound
            <input type="checkbox" checked={preferences.sound_enabled} onChange={event => updatePreferences({ sound_enabled: event.target.checked })} />
          </label>
        </div>
      </aside>
    </section>
  );
}

function StatCard({ title, value, icon: Icon, color }) {

  const colors = {
    violet: "bg-violet-50 text-violet-600",
    green: "bg-green-50 text-green-600",
    orange: "bg-orange-50 text-orange-600",
    pink: "bg-pink-50 text-pink-600"
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">

      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
        <Icon size={21} />
      </div>

      <p className="text-gray-400 text-sm mt-4">
        {title}
      </p>

      <h3 className="text-2xl font-bold mt-1">
        {value}
      </h3>

    </div>
  );
}

export default App;
