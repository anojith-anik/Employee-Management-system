import { useState } from "react";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import { dummyProfileData } from "../assets/assets";
import { canManageHR, getRoleName, useHR } from "../store/HRStore";

const Settings = () => {
  const { attendanceSettings, updateAttendanceSettings, audit } = useHR();
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : dummyProfileData;
  const [profile, setProfile] = useState({
    firstName: currentUser.firstName,
    lastName: currentUser.lastName,
    email: currentUser.email,
  });
  const [preferences, setPreferences] = useState(() => {
    try { return JSON.parse(localStorage.getItem("myems-notification-preferences")) || { emailUpdates: true, leaveReminders: true, weeklySummary: false }; } catch { return { emailUpdates: true, leaveReminders: true, weeklySummary: false }; }
  });
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("myems-dark-mode") === "true");
  const [workspaceSettings, setWorkspaceSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("myems-workspace-settings")) || {
        companyName: "MyEMS",
        departments: "Engineering, Human Resources, Marketing, Sales, Finance, Operations",
        workStart: "09:00",
        workEnd: "17:00",
        lateThreshold: 10,
        annualLeave: 15,
        sickLeave: 10,
      };
    } catch {
      return { companyName: "MyEMS", departments: "Engineering, Human Resources, Marketing, Sales, Finance, Operations", workStart: "09:00", workEnd: "17:00", lateThreshold: 10, annualLeave: 15, sickLeave: 10 };
    }
  });
  const mayManageHR = canManageHR(currentUser.role);

  const updateProfile = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const updatedProfile = {
      firstName: formData.get("firstName").trim(),
      lastName: formData.get("lastName").trim(),
      email: formData.get("email").trim(),
    };
    setProfile(updatedProfile);
    sessionStorage.setItem("emsUser", JSON.stringify({ ...currentUser, ...updatedProfile }));
    window.dispatchEvent(new Event("myems-profile-updated"));
    toast.success("Profile settings saved for this session.");
  };

  const togglePreference = (key) => {
    setPreferences((current) => {
      const next = { ...current, [key]: !current[key] };
      localStorage.setItem("myems-notification-preferences", JSON.stringify(next));
      return next;
    });
  };

  const toggleDarkMode = () => {
    setDarkMode((current) => {
      const next = !current;
      localStorage.setItem("myems-dark-mode", String(next));
      document.documentElement.classList.toggle("dark", next);
      window.dispatchEvent(new Event("myems-theme-updated"));
      return next;
    });
  };

  const saveWorkspaceSettings = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const departments = String(formData.get("departments")).split(",").map((item) => item.trim()).filter(Boolean);
    const lateThreshold = Number(formData.get("lateThreshold"));
    const annualLeave = Number(formData.get("annualLeave"));
    const sickLeave = Number(formData.get("sickLeave"));
    if (!departments.length || !Number.isInteger(lateThreshold) || lateThreshold < 0 || !Number.isFinite(annualLeave) || annualLeave < 0 || !Number.isFinite(sickLeave) || sickLeave < 0) {
      toast.error("Enter valid departments and non-negative policy values.");
      return;
    }
    const next = {
      companyName: String(formData.get("companyName")).trim(),
      departments: departments.join(", "),
      workStart: String(formData.get("workStart")),
      workEnd: String(formData.get("workEnd")),
      lateThreshold,
      annualLeave,
      sickLeave,
    };
    setWorkspaceSettings(next);
    localStorage.setItem("myems-workspace-settings", JSON.stringify(next));
    const auditLogsEnabled = formData.get("auditLogsEnabled") === "on";
    localStorage.setItem("myems-show-audit-logs", String(auditLogsEnabled));
    window.dispatchEvent(new Event("myems-workspace-updated"));
    audit("Workspace settings updated", next.companyName, "Previous workspace policy", "Workspace policy saved");
    toast.success("Workspace settings saved.");
  };

  const saveAttendanceSettings = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const next = {
      latitude: Number(formData.get("latitude")),
      longitude: Number(formData.get("longitude")),
      radius: Number(formData.get("radius")),
      remoteOverride: formData.get("remoteOverride") === "on",
    };
    if (!Number.isFinite(next.latitude) || Math.abs(next.latitude) > 90 || !Number.isFinite(next.longitude) || Math.abs(next.longitude) > 180 || !Number.isFinite(next.radius) || next.radius < 1) {
      toast.error("Enter valid office coordinates and a geofence radius greater than zero.");
      return;
    }
    updateAttendanceSettings(next);
    audit("Attendance geofence updated", "Office geofence", `${attendanceSettings.latitude}, ${attendanceSettings.longitude} · ${attendanceSettings.radius}m`, `${next.latitude}, ${next.longitude} · ${next.radius}m`);
    toast.success("Attendance location settings saved.");
  };

  return (
    <div className="animate-fade-in">
      <PageHeader title="Settings" subtitle={mayManageHR ? "Manage workspace configuration, your profile, and notification preferences." : "Manage your personal profile, appearance, and notification preferences."} className="!mb-4" />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <form onSubmit={updateProfile} className="card space-y-4 p-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-semibold text-slate-900">Profile information</h2>
            <p className="mt-1 text-sm text-slate-500">Update the details associated with your account.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">First name
              <input name="firstName" required value={profile.firstName} onChange={(event) => setProfile((current) => ({ ...current, firstName: event.target.value }))} className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Last name
              <input name="lastName" required value={profile.lastName} onChange={(event) => setProfile((current) => ({ ...current, lastName: event.target.value }))} className="mt-2" />
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Email address
              <input name="email" type="email" required value={profile.email} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} className="mt-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">Role
              <input value={getRoleName(currentUser.role)} readOnly className="mt-2 cursor-not-allowed bg-slate-100 text-slate-500" />
            </label>
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-4"><button type="submit" className="btn-primary !rounded-xl">Save profile</button></div>
        </form>

        <section className="card p-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-semibold text-slate-900">Notifications</h2>
            <p className="mt-1 text-sm text-slate-500">Choose which updates you want to receive.</p>
          </div>
          <div className="divide-y divide-slate-100">
            {[
              ["emailUpdates", "Email updates", "Important account and payroll updates"],
              ["leaveReminders", "Leave reminders", "Updates about leave requests"],
              ["weeklySummary", "Weekly summary", "A summary of your team's activity"],
            ].map(([key, title, description]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-4 py-4">
                <span><span className="block text-sm font-medium text-slate-800">{title}</span><span className="mt-1 block text-xs text-slate-500">{description}</span></span>
                <input
                  type="checkbox"
                  checked={preferences[key]}
                  onChange={() => togglePreference(key)}
                  className="size-4 shrink-0 accent-indigo-600"
                />
              </label>
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <span><span className="block text-sm font-medium text-slate-800">Dark appearance</span><span className="mt-1 block text-xs text-slate-500">Use dark surfaces across the workspace.</span></span>
            <input type="checkbox" checked={darkMode} onChange={toggleDarkMode} className="size-4 shrink-0 accent-indigo-600" />
          </label>
          <p className="mt-3 text-[11px] text-slate-400">Saved in this browser.</p>
        </section>
      </div>
      {!mayManageHR && <section className="card mt-4 p-4"><h2 className="font-semibold text-slate-900">Account security</h2><p className="mt-2 text-sm text-slate-500">Password changes must be handled by the organization’s secure identity provider. This local demo does not store or change account passwords.</p></section>}
      {mayManageHR && <form onSubmit={saveWorkspaceSettings} className="card mt-4 space-y-4 p-4">
        <div className="border-b border-slate-100 pb-4"><h2 className="font-semibold text-slate-900">Organization &amp; workspace</h2><p className="mt-1 text-sm text-slate-500">Configure workspace identity, working hours, leave policies, and visible admin routes.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Company name<input name="companyName" defaultValue={workspaceSettings.companyName} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Departments (comma-separated)<input name="departments" defaultValue={workspaceSettings.departments} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Workday starts<input name="workStart" type="time" defaultValue={workspaceSettings.workStart} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Workday ends<input name="workEnd" type="time" defaultValue={workspaceSettings.workEnd} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Late threshold (minutes)<input name="lateThreshold" type="number" min="0" step="1" defaultValue={workspaceSettings.lateThreshold} required className="mt-2" /></label>
          <fieldset className="rounded-xl border border-slate-200 p-3 md:col-span-2">
            <legend className="px-1 text-xs font-semibold text-slate-600">Leave allowances</legend>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Annual leave (days)<input name="annualLeave" type="number" min="0" step="1" defaultValue={workspaceSettings.annualLeave} required className="mt-2" /></label>
              <label className="text-sm font-medium text-slate-700">Sick leave (days)<input name="sickLeave" type="number" min="0" step="1" defaultValue={workspaceSettings.sickLeave} required className="mt-2" /></label>
            </div>
          </fieldset>
        </div>
        <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700"><input name="auditLogsEnabled" type="checkbox" defaultChecked={localStorage.getItem("myems-show-audit-logs") !== "false"} className="mt-0.5 size-4 shrink-0 accent-indigo-600" /><span><strong className="block font-medium">Enable Audit Logs navigation</strong><span className="mt-1 block text-xs text-slate-500">Access is still restricted to admin and HR manager roles.</span></span></label>
        <div className="flex justify-end border-t border-slate-100 pt-4"><button type="submit" className="btn-primary !rounded-xl">Save workspace settings</button></div>
      </form>}
      {mayManageHR && <form onSubmit={saveAttendanceSettings} className="card mt-4 space-y-4 p-4">
        <div className="border-b border-slate-100 pb-4"><h2 className="font-semibold text-slate-900">Attendance location</h2><p className="mt-1 text-sm text-slate-500">Configure the office geofence and allow remote or field check-ins.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Office latitude<input name="latitude" type="number" step="any" min="-90" max="90" defaultValue={attendanceSettings.latitude} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Office longitude<input name="longitude" type="number" step="any" min="-180" max="180" defaultValue={attendanceSettings.longitude} required className="mt-2" /></label>
          <label className="text-sm font-medium text-slate-700">Allowed radius (meters)<input name="radius" type="number" min="1" defaultValue={attendanceSettings.radius} required className="mt-2" /></label>
        </div>
        <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700"><input name="remoteOverride" type="checkbox" defaultChecked={attendanceSettings.remoteOverride} className="mt-0.5 size-4 shrink-0 accent-indigo-600" /><span><strong className="block font-medium">Allow remote and field check-ins</strong><span className="mt-1 block text-xs text-slate-500">This workspace-wide override bypasses geolocation checks. Use only for authorized remote/field staff.</span></span></label>
        <div className="flex justify-end border-t border-slate-100 pt-4"><button type="submit" className="btn-primary !rounded-xl">Save attendance settings</button></div>
      </form>}
    </div>
  );
};

export default Settings;
