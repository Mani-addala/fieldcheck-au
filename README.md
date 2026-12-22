# FieldCheck AU

An offline first-pass CSV checker for environmental field sheets. Use it to spot missing identifiers, inconsistent dates, unexpected numbers and repeated sample keys before analysis or handover. Originally motivated by environmental management and field-sampling workflows; useful beyond Australia too.

## Start in a browser

1. Download and extract the ZIP, or clone a locally reviewed copy of the source.
2. Open `fieldcheck.html` in a modern browser (or open `index.html` from the complete source folder). No server, login or installation is required.
3. Choose **Load fictional example**, then **Validate CSV**. Expect 6 records, 2 errors and 2 warnings. Download a JSON report if useful.
4. For your own file, choose **Clear inputs**, open a CSV (UTF-8, comma-delimited) or paste the text, then use the guided rule builder or the JSON editor. Use `{}` to check structure only.

The app runs locally. It makes no API requests, uses no external libraries, and writes nothing to browser storage. The app does not alter the input file. A downloaded report may contain your original *column names* and source line numbers, so review it before sharing. Do not commit real sampling, location, customer or staff information to a public issue or repository.

## Build checks in the browser

1. Open **Build checks without writing JSON**. Type a column name exactly as it appears in the CSV header, select Text, Number or Date, and choose whether each record must contain a value. For numbers you can leave either bound blank.
2. Choose **Add column check** to generate JSON. Repeat for other columns. Adding a check never overwrites an existing rule. To adjust or remove a saved check, edit the JSON below the builder.
3. To catch repeated sample IDs, enter `sample_id` under **Key column(s)**. To allow the same sample ID at different sites while catching repeats within a site, enter `site, sample_id` instead. Choose **Add duplicate check**. Quote a column name that contains a comma, with no spaces outside the quotes (for example, `id,"site, branch"`).
4. Check the generated rules, then choose **Validate CSV**. The validator uses the rules shown in the editor, not unsaved builder entries. Keep a copy of the JSON if you want to reuse it later.

The builder and manual editor use the same rule format. The builder will not change the editor if its current JSON is invalid or a proposed rule fails validation.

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

