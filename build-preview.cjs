"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const dir = __dirname;
const read = file => fs.readFileSync(path.join(dir, file), "utf8").replace(/\r\n?/g, "\n");
const hash = source => "'sha256-" + createHash("sha256").update(source).digest("base64") + "'";
const safeScript = source => source.replace(/<\/script/gi, "<\\/script");
function buildPreview() {
  const css = read("style.css"), scripts = [read("engine.js"), read("app.js")].map(safeScript);
  const html = read("index.html")
    .replace("script-src 'self'; style-src 'self';", "script-src " + scripts.map(hash).join(" ") + "; style-src " + hash(css) + ";")
    .replace('<link rel="stylesheet" href="style.css">', () => "<style>" + css + "</style>")
    .replace('<script defer src="engine.js"></script><script defer src="app.js"></script>', "")
    .replace("</body>", () => scripts.map(code => "<script>" + code + "</script>").join("\n") + "\n</body>");
  return html;
}
if (require.main === module) fs.writeFileSync(path.join(dir, "fieldcheck.html"), buildPreview());
module.exports = { buildPreview };
