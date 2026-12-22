/* FieldCheck AU - MIT */
"use strict";
const exampleCsv = `sample_id,site,sample_date,temperature_c,notes
FC-001,Demo Creek,2026-03-03,18.2,"Fictional record, north bank"
FC-002,Demo Creek,2026-03-03,17.8,
FC-001,Demo Wetland,2026-03-03,19.1,Intentional duplicate
FC-004,Demo Wetland,2026-02-30,18.5,Intentional invalid date
FC-005,Demo Wetland,2026-03-03,,Intentional missing reading
FC-006,Demo Wetland,2026-03-03,28.1,Outside this fictional exercise range
`;
const exampleRules = {
  columns: {
    sample_id: { required: true }, site: { required: true }, sample_date: { required: true, type: "date" },
    temperature_c: { required: true, type: "number", min: 10, max: 25 }
  }, unique: [["sample_id"]]
};
const byId = id => document.getElementById(id);
const csv = byId("csv"), file = byId("file"), rules = byId("rules");
const status = byId("status"), problem = byId("problem"), exportButton = byId("export");
const body = byId("issues"), wrap = byId("table-wrap");
let latest = null, inputVersion = 0;
function invalidate(message = "Inputs changed. Validate again to get a new report.") {
  latest = null;
  exportButton.disabled = true;
  wrap.hidden = true;
  body.replaceChildren();
  problem.hidden = true;
  problem.textContent = "";
  status.textContent = message;
}
function showProblem(err) {
  invalidate("No report available.");
  problem.textContent = err.message;
  problem.hidden = false;
}
csv.addEventListener("input", () => { inputVersion++; file.value = ""; invalidate(); });
rules.addEventListener("input", () => invalidate());
file.addEventListener("change", async () => {
  const selected = file.files[0], version = ++inputVersion;
  if (!selected) return;
  csv.value = "";
  invalidate("Reading the selected file locally…");
  try {
    if (selected.size > 5_000_000) throw new Error("CSV exceeds the 5 MB upload limit. Split it or use a smaller file.");
    let contents;
    try { contents = new TextDecoder("utf-8", { fatal: true }).decode(await selected.arrayBuffer()); }
    catch { throw new Error("Could not read this as UTF-8. In your spreadsheet app, export as CSV UTF-8 and try again."); }
    if (version !== inputVersion) return;
    csv.value = contents;
    invalidate("File loaded. Validate when ready.");
  } catch (err) { if (version === inputVersion) showProblem(err); }
});
byId("clear").addEventListener("click", () => {
  inputVersion++; file.value = ""; csv.value = ""; rules.value = "{}";
  invalidate("Inputs cleared. No data validated yet.");
});
byId("example").addEventListener("click", () => {
  inputVersion++; file.value = ""; csv.value = exampleCsv;
  rules.value = JSON.stringify(exampleRules, null, 2);
  invalidate("Fictional example loaded. Choose Validate CSV.");
});
byId("check").addEventListener("click", () => {
  invalidate("Validating…");
  try {
    if (rules.value.length > 100_000) throw new Error("Rules exceed 100,000 characters.");
    let config;
    try { config = JSON.parse(rules.value || "{}"); }
    catch { throw new Error("Rules are not valid JSON. Check brackets, commas and double quotes."); }
    latest = FieldCheck.validateCsv(csv.value, config);
    const {records, checkedRows, malformedRows, errors, warnings, issuesOmitted, issues} = latest;
    status.textContent = records + " records; " + checkedRows + " checked; " + malformedRows +
      " skipped for wrong field count. " + errors + " errors; " + warnings + " warnings." +
      (issuesOmitted ? " " + issuesOmitted + " additional issues counted but not listed." : "");
    for (const item of issues) {
      const row = document.createElement("tr");
      for (const value of [item.severity, item.line, item.column ?? "—", item.code,
        item.note + (item.firstLine === undefined ? "" : " First occurrence: line " + item.firstLine + ".")]) {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.append(cell);
      }
      row.cells[0].className = item.severity;
      body.append(row);
    }
    wrap.hidden = !issues.length;
    exportButton.disabled = false;
  } catch (err) { showProblem(err); }
});
exportButton.addEventListener("click", () => {
  if (!latest) return;
  const blob = new Blob([JSON.stringify(latest, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "fieldcheck-report.json";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
