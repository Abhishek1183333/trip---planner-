const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'trip.db');
const DEST_CATALOG = [
  { name: 'Manali', region: 'Himachal', perDay: { budget: 1500, mid: 3000, luxury: 6000 }, transportFrom: { Delhi: 1500, Jaipur: 2200, Mumbai: 7000, Bengaluru: 8000 } },
  { name: 'Shimla', region: 'Himachal', perDay: { budget: 1600, mid: 3000, luxury: 6000 }, transportFrom: { Delhi: 1200, Jaipur: 2100, Mumbai: 6800, Bengaluru: 8000 } },
  { name: 'Rishikesh', region: 'Uttarakhand', perDay: { budget: 1200, mid: 2500, luxury: 5000 }, transportFrom: { Delhi: 600, Jaipur: 1800, Mumbai: 6000, Bengaluru: 7500 } },
  { name: 'Jaipur', region: 'Rajasthan', perDay: { budget: 1500, mid: 2800, luxury: 5500 }, transportFrom: { Delhi: 800, Jaipur: 0, Mumbai: 4500, Bengaluru: 5500 } },
  { name: 'Udaipur', region: 'Rajasthan', perDay: { budget: 1700, mid: 3000, luxury: 6000 }, transportFrom: { Delhi: 2500, Jaipur: 800, Mumbai: 3500, Bengaluru: 5000 } },
  { name: 'Agra', region: 'Uttar Pradesh', perDay: { budget: 1400, mid: 2600, luxury: 5200 }, transportFrom: { Delhi: 600, Jaipur: 2200, Mumbai: 6000, Bengaluru: 7500 } },
  { name: 'Goa', region: 'Goa', perDay: { budget: 2200, mid: 3500, luxury: 7000 }, transportFrom: { Delhi: 6000, Jaipur: 6500, Mumbai: 1500, Bengaluru: 2000 } },
  { name: 'Mumbai', region: 'Maharashtra', perDay: { budget: 2200, mid: 4000, luxury: 8000 }, transportFrom: { Delhi: 5000, Jaipur: 4500, Mumbai: 0, Bengaluru: 2000 } },
  { name: 'Pune', region: 'Maharashtra', perDay: { budget: 2000, mid: 3500, luxury: 7000 }, transportFrom: { Delhi: 5200, Jaipur: 4700, Mumbai: 500, Bengaluru: 1200 } },
  { name: 'Kochi', region: 'Kerala', perDay: { budget: 2200, mid: 3800, luxury: 7500 }, transportFrom: { Delhi: 8000, Jaipur: 8500, Mumbai: 5000, Bengaluru: 1200 } },
  { name: 'Munnar', region: 'Kerala', perDay: { budget: 2200, mid: 3800, luxury: 7500 }, transportFrom: { Delhi: 8500, Jaipur: 9000, Mumbai: 5200, Bengaluru: 1500 } },
  { name: 'Ooty', region: 'Tamil Nadu', perDay: { budget: 2000, mid: 3500, luxury: 7000 }, transportFrom: { Delhi: 8500, Jaipur: 9000, Mumbai: 4500, Bengaluru: 1000 } },
  { name: 'Mysuru', region: 'Karnataka', perDay: { budget: 1700, mid: 3200, luxury: 6500 }, transportFrom: { Delhi: 8000, Jaipur: 8500, Mumbai: 4200, Bengaluru: 500 } },
  { name: 'Leh-Ladakh', region: 'Ladakh', perDay: { budget: 2800, mid: 5000, luxury: 9000 }, transportFrom: { Delhi: 9000, Jaipur: 9800, Mumbai: 11000, Bengaluru: 13000 } },
  { name: 'Varanasi', region: 'Uttar Pradesh', perDay: { budget: 1500, mid: 2800, luxury: 5500 }, transportFrom: { Delhi: 2500, Jaipur: 3200, Mumbai: 6500, Bengaluru: 8000 } }
];

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PLANS_FILE)) fs.writeFileSync(PLANS_FILE, '[]', 'utf-8');
}
let db;
function openDb() {
  ensureStorage();
  if (!db) {
    db = new Database(DB_FILE);
    db.exec('CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, createdAt TEXT, meta_json TEXT, budget_html TEXT, itinerary_html TEXT)');
  }
  return db;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/plans', (req, res) => {
  const dbi = openDb();
  const rows = dbi.prepare('SELECT id, createdAt, meta_json, budget_html, itinerary_html FROM plans ORDER BY datetime(createdAt) DESC').all();
  const out = rows.map(r => ({ id: r.id, createdAt: r.createdAt, meta: JSON.parse(r.meta_json || '{}'), budgetHtml: r.budget_html || '', itineraryHtml: r.itinerary_html || '' }));
  res.json(out);
});

app.post('/api/plans', (req, res) => {
  const body = req.body || {};
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid body' });
  }
  const now = new Date().toISOString();
  const id = body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const plan = { id, createdAt: now, meta: body.meta || {}, budgetHtml: body.budgetHtml || '', itineraryHtml: body.itineraryHtml || '' };
  const dbi = openDb();
  dbi.prepare('INSERT OR REPLACE INTO plans (id, createdAt, meta_json, budget_html, itinerary_html) VALUES (?, ?, ?, ?, ?)')
    .run(plan.id, plan.createdAt, JSON.stringify(plan.meta || {}), plan.budgetHtml, plan.itineraryHtml);
  res.status(201).json(plan);
});

