
import {
  Home,
  ListTodo,
  CalendarDays,
  ChartNoAxesCombined,
  Settings,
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
  User
} from "lucide-react";

import { useEffect, useState } from "react";

const API_URL = "https://todolist-9dlg.onrender.com/api/tasks/";
const AUTH_URL = "https://todolist-9dlg.onrender.com/api/auth/";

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
    if (!authUser) return;
    fetch(API_URL)
      .then(response => {
        if (!response.ok) throw new Error("Could not load tasks");
        return response.json();
      })
      .then(data => setTasks(Array.isArray(data) ? data : data.results || []))
      .catch(() => setError("Start the Django server to load and save tasks."));
  }, [authUser]);

  const signOut = async () => {
    try {
      await fetch(`${AUTH_URL}signout/`, { method: "POST" });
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

  const toggleTask = async (id) => {
    const task = tasks.find(item => item.id === id);
    if (!task) return;

    try {
      const response = await fetch(`${API_URL}${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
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
        headers: { "Content-Type": "application/json" },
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
      const response = await fetch(`${API_URL}${id}/`, { method: "DELETE" });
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
    { name: "Insights", icon: ChartNoAxesCombined }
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

        <button onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X /> : <Menu />}
        </button>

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
            <button onClick={() => setActiveView("My Tasks")} className="p-3 bg-white rounded-xl border" aria-label="Search tasks">
              <Search size={19} />
            </button>
            <button onClick={() => setActiveView("Insights")} className="p-3 bg-white rounded-xl border" aria-label="Open insights">
              <Bell size={19} />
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
