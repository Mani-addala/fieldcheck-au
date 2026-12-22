/* FieldCheck AU - MIT */
(function (root, make) {
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FieldCheck = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const MAX_CHARS = 5_000_000;
  const MAX_CELLS = 500_000;
  const LIMIT_ISSUES = 500;
  const own = (obj, key) => Object.hasOwn(obj, key);
  const isObject = v => v !== null && typeof v === "object" && !Array.isArray(v);
  function parseCsv(text) {
    if (typeof text !== "string") throw new Error("CSV input must be text.");
    if (text.length > MAX_CHARS) throw new Error("CSV exceeds the 5 million character limit.");
    text = text.replace(/^\uFEFF/, "");
    const result = [];
    let row = [], value = "", state = 0, line = 1, start = 1, cells = 0;
    // States: field start, unquoted field, quoted field, just after closing quote.
    const field = () => {
      if (++cells > MAX_CELLS) throw new Error("CSV exceeds the 500,000 cell limit.");
      row.push(value); value = ""; state = 0;
    };
    const record = () => {
      const explicitlyQuoted = state === 3;
      field();
      if (row.length !== 1 || row[0].trim() !== "" || explicitlyQuoted) result.push({ line: start, values: row });
      row = [];
    };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === "\r" || c === "\n") {
        if (c === "\r" && text[i+1] === "\n") i++;
        if (state === 2) value += "\n";
        else record();
        line++;
        if (state !== 2) start = line;
        continue;
      }
      if (state === 2) {
        if (c !== '"') value += c;
        else if (text[i+1] === '"') { value += '"'; i++; }
        else state = 3;
      } else if (c === ",") field();
      else if (state === 3) throw new Error("Invalid character after a closing quote at line " + line + ".");
      else if (c === '"') {
        if (state !== 0) throw new Error("Unexpected quote at line " + line + ".");
        state = 2;
      } else { value += c; state = 1; }
    }
    if (state === 2) throw new Error("Unclosed quoted field starting in record at line " + start + ".");
    if (row.length || state !== 0) record();
    return result;
  }
  function validateRules(rules) {
    if (!isObject(rules)) throw new Error("Rules must be a JSON object.");
    for (const k of Object.keys(rules)) if (!["columns", "unique"].includes(k)) throw new Error("Unknown rules key: " + k + ".");
    const columns = own(rules, "columns") ? rules.columns : {};
    const unique = own(rules, "unique") ? rules.unique : [];
    if (!isObject(columns) || Object.keys(columns).length > 100)
      throw new Error("columns must be an object with no more than 100 entries.");
    if (!Array.isArray(unique) || unique.length > 20) throw new Error("unique must be an array with no more than 20 groups.");
    for (const [name, rule] of Object.entries(columns)) {
      if (!name || name !== name.trim() || !isObject(rule)) throw new Error("Use a trimmed, nonempty column name and a rule object.");
      for (const k of Object.keys(rule)) if (!["required", "type", "min", "max"].includes(k))
        throw new Error("Unknown property " + k + " in rule for " + name + ".");
      if (own(rule, "required") && typeof rule.required !== "boolean") throw new Error("required must be true/false for " + name + ".");
      if (own(rule, "type") && !["text", "number", "date"].includes(rule.type)) throw new Error("Invalid type for " + name + ".");
      for (const key of ["min", "max"]) if (own(rule, key) && (rule.type !== "number" || !Number.isFinite(rule[key])))
        throw new Error(key + " must be finite and used with type number for " + name + ".");
      if (own(rule, "min") && own(rule, "max") && rule.min > rule.max)
        throw new Error("min exceeds max for " + name + ".");
    }
    const uniqueSignatures = new Set();
    for (const group of unique) {
      if (!Array.isArray(group) || !group.length || group.length > 20 ||
          group.some(k => typeof k !== "string" || !k.trim() || k !== k.trim()) || new Set(group).size !== group.length)
        throw new Error("Every uniqueness group must contain 1-20 distinct, trimmed column names.");
      const signature = JSON.stringify([...group].sort());
      if (uniqueSignatures.has(signature)) throw new Error("Duplicate uniqueness groups are not allowed.");
      uniqueSignatures.add(signature);
    }
    return { columns, unique };
  }
  function validDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const [y, q, d] = m.slice(1).map(Number);
    const monthDays = [31, ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return y >= 1 && q >= 1 && q <= 12 && d >= 1 && d <= monthDays[q-1];
  }
  const finiteNumber = /^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/;
  function validateCsv(text, inputRules = {}) {
    const { columns, unique } = validateRules(inputRules);
    const rows = parseCsv(text);
    if (!rows.length) throw new Error("CSV has no header.");
    const header = rows[0].values.map(x => x.trim());
    if (header.some(x => !x)) throw new Error("CSV header has a blank column name.");
    if (new Set(header).size !== header.length) throw new Error("CSV header has duplicate column names (after trimming).");
    const index = new Map(header.map((s, i) => [s, i]));
    const issues = [], counts = { errors: 0, warnings: 0 }, byCode = Object.create(null);
    const add = (severity, line, column, code, note, firstLine) => {
      counts[severity === "error" ? "errors" : "warnings"]++;
      byCode[code] = (byCode[code] || 0) + 1;
      if (issues.length < LIMIT_ISSUES) {
        const entry = { severity, line, column, code, note };
        if (firstLine !== undefined) entry.firstLine = firstLine;
        issues.push(entry);
      }
    };
    for (const name of new Set([...Object.keys(columns), ...unique.flat()])) {
      if (!index.has(name)) add("error", rows[0].line, name, "missing_column", "Configured column is absent from the CSV header.");
    }
    const activeRules = Object.entries(columns).filter(([name]) => index.has(name))
      .map(([name, rule]) => ({ name, rule, idx: index.get(name) }));
    const groups = unique.filter(group => group.every(name => index.has(name)))
      .map(group => ({ label: group.join(" + "), indices: group.map(x => index.get(x)), seen: new Map() }));
    let malformedRows = 0, checkedRows = 0;
    for (const {line, values} of rows.slice(1)) {
      if (values.length !== header.length) {
        malformedRows++;
        add("error", line, null, "row_width", "Record has " + values.length + " fields; header has " + header.length + ".");
        continue;
      }
      checkedRows++;
      for (const { name, rule, idx } of activeRules) {
        const value = values[idx].trim();
        if (!value) {
          if (rule.required) add("error", line, name, "missing_value", "Required field is blank.");
        } else if (rule.type === "number") {
          const number = Number(value);
          if (!finiteNumber.test(value) || !Number.isFinite(number))
            add("error", line, name, "invalid_number", "Expected a finite decimal number.");
          else if ((own(rule, "min") && number < rule.min) || (own(rule, "max") && number > rule.max))
            add("warning", line, name, "outside_range", "Value is outside the user-configured range; verify it against the source record.");
        } else if (rule.type === "date" && !validDate(value))
          add("error", line, name, "invalid_date", "Expected a valid calendar date in YYYY-MM-DD format.");
      }
      for (const { label, indices, seen } of groups) {
        const parts = indices.map(i => values[i].trim());
        if (parts.some(x => !x)) continue;
        const key = JSON.stringify(parts);
        if (seen.has(key)) add("warning", line, label, "duplicate_key", "The same key was seen in an earlier record.", seen.get(key));
        else seen.set(key, line);
      }
    }
    if (rows.length === 1) add("warning", rows[0].line, null, "no_data", "CSV has a header but no data records.");
    return {
      version: 1, records: rows.length - 1, checkedRows, malformedRows, columns: header.length,
      ...counts, byCode, issuesOmitted: counts.errors + counts.warnings - issues.length, issues
    };
  }
  return { parseCsv, validateCsv, validateRules, MAX_CHARS };
});
