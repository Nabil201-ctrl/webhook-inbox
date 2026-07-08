import * as db from "./db";
import { replayEvent } from "./replay";

const [, , cmd, ...args] = process.argv;

if (cmd === "list") {
  const events = db.listEvents();
  if (!events.length) { console.log("Inbox is empty."); process.exit(0); }
  for (const e of events) {
    const replayed = e.replayedAt ? " (replayed)" : "";
    console.log(`#${e.id}  ${e.method} ${e.path}  ${e.receivedAt}${replayed}`);
    if (e.label) console.log(`       label: ${e.label}`);
  }

} else if (cmd === "replay") {
  const [idStr, targetUrl] = args;
  if (!idStr || !targetUrl) {
    console.log("Usage: node cli.js replay <id> <target-url>");
    process.exit(1);
  }
  const event = db.getEvent(parseInt(idStr));
  if (!event) { console.log("Event not found."); process.exit(1); }

  replayEvent(event, targetUrl).then((result) => {
    db.markReplayed(event.id, result.status);
    console.log(`Replayed #${event.id} -> ${result.status}`);
    if (result.response) console.log(result.response.slice(0, 500));
  });

} else if (cmd === "clear") {
  const count = db.clearEvents();
  console.log(`Cleared ${count} events.`);

} else {
  console.log("Commands: list, replay <id> <url>, clear");
}