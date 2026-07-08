let events = [];
let activeId = null;
let activeTab = "body";

const listEl = document.getElementById("event-list");
const detailEl = document.getElementById("detail");
const placeholderEl = document.getElementById("placeholder");

async function refresh() {
  const [eventsRes, statsRes] = await Promise.all([
    fetch("/api/events"),
    fetch("/api/stats"),
  ]);
  events = await eventsRes.json();
  const stats = await statsRes.json();

  document.getElementById("stats").textContent =
    `${stats.total} caught · ${stats.replayed} replayed`;

  renderList();

  if (activeId) {
    const still = events.find((e) => e.id === activeId);
    if (still) selectEvent(activeId);
  }
}

function renderList() {
  if (!events.length) {
    listEl.innerHTML = '<p class="empty">Waiting for webhooks...</p>';
    return;
  }

  listEl.innerHTML = "";
  for (const e of events) {
    const div = document.createElement("div");
    div.className = `event-item${e.id === activeId ? " active" : ""}`;
    const label = e.label ? `<span class="label">${e.label}</span>` : "";
    const replayed = e.replayedAt ? '<span class="replayed"> replayed</span>' : "";
    const time = new Date(e.receivedAt).toLocaleTimeString();
    div.innerHTML = `
      <div><span class="method ${e.method}">${e.method}</span><span class="path">${e.path}</span>${label}</div>
      <div class="time">${time}${replayed}</div>
    `;
    div.onclick = () => selectEvent(e.id);
    listEl.appendChild(div);
  }
}

function selectEvent(id) {
  activeId = id;
  const e = events.find((x) => x.id === id);
  if (!e) return;

  placeholderEl.classList.add("hidden");
  detailEl.classList.remove("hidden");

  document.getElementById("detail-title").textContent = `${e.method} ${e.path}`;
  document.getElementById("detail-time").textContent = e.receivedAt;
  document.getElementById("replay-result").textContent = "";

  renderTab(e);
  renderList();
}

function renderTab(e) {
  const el = document.getElementById("detail-content");
  if (activeTab === "body") {
    try {
      el.textContent = JSON.stringify(JSON.parse(e.body), null, 2);
    } catch {
      el.textContent = e.body || "(empty)";
    }
  } else if (activeTab === "headers") {
    el.textContent = JSON.stringify(e.headers, null, 2);
  } else {
    el.textContent = JSON.stringify(e.query, null, 2);
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeTab = tab.dataset.tab;
    const e = events.find((x) => x.id === activeId);
    if (e) renderTab(e);
  };
});

document.getElementById("replay-btn").onclick = async () => {
  const url = document.getElementById("replay-url").value.trim();
  if (!url || !activeId) return;

  const res = await fetch(`/api/events/${activeId}/replay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const result = await res.json();
  document.getElementById("replay-result").textContent =
    result.success ? `OK ${result.status}` : `Failed ${result.status}`;
  refresh();
};

document.getElementById("clear-btn").onclick = async () => {
  if (!confirm("Clear all events?")) return;
  await fetch("/api/events", { method: "DELETE" });
  activeId = null;
  detailEl.classList.add("hidden");
  placeholderEl.classList.remove("hidden");
  refresh();
};

refresh();
setInterval(refresh, 3000);