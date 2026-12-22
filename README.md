# FieldCheck AU

An offline first-pass CSV checker for environmental field sheets. Use it to spot missing identifiers, inconsistent dates, unexpected numbers and repeated sample keys before analysis or handover. Originally motivated by environmental management and field-sampling workflows; useful beyond Australia too.

## Start in a browser

1. Download and extract the ZIP, or clone a locally reviewed copy of the source.
2. Open `index.html` in a modern browser. No server, login or installation is required.
3. Choose **Load fictional example**, then **Validate CSV**. Expect 6 records, 2 errors and 2 warnings. Download a JSON report if useful.
4. For your own file, choose **Clear inputs**, open a CSV (UTF-8, comma-delimited) or paste the text, then enter your own rules. Use `{}` to check structure only.

The app runs locally. It makes no API requests, uses no external libraries, and writes nothing to browser storage. The app does not alter the input file. A downloaded report may contain your original *column names* and source line numbers, so review it before sharing. Do not commit real sampling, location, customer or staff information to a public issue or repository.

## Design your rules

Rules specify which fields you expect from **your** field sheet. Every named rule or uniqueness column must exist in the header; `required` additionally checks for a value in each well-formed data record. Header labels and values are trimmed for checks. Matching is case-sensitive. Empty optional fields are not type- or range-checked.

```json
{
  "columns": {
    "sample_id": { "required": true, "type": "text" },
    "sample_date": { "required": true, "type": "date" },
    "temperature_c": { "type": "number", "min": 10, "max": 25 }
  },
  "unique": [["sample_id"]]
}
```

The example range is **fictional**. It does not represent a safe, ecological, laboratory or regulatory threshold. Numbers are finite decimals (scientific notation accepted), dates use `YYYY-MM-DD` and are checked as calendar days, and ranges include both endpoints. To detect duplicates by site and sample ID, set `"unique": [["site", "sample_id"]]`; omit missing key parts from duplicate comparisons. First occurrences are reported by physical source line. Quoted commas, quoted newlines and doubled quotes are supported; whitespace-only unquoted records are ignored. Badly quoted CSV stops with a syntax error; wrong-width records are counted and skipped. Missing or invalid required data and structural problems are errors; duplicates and range hits are review warnings, not edits.

The JSON report contains issue counts, codes, affected columns and lines. Raw cell values are not exported. At most 500 issue details are included so huge sets do not flood the screen, but the counts, including the omitted count, describe all detected issues. Empty projects and files should be inspected carefully; a report with zero errors does not establish data quality beyond the checks configured.

## Command line / tests

With Node.js 18+ (no npm install):

```sh
node cli.cjs examples/sample.csv examples/rules.json > report.json
node --test
```

The first command intentionally returns exit 1 after writing the report. CLI exits: **0** = no validation errors (warnings may remain); **1** = errors reported as JSON; **2** = file, CSV syntax, rule or usage error. Use stderr for error diagnostics. If a rules file is omitted, the CLI checks structure only.

## Scope and limits

Designed for data-entry QA, not environmental or laboratory assessment. It does not validate units, sample custody, site coordinates, analytical methods, uncertainty, censoring (such as `<0.05`) or compliance. Outside-range values may be real observations. Number comparisons use JavaScript double precision; keep identifiers as text, not numbers. Limits: 5 MB per file or 5 million characters for pasted data, 500,000 CSV cells, 100 rule columns, 20 uniqueness groups; malformed rows are excluded from column checks. No support for Excel workbooks or semicolon/tab-delimited files. Test with fictional data first.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). This project is licensed under the [MIT License](LICENSE).

