// Testa o leitor de nomes em todos os caminhos de áudio: node scan_paths.js books.js lista.tsv
const fs = require("fs");
const { Ref } = require(process.argv[2]);
const lines = fs.readFileSync(process.argv[3], "utf8").split("\n").filter(Boolean);
const bad = {}, kinds = {};
let ok = 0;
for (const l of lines) {
  const path = l.split("\t")[1].replace(/^\.\//, "");
  const top = path.split("/").slice(0, 2).join("/");
  const r = Ref.fromPath(path);
  kinds[top] = kinds[top] || { verse: 0, chapter: 0, none: 0 };
  if (!r) { kinds[top].none++; (bad[top] = bad[top] || []).push(path.split("/").slice(2).join("/")); continue; }
  ok++; kinds[top][r.verse ? "verse" : "chapter"]++;
}
console.log("ok", ok, "of", lines.length);
for (const [k, v] of Object.entries(kinds)) console.log(String(v.verse).padStart(5), String(v.chapter).padStart(5), String(v.none).padStart(5), k);
for (const [k, v] of Object.entries(bad)) console.log("\n## " + k + " (" + v.length + ")\n  " + v.slice(0, 8).join("\n  "));
