// ── Helpers ────────────────────────────────────────────────────────────────

function formatTime(seconds) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function dayKey(date) {
  return date.toISOString().split('T')[0];
}

function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d);
  }
  return days;
}

function totalForDay(dailyUsage, key) {
  return Object.values(dailyUsage[key] || {}).reduce((s, n) => s + n, 0);
}

function getStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['dailyUsage', 'limits'], (r) => {
      resolve({ dailyUsage: r.dailyUsage || {}, limits: r.limits || {} });
    });
  });
}

function setStorage(data) {
  return new Promise((resolve) => chrome.storage.local.set(data, resolve));
}

const DAY_ABBR = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// ── Chart ──────────────────────────────────────────────────────────────────

function renderChart(dailyUsage) {
  const days = getLast7Days();
  const todayStr = dayKey(new Date());
  const totals = days.map((d) => totalForDay(dailyUsage, dayKey(d)));
  const maxVal = Math.max(...totals, 1);
  const daysWithData = totals.filter((t) => t > 0);
  const avg = daysWithData.length
    ? daysWithData.reduce((a, b) => a + b, 0) / daysWithData.length
    : 0;

  document.getElementById('daily-average').textContent = avg > 0 ? formatTime(Math.round(avg)) : '0m';

  const maxHours = Math.ceil(maxVal / 3600) || 1;
  document.getElementById('chart-max-label').textContent = `${maxHours}h`;

  // Bars
  const barsEl = document.getElementById('chart-bars');
  barsEl.innerHTML = '';

  // Avg line
  const avgPct = (avg / maxVal) * 100;
  const avgLine = document.createElement('div');
  avgLine.className = 'avg-line';
  avgLine.style.bottom = `${avgPct}%`;
  const avgTag = document.createElement('span');
  avgTag.className = 'avg-tag';
  avgTag.textContent = 'avg';
  avgLine.appendChild(avgTag);
  barsEl.appendChild(avgLine);

  days.forEach((day, i) => {
    const col = document.createElement('div');
    col.className = 'bar-col';
    const bar = document.createElement('div');
    const pct = totals[i] > 0 ? Math.max((totals[i] / maxVal) * 100, 3) : 0;
    bar.className = 'bar' + (dayKey(day) === todayStr ? ' today' : '');
    bar.style.height = `${pct}%`;
    col.appendChild(bar);
    barsEl.appendChild(col);
  });

  // X labels
  const xEl = document.getElementById('chart-x-labels');
  xEl.innerHTML = '';
  days.forEach((day) => {
    const span = document.createElement('span');
    span.textContent = DAY_ABBR[day.getDay()];
    if (dayKey(day) === todayStr) span.className = 'today-label';
    xEl.appendChild(span);
  });
}

// ── Activity list ──────────────────────────────────────────────────────────

function renderActivity(dailyUsage) {
  const todayStr = dayKey(new Date());
  const today = dailyUsage[todayStr] || {};
  const entries = Object.entries(today).sort((a, b) => b[1] - a[1]);
  const el = document.getElementById('activity-list');
  el.innerHTML = '';

  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No activity recorded today';
    el.appendChild(empty);
    return;
  }

  const maxTime = entries[0][1];
  entries.forEach(([domain, secs]) => {
    const pct = (secs / maxTime) * 100;
    const item = document.createElement('div');
    item.className = 'activity-item';
    item.innerHTML = `
      <div class="activity-info">
        <div class="activity-domain">${domain}</div>
        <div class="activity-bar-track">
          <div class="activity-bar-fill" style="width:${pct}%"></div>
        </div>
      </div>
      <div class="activity-time">${formatTime(secs)}</div>
    `;
    el.appendChild(item);
  });
}

// ── Limits ─────────────────────────────────────────────────────────────────

function renderLimits(limits, dailyUsage) {
  const container = document.getElementById('limits-list');
  const emptyEl = document.getElementById('empty-limits');
  const todayStr = dayKey(new Date());
  const todayUsage = dailyUsage[todayStr] || {};

  // Remove stale limit items
  container.querySelectorAll('.limit-item').forEach((el) => el.remove());

  const entries = Object.entries(limits);
  emptyEl.style.display = entries.length === 0 ? 'block' : 'none';

  entries.forEach(([domain, limitSecs]) => {
    const usedSecs = todayUsage[domain] || 0;
    const pct = Math.min((usedSecs / limitSecs) * 100, 100);
    const exceeded = usedSecs >= limitSecs;

    const item = document.createElement('div');
    item.className = 'limit-item';
    item.innerHTML = `
      <div class="limit-icon">⏱</div>
      <div class="limit-info">
        <div class="limit-domain">${domain}</div>
        <div class="limit-subtitle">${formatTime(usedSecs)} of ${formatTime(limitSecs)}</div>
        <div class="limit-progress-track">
          <div class="limit-progress-fill ${exceeded ? 'exceeded' : ''}" style="width:${pct}%"></div>
        </div>
      </div>
      <button class="limit-delete" data-domain="${domain}" title="Remove">×</button>
    `;
    container.insertBefore(item, emptyEl);
  });

  container.querySelectorAll('.limit-delete').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const { limits } = await getStorage();
      delete limits[btn.dataset.domain];
      await setStorage({ limits });
      refresh();
    });
  });
}

// ── Refresh ────────────────────────────────────────────────────────────────

async function refresh() {
  const { dailyUsage, limits } = await getStorage();
  renderChart(dailyUsage);
  renderLimits(limits, dailyUsage);
  // If activity section is visible, re-render it too
  const activitySection = document.getElementById('activity-section');
  if (activitySection.style.display !== 'none') {
    renderActivity(dailyUsage);
  }

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  document.getElementById('updated-label').textContent = `Updated at ${timeStr}`;
}

// ── See All toggle ──────────────────────────────────────────────────────────

let activityVisible = false;

document.getElementById('see-all-btn').addEventListener('click', async () => {
  activityVisible = !activityVisible;
  const section = document.getElementById('activity-section');
  section.style.display = activityVisible ? 'block' : 'none';
  document.querySelector('.see-all-btn span:first-child').textContent = activityVisible
    ? 'Hide Activity'
    : 'See All Activity';
  if (activityVisible) {
    const { dailyUsage } = await getStorage();
    renderActivity(dailyUsage);
  }
});

// ── Add Limit sheet ────────────────────────────────────────────────────────

document.getElementById('add-limit-btn').addEventListener('click', () => {
  document.getElementById('sheet-overlay').style.display = 'flex';
  document.getElementById('limit-domain').focus();
});

document.getElementById('sheet-cancel').addEventListener('click', closeSheet);

document.getElementById('sheet-confirm').addEventListener('click', async () => {
  const rawDomain = document.getElementById('limit-domain').value.trim().toLowerCase();
  const hours = parseInt(document.getElementById('limit-hours').value) || 0;
  const minutes = parseInt(document.getElementById('limit-minutes').value) || 0;
  const totalSecs = hours * 3600 + minutes * 60;

  if (!rawDomain || totalSecs === 0) return;

  const domain = rawDomain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const { limits } = await getStorage();
  limits[domain] = totalSecs;
  await setStorage({ limits });
  closeSheet();
  refresh();
});

function closeSheet() {
  document.getElementById('sheet-overlay').style.display = 'none';
  document.getElementById('limit-domain').value = '';
  document.getElementById('limit-hours').value = '0';
  document.getElementById('limit-minutes').value = '30';
}

// Close sheet on overlay click
document.getElementById('sheet-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeSheet();
});

// ── Init ───────────────────────────────────────────────────────────────────

refresh();
