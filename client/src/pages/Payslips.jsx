import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import PageHeader from "../components/PageHeader";
import PayrollRunWizard from "../components/PayrollRunWizard";
import HistoricalLabel from "../components/HistoricalLabel";
import Icon from "../components/Icon";
import { canManageHR, useHR } from "../store/HRStore";
import { formatCurrency } from "../utils/formatters";
import { downloadCsv, printTable } from "../utils/exporters";

const payslipMonth = (payslip) => new Date(payslip.year, payslip.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

const Payslips = () => {
  const { employees, payslips: allPayslips, attendance, leaves, runPayroll } = useHR();
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [searchParams, setSearchParams] = useSearchParams();
  const [showWizard, setShowWizard] = useState(searchParams.get("run") === "1");
  const savedUser = sessionStorage.getItem("emsUser");
  const currentUser = savedUser ? JSON.parse(savedUser) : { role: "ADMIN" };
  const mayRun = canManageHR(currentUser.role);
  const currentEmployee = employees.find((employee) => employee.email === currentUser.email);
  const payslips = useMemo(() => [...allPayslips]
    .filter((payslip) => (employeeFilter === "ALL" || payslip.employeeId === employeeFilter)
      && (mayRun || payslip.employeeId === currentEmployee?._id)
      && (departmentFilter === "ALL" || employees.find((employee) => employee._id === payslip.employeeId)?.department === departmentFilter)
      && (monthFilter === "ALL" || payslip.month === Number(monthFilter))
      && (yearFilter === "ALL" || payslip.year === Number(yearFilter)))
    .sort((first, second) => second.year - first.year || second.month - first.month), [allPayslips, currentEmployee?._id, departmentFilter, employeeFilter, employees, mayRun, monthFilter, yearFilter]);
  const latest = payslips[0];
  const paidEmployeeCount = new Set(payslips.map((item) => item.employeeId)).size;

  const openWizard = () => {
    setShowWizard(true);
    setSearchParams({ run: "1" });
  };
  const closeWizard = () => {
    setShowWizard(false);
    setSearchParams({});
  };
  const filtersActive = employeeFilter !== "ALL" || departmentFilter !== "ALL" || monthFilter !== "ALL" || yearFilter !== "ALL";
  const resetFilters = () => {
    setEmployeeFilter("ALL");
    setDepartmentFilter("ALL");
    setMonthFilter("ALL");
    setYearFilter("ALL");
  };
  const exportRows = payslips.map((payslip) => {
    const employee = employees.find((item) => item._id === payslip.employeeId);
    const allowances = payslip.allowances ?? (Number(payslip.houseRent) || 0) + (Number(payslip.medical) || 0);
    return [employee ? `${employee.firstName} ${employee.lastName}` : "Employee", payslipMonth(payslip), formatCurrency(payslip.basicSalary), formatCurrency(allowances), formatCurrency(payslip.deductions), formatCurrency(payslip.netSalary)];
  });
  const exportPayroll = (pdf = false) => {
    const headers = ["Employee", "Pay period", "Base salary", "Allowances", "Deductions", "Net pay"];
    try {
      if (pdf) printTable(mayRun ? "Payroll summary" : "My payslips", headers, exportRows);
      else downloadCsv(mayRun ? "payroll-summary.csv" : "my-payslips.csv", headers, exportRows);
    } catch (error) {
      toast.error(error.message || "Unable to export payslips.");
    }
  };

  return <div className="animate-fade-in">
    <PageHeader title={mayRun ? "Payslips" : "My payslips"} subtitle={mayRun ? "Review payroll history, filter team payroll, or generate a new run." : "Review and print your personal payslip history."} className="!mb-4" action={<div className="flex flex-wrap gap-2">{mayRun && <button type="button" onClick={openWizard} className="btn-primary !rounded-xl !py-2">Run payroll</button>}<button type="button" onClick={() => exportPayroll(false)} className="btn-secondary !py-2">Export CSV</button><button type="button" onClick={() => exportPayroll(true)} className="btn-secondary !py-2">Export PDF</button></div>} />
    {showWizard && mayRun && <PayrollRunWizard employees={employees} attendance={attendance} leaves={leaves} existingPayslips={allPayslips} onGenerate={runPayroll} onClose={closeWizard} />}
    <section className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Payslips available</p><p className="mt-2 text-2xl font-semibold text-slate-900">{payslips.length}</p><p className="mt-1 text-[11px] text-slate-400">{payslips.length} payslip{payslips.length === 1 ? "" : "s"} in this view</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Employees paid</p><p className="mt-2 text-2xl font-semibold text-indigo-600">{paidEmployeeCount}</p><p className="mt-1 text-[11px] text-slate-400">{paidEmployeeCount} employee{paidEmployeeCount === 1 ? "" : "s"}</p></article>
      <article className="card p-4"><p className="text-xs font-medium text-slate-500">Latest payroll period</p><p className="mt-2 text-lg font-semibold text-slate-900">{latest ? payslipMonth(latest) : "—"}</p><p className="mt-1 text-[11px] text-slate-400">{latest && new Date(latest.year, latest.month - 1, 1) < new Date(new Date().getFullYear(), new Date().getMonth(), 1) ? "Historical payroll period" : "Period shown as recorded"}</p></article>
    </section>
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div><h2 className="font-semibold text-slate-900">{mayRun ? "Payroll history" : "My payslip history"}</h2><p className="mt-1 text-xs text-slate-500">{payslips.length} payslip{payslips.length === 1 ? "" : "s"} shown · {mayRun ? "Salary records by employee, department, and period" : "Your personal salary records by period"}</p></div>
        <div className="grid w-full gap-2 sm:grid-cols-2 xl:w-auto xl:flex xl:items-center">
          {mayRun && <><select aria-label="Filter payslips by employee" value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)} className="xl:!w-40"><option value="ALL">All employees</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.firstName} {employee.lastName}</option>)}</select><select aria-label="Filter payslips by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="xl:!w-40"><option value="ALL">All departments</option>{[...new Set(employees.map((employee) => employee.department))].map((department) => <option key={department}>{department}</option>)}</select></>}
          <select aria-label="Filter payslips by month" value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)} className="xl:!w-36"><option value="ALL">All months</option>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2026, index).toLocaleDateString("en-US", { month: "long" })}</option>)}</select>
          <select aria-label="Filter payslips by year" value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} className="xl:!w-32"><option value="ALL">All years</option>{[...new Set(allPayslips.map((item) => item.year))].sort((a, b) => b - a).map((year) => <option key={year}>{year}</option>)}</select>
          {filtersActive && <button type="button" onClick={resetFilters} className="inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"><Icon name="close" size={14} />Reset</button>}
        </div>
      </div>
      <div className="overflow-x-auto"><table className="table-modern table-compact min-w-[780px]"><thead><tr>{mayRun && <th>Employee</th>}<th>Pay period</th><th>Base salary</th><th>Allowances</th><th>Deductions</th><th>Net pay</th><th>Document</th></tr></thead><tbody>
        {payslips.map((payslip) => {
          const employee = employees.find((item) => item._id === payslip.employeeId);
          const allowanceAmount = payslip.allowances ?? (Number(payslip.houseRent) || 0) + (Number(payslip.medical) || 0);
          return <tr key={payslip._id || payslip.id}>{mayRun && <td className="font-medium text-slate-800">{employee ? `${employee.firstName} ${employee.lastName}` : "Employee"}</td>}<td className="text-slate-600">{payslipMonth(payslip)}<HistoricalLabel date={new Date(payslip.year, payslip.month - 1, 1)} /></td><td className="text-slate-600">{formatCurrency(payslip.basicSalary)}</td><td className="text-slate-600">{formatCurrency(allowanceAmount)}</td><td className="text-slate-600">{formatCurrency(payslip.deductions)}</td><td className="font-semibold text-slate-900">{formatCurrency(payslip.netSalary)}</td><td><Link to={`/print/payslips/${payslip.id || payslip._id}`} className="text-sm font-medium text-indigo-600 hover:underline">View / print</Link></td></tr>;
        })}
        {!payslips.length && <tr><td colSpan={mayRun ? 7 : 6} className="py-12 text-center text-slate-500">No payslips match the selected period.</td></tr>}
      </tbody></table></div>
    </section>
    <p className="mt-3 border-l-2 border-slate-200 pl-2.5 text-[11px] text-slate-400">Payroll runs use sample employee records and are saved in this browser. Original sample pay periods remain labeled as historical records.</p>
  </div>;
};

export default Payslips;
