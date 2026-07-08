# Webhook Inbox

A local dev tool for catching, inspecting, and replaying webhooks. Point any service at your inbox URL, see every payload that arrives, and replay them to your actual endpoint when you're ready.

## Why use this

Testing Stripe, GitHub, or any webhook integration locally is painful. This gives you a catch-all endpoint, stores every request, and lets you replay them with one click.

## Setup

```bash
npm install
npm run build
npm start
```

Open http://localhost:4500

## How it works

1. Send webhooks to `http://localhost:4500/hook` (or `/hook/your-label`)
2. Every request shows up in the inbox with headers, body, and timestamp
3. Click a webhook to inspect the full payload
4. Replay it to your real endpoint (e.g. `http://localhost:3000/api/webhook`)

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| ALL | /hook | Catch any webhook |
| ALL | /hook/:label | Catch with a label for filtering |
| GET | /api/events | List captured events |
| GET | /api/events/:id | Get single event |
| DELETE | /api/events/:id | Delete event |
| POST | /api/events/:id/replay | Replay to a target URL |
| DELETE | /api/events | Clear all events |

## CLI replay

```bash
node dist/cli.js replay 5 http://localhost:3000/webhook
node dist/cli.js list
node dist/cli.js clear
```

## Stack

TypeScript, Node.js, SQLite