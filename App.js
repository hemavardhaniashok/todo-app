import React, { useEffect, useState } from "react";
import { ToastProvider } from "./components/Toast";
import Home from "./components/Home";
import Login from "./components/Login";
import Register from "./components/Register";
import RegisterEmail from "./components/RegisterEmail";
import Navbar from "./components/Navbar";
import TaskForm from "./components/TaskForm";
import TaskList from "./components/TaskList";
import ViewTasks from "./components/ViewTasks";
import { getTasks } from "./services/taskServices";
import {
  requestNotificationPermission,
  showNotification,
} from "./utils/notificationService";
import "./styles.css";

function App() {
  const today = new Date().toISOString().split("T")[0];
  const [page, setPage] = useState("home");
  const goBack = () => {
  setPage("home");   // or "tasks" depending on your flow
};
  const [userEmail, setUserEmail] = useState("");
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);

  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState(today);

  // ================= AUTO LOGIN =================
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("user"));
    if (saved) {
      setUser(saved);
      setPage("tasks");
      setDateFilter(today);
    }
  }, []);

  // ================= FETCH TASKS =================
  useEffect(() => {
    if (user) {
      refreshTasks();
      requestNotificationPermission();
    }
  }, [user]);

  const refreshTasks = async () => {
    const res = await getTasks(user.email);
    setTasks(res.data);
  };

  // ================= LOGIN / LOGOUT =================
  const handleLogin = (u) => {
    localStorage.setItem("user", JSON.stringify(u));
    setUser(u);
    setPage("tasks");
    setDateFilter(today);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    setTasks([]);
    setUser(null);
    setPage("home");
  };

  // ================= DATE MATCHING =================
  const matchesDate = (task, selectedDate) => {
    if (!selectedDate) return false;

    const selected = new Date(selectedDate);
    const created = new Date(task.createdDate);
    if (selected < created) return false;

    const dayIndex = selected.getDay();
    const dateNum = selected.getDate();

    const days = [
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ];

    switch (task.recurrenceType) {
      case "DAILY":
        return true;
      case "SINGLE":
        return task.dueDate === selectedDate;
      case "WEEKLY":
        return task.dayOfWeek === days[dayIndex];
      case "MONTHLY":
        return new Date(task.dueDate).getDate() === dateNum;
      case "MONTH_END":
        return (
          dateNum ===
          new Date(
            selected.getFullYear(),
            selected.getMonth() + 1,
            0
          ).getDate()
        );
      case "YEARLY": {
        const t = new Date(task.dueDate);
        return (
          t.getDate() === dateNum &&
          t.getMonth() === selected.getMonth()
        );
      }
      default:
        return false;
    }
  };

  // ================= PER-DAY COMPLETION =================
  const isCompletedForDate = (task, selectedDate) => {
    if (task.recurrenceType === "SINGLE") return task.completed;
    const key = `completed-${task.taskId}-${selectedDate}`;
    return localStorage.getItem(key) === "true";
  };

  // ================= 🔔 LOGIN NOTIFICATION =================
  useEffect(() => {
    if (!user || !tasks.length) return;

    const sessionKey = `loginNotified-${user.email}`;
    if (sessionStorage.getItem(sessionKey)) return;

    const dueToday = tasks.filter(
      (t) =>
        !t.archived &&
        !isCompletedForDate(t, today) &&
        matchesDate(t, today)
    );

    if (dueToday.length > 0) {
      showNotification(
        "📌 Today's Tasks",
        dueToday
          .slice(0, 3)
          .map((t) => `• ${t.title}`)
          .join("\n")
      );
    }

    sessionStorage.setItem(sessionKey, "true");
  }, [user, tasks]);

  // ================= FILTER + SORT =================
  const filteredTasks = tasks
    .filter(
      (t) => priorityFilter === "ALL" || t.priority === priorityFilter
    )
    .filter((t) => matchesDate(t, dateFilter))
    .sort((a, b) => {
      const p = { HIGH: 1, MEDIUM: 2, LOW: 3 };
      return p[a.priority] - p[b.priority];
    });

  const inProgress = filteredTasks.filter(
    (t) => !isCompletedForDate(t, dateFilter)
  );

  const completed = filteredTasks.filter(
    (t) => isCompletedForDate(t, dateFilter)
  );

  // ================= UI =================
  return (
    <ToastProvider>
      {user && (
        <Navbar
    loggedIn={true}
    onLogout={handleLogout}
    goToViewTasks={() => setPage("view")}
    isViewTasks={page === "view"}
    goBack={() => setPage("tasks")}   // ✅ ADD THIS LINE
  />
      )}

      {page === "home" && (
        <Home onLogin={handleLogin} />
      )}

      {page === "login" && (
        <Login
          onLogin={handleLogin}
          goToRegisterEmail={() => setPage("registerEmail")}
        />
      )}

      {page === "register" && (
        <Register
          goToLogin={() => setPage("login")}
          userEmail={userEmail}
        />
      )}

      {page === "registerEmail" && (
        <RegisterEmail
          goBack={() => setPage("login")}
          goToRegister={(email) => {
            setUserEmail(email);
            setPage("register");
          }}
        />
      )}

      {page === "tasks" && user && (
        <div className="tasks-page">
          <div className="tasks-header">
            <div>
              <h1>Organize, Prioritize, Achieve</h1>
              <p className="subtitle">Welcome, {user.name} 👋</p>
            </div>
            <TaskForm email={user.email} refresh={refreshTasks} />
          </div>

         <div className="filters-card">

  {/* 📅 DATE FILTER */}
  <div className="filter-group">
    <span className="filter-label">Select Date</span>
    <div className="date-filter">
      <button
        className="date-arrow"
        onClick={() =>
          setDateFilter(
            new Date(new Date(dateFilter).setDate(new Date(dateFilter).getDate() - 1))
              .toISOString()
              .split("T")[0]
          )
        }
      >
        ◀
      </button>

      <input
        type="date"
        value={dateFilter}
        onChange={e => setDateFilter(e.target.value)}
      />

      <button
        className="date-arrow"
        onClick={() =>
          setDateFilter(
            new Date(new Date(dateFilter).setDate(new Date(dateFilter).getDate() + 1))
              .toISOString()
              .split("T")[0]
          )
        }
      >
        ▶
      </button>
    </div>
  </div>

  {/* 🎯 PRIORITY FILTER */}
  <div className="filter-group priority-filter">
    <span className="filter-label">Filter by Priority</span>
    <select
      value={priorityFilter}
      onChange={e => setPriorityFilter(e.target.value)}
    >
      <option value="ALL">All Priorities</option>
      <option value="LOW">Low</option>
      <option value="MEDIUM">Medium</option>
      <option value="HIGH">High</option>
    </select>
  </div>

  {/* ❌ CLEAR FILTERS */}
  <div className="filter-group">
    <span className="filter-label">&nbsp;</span>
    <button
      className="clear-filter-btn"
      onClick={() => {
        setPriorityFilter("ALL");
        setDateFilter(new Date().toISOString().split("T")[0]);
      }}
    >
      ✖ Clear
    </button>
  </div>

</div>


          <div className="task-columns">
            <div className="task-column">
              <h3>🟡 Pending Tasks</h3>
              <div className="task-scroll">
                <TaskList
                  tasks={inProgress}
                  email={user.email}
                  refresh={refreshTasks}
                  completedView={false}
                  selectedDate={dateFilter}
                />
              </div>
            </div>

            <div className="task-column">
              <h3>🟢 Completed Tasks</h3>
              <div className="task-scroll">
                <TaskList
                  tasks={completed}
                  email={user.email}
                  refresh={refreshTasks}
                  completedView={true}
                  selectedDate={dateFilter}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {page === "view" && (
        <ViewTasks tasks={tasks} goBack={() => setPage("tasks")} />
      )}
    </ToastProvider>
  );
}

export default App;
