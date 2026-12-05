import {createServer} from "node:http";
import {readFile, stat} from "node:fs/promises";
import {extname, join, resolve} from "node:path";

const MIME = {".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".json": "application/json", ".woff2": "font/woff2",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg"};

export async function serveFolder(root) {
  const server = createServer(async (req, res) => {
    try {
      let file = resolve(root, "." + decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (!file.startsWith(root + "/")) throw new Error("outside the repo");
      if ((await stat(file)).isDirectory()) file = join(file, "index.html");
      res.writeHead(200, {"Content-Type": MIME[extname(file)] || "application/octet-stream"});
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  return server;
}
