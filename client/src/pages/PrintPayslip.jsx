import { Link, useParams } from "react-router-dom";
import { dummyEmployeeData, dummyPayslipData } from "../assets/assets";
import { formatCurrency, formatDate } from "../utils/formatters";
import { canManageHR, useHR } from "../store/HRStore";

const PrintPayslip = () => {
  const { id } = useParams();
  const { payslips, employees } = useHR();
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { role: "EMPLOYEE" };
  const payslip = payslips.find((item) => item.id === id || item._id === id) || dummyPayslipData.find((item) => item.id === id || item._id === id);
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const canView = payslip && (canManageHR(currentUser.role) || payslip.employeeId === currentEmployee?._id);

  if (!canView) {
    return (
      <main className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">Payslip not found</h1>
        <p className="mt-2 text-slate-500">This payslip may have been removed or the link is incorrect.</p>
        <Link to="/payslips" className="btn-primary mt-6 inline-flex">Back to payslips</Link>
      </main>
    );
  }

  const employee = employees.find((item) => item._id === payslip.employeeId) || dummyEmployeeData.find((item) => item._id === payslip.employeeId);
  const period = new Date(payslip.year, payslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <section className="min-h-screen bg-slate-100 px-4 py-8 sm:px-8 print:min-h-0 print:bg-white print:px-0 print:py-0">
      <div className="mx-auto mb-5 flex max-w-3xl items-center justify-between print:hidden">
        <Link to="/payslips" className="text-sm font-medium text-slate-600 hover:text-indigo-600">← Back to payslips</Link>
        <button type="button" onClick={() => window.print()} className="btn-primary">Print payslip</button>
      </div>
      <article className="mx-auto max-w-3xl bg-white p-8 shadow-sm sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-col justify-between gap-6 border-b-2 border-indigo-600 pb-7 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">Employee MS</p>
            <h1 className="mt-3 text-3xl font-semibold text-slate-900">Payslip</h1>
            <p className="mt-1 text-slate-500">{period}</p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm text-slate-500">Payslip reference</p>
            <p className="mt-1 font-mono text-sm text-slate-800">{payslip.id || payslip._id}</p>
            <p className="mt-2 text-sm text-slate-500">Generated {formatDate(new Date())}</p>
          </div>
        </header>

        <section className="grid gap-6 border-b border-slate-200 py-7 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Employee</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">{employee ? `${employee.firstName} ${employee.lastName}` : "Employee"}</p>
            <p className="mt-1 text-sm text-slate-500">{employee?.position || "Team member"}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Department</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">{employee?.department || "—"}</p>
            <p className="mt-1 text-sm text-slate-500">{employee?.email || ""}</p>
          </div>
        </section>

        <section className="py-7">
          <h2 className="mb-4 font-semibold text-slate-900">Earnings and deductions</h2>
          <div className="divide-y divide-slate-100">
            <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Basic salary</span><span className="font-medium text-slate-900">{formatCurrency(payslip.basicSalary)}</span></div>
            <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">{payslip.houseRent != null ? "House rent allowance" : "Allowances"}</span><span className="font-medium text-slate-900">{formatCurrency(payslip.houseRent ?? payslip.allowances)}</span></div>
            {payslip.medical != null && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Medical allowance</span><span className="font-medium text-slate-900">{formatCurrency(payslip.medical)}</span></div>}
            {payslip.overtimePay > 0 && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Overtime</span><span className="font-medium text-slate-900">{formatCurrency(payslip.overtimePay)}</span></div>}
            {payslip.bonus > 0 && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Bonus</span><span className="font-medium text-slate-900">{formatCurrency(payslip.bonus)}</span></div>}
            {payslip.providentFund > 0 && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Provident fund</span><span className="font-medium text-rose-600">− {formatCurrency(payslip.providentFund)}</span></div>}
            {payslip.unpaidLeaveDeduction > 0 && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Unpaid leave ({payslip.unpaidLeaveDays} day{payslip.unpaidLeaveDays === 1 ? "" : "s"})</span><span className="font-medium text-rose-600">− {formatCurrency(payslip.unpaidLeaveDeduction)}</span></div>}
            {payslip.lateDeduction > 0 && <div className="flex justify-between py-3 text-sm"><span className="text-slate-600">Excess late check-ins ({payslip.lateCount})</span><span className="font-medium text-rose-600">− {formatCurrency(payslip.lateDeduction)}</span></div>}
            <div className="flex justify-between py-3 text-sm font-semibold"><span className="text-slate-700">{payslip.providentFund != null ? "Total deductions" : "Deductions"}</span><span className="text-rose-600">− {formatCurrency(payslip.deductions)}</span></div>
          </div>
          <div className="mt-5 flex items-center justify-between rounded-lg bg-indigo-50 px-5 py-4">
            <span className="font-semibold text-indigo-950">Net pay</span>
            <span className="tabular-nums text-2xl font-semibold text-indigo-700">{formatCurrency(payslip.netSalary)}</span>
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-5 text-xs leading-5 text-slate-400">
          This payslip is generated from sample application data. Contact your payroll administrator if you have questions.
        </footer>
      </article>
    </section>
  );
};

export default PrintPayslip;
