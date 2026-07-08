import http from "http";
import https from "https";
import { WebhookEvent, ReplayResult } from "./types";

export function replayEvent(event: WebhookEvent, targetUrl: string): Promise<ReplayResult> {
  return new Promise((resolve) => {
    const url = new URL(targetUrl);
    const mod = url.protocol === "https:" ? https : http;

    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === "https:" ? 443 : 80),
      path: url.pathname + url.search,
      method: event.method,
      headers: { ...event.headers, host: url.host },
    };

    const req = mod.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        resolve({
          success: res.statusCode !== undefined && res.statusCode < 400,
          status: res.statusCode || 0,
          response: data.slice(0, 2000),
        });
      });
    });

    req.on("error", (err) => {
      resolve({ success: false, status: 0, response: err.message });
    });

    if (event.body) req.write(event.body);
    req.end();
  });
}