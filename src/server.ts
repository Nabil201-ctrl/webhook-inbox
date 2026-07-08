import http from "http";
import { readFileSync, existsSync } from "fs";
import { join, extname } from "path";
import * as db from "./db";
import { replayEvent } from "./replay";

const PORT = 4500;
const PUBLIC = join(__dirname, "..", "public");

function send(res: http.ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => resolve(body));
  });
}

function parseQuery(url: string): Record<string, string> {
  const params = new URL(url, "http://x").searchParams;
  const query: Record<string, string> = {};
  params.forEach((v, k) => (query[k] = v));
  return query;
}

function serveStatic(path: string, res: http.ServerResponse) {
  const file = join(PUBLIC, path === "/" ? "index.html" : path);
  if (!existsSync(file)) { res.writeHead(404); res.end("Not found"); return; }
  const types: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript" };
  res.writeHead(200, { "Content-Type": types[extname(file)] || "text/plain" });
  res.end(readFileSync(file));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const method = req.method || "GET";

  if (url.pathname.startsWith("/hook")) {
    const body = await readBody(req);
    const label = url.pathname.replace("/hook", "").replace(/^\//, "") || "";
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (v) headers[k] = Array.isArray(v) ? v.join(", ") : v;
    }

    const event = db.insertEvent(
      method, url.pathname, headers, body, parseQuery(req.url || ""), label
    );

    send(res, 200, { received: true, id: event.id });
    return;
  }

  if (url.pathname === "/api/stats" && method === "GET") {
    return send(res, 200, db.getStats());
  }

  if (url.pathname === "/api/events" && method === "GET") {
    const label = url.searchParams.get("label") || undefined;
    return send(res, 200, db.listEvents(label));
  }

  if (url.pathname === "/api/events" && method === "DELETE") {
    const count = db.clearEvents();
    return send(res, 200, { cleared: count });
  }

  const eventMatch = url.pathname.match(/^\/api\/events\/(\d+)$/);
  if (eventMatch) {
    const id = parseInt(eventMatch[1]);

    if (method === "GET") {
      const event = db.getEvent(id);
      if (!event) return send(res, 404, { error: "not found" });
      return send(res, 200, event);
    }

    if (method === "DELETE") {
      const ok = db.deleteEvent(id);
      return send(res, ok ? 200 : 404, { deleted: ok });
    }
  }

  const replayMatch = url.pathname.match(/^\/api\/events\/(\d+)\/replay$/);
  if (method === "POST" && replayMatch) {
    const id = parseInt(replayMatch[1]);
    const event = db.getEvent(id);
    if (!event) return send(res, 404, { error: "not found" });

    const body = await readBody(req);
    let targetUrl = "";
    try {
      const parsed = JSON.parse(body);
      targetUrl = parsed.url;
    } catch { /* empty */ }

    if (!targetUrl) return send(res, 400, { error: "url required" });

    const result = await replayEvent(event, targetUrl);
    db.markReplayed(id, result.status);
    return send(res, 200, result);
  }

  serveStatic(url.pathname, res);
});

server.listen(PORT, () => {
  console.log(`Webhook Inbox running at http://localhost:${PORT}`);
  console.log(`Catch webhooks at http://localhost:${PORT}/hook`);
});