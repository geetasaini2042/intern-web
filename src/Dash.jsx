import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  ClipboardList,
  BookOpen,
  FolderKanban,
  FileText,
  Megaphone,
  Award,
  ArrowUpRight,
  ArrowRight,
  Clock3,
  CheckCircle2,
  Circle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  GraduationCap,
  BriefcaseBusiness,
  ChevronRight,
  AlertCircle,
  Layers,
} from "lucide-react";

import { API_BASE } from "./lib/api";

const API_ENDPOINT = `${API_BASE}/intern/dashboard`;

const quickLinks = [
  {
    title: "My Skills",
    description: "Explore your technical and professional skills",
    icon: GraduationCap,
    path: "/dash/skills",
    color: "blue",
  },
  {
    title: "My Projects",
    description: "View projects and milestones",
    icon: FolderKanban,
    path: "/dash/projects",
    color: "violet",
  },
  {
    title: "Daily Logbook",
    description: "Update your internship activity log",
    icon: FileText,
    path: "/dash/logbook",
    color: "emerald",
  },
  {
    title: "Training",
    description: "Continue your learning journey",
    icon: BookOpen,
    path: "/dash/training",
    color: "amber",
  },
];

const colorStyles = {
  blue: "bg-blue-50 text-blue-600",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
};

function getToken() {
  return (
    localStorage.getItem("intern_token") ||
    localStorage.getItem("access_token") ||
    ""
  );
}

