/**
 * Copy dashboard/ → public/ for Vercel static hosting
 */
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "dashboard");
const dest = path.join(__dirname, "..", "public");

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
copyDir(src, dest);
console.log("Prepared public/ for Vercel from dashboard/");
