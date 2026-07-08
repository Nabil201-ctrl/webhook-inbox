export interface WebhookEvent {
  id: number;
  label: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string;
  query: Record<string, string>;
  receivedAt: string;
  replayedAt: string | null;
  replayStatus: number | null;
}

export interface ReplayResult {
  success: boolean;
  status: number;
  response: string;
}