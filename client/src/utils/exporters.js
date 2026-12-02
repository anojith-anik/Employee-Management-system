const escapeCsv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export const downloadCsv = (filename, headers, rows) => {
  const contents = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([contents], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));

export const printTable = (title, headers, rows) => {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) throw new Error("Allow pop-ups to print or save this report as a PDF.");

  const tableHeaders = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("");
  const tableRows = rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("");
  printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title>
    <style>body{font:14px Arial,sans-serif;color:#0f172a;padding:32px}h1{font-size:22px}
    table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:10px;border-bottom:1px solid #e2e8f0}
    th{background:#f8fafc;color:#475569;font-size:12px;text-transform:uppercase}</style>
    </head><body><h1>${escapeHtml(title)}</h1><p>Generated ${escapeHtml(new Date().toLocaleString())}</p>
    <table><thead><tr>${tableHeaders}</tr></thead><tbody>${tableRows}</tbody></table>
    <script>window.addEventListener("load",()=>window.print())</script></body></html>`);
  printWindow.document.close();
};
