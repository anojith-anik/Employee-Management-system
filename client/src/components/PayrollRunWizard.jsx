import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { calculatePayroll } from "../features/payroll/payrollEngine";
import { formatCurrency } from "../utils/formatters";

const steps = ["Select month", "Attendance & leave", "Bonuses", "Generate payslips"];

const PayrollRunWizard = ({ employees, attendance, leaves, existingPayslips, onGenerate, onClose }) => {
  const [step, setStep] = useState(0);
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [adjustments, setAdjustments] = useState({});
  const [generating, setGenerating] = useState(false);
  const [year, month] = period.split("-").map(Number);
  const prepared = useMemo(() => employees.map((employee) => calculatePayroll({
    employee,
    attendance,
    leaves,
    year,
    month,
    overtimeHours: adjustments[employee._id]?.overtimeHours || 0,
    bonus: adjustments[employee._id]?.bonus || 0,
  })), [employees, attendance, leaves, year, month, adjustments]);
  const duplicate = existingPayslips.some((payslip) => payslip.year === year && payslip.month === month);

  const changeAdjustment = (employeeId, field, value) => {
    setAdjustments((current) => ({ ...current, [employeeId]: { ...current[employeeId], [field]: Math.max(0, Number(value) || 0) } }));
  };

  const generate = async () => {
    setGenerating(true);
    try {
      await onGenerate(prepared.map((payslip) => ({ ...payslip, _id: `pay-${year}-${month}-${payslip.employeeId}`, id: `pay-${year}-${month}-${payslip.employeeId}` })));
      toast.success(`${prepared.length} payslips generated.`);
      onClose();
    } finally {
      setGenerating(false);
    }
  };

  return <section className="card mb-6 overflow-hidden">
    <div className="border-b border-slate-100 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Payroll run wizard</p><h2 className="mt-1 text-xl font-semibold text-slate-900">{steps[step]}</h2></div><button onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100">Close</button></div>
      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Payroll steps">{steps.map((label, index) => <li key={label} className="min-w-0"><div className={`h-1.5 rounded-full ${index <= step ? "bg-indigo-600" : "bg-slate-100"}`} /><p className={`mt-2 truncate text-[10px] sm:text-xs ${index === step ? "font-semibold text-indigo-700" : "text-slate-400"}`}>{index + 1}. {label}</p></li>)}</ol>
    </div>
    <div className="p-5 sm:p-6">
      {step === 0 && <div className="max-w-md"><p className="mb-4 text-sm text-slate-500">Choose the payroll period. Employee base salary and approved leave data are collected from the HR records.</p><label className="text-sm font-medium text-slate-700">Payroll month<input type="month" value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-2" /></label>{duplicate && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Payslips already exist for this month. Generating again may create duplicates.</p>}</div>}
      {step === 1 && <div><p className="mb-4 text-sm text-slate-500">Review unpaid leave and late check-in deductions. The first three late check-ins are waived; later occurrences incur a partial daily-rate deduction.</p><div className="overflow-x-auto"><table className="table-modern min-w-[640px]"><thead><tr><th>Employee</th><th>Unpaid days</th><th>Late check-ins</th><th>Estimated deductions</th></tr></thead><tbody>{prepared.map((item) => <tr key={item.employeeId}><td className="font-medium text-slate-800">{item.employee.firstName} {item.employee.lastName}</td><td>{item.unpaidLeaveDays} day(s)</td><td>{item.lateCount}</td><td className="font-medium text-rose-600">{formatCurrency(item.unpaidLeaveDeduction + item.lateDeduction + item.providentFund)}</td></tr>)}</tbody></table></div></div>}
      {step === 2 && <div><p className="mb-4 text-sm text-slate-500">Add optional one-time bonuses and overtime hours for the selected period. Overtime is calculated at 1.5× the hourly base rate.</p><div className="overflow-x-auto"><table className="table-modern min-w-[680px]"><thead><tr><th>Employee</th><th>Overtime hours</th><th>Bonus</th><th>Estimated net pay</th></tr></thead><tbody>{prepared.map((item) => <tr key={item.employeeId}><td className="font-medium text-slate-800">{item.employee.firstName} {item.employee.lastName}</td><td><input aria-label={`Overtime hours for ${item.employee.firstName}`} type="number" min="0" step="0.5" className="!w-28 !py-2" value={adjustments[item.employeeId]?.overtimeHours || ""} onChange={(event) => changeAdjustment(item.employeeId, "overtimeHours", event.target.value)} /></td><td><input aria-label={`Bonus for ${item.employee.firstName}`} type="number" min="0" step="0.01" className="!w-32 !py-2" value={adjustments[item.employeeId]?.bonus || ""} onChange={(event) => changeAdjustment(item.employeeId, "bonus", event.target.value)} /></td><td className="font-semibold text-slate-900">{formatCurrency(item.netSalary)}</td></tr>)}</tbody></table></div></div>}
      {step === 3 && <div><div className="rounded-xl bg-indigo-50 p-4"><p className="text-sm font-semibold text-indigo-950">Ready to generate {prepared.length} payslips</p><p className="mt-1 text-sm text-indigo-800">Payroll period: {new Date(year, month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })}. Total net pay: <strong className="tabular-nums">{formatCurrency(prepared.reduce((sum, item) => sum + item.netSalary, 0))}</strong>.</p></div>{duplicate && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">A payroll run already exists for this period. Choose another month to avoid duplicate payslips.</p>}<div className="mt-4 grid gap-3 sm:grid-cols-3">{[["Gross pay", prepared.reduce((sum, item) => sum + item.grossPay, 0)], ["Deductions", prepared.reduce((sum, item) => sum + item.deductions, 0)], ["Net pay", prepared.reduce((sum, item) => sum + item.netSalary, 0)]].map(([label, amount]) => <div key={label} className="rounded-xl border border-slate-100 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold tabular-nums text-slate-900">{formatCurrency(amount)}</p></div>)}</div><p className="mt-4 text-xs text-slate-400">This demo stores payroll data in this browser only. Validate payroll against your organization's policies before production use.</p></div>}
      <div className="mt-6 flex justify-between border-t border-slate-100 pt-4"><button type="button" disabled={step === 0} onClick={() => setStep((current) => current - 1)} className="btn-secondary !rounded-xl disabled:opacity-40">Back</button>{step < 3 ? <button type="button" onClick={() => setStep((current) => current + 1)} disabled={step === 0 && !period} className="btn-primary !rounded-xl">Continue</button> : <button type="button" onClick={generate} disabled={generating || duplicate || !prepared.length} className="btn-primary !rounded-xl disabled:opacity-50">{generating ? "Generating…" : "Generate payslips"}</button>}</div>
    </div>
  </section>;
};

export default PayrollRunWizard;
