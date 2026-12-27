// Vista local de la página. Uso: node herramientas/servidor-local.cjs [puerto]
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const port = Number(process.argv[2]) || 4180;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { name = "/"; }
  const file = path.join(root, name === "/" ? "index.html" : name);
  const type = types[path.extname(file)];
  if (!file.startsWith(root + path.sep) || !type || !fs.existsSync(file)) { res.writeHead(404).end("No encontrado"); return; }
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`Art.Barrantes en http://localhost:${port}`));
