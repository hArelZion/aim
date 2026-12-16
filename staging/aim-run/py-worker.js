/* AIM Run: Python in the phone (Pyodide), in a worker so the app stays responsive and Stop really stops it.
   The project's files are written to /home/pyodide/proj, so `import other_file` and open("data.txt") work. */
"use strict";
let py = null, loading = null;
const HOME = "/home/pyodide/proj";

async function load(url) {
  if (py) return py;
  if (!loading) loading = (async () => {
    importScripts(url + "pyodide.js");
    return await loadPyodide({ indexURL: url });
  })();
  py = await loading;
  return py;
}
function mkdirs(p, path) {
  const parts = path.split("/"); parts.pop();
  let cur = HOME;
  for (const part of parts) { cur += "/" + part; try { p.FS.mkdir(cur); } catch (e) { /* exists */ } }
}
function b64bytes(dataUrl) { const b = atob(String(dataUrl).split(",")[1] || ""); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

onmessage = async (e) => {
  const m = e.data;
  if (m.type !== "run") return;
  try {
    postMessage({ type: "status", s: "loading" });
    const p = await load(m.url);
    p.setStdout({ batched: (s) => postMessage({ type: "out", s }) });
    p.setStderr({ batched: (s) => postMessage({ type: "err", s }) });
    const lines = m.stdin ? String(m.stdin).replace(/\r/g, "").split("\n") : [];
    if (lines.length && lines[lines.length - 1] === "") lines.pop();
    let asked = false;
    p.setStdin({ stdin: () => { if (!lines.length) { if (!asked) { asked = true; postMessage({ type: "needinput" }); } return null; } return lines.shift(); }, isatty: false });
    // the project's files
    try { p.FS.mkdirTree(HOME); } catch (err) { /* exists */ }
    for (const f of m.files) { mkdirs(p, f.name); p.FS.writeFile(HOME + "/" + f.name, f.content); }
    for (const f of m.bins || []) { mkdirs(p, f.name); p.FS.writeFile(HOME + "/" + f.name, b64bytes(f.data)); }
    const mods = m.files.filter((f) => /\.py$/.test(f.name)).map((f) => f.name.replace(/\.py$/, "").replace(/\//g, "."));
    p.globals.set("_aim_home", HOME);
    p.globals.set("_aim_mods", p.toPy(mods));
    await p.runPythonAsync(`
import os, sys
os.chdir(_aim_home)
if _aim_home not in sys.path: sys.path.insert(0, _aim_home)
for _m in list(sys.modules):
    if _m in _aim_mods or any(_m.startswith(x + ".") for x in _aim_mods): del sys.modules[_m]
`);
    postMessage({ type: "status", s: "packages" });
    await p.loadPackagesFromImports(m.code, {
      messageCallback: (s) => { if (/Loading|Loaded/.test(s)) postMessage({ type: "sys", s }); },
      errorCallback: (s) => postMessage({ type: "sys", s }),
    });
    postMessage({ type: "status", s: "running" });
    const ns = p.globals.get("dict")();
    ns.set("__name__", "__main__");
    ns.set("__file__", HOME + "/" + m.name);
    const t0 = performance.now();
    try { await p.runPythonAsync(m.code, { globals: ns, filename: m.name }); }
    finally { ns.destroy(); }
    postMessage({ type: "done", ms: performance.now() - t0 });
  } catch (err) {
    let s = String(err && err.message || err);
    // keep the useful end of a Python traceback (the part about the owner's code)
    const i = s.indexOf('File "' + m.name + '"');
    if (s.startsWith("Traceback") && i > 0) s = "Traceback (most recent call last):\n  " + s.slice(i);
    postMessage({ type: "error", s });
  }
};
