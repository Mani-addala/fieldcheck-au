# Contributing

1. Reproduce the issue with the smallest fictional UTF-8 CSV and rules you can create.
2. Run `node --test` (Node.js 18+); no network or dependency installation needed.
3. For validation changes, add a test that states the expected issue code and source line where useful. Preserve stable codes or document a change.
4. For UI changes, open `index.html`, load the fictional example, validate, download the report, change an input and check the old report is no longer downloadable. Verify keyboard operation and narrow layouts when relevant.
5. Keep changes small. Document limits and reasoning, and explain what you tested.

Do not include real participant or site data, passwords, confidential documents, or precise field locations. Default checks should remain structural; do not add environmental or safety thresholds without a clearly stated use case and verified source. Report vulnerabilities privately to the maintainer when a published project has an established contact method; do not post real sensitive records.

By contributing you agree your contribution may be distributed under the repository's MIT license.