app.post('/api/suggest', (req, res) => {
  const { budget, days, from } = req.body || {};
  const totalBudget = Number(budget);
  const nDays = Number(days);
  if (!Number.isFinite(totalBudget) || !Number.isFinite(nDays) || nDays <= 0 || totalBudget <= 0) {
    return res.status(400).json({ error: 'Provide valid numeric budget and days (>0).' });
  }
  const origin = (typeof from === 'string' && from.trim()) ? from.trim() : 'Delhi';

  const results = DEST_CATALOG.map((d) => {
    const transMap = d.transportFrom || {};
    const transport = Number.isFinite(transMap[origin]) ? transMap[origin] : (
      Number.isFinite(transMap.Delhi) ? transMap.Delhi : Object.values(transMap)[0] || 5000
    );
    const tiers = [
      { key: 'luxury', val: d.perDay.luxury },
      { key: 'mid', val: d.perDay.mid },
      { key: 'budget', val: d.perDay.budget },
    ];
    let chosen = null;
    for (const t of tiers) {
      const total = nDays * t.val + transport;
      if (total <= totalBudget) { chosen = { tier: t.key, perDay: t.val, total }; break; }
    }
    if (!chosen) {
      const total = nDays * d.perDay.budget + transport;
      return { dest: d.name, region: d.region, tier: 'budget', perDay: d.perDay.budget, transport, total, fits: total <= totalBudget, gap: total - totalBudget };
    }
    const remaining = totalBudget - chosen.total;
    const transportShare = transport / Math.max(1, chosen.total);
    const fitScore = (remaining / Math.max(1, totalBudget)) * 0.6 + (1 - transportShare) * 0.4;
    return { dest: d.name, region: d.region, tier: chosen.tier, perDay: chosen.perDay, transport, total: chosen.total, fits: true, fitScore };
  });

  const fitting = results.filter(r => r.fits).sort((a, b) => (b.fitScore || 0) - (a.fitScore || 0)).slice(0, 10);
  const nearMiss = results.filter(r => !r.fits).sort((a, b) => a.gap - b.gap).slice(0, 5);
  res.json({
    origin,
    budget: totalBudget,
    days: nDays,
    suggestions: fitting,
    nearMiss
  });
});

// Month-based best places (simple seasonality map)
const MONTH_SEASON = {
  0: ['Rann of Kutch', 'Jaisalmer', 'Goa', 'Auli'],
  1: ['Jaisalmer', 'Jodhpur', 'Goa', 'Auli'],
  2: ['Jaipur', 'Udaipur', 'Rishikesh', 'Goa'],
  3: ['Shimla', 'Manali', 'Rishikesh', 'Ooty'],
  4: ['Manali', 'Shimla', 'Ooty', 'Munnar'],
  5: ['Munnar', 'Coorg', 'Shillong', 'Manali'],
  6: ['Munnar', 'Coorg', 'Shillong', 'Mahabaleshwar'],
  7: ['Munnar', 'Mahabaleshwar', 'Shillong', 'Goa'],
  8: ['Goa', 'Udaipur', 'Varanasi', 'Pune'],
  9: ['Goa', 'Udaipur', 'Varanasi', 'Jaipur'],
 10: ['Goa', 'Varanasi', 'Pondicherry', 'Hampi'],
 11: ['Goa', 'Rann of Kutch', 'Jaipur', 'Auli']
};

app.get('/api/best-by-month', (req, res) => {
  const m = Number(req.query.month);
  const month = Number.isFinite(m) && m >= 0 && m <= 11 ? m : new Date().getMonth();
  const names = MONTH_SEASON[month] || [];
  const details = names.map(name => {
    const d = DEST_CATALOG.find(x => x.name.toLowerCase() === name.toLowerCase());
    return d ? { dest: d.name, region: d.region, perDay: d.perDay } : { dest: name };
  });
  res.json({ month, results: details });
});

// Estimate budget for a given place and days
// Input: { place, days, from?, tier? ('budget'|'mid'|'luxury') }
app.post('/api/estimate', (req, res) => {
  const { place, days, from, tier } = req.body || {};
  const nDays = Number(days);
  if (!place || !Number.isFinite(nDays) || nDays <= 0) {
    return res.status(400).json({ error: 'Provide place and valid days (>0).' });
  }
  const origin = (typeof from === 'string' && from.trim()) ? from.trim() : 'Delhi';
  const tSel = (typeof tier === 'string' && ['budget','mid','luxury'].includes(tier)) ? tier : 'mid';
  const d = DEST_CATALOG.find(x => x.name.toLowerCase() === String(place).toLowerCase());
  if (!d) return res.status(404).json({ error: 'Unknown place' });
  const transMap = d.transportFrom || {};
  const transport = Number.isFinite(transMap[origin]) ? transMap[origin] : (
    Number.isFinite(transMap.Delhi) ? transMap.Delhi : Object.values(transMap)[0] || 5000
  );
  const perDay = d.perDay[tSel];
  const total = nDays * perDay + transport;
  const recommendedCash = Math.round(Math.min(5000, total * 0.2));
  const recommendedDigital = total - recommendedCash;
  res.json({ dest: d.name, region: d.region, tier: tSel, perDay, transport, days: nDays, total, recommendedCash, recommendedDigital });
});

app.listen(PORT, () => {
  console.log(`Trip Planner backend running on http://localhost:${PORT}`);
});
