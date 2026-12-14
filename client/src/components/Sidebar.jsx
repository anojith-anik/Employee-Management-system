import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { canManageHR, getRoleName, useHR } from "../store/HRStore";

const navigationSections = [
  { title: "CORE", links: [
    { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { to: "/employees", label: "Employees", icon: "users", quickAdd: true },
    { to: "/onboarding", label: "Onboarding", icon: "checklist" },
  ] },
  { title: "OPERATIONS", links: [
    { to: "/attendance", label: "Attendance", icon: "clock" },
    { to: "/leave", label: "Leave Management", icon: "calendar" },
    { to: "/shifts", label: "Shift Roster", icon: "calendarClock", quickAdd: true },
  ] },
  { title: "FINANCE & SYSTEM", links: [
    { to: "/payslips", label: "Payslips", icon: "receipt" },
    { to: "/audit-logs", label: "Audit Logs", icon: "audit" },
    { to: "/settings", label: "Settings", icon: "settings" },
  ] },
];

const readStoredUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("emsUser")) || { firstName: "System", lastName: "Admin", role: "ADMIN" };
  } catch {
    return { firstName: "System", lastName: "Admin", role: "ADMIN" };
  }
};

const Sidebar = ({ children, hrAssistantOpen, onToggleHrAssistant }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [headerAccountOpen, setHeaderAccountOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeCommand, setActiveCommand] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("myems-dark-mode") === "true");
  const [auditLogsEnabled, setAuditLogsEnabled] = useState(() => localStorage.getItem("myems-show-audit-logs") !== "false");
  const [profile, setProfile] = useState(readStoredUser);
  const [favorites, setFavorites] = useState(() => {
    try { return JSON.parse(localStorage.getItem("myems-favorite-routes")) || []; } catch { return []; }
  });
  const searchInput = useRef(null);
  const searchContainer = useRef(null);
  const notificationContainer = useRef(null);
  const navigate = useNavigate();
  const { leaves, employees, attendance, payslips, logout } = useHR();
  const pendingLeaves = leaves.filter((leave) => ["PENDING", "LEAD_APPROVED"].includes(leave.status));
  const lateAttendance = attendance.filter((record) => record.status === "LATE");
  const currentEmployee = employees.find((employee) => employee.email === profile.email);
  const pendingNotificationLeaves = canManageHR(profile.role)
    ? pendingLeaves
    : leaves.filter((leave) => leave.employeeId === currentEmployee?._id && ["PENDING", "LEAD_APPROVED"].includes(leave.status));
  const relevantLateAttendance = canManageHR(profile.role)
    ? lateAttendance
    : lateAttendance.filter((record) => record.employeeId === currentEmployee?._id);
  const visibleSections = navigationSections.map((section) => ({
    ...section,
    links: section.links.filter((item) => (item.to !== "/audit-logs" || (canManageHR(profile.role) && auditLogsEnabled))
      && (item.to !== "/onboarding" || canManageHR(profile.role))),
  })).filter((section) => section.links.length);
  const visibleNavigation = visibleSections.flatMap((section) => section.links);
  const commands = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pages = visibleNavigation.filter((item) => !query || item.label.toLowerCase().includes(query))
      .map((item) => ({ ...item, type: "page" }));
    const actions = [
      ...(canManageHR(profile.role) ? [{ label: "Review registrations", to: "/employees?registrations=1", icon: "users" }] : []),
      ...(canManageHR(profile.role) ? [{ label: "Manage Onboarding", to: "/onboarding", icon: "checklist" }] : []),
      { label: "Log Attendance", to: "/attendance", icon: "clock" },
      ...(canManageHR(profile.role) ? [{ label: "Run Payroll", to: "/payslips?run=1", icon: "receipt" }] : []),
      { label: "Review Leaves", to: "/leave", icon: "calendar" },
    ].filter((item) => !query || item.label.toLowerCase().includes(query)).map((item) => ({ ...item, type: "action" }));
    const matchingEmployees = query.length > 1
      ? employees.filter((employee) => `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.department}`.toLowerCase().includes(query)).slice(0, 5)
        .map((employee) => ({ ...employee, label: `${employee.firstName} ${employee.lastName}`, icon: "users", type: "employee" }))
      : [];
    return [...actions, ...pages, ...matchingEmployees].slice(0, 10);
  }, [employees, profile.role, search, visibleNavigation]);
  const notifications = [
    ...pendingNotificationLeaves.slice(0, 3).map((leave) => {
      const employee = employees.find((item) => item._id === leave.employeeId);
      return { title: "Leave request pending", detail: `${employee ? `${employee.firstName} ${employee.lastName}` : "An employee"} · ${leave.type.toLowerCase()} leave`, to: "/leave", icon: "calendar" };
    }),
    ...(relevantLateAttendance.length ? [{ title: "Late check-ins", detail: `${relevantLateAttendance.length} attendance record${relevantLateAttendance.length === 1 ? "" : "s"} marked late`, to: "/attendance", icon: "clock" }] : []),
    ...(canManageHR(profile.role) && !payslips.length ? [{ title: "Payroll reminder", detail: "No payslips have been generated yet", to: "/payslips", icon: "receipt" }] : []),
  ];
  const initials = `${profile.firstName?.[0] || "U"}${profile.lastName?.[0] || ""}`;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("myems-dark-mode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInput.current?.focus(), 0);
      }
    };
    const handleProfileUpdate = () => setProfile(readStoredUser());
    const handleWorkspaceUpdate = () => setAuditLogsEnabled(localStorage.getItem("myems-show-audit-logs") !== "false");
    const handleThemeUpdate = () => setDarkMode(localStorage.getItem("myems-dark-mode") === "true");
    window.addEventListener("keydown", handleShortcut);
    window.addEventListener("myems-profile-updated", handleProfileUpdate);
    window.addEventListener("myems-workspace-updated", handleWorkspaceUpdate);
    window.addEventListener("myems-theme-updated", handleThemeUpdate);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      window.removeEventListener("myems-profile-updated", handleProfileUpdate);
      window.removeEventListener("myems-workspace-updated", handleWorkspaceUpdate);
      window.removeEventListener("myems-theme-updated", handleThemeUpdate);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!searchContainer.current?.contains(event.target)) setSearchOpen(false);
      if (!notificationContainer.current?.contains(event.target)) setNotificationsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const signOut = () => {
    logout();
    navigate("/login");
  };
  const executeCommand = (command) => {
    if (command.type === "employee") navigate(`/employees?q=${encodeURIComponent(command.label)}`);
    else navigate(command.to);
    setSearch("");
    setSearchOpen(false);
    setMobileOpen(false);
  };
  const toggleFavorite = (route) => {
    setFavorites((current) => {
      const next = current.includes(route) ? current.filter((item) => item !== route) : [...current, route];
      localStorage.setItem("myems-favorite-routes", JSON.stringify(next));
      return next;
    });
  };
  const renderLink = (item, isMobile = false) => (
    <div key={item.to} className="group relative">
      <NavLink
        to={item.to}
        title={collapsed && !isMobile ? item.label : undefined}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 ${isActive ? "bg-indigo-50 text-indigo-700 before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full before:bg-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"} ${collapsed && !isMobile ? "justify-center px-2" : ""}`}
      >
        <Icon name={item.icon} size={19} />
        {(!collapsed || isMobile) && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
        {item.to === "/leave" && canManageHR(profile.role) && pendingLeaves.length > 0 && (!collapsed || isMobile) && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">{pendingLeaves.length}</span>}
      </NavLink>
      {(!collapsed || isMobile) && <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        {item.quickAdd && canManageHR(profile.role) && <Link to={item.to === "/employees" ? "/employees?registrations=1" : "/shifts?add=1"} onClick={() => setMobileOpen(false)} aria-label={item.to === "/employees" ? "Review employee registrations" : `Quick add in ${item.label}`} title={item.to === "/employees" ? "Review employee registrations" : `Quick add in ${item.label}`} className="grid size-7 place-items-center rounded-lg bg-white/90 text-slate-400 hover:text-indigo-600 dark:bg-slate-800"><Icon name={item.to === "/employees" ? "users" : "plus"} size={15} /></Link>}
        <button type="button" onClick={() => toggleFavorite(item.to)} aria-label={`${favorites.includes(item.to) ? "Unpin" : "Pin"} ${item.label}`} title={`${favorites.includes(item.to) ? "Unpin" : "Pin"} ${item.label}`} className={`grid size-7 place-items-center rounded-lg bg-white/90 dark:bg-slate-800 ${favorites.includes(item.to) ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}`}><Icon name="star" size={14} /></button>
      </div>}
    </div>
  );

  const content = (isMobile = false) => (
    <>
      <div className={`flex h-[68px] shrink-0 items-center ${collapsed && !isMobile ? "justify-center px-2" : "justify-between px-4"}`}>
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-200">M</div>
          {(!collapsed || isMobile) && <div className="min-w-0"><p className="font-semibold tracking-tight text-slate-900 dark:text-white">MyEMS</p><p className="text-[11px] text-slate-400">People operations</p></div>}
        </div>
        {!isMobile && <button className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}><span className="text-lg">{collapsed ? "›" : "‹"}</span></button>}
        {isMobile && <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><Icon name="close" /></button>}
      </div>
      <nav aria-label="Main navigation" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
        {favorites.length > 0 && <section>
          {(!collapsed || isMobile) && <h2 className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Pinned</h2>}
          <div className="space-y-0.5">{visibleNavigation.filter((item) => favorites.includes(item.to)).map((item) => renderLink(item, isMobile))}</div>
        </section>}
        {visibleSections.map((section) => <section key={section.title}>
          {(!collapsed || isMobile) && <h2 className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">{section.title}</h2>}
          <div className="space-y-0.5">{section.links.map((item) => renderLink(item, isMobile))}</div>
        </section>)}
      </nav>
      <div className="relative mt-auto shrink-0 border-t border-slate-100 p-3 dark:border-slate-800">
        {profileMenuOpen && (!collapsed || isMobile) && <div className="absolute bottom-[calc(100%-4px)] left-3 right-3 z-20 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800" role="menu" aria-label="Account options">
          {[["My Profile", "/settings", "user"], ["Preferences", "/settings", "settings"]].map(([label, to, icon]) => <Link key={label} to={to} role="menuitem" onClick={() => { setProfileMenuOpen(false); setMobileOpen(false); }} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"><Icon name={icon} size={16} />{label}</Link>)}
          <button type="button" role="menuitem" onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Icon name="logout" size={16} />Log out</button>
        </div>}
        <button type="button" onClick={() => setProfileMenuOpen((open) => !open)} aria-expanded={profileMenuOpen} aria-label={`Account menu for ${profile.firstName} ${profile.lastName}`} title={collapsed && !isMobile ? `${profile.firstName} ${profile.lastName}` : undefined} className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:bg-slate-800 ${collapsed && !isMobile ? "justify-center" : ""}`}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{initials}</span>
          {(!collapsed || isMobile) && <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{profile.firstName} {profile.lastName}</span><span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{getRoleName(profile.role)}</span></span>}
          {(!collapsed || isMobile) && <span className="text-slate-400" aria-hidden="true">⌃</span>}
        </button>
        {(!collapsed || isMobile) && <button type="button" onClick={signOut} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"><Icon name="logout" size={18} />Log out</button>}
        {collapsed && !isMobile && <button type="button" onClick={signOut} title="Log out" aria-label="Log out" className="mt-1 grid w-full place-items-center rounded-xl p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Icon name="logout" size={18} /></button>}
      </div>
    </>
  );

  return (
    <>
      <aside className={`hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900 lg:flex ${collapsed ? "w-[64px]" : "w-[224px]"}`}>{content()}</aside>
      {mobileOpen && <div className="fixed inset-0 z-50 flex lg:hidden">
        <button className="absolute inset-0 bg-slate-900/35 backdrop-blur-xs" aria-label="Close navigation overlay" onClick={() => setMobileOpen(false)} />
        <aside className="relative flex h-full w-[min(84vw,300px)] flex-col bg-white shadow-2xl animate-slide-in-left dark:bg-slate-900" aria-label="Mobile navigation">{content(true)}</aside>
      </div>}
      <div className={`flex h-screen min-w-0 flex-1 flex-col overflow-hidden transition-transform duration-300 ease-out lg:translate-x-0 ${mobileOpen ? "translate-x-[min(84vw,300px)]" : "translate-x-0"}`}>
        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-3 backdrop-blur sm:px-7 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button>
            <div ref={searchContainer} className="relative w-[min(52vw,360px)] sm:w-[min(34vw,360px)]">
              <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input ref={searchInput} aria-label="Search or run a command" aria-expanded={searchOpen} aria-controls="command-results" role="combobox" aria-autocomplete="list" value={search} onFocus={() => setSearchOpen(true)} onChange={(event) => { setSearch(event.target.value); setActiveCommand(0); setSearchOpen(true); }} onKeyDown={(event) => {
                if (event.key === "Escape") { setSearchOpen(false); setSearch(""); }
                if (event.key === "ArrowDown" && commands.length) { event.preventDefault(); setActiveCommand((index) => (index + 1) % commands.length); }
                if (event.key === "ArrowUp" && commands.length) { event.preventDefault(); setActiveCommand((index) => (index - 1 + commands.length) % commands.length); }
                if (event.key === "Enter" && commands[activeCommand]) executeCommand(commands[activeCommand]);
              }} placeholder="Search or jump to..." className="!rounded-xl !border-slate-200 !bg-slate-50 !py-2 !pl-10 !pr-10 dark:!border-slate-700 dark:!bg-slate-800 dark:!text-slate-100" />
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline dark:border-slate-600">Ctrl K</kbd>
              {searchOpen && <div id="command-results" role="listbox" className="absolute left-0 top-[calc(100%+10px)] z-50 max-h-[min(70vh,480px)] w-[min(88vw,420px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{search.trim() ? "Results" : "Quick actions & pages"}</p>
                {commands.map((command, index) => <button key={`${command.type}-${command.to || command._id}`} id={`command-${index}`} role="option" aria-selected={index === activeCommand} onMouseEnter={() => setActiveCommand(index)} onClick={() => executeCommand(command)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-slate-800 ${index === activeCommand ? "bg-indigo-50 dark:bg-slate-800" : ""}`}><Icon name={command.icon} size={17} /><span className="min-w-0 flex-1 truncate">{command.label}{command.type === "employee" && <span className="ml-2 text-xs text-slate-400">· {command.department}</span>}</span><span className="text-[10px] uppercase tracking-wide text-slate-400">{command.type}</span></button>)}
                {!commands.length && <p className="px-3 py-5 text-center text-sm text-slate-400">No matches found.</p>}
              </div>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button type="button" onClick={onToggleHrAssistant} aria-label={hrAssistantOpen ? "Close HR assistant" : "Ask HR"} aria-expanded={hrAssistantOpen} title="Ask HR" className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:px-3 sm:py-2.5">
              <Icon name={hrAssistantOpen ? "close" : "sparkles"} size={16} />
              <span className="hidden sm:inline">Ask HR</span>
            </button>
            <button type="button" onClick={() => setDarkMode((value) => !value)} aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"} title={darkMode ? "Light mode" : "Dark mode"} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800"><Icon name={darkMode ? "sun" : "moon"} size={19} /></button>
            <div ref={notificationContainer} className="relative">
              <button type="button" className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" aria-label={`${notifications.length} notifications`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Icon name="bell" size={19} />{notifications.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />}</button>
              {notificationsOpen && <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-[min(88vw,360px)] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900" role="dialog" aria-label="Notifications">
                <div className="flex items-center justify-between px-3 py-2"><h2 className="font-semibold text-slate-900 dark:text-white">Notifications</h2><span className="text-xs text-slate-400">{notifications.length} new</span></div>
                {notifications.map((item) => <button key={`${item.title}-${item.detail}`} type="button" onClick={() => { navigate(item.to); setNotificationsOpen(false); }} className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"><Icon name={item.icon} size={16} /></span><span><span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{item.title}</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{item.detail}</span></span></button>)}
                {!notifications.length && <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">You’re all caught up.</p>}
              </div>}
            </div>
            <div className="hidden h-8 w-px bg-slate-200 sm:block dark:bg-slate-700" />
            <button type="button" onClick={() => setHeaderAccountOpen((open) => !open)} className="flex items-center gap-2.5 rounded-xl p-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800" aria-label={`Open account menu for ${profile.firstName} ${profile.lastName}`} aria-expanded={headerAccountOpen}>
              <span className="grid size-9 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">{initials}</span>
              <span className="hidden sm:block"><span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{profile.firstName} {profile.lastName}</span><span className="block text-[11px] text-slate-500 dark:text-slate-400">{getRoleName(profile.role)}</span></span>
            </button>
          </div>
          {headerAccountOpen && <div className="absolute right-4 top-[62px] z-50 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <Link to="/settings" onClick={() => setHeaderAccountOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"><Icon name="user" size={16} />My Profile</Link>
            <Link to="/settings" onClick={() => setHeaderAccountOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"><Icon name="settings" size={16} />Preferences</Link>
            <button type="button" onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Icon name="logout" size={16} />Log out</button>
          </div>}
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] px-4 py-6 sm:px-7 sm:py-8 print:overflow-visible print:bg-white print:p-0 dark:bg-slate-950">
          {children}
        </main>
      </div>
    </>
  );
};

export default Sidebar;
