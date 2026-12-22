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
const builderColumn = byId("builder-column"), builderType = byId("builder-type");
const builderRequired = byId("builder-required"), builderKey = byId("builder-key");
const builderMin = byId("builder-min"), builderMax = byId("builder-max");
const builderBounds = byId("builder-bounds");
const builderSuccess = byId("builder-success"), builderError = byId("builder-error");
function clearBuilderFeedback() {
  builderSuccess.textContent = "";
  builderError.textContent = "";
}
function resetBuilder() {
  for (const el of [builderColumn, builderMin, builderMax, builderKey]) el.value = "";
  builderType.value = "text";
  builderRequired.checked = false;
  builderBounds.hidden = true;
  clearBuilderFeedback();
}
function parseCurrentRules() {
  if (rules.value.length > 100_000) throw new Error("Rules exceed 100,000 characters.");
  try { return JSON.parse(rules.value || "{}"); }
  catch { throw new Error("Rules are not valid JSON. Check brackets, commas and double quotes."); }
}
function applyBuilderChange(change) {
  clearBuilderFeedback();
  try {
    const config = parseCurrentRules();
    FieldCheck.validateRules(config);
    const message = change(config);
    FieldCheck.validateRules(config);
    const proposed = JSON.stringify(config, null, 2);
    if (proposed.length > 100_000) throw new Error("Generated rules exceed 100,000 characters.");
    rules.value = proposed;
    invalidate();
    builderSuccess.textContent = message;
    return true;
  } catch (err) {
    builderError.textContent = err.message + " Rules were not changed.";
    return false;
  }
}
builderType.addEventListener("change", () => { builderBounds.hidden = builderType.value !== "number"; });
byId("builder-add-column").addEventListener("click", () => {
  const added = applyBuilderChange(config => {
    const name = builderColumn.value.trim(), type = builderType.value;
    if (!name || /[\r\n]/.test(name)) throw new Error("Enter a single-line column name.");
    const columns = config.columns ?? {};
    if (Object.prototype.hasOwnProperty.call(columns, name))
      throw new Error("A rule for “" + name + "” already exists. Edit or remove it in the JSON editor first.");
    const rule = { required: builderRequired.checked, type };
    if (type === "number") for (const [key, input] of [["min", builderMin], ["max", builderMax]]) {
      if (input.validity?.badInput) throw new Error("Enter a valid " + key + " number or leave it blank.");
      if (input.value !== "") rule[key] = Number(input.value);
    }
    config.columns = { ...columns, [name]: rule };
    return "Added the column check for “" + name + "”.";
  });
  if (added) {
    for (const el of [builderColumn, builderMin, builderMax]) el.value = "";
    builderType.value = "text";
    builderRequired.checked = false;
    builderBounds.hidden = true;
    builderColumn.focus();
  }
});
byId("builder-add-key").addEventListener("click", () => {
  const added = applyBuilderChange(config => {
    const records = FieldCheck.parseCsv(builderKey.value);
    if (records.length !== 1) throw new Error("Enter the key columns on one line.");
    const names = records[0].values.map(value => value.trim());
    config.unique = [...(config.unique ?? []), names];
    return "Added the duplicate check for “" + names.join(" + ") + "”.";
  });
  if (added) { builderKey.value = ""; builderKey.focus(); }
});
csv.addEventListener("input", () => { inputVersion++; file.value = ""; invalidate(); });
rules.addEventListener("input", () => { clearBuilderFeedback(); invalidate(); });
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
  resetBuilder();
  invalidate("Inputs cleared. No data validated yet.");
});
byId("example").addEventListener("click", () => {
  inputVersion++; file.value = ""; csv.value = exampleCsv;
  rules.value = JSON.stringify(exampleRules, null, 2);
  resetBuilder();
  invalidate("Fictional example loaded. Choose Validate CSV.");
});
byId("check").addEventListener("click", () => {
  invalidate("Validating…");
  try {
    latest = FieldCheck.validateCsv(csv.value, parseCurrentRules());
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