function getGreetingIST() {
  const hourStr = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
  const hour = Number(hourStr);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs sm:text-sm text-slate-500 font-medium leading-snug">
          {title}
        </p>
        <div className={`p-2 sm:p-2.5 rounded-xl shrink-0 ${color}`}>
          <Icon size={18} />
        </div>
      </div>

      <div className="mt-2.5 sm:mt-3">
        <h3 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </h3>
        <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-1">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function SectionHeading({ title, subtitle, action, onAction }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3.5 sm:mb-4">
      <div className="min-w-0">
        <h2 className="text-sm sm:text-lg font-bold text-slate-900 truncate">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
            {subtitle}
          </p>
        )}
      </div>

      {action && (
        <button
          onClick={onAction}
          className="flex items-center gap-1 text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0 py-1 px-2 rounded-lg hover:bg-blue-50 transition-colors"
        >
          {action}
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}

function Dashboard() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiError, setApiError] = useState("");

  const [intern, setIntern] = useState({
    name: "Intern",
    email: "",
    domain: "Internship",
    batch: "",
    batchStatus: "active",
    isBatchCompleted: false,
    designation: "Intern",
    avatar: "",
    startDate: "",
    endDate: "",
  });

  const [stats, setStats] = useState({
    progress: 0,
    progressMode: "unconfigured",
    hoursProgress: 0,
    daysProgress: 0,
    completedHours: 0,
    targetHours: 0,
    completedDays: 0,
    totalDays: 0,
    presentDays: 0,
    attendance: 0,
    completedTasks: 0,
    totalTasks: 0,
    pendingTasks: 0,
  });

  const [tasks, setTasks] = useState([]);
  const [skills, setSkills] = useState([]);
  const [announcements, setAnnouncements] = useState([]);

  const fetchDashboard = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setApiError("");

    try {
      const token = getToken();

      const response = await fetch(API_ENDPOINT, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Your session has expired. Please login again.");
        }
        if (response.status === 404) {
          throw new Error("Dashboard API endpoint not found.");
        }
        throw new Error(`API request failed (${response.status})`);
      }

      const result = await response.json();
      const dashboard = result.dashboard || result.data || result;
      const profile = dashboard.intern || dashboard.profile || {};

      setIntern({
        name:
          profile.name ||
          profile.full_name ||
          dashboard.name ||
          "Intern",
        email: profile.email || dashboard.email || "",
        domain:
          profile.internship_program ||
          profile.domain ||
          dashboard.domain ||
          "Internship",
        batch: profile.batch || "",
        batchStatus: String(profile.batch_status || "active").toLowerCase(),
        isBatchCompleted: Boolean(profile.is_batch_completed),
        designation: profile.designation || profile.role || "Intern",
        avatar: profile.avatar || profile.photo || "",
        startDate: profile.start_date || "",
        endDate: profile.end_date || "",
      });

      const overview = dashboard.stats || dashboard.overview || {};

      const completedHours = Number(overview.completed_hours ?? 0);
      const targetHours = Number(overview.target_hours ?? 0);
      const completedDays = Number(
        overview.completed_days ?? dashboard.completed_days ?? 0
      );
      const totalDays = Number(
        overview.total_days ?? dashboard.total_days ?? 0
      );

      const progress = Number(
        overview.progress ?? dashboard.progress ?? 0
      );

      const attendance = Number(
        overview.attendance ??
          overview.attendance_percentage ??
          dashboard.attendance_percentage ??
          0
      );

      const completedTasks = Number(
        overview.completed_tasks ?? dashboard.completed_tasks ?? 0
      );

      const totalTasks = Number(
        overview.total_tasks ?? dashboard.total_tasks ?? 0
      );

      const pendingTasks = Number(
        overview.pending_tasks ??
          dashboard.pending_tasks ??
          Math.max(totalTasks - completedTasks, 0)
      );

      setStats({
        progress: Math.min(Math.max(progress, 0), 100),
        progressMode: overview.progress_mode || "unconfigured",
        hoursProgress: Math.min(Math.max(Number(overview.hours_progress ?? 0), 0), 100),
        daysProgress: Math.min(Math.max(Number(overview.days_progress ?? 0), 0), 100),
        completedHours,
        targetHours,
        completedDays,
        totalDays,
        presentDays: Number(overview.present_days ?? completedDays),
        attendance,
        completedTasks,
        totalTasks,
        pendingTasks,
      });

      setTasks(
        Array.isArray(dashboard.tasks)
          ? dashboard.tasks
          : Array.isArray(dashboard.recent_tasks)
          ? dashboard.recent_tasks
          : []
      );

      setSkills(
        Array.isArray(dashboard.skills)
          ? dashboard.skills
          : Array.isArray(profile.skills)
          ? profile.skills
          : []
      );

      setAnnouncements(
        Array.isArray(dashboard.announcements)
          ? dashboard.announcements
          : []
      );
    } catch (error) {
      setApiError(error.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    const rememberedEmail = localStorage.getItem("intern_email");
    if (rememberedEmail) {
      setIntern((previous) => ({
        ...previous,
        email: previous.email || rememberedEmail,
      }));
    }
  }, []);

  const goTo = (path) => navigate(path);

  const completedTask = (task) =>
    ["completed", "complete", "done", "approved", "submitted"].includes(
      String(task.student_status || task.status || "").toLowerCase()
    );

  const taskTitle = (task) =>
    task.title || task.name || task.task_name || "Untitled task";

  const taskStatus = (task) => task.status || "Pending";

  const taskDeadline = (task) =>
    task.deadline || task.due_date || task.date || "";

  const isHoursMode = stats.progressMode === "hours" || stats.targetHours > 0;
  const isDaysMode = !isHoursMode && (stats.progressMode === "days" || stats.totalDays > 0);

  const progressSubtitle = (() => {
    if (isHoursMode) {
      return `${stats.completedHours} of ${stats.targetHours} hrs`;
    }
    if (isDaysMode) {
      return `${stats.completedDays} of ${stats.totalDays} days`;
    }
    return "Progress overview";
  })();

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800">
      <div className="p-3.5 sm:p-6 lg:p-8 xl:p-10 max-w-[1500px] mx-auto">
        <section className="mb-5 sm:mb-7">
          <div className="flex items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs sm:text-sm font-semibold text-blue-600">
                  {getGreetingIST()},
                </p>
                {intern.batch && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    <Layers size={11} />
                    {intern.batch}
                  </span>
                )}
                {intern.isBatchCompleted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 size={11} />
                    Completed
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1 truncate">
                {intern.name}
              </h1>

              <p className="text-xs sm:text-sm text-slate-500 mt-1 truncate">
                {intern.domain}
              </p>
            </div>

            <button
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="shrink-0 flex items-center justify-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-50 active:scale-[0.98] transition disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </section>

        {apiError && (
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 sm:p-4">
            <AlertCircle size={19} className="text-amber-600 shrink-0" />

            <div className="flex-1 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-amber-900">
                Unable to load live dashboard data
              </p>
              <p className="text-xs text-amber-800 mt-0.5 break-words">
                {apiError}
              </p>
            </div>

            <button
              onClick={() => fetchDashboard(true)}
              className="self-start sm:self-auto text-xs font-semibold text-amber-900 border border-amber-300 rounded-lg px-3 py-1.5 hover:bg-amber-100"
            >
              Try again
            </button>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-slate-500">
              <Loader2 size={22} className="animate-spin text-blue-600" />
              <span className="text-sm">Loading your dashboard...</span>
            </div>
          </div>
        )}

        {!loading && (
          <>
            <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-5 sm:mb-7">
              <StatCard
                title="Progress"
                value={`${Math.round(stats.progress)}%`}
                subtitle={progressSubtitle}
                icon={BriefcaseBusiness}
                color="bg-blue-50 text-blue-600"
              />

              <StatCard
                title="Attendance"
                value={`${stats.attendance}%`}
                subtitle={`${stats.presentDays} present days`}
                icon={CalendarCheck}
                color="bg-emerald-50 text-emerald-600"
              />

              <StatCard
                title="Tasks Done"
                value={`${stats.completedTasks}/${stats.totalTasks}`}
                subtitle="Assigned tasks"
                icon={CheckCircle2}
                color="bg-violet-50 text-violet-600"
              />

              <StatCard
                title="Pending"
                value={stats.pendingTasks}
                subtitle="Awaiting completion"
                icon={Clock3}
                color="bg-amber-50 text-amber-600"
              />
            </section>

            <section className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-5 mb-5 sm:mb-7">
              <div className="xl:col-span-1 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <SectionHeading
                    title="Internship Progress"
                    subtitle={
                      isHoursMode
                        ? "Live hours tracking"
                        : isDaysMode
                        ? "Live duration tracking"
                        : "Progress overview"
                    }
                  />

                  <div className="mt-4 sm:mt-6 flex justify-center">
                    <div className="relative w-32 h-32 sm:w-40 sm:h-40">
                      <svg
                        viewBox="0 0 160 160"
                        className="w-full h-full -rotate-90"
                      >
                        <circle
                          cx="80"
                          cy="80"
                          r="66"
                          fill="none"
                          stroke="#e9eef5"
                          strokeWidth="12"
                        />

                        <circle
                          cx="80"
                          cy="80"
                          r="66"
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth="12"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 66}`}
                          strokeDashoffset={
                            2 * Math.PI * 66 * (1 - stats.progress / 100)
                          }
                          className="transition-all duration-700"
                        />
                      </svg>

                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                          {Math.round(stats.progress)}%
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          Completed
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    {isHoursMode && (
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-600">
                            Hours Completed
                          </span>
                          <span className="font-bold text-slate-900">
                            {stats.completedHours} / {stats.targetHours} hrs ({stats.hoursProgress}%)
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all duration-500"
                            style={{ width: `${stats.hoursProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {isDaysMode && (
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-600">
                            Days Completed
                          </span>
                          <span className="font-bold text-slate-900">
                            {stats.completedDays} / {stats.totalDays} days ({stats.daysProgress}%)
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${stats.daysProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {!isHoursMode && !isDaysMode && (
                      <div className="text-center">
                        <p className="text-xs sm:text-sm font-semibold text-slate-800">
                          {stats.completedHours} hrs logged
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => goTo("/dash/attendance")}
                  className="mt-4 sm:mt-5 w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
                >
                  View attendance
                  <ArrowRight size={14} />
                </button>
              </div>

              <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm">
                <SectionHeading
                  title="Recent Tasks"
                  subtitle="Keep track of your assignments"
                  action="View all"
                  onAction={() => goTo("/dash/tasks")}
                />

                {tasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center py-10 sm:py-12">
                    <div className="w-11 h-11 bg-slate-50 rounded-xl flex items-center justify-center mb-3">
                      <ClipboardList size={20} className="text-slate-400" />
                    </div>

                    <p className="text-sm font-semibold text-slate-700">
                      No tasks available
                    </p>

                    <p className="text-xs text-slate-500 mt-1">
                      Your assignments will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {tasks.slice(0, 5).map((task, index) => (
                      <div
                        key={task.id || task._id || index}
                        onClick={() => goTo("/dash/tasks")}
                        className="py-3 sm:py-4 flex items-center gap-2.5 sm:gap-3 cursor-pointer hover:bg-slate-50/70 px-1.5 rounded-xl transition-colors"
                      >
                        <div className="shrink-0">
                          {completedTask(task) ? (
                            <CheckCircle2
                              size={18}
                              className="text-emerald-500"
                            />
                          ) : (
                            <Circle size={18} className="text-slate-300" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                            {taskTitle(task)}
                          </p>

                          {taskDeadline(task) && (
                            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                              Due: {taskDeadline(task)}
                            </p>
                          )}
                        </div>

                        <span
                          className={`text-[10px] sm:text-xs px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full font-semibold whitespace-nowrap shrink-0 ${
                            completedTask(task)
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {taskStatus(task)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="mb-5 sm:mb-7">
              <SectionHeading
                title="Quick Access"
                subtitle="Continue where you left off"
              />

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                {quickLinks.map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.path}
                      onClick={() => goTo(item.path)}
                      className="text-left bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-5 shadow-sm hover:shadow-md hover:border-blue-200 active:scale-[0.99] transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div
                          className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${
                            colorStyles[item.color]
                          }`}
                        >
                          <Icon size={19} />
                        </div>

                        <ArrowUpRight
                          size={16}
                          className="text-slate-300 group-hover:text-blue-600 transition-colors"
                        />
                      </div>

                      <h3 className="font-semibold text-xs sm:text-sm text-slate-900 mt-3 sm:mt-4">
                        {item.title}
                      </h3>

                      <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-2 leading-4 sm:leading-5">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm mb-5 sm:mb-7">
              <SectionHeading
                title="My Skills"
                subtitle="Skills you're developing during your internship"
                action="View all"
                onAction={() => goTo("/dash/skills")}
              />

              {skills.length === 0 ? (
                <div className="py-7 text-center">
                  <GraduationCap
                    size={26}
                    className="mx-auto text-slate-300"
                  />

                  <p className="text-sm font-semibold text-slate-700 mt-2.5">
                    Skills not added yet
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    Your skill profile will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {skills.slice(0, 6).map((skill, index) => {
                    const name =
                      typeof skill === "string"
                        ? skill
                        : skill.name || skill.title || "Skill";

                    const level =
                      typeof skill === "object"
                        ? Number(skill.progress || skill.level || 0)
                        : 0;

                    return (
                      <div
                        key={skill.id || skill._id || index}
                        className="border border-slate-100 rounded-xl p-3.5 sm:p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                            {name}
                          </p>

                          {level > 0 && (
                            <span className="text-xs font-medium text-blue-600 shrink-0">
                              {level}%
                            </span>
                          )}
                        </div>

                        {level > 0 && (
                          <div className="h-1.5 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{
                                width: `${Math.min(level, 100)}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm mb-5 sm:mb-7">
              <SectionHeading
                title="Announcements"
                subtitle="Latest updates from your organization"
                action="View all"
                onAction={() => goTo("/dash/announcements")}
              />

              {announcements.length === 0 ? (
                <div className="py-7 text-center">
                  <Megaphone size={24} className="mx-auto text-slate-300" />

                  <p className="text-sm font-semibold text-slate-700 mt-2.5">
                    No announcements
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    Important updates will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {announcements.slice(0, 4).map((announcement, index) => {
                    const announcementId = announcement.id || announcement._id;

                    return (
                      <button
                        key={announcementId || index}
                        onClick={() => {
                          if (announcementId) {
                            goTo(`/dash/announcements/${announcementId}`);
                          } else {
                            goTo("/dash/announcements");
                          }
                        }}
                        className="w-full text-left flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors"
                      >
                        <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                          <Megaphone size={16} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                            {announcement.title ||
                              announcement.heading ||
                              "Announcement"}
                          </p>

                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {announcement.message ||
                              announcement.description ||
                              announcement.content ||
                              ""}
                          </p>

                          {announcement.date && (
                            <p className="text-[10px] text-slate-400 mt-1.5">
                              {announcement.date}
                            </p>
                          )}
                        </div>

                        <ChevronRight
                          size={16}
                          className="text-slate-400 mt-1 shrink-0"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6 sm:mb-8">
              <div className="bg-[#101b35] rounded-2xl p-4 sm:p-6 text-white relative overflow-hidden">
                <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-blue-500/10 blur-2xl" />

                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck size={20} className="text-blue-400" />
                      <h3 className="font-semibold text-sm">
                        Internship Profile
                      </h3>
                    </div>

                    {intern.batch && (
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-200">
                        {intern.batch}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-slate-400 shrink-0">Program</span>
                      <span className="text-slate-200 font-medium text-right truncate">
                        {intern.domain}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-slate-400 shrink-0">Role</span>
                      <span className="text-slate-200 font-medium">
                        {intern.designation}
                      </span>
                    </div>

                    {(intern.startDate || intern.endDate) && (
                      <div className="flex justify-between gap-3 text-xs">
                        <span className="text-slate-400 shrink-0">Duration</span>
                        <span className="text-slate-200 font-medium">
                          {intern.startDate || "—"} to {intern.endDate || "—"}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-slate-400 shrink-0">Email</span>
                      <span className="text-slate-200 font-medium truncate">
                        {intern.email || "—"}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => goTo("/dash/profile")}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    View profile
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Award size={20} />
                    </div>

                    <div>
                      <h3 className="font-semibold text-sm text-slate-900">
                        Internship Certificate
                      </h3>

                      <p className="text-xs text-slate-500 mt-0.5">
                        Your completion certificate
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-5 mt-3.5">
                    {intern.isBatchCompleted
                      ? "Your internship batch is completed. Check and download your official certificate."
                      : "Complete your internship requirements to become eligible for your official certificate."}
                  </p>
                </div>

                <button
                  onClick={() => goTo("/dash/certificates")}
                  className="mt-4 flex items-center justify-center gap-2 w-full rounded-xl border border-slate-200 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  View certificates
                  <ArrowRight size={14} />
                </button>
              </div>
            </section>

            <footer className="border-t border-slate-200 pt-4 pb-3 flex flex-col sm:flex-row justify-between items-center gap-2">
              <p className="text-[11px] text-slate-400 text-center">
                © {new Date().getFullYear()} Singodiya Technologies
              </p>

              <button
                onClick={() => goTo("/dash/help")}
                className="text-[11px] text-slate-500 hover:text-blue-600"
              >
                Help & Support
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
