const $ = (sel) => document.querySelector(sel);
const money = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Theme handling
const THEME_KEY = 'tp_theme';
function initTheme() {
  try { localStorage.removeItem(THEME_KEY); } catch {}
  document.documentElement.removeAttribute('data-theme');
  const toggle = document.getElementById('themeToggle');
  if (toggle && toggle.parentElement) {
    toggle.parentElement.removeChild(toggle);
  }
}

// ========== Helper utilities ==========
function setText(sel, val) {
  const el = document.querySelector(sel);
  if (el) el.value = val;
}
function setSelect(sel, val) {
  const el = document.querySelector(sel);
  if (el) el.value = val;
}
function capitalize(s) { return s.replace(/\b\w/g, c => c.toUpperCase()); }

// ========== Simple AI Assistant (Text-based) ==========
function initAssistant() {
  if (document.querySelector('.assistant-widget')) return;
  const panel = document.createElement('div');
  panel.className = 'assistant-widget';
  panel.innerHTML = `
    <button class="assistant-toggle" type="button">🤖 Assistant</button>
    <div class="assistant-panel" hidden>
      <div class="assistant-messages" id="asMsgs"></div>
      <div class="assistant-input">
        <input id="asInput" type="text" placeholder="Ask me... e.g., from Delhi to Manali, days 5, calculate budget" />
        <button id="asSend" type="button">Send</button>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  const toggle = panel.querySelector('.assistant-toggle');
  const box = panel.querySelector('.assistant-panel');
  const input = panel.querySelector('#asInput');
  const send = panel.querySelector('#asSend');
  const msgs = panel.querySelector('#asMsgs');

  // Auto-close state
  let autoCloseTimer = null;
  const INACTIVITY_MS = 30000; // 30s
  const isOpen = () => !box.hasAttribute('hidden');
  const openPanel = () => { box.removeAttribute('hidden'); scheduleAutoClose(); };
  const closePanel = () => { box.setAttribute('hidden', ''); if (autoCloseTimer) { clearTimeout(autoCloseTimer); autoCloseTimer = null; } };
  const scheduleAutoClose = () => {
    if (autoCloseTimer) clearTimeout(autoCloseTimer);
    autoCloseTimer = setTimeout(() => { if (isOpen()) closePanel(); }, INACTIVITY_MS);
  };
  // Show welcome only once
  let firstWelcomeShown = false;

  const pushMsg = (who, text) => {
    const item = document.createElement('div');
    item.className = `msg ${who}`;
    item.textContent = text;
    msgs.appendChild(item);
    msgs.scrollTop = msgs.scrollHeight;
    scheduleAutoClose();
  };

  toggle.addEventListener('click', () => {
    const hidden = box.hasAttribute('hidden');
    if (hidden) {
      openPanel();
      if (!firstWelcomeShown) {
        pushMsg('bot', 'Hi! I am your Trip Planner assistant. Try: "from Delhi to Manali", "days 5", "calculate budget", or "generate itinerary".');
        firstWelcomeShown = true;
      }
      setTimeout(() => input?.focus(), 0);
    } else {
      closePanel();
    }
  });
  window.openAssistant = () => {
    const wasHidden = box.hasAttribute('hidden');
    openPanel();
    if (wasHidden && !firstWelcomeShown) {
      pushMsg('bot', 'Hi! I am your Trip Planner assistant. Try: "from Delhi to Manali", "days 5", "calculate budget", or "generate itinerary".');
      firstWelcomeShown = true;
    }
    setTimeout(() => input?.focus(), 0);
  };
  const handle = () => {
    const q = (input.value || '').trim();
    if (!q) return;
    pushMsg('user', q);
    input.value = '';
    const reply = handleAssistantQuery(q);
    pushMsg('bot', reply);
  };
  send.addEventListener('click', handle);
  input.addEventListener('keydown', (e) => {
    scheduleAutoClose();
    if (e.key === 'Enter') handle();
  });

  // Close on click outside
  document.addEventListener('click', (e) => {
    const within = panel.contains(e.target);
    const isToggle = e.target === toggle;
    if (!within && !isToggle && isOpen()) closePanel();
  });
  // Close on Esc
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) closePanel();
  });
}

// ---------- Local Storage Save/Load ----------
const STORAGE_KEY = 'trip_planner_data';

function saveToLocalStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Failed to save to localStorage:', error);
    return false;
  }
}

function loadFromLocalStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('Failed to load from localStorage:', error);
    return null;
  }
}
function readCurrentPlan() {
  const dest = document.getElementById('destInput')?.value || '';
  const from = document.getElementById('fromCity')?.value || '';
  const to = document.getElementById('toCity')?.value || '';
  const start = document.getElementById('startDate')?.value || '';
  const days = Number(document.getElementById('daysInput')?.value || document.getElementById('itDays')?.value || 0);
  const tier = Number(document.getElementById('tierSelect')?.value || 0);
  const transport = Number(document.getElementById('transportInput')?.value || 0);
  const hotel = Number(document.getElementById('hotelInput')?.value || 0);
  const budgetHtml = document.getElementById('budgetResult')?.innerHTML || '';
  const itineraryHtml = document.getElementById('itineraryResult')?.innerHTML || '';
  return { meta: { dest, from, to, start, days, tier, transport, hotel }, budgetHtml, itineraryHtml };
}
function renderPlansList(plans) {
  const list = document.getElementById('plansList');
  if (!list) return;
  if (!plans || plans.length === 0) { list.innerHTML = '<span class="subtle">No saved plans yet.</span>'; return; }
  list.innerHTML = plans.slice().reverse().map(p => {
    const m = p.meta || {}; const when = p.createdAt ? new Date(p.createdAt).toLocaleString() : '';
    return `<div class="row"><div><strong>${m.dest || '—'}</strong> • ${m.from || '—'} → ${m.to || '—'} • ${m.days || '—'} days</div><div class="subtle">${when}</div></div>`;
  }).join('');
}
function saveCurrentPlan() {
  const plan = readCurrentPlan();
  try {
    const saved = saveToLocalStorage(plan);
    
    if (saved) {
      // Show success message
      const toast = document.createElement('div');
      toast.className = 'toast success';
      toast.textContent = '✅ Trip plan saved successfully!';
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3000);
      
      // Update the plans list
      renderPlansList([plan]);
      return plan;
    } else {
      throw new Error('Failed to save plan');
    }
  } catch (error) {
    console.error('Failed to save plan:', error);
    
    const toast = document.createElement('div');
    toast.className = 'toast error';
    toast.textContent = '❌ Failed to save plan. Please try again.';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
    
    throw error;
  }
}
function loadSavedPlans() {
  try {
    const plan = loadFromLocalStorage();
    renderPlansList(plan ? [plan] : []);
  } catch (error) {
    console.error('Failed to load plans:', error);
    renderPlansList([]);
    
    const toast = document.createElement('div');
    toast.className = 'toast error';
    toast.textContent = '❌ Failed to load saved plans.';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
  }
}
// Initialize event listeners
const saveBtn = document.getElementById('savePlan');
if (saveBtn) { 
  saveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    saveCurrentPlan();
  }); 
}

// Load saved plans on page load
document.addEventListener('DOMContentLoaded', () => {
  loadSavedPlans();
  
  // Initialize other components
  initTheme();
  initAssistant();
  
  // Set current date as default for date inputs
  const today = new Date().toISOString().split('T')[0];
  const dateInputs = document.querySelectorAll('input[type="date"]');
  dateInputs.forEach(input => {
    if (!input.value) input.value = today;
  });
});

function handleAssistantQuery(raw) {
  const t = raw.toLowerCase();
  // Route intent
  const mRoute = t.match(/from\s+([a-zA-Z ]+)\s+to\s+([a-zA-Z ]+)/);
  if (mRoute) {
    const from = capitalize(mRoute[1].trim());
    const to = capitalize(mRoute[2].trim());
    setText('#fromCity', from); setText('#qFrom', from);
    setText('#toCity', to); setText('#destInput', to); setText('#qTo', to);
    return `Set route from ${from} to ${to}. You can open Maps or generate itinerary.`;
  }
  // Destination
  const mDest = t.match(/(set\s+)?destination\s+([a-zA-Z ]+)/);
  if (mDest) {
    const dest = capitalize(mDest[2].trim());
    setText('#destInput', dest); setText('#toCity', dest); setText('#qTo', dest);
    return `Destination set to ${dest}.`;
  }
  // Days
  const mDays = t.match(/(days|for\s+\d+\s+days|set\s+days)\s*(\d{1,2})/);
  if (mDays) {
    const days = Number(mDays[2]);
    setText('#daysInput', String(days)); setText('#itDays', String(days)); setText('#qDays', String(days));
    return `Days set to ${days}.`;
  }
  if (t.includes('budget tier budget')) { setSelect('#tierSelect', '1500'); return 'Budget tier set to Budget (₹1,500).'; }
  if (t.includes('budget tier mid') || t.includes('medium')) { setSelect('#tierSelect', '3000'); return 'Budget tier set to Mid (₹3,000).'; }
  if (t.includes('budget tier luxury')) { setSelect('#tierSelect', '6000'); return 'Budget tier set to Luxury (₹6,000).'; }

  if (t.includes('calculate budget')) {
    const bf = document.getElementById('budgetForm');
    if (bf?.requestSubmit) bf.requestSubmit();
    return 'Calculating budget...';
  }
  if (t.includes('generate itinerary') || t.includes('make itinerary')) {
    const inf = document.getElementById('itineraryForm');
    if (inf?.requestSubmit) inf.requestSubmit();
    return 'Generating itinerary...';
  }
  if (t.includes('open maps')) {
    openGoogleMaps($('#fromCity')?.value || 'Delhi', $('#toCity')?.value || 'Manali');
    return 'Opening Google Maps in a new tab.';
  }
  if (t.includes('open rome to rio') || t.includes('rome2rio')) {
    openUber($('#fromCity')?.value || 'Delhi', $('#toCity')?.value || 'Manali');
    return 'Opening Uber in a new tab.';
  }
  return 'I can help with route, destination, days, budget tier, budget calculation, itinerary generation, and opening maps. Try: "from Delhi to Manali" or "days 5".';
}

// Make sure the assistant query handler is available globally for assistant.html
if (typeof window !== 'undefined') {
  window.handleAssistantQuery = handleAssistantQuery;
}

// ========== Transport Map (Leaflet + Nominatim) ==========
let tpMap, tpLayer;
function initMapIfPresent() {
  const mapEl = document.getElementById('map');
  if (!mapEl || typeof L === 'undefined') return;
  tpMap = L.map('map');
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(tpMap);
  tpMap.setView([22.9734, 78.6569], 5); // Center on India

  const btn = document.getElementById('showOnMap');
  if (btn) btn.addEventListener('click', async () => {
    const from = ($('#fromCity')?.value || '').trim();
    const to = ($('#toCity')?.value || '').trim();
    if (!from || !to) { alert('Please enter both From and To.'); return; }
    try {
      const [a, b] = await Promise.all([geocodeCity(from), geocodeCity(to)]);
      if (!a || !b) { alert('Could not find one of the locations.'); return; }
      if (tpLayer) tpLayer.remove();
      const markers = [
        L.marker([a.lat, a.lon]).bindPopup(`From: ${from}`),
        L.marker([b.lat, b.lon]).bindPopup(`To: ${to}`)
      ];
      tpLayer = L.layerGroup(markers).addTo(tpMap);
      const line = L.polyline([[a.lat, a.lon], [b.lat, b.lon]], { color: '#2563eb' }).addTo(tpMap);
      const group = L.featureGroup([...markers, line]);
      tpMap.fitBounds(group.getBounds().pad(0.2));
    } catch (e) {
      console.error(e);
      alert('Map error. Please try again.');
    }
  });
}

async function geocodeCity(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) return null;
  const arr = await res.json();
  if (!arr?.length) return null;
  return { lat: Number(arr[0].lat), lon: Number(arr[0].lon) };
}

// Pre-fill some sensible defaults for quick try
window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  const today = new Date().toISOString().slice(0, 10);
  const sd = $('#startDate'); if (sd) sd.value = today;
  const fc = $('#fromCity'); if (fc) fc.value = 'Delhi';
  const tc = $('#toCity'); if (tc) tc.value = 'Manali';
  const di = $('#destInput'); if (di) di.value = 'Manali';
  // Prefill quick form
  const qStart = $('#qStart');
  if (qStart) qStart.value = today;
  const qFrom = $('#qFrom');
  if (qFrom) qFrom.value = 'Delhi';
  const qTo = $('#qTo');
  if (qTo) qTo.value = 'Manali';
  const qDays = $('#qDays');
  if (qDays) qDays.value = 5;
  // Populate month notes only if the select exists on this page
  if (document.getElementById('monthSelect')) {
    populateMonths();
  }

  // Mobile nav toggle
  const menuBtn = document.getElementById('menuToggle');
  const nav = document.getElementById('primaryNav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    });
    // Close menu on link click (useful on small screens)
    nav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        if (nav.classList.contains('open')) {
          nav.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  // Initialize AI assistant (text widget)
  // initAssistant();

  // Initialize map on transport page if present
  initMapIfPresent();

});

// ---------- Budget Calculator ----------
function validateBudgetInputs({ dest, days, perDay, transport, hotelPerNight }) {
  const errors = [];
  
  if (!dest || dest.trim() === '') {
    errors.push('Please enter a destination');
  }
  
  if (!days || isNaN(days) || days < 1) {
    errors.push('Please enter a valid number of days (minimum 1)');
  }
  
  if (!perDay || isNaN(perDay) || perDay < 0) {
    errors.push('Please enter a valid daily budget');
  }
  
  if (!transport || isNaN(transport) || transport < 0) {
    errors.push('Please enter valid transportation costs');
  }
  
  if (!hotelPerNight || isNaN(hotelPerNight) || hotelPerNight < 0) {
    errors.push('Please enter valid hotel cost per night');
  }
  
  return errors;
}

function showBudgetErrors(errors) {
  const errorContainer = document.getElementById('budgetError');
  if (!errorContainer) return;
  
  if (errors.length > 0) {
    errorContainer.innerHTML = `
      <div class="alert error">
        <strong>Please fix the following issues:</strong>
        <ul>${errors.map(e => `<li>${e}</li>`).join('')}</ul>
      </div>
    `;
    errorContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }
  
  errorContainer.innerHTML = '';
  return true;
}

function renderBudgetResult({ dest, days, perDay, transport, hotelPerNight }, manual) {
  const dailyTotal = days * perDay;
  const hotelTotal = days * hotelPerNight;
  const total = dailyTotal + transport + hotelTotal;

  if (!manual) {
    $('#budgetResult').innerHTML = `
      <div><strong>Destination:</strong> ${dest}</div>
      <div><strong>Trip Days:</strong> ${days}</div>
      <hr/>
      <div>Daily Spend (${money(perDay)} × ${days}): <span class="price">${money(dailyTotal)}</span></div>
      <div>Transport (total): <span class="price">${money(transport)}</span></div>
      <div>Hotel/Night (${money(hotelPerNight)} × ${days}): <span class="price">${money(hotelTotal)}</span></div>
      <hr/>
      <div><strong>Total Estimate:</strong> <span class="price">${money(total)}</span></div>
      <div class="subtle">Tip: For accuracy, fetch live hotel prices and adjust transport.</div>
    `;
    return;
  }

  // Manual edit UI
  $('#budgetResult').innerHTML = `
    <div><strong>Destination:</strong> ${dest}</div>
    <div><strong>Trip Days:</strong> ${days}</div>
    <hr/>
    <div class="row">
      <label>Daily Spend Total</label>
      <input id="mbDaily" type="number" min="0" value="${dailyTotal}" />
      <div class="subtle">Info: Based on ${money(perDay)} × ${days}. You can override.</div>
    </div>
    <div class="row">
      <label>Transport (total)</label>
      <input id="mbTransport" type="number" min="0" value="${transport}" />
    </div>
    <div class="row">
      <label>Hotel Total</label>
      <input id="mbHotel" type="number" min="0" value="${hotelTotal}" />
      <div class="subtle">Info: Based on ${money(hotelPerNight)} × ${days}. You can override.</div>
    </div>
    <hr/>
    <div class="row">
      <label><strong>Total Estimate</strong></label>
      <input id="mbTotal" type="number" min="0" value="${total}" readonly />
    </div>
  `;

  // Wire up manual inputs to keep total synced
  const dailyEl = document.getElementById('mbDaily');
  const transEl = document.getElementById('mbTransport');
  const hotelEl = document.getElementById('mbHotel');
  const totalEl = document.getElementById('mbTotal');
  const recalc = () => {
    const d = Number(dailyEl.value || 0);
    const t = Number(transEl.value || 0);
    const h = Number(hotelEl.value || 0);
    totalEl.value = String(d + t + h);
  };
  [dailyEl, transEl, hotelEl].forEach((el) => el.addEventListener('input', recalc));
}

function readBudgetInputs() {
  const dest = (document.getElementById('destInput')?.value || '').trim();
  const days = parseFloat(document.getElementById('daysInput')?.value || 0);
  const perDay = parseFloat(document.getElementById('dailyBudgetInput')?.value || 0);
  const transport = parseFloat(document.getElementById('transportInput')?.value || 0);
  const hotelPerNight = parseFloat(document.getElementById('hotelInput')?.value || 0);
  
  // Format numbers to 2 decimal places
  return {
    dest,
    days: Math.max(0, days),
    perDay: parseFloat(perDay.toFixed(2)),
    transport: parseFloat(transport.toFixed(2)),
    hotelPerNight: parseFloat(hotelPerNight.toFixed(2))
  };
}

// Submit handler (guarded for multi-page)
const budgetFormEl = document.getElementById('budgetForm');
if (budgetFormEl) {
  budgetFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Read and validate inputs
    const inputs = readBudgetInputs();
    const errors = validateBudgetInputs(inputs);
    
    if (!showBudgetErrors(errors)) {
      return; // Don't proceed if there are validation errors
    }
    
    // Show loading state
    const submitBtn = budgetFormEl.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Calculating...';
    
    // Simulate API call or heavy calculation
    setTimeout(() => {
      try {
        renderBudgetResult(inputs, true);
        
        // Scroll to results
        const resultElement = document.getElementById('budgetResult');
        if (resultElement) {
          resultElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (error) {
        console.error('Budget calculation failed:', error);
        showBudgetErrors(['Failed to calculate budget. Please try again.']);
      } finally {
        // Reset button state
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }, 500);
  });
}

// React to manual toggle changes and re-render if result exists
const manualToggle = document.getElementById('manualBudget');
if (manualToggle) {
  manualToggle.addEventListener('change', () => {
    const hasResult = $('#budgetResult').innerHTML.trim().length > 0;
    if (hasResult) {
      renderBudgetResult(readBudgetInputs(), manualToggle.checked);
    }
  });
}

const suggestBtn = document.getElementById('suggestBtn');
if (suggestBtn) {
  suggestBtn.addEventListener('click', async () => {
    const from = ($('#suggestFrom')?.value || $('#fromCity')?.value || 'Delhi').trim();
    const budget = Number($('#suggestBudget')?.value || 0);
    const days = Number($('#suggestDays')?.value || $('#daysInput')?.value || 0);
    const box = document.getElementById('suggestResult');
    if (!box) return;
    if (!budget || budget <= 0) { box.innerHTML = '<span class="subtle">Enter a valid total budget.</span>'; return; }
    if (!days || days <= 0) { box.innerHTML = '<span class="subtle">Enter trip days above or in Days field.</span>'; return; }
    box.innerHTML = 'Finding places...';
    try {
      const data = await apiJson('/api/suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ budget, days, from }) });
      const su = Array.isArray(data.suggestions) ? data.suggestions : [];
      const nm = Array.isArray(data.nearMiss) ? data.nearMiss : [];
      if (!su.length && !nm.length) { box.innerHTML = '<span class="subtle">No matches found. Try increasing budget or reducing days.</span>'; return; }
      const list = su.map((s) => (
        `<div class="row"><div><strong>${s.dest}</strong> • ${s.region} • Tier: ${s.tier}</div><div class="subtle">Per day ${money(s.perDay)} • Transport ${money(s.transport)} • Total ${money(s.total)}</div></div>`
      )).join('');
      const near = nm.slice(0, 3).map((s) => (
        `<div class="row muted"><div>${s.dest} • ${s.region}</div><div class="subtle">Needs extra ~${money(Math.max(0, s.gap))}</div></div>`
      )).join('');
      box.innerHTML = `
        <div><strong>From:</strong> ${data.origin || from} • <strong>Budget:</strong> ${money(data.budget || budget)} • <strong>Days:</strong> ${data.days || days}</div>
        <hr/>
        ${list || '<span class="subtle">No perfect fits.</span>'}
        ${near ? '<hr/>' + '<div class="subtle">Near matches:</div>' + near : ''}
      `;
    } catch (e) {
      box.innerHTML = '<span class="subtle">Network error. Try again.</span>';
    }
  });
}

// Month-based Best Places
const monthBtn = document.getElementById('monthBtn');
if (monthBtn) {
  monthBtn.addEventListener('click', async () => {
    const sel = document.getElementById('monthSelectNew');
    const val = (sel && sel.value !== '') ? `?month=${encodeURIComponent(sel.value)}` : '';
    const box = document.getElementById('monthResult');
    if (!box) return;
    box.innerHTML = 'Fetching...';
    try {
      const data = await apiJson(`/api/best-by-month${val}`);
      const m = Number(data.month);
      const results = Array.isArray(data.results) ? data.results : [];
      if (!results.length) { box.innerHTML = '<span class="subtle">No data found.</span>'; return; }
      const list = results.map(r => {
        const pd = r.perDay ? ` • Per-day: Budget ${money(r.perDay.budget)}, Mid ${money(r.perDay.mid)}, Luxury ${money(r.perDay.luxury)}` : '';
        return `<div class="row"><div><strong>${r.dest}</strong>${r.region ? ' • ' + r.region : ''}</div><div class="subtle">${pd}</div></div>`;
      }).join('');
      const monthName = new Date(2000, isNaN(m) ? new Date().getMonth() : m, 1).toLocaleString('en', { month: 'long' });
      box.innerHTML = `<div><strong>Month:</strong> ${monthName}</div><hr/>${list}`;
    } catch (e) {
      box.innerHTML = '<span class="subtle">Network error. Try again.</span>';
    }
  });
}

// Place-based Budget Estimator
const estBtn = document.getElementById('estBtn');
if (estBtn) {
  estBtn.addEventListener('click', async () => {
    const place = ($('#estPlace')?.value || '').trim();
    const days = Number($('#estDays')?.value || 0);
    const from = ($('#estFrom')?.value || 'Delhi').trim();
    const tier = ($('#estTier')?.value || 'mid');
    const box = document.getElementById('estResult');
    if (!box) return;
    if (!place) { box.innerHTML = '<span class="subtle">Enter a place.</span>'; return; }
    if (!days || days <= 0) { box.innerHTML = '<span class="subtle">Enter valid days.</span>'; return; }
    box.innerHTML = 'Estimating...';
    try {
      const data = await apiJson('/api/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ place, days, from, tier }) });
      box.innerHTML = `
        <div><strong>${data.dest}</strong> • ${data.region} • Tier: ${data.tier}</div>
        <div class="subtle">Per day ${money(data.perDay)} • Transport ${money(data.transport)} • Days ${data.days}</div>
        <hr/>
        <div><strong>Total:</strong> <span class="price">${money(data.total)}</span></div>
        <div class="subtle">Recommended split — Cash: ${money(data.recommendedCash)}, Digital: ${money(data.recommendedDigital)}</div>
      `;
    } catch (e) {
      box.innerHTML = '<span class="subtle">Network error or unknown place.</span>';
    }
  });
}

// ---------- Itinerary Generator ----------
const SAMPLES = {
  // Simple offline ideas per interest and destination
  Manali: {
    trek: ['Jogini Falls', 'Lama Dugh Trek', 'Bhrigu Lake (day trip)'],
    heritage: ['Old Manali Walk', 'Naggar Castle', 'Nicholas Roerich Art Gallery'],
    temple: ['Hidimba Devi Temple', 'Manu Temple'],
    food: ['Cafe 1947', 'Johnson’s Cafe', 'Chopsticks']
  },
  Goa: {
    beach: ['Baga Beach', 'Calangute', 'Candolim', 'Palolem (South Goa)'],
    heritage: ['Basilica of Bom Jesus', 'Fort Aguada', 'Chapora Fort'],
    food: ['Ritz Classic (fish thali)', 'Gunpowder', 'Mum’s Kitchen']
  },
  Jaipur: {
    heritage: ['Amber Fort', 'City Palace', 'Hawa Mahal', 'Jantar Mantar'],
    temple: ['Birla Mandir', 'Govind Dev Ji Temple'],
    food: ['LMB (Ghewar)', 'Rawat (Kachori)', 'Chokhi Dhani']
  }
};

function generateItineraryDays(dest, days, interests) {
  const ideas = SAMPLES[dest] || {};
  const pool = [];
  // Collect matching POIs from interests
  interests.forEach((tag) => {
    if (ideas[tag]) pool.push(...ideas[tag]);
  });
  // Fallback generic list if nothing matches
  if (pool.length === 0) {
    pool.push(
      'City Walking Tour',
      'Top Museum / Fort',
      'Local Market',
      'Sunrise/Sunset Point',
      'Popular Park / Lake'
    );
  }
  const plan = [];
  for (let i = 0; i < Math.min(days, 7); i++) {
    // Rotate through pool
    const spot = pool[i % pool.length];
    plan.push({ day: i + 1, activity: spot });
  }
  return plan;
}

const itineraryFormEl = document.getElementById('itineraryForm');
if (itineraryFormEl) {
  itineraryFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const dest = ($('#destInput')?.value || 'Your Destination').trim();
    const days = Number($('#itDays')?.value || 1);
    const dateStr = $('#startDate')?.value;
    const checked = Array.from(document.querySelectorAll('#itineraryForm input[type="checkbox"]:checked'))
      .map((i) => i.value);

    const plan = generateItineraryDays(dest, days, checked);

    // Add simple travel-time note (placeholder)
    const travelNote = 'Note: Include travel buffer (1–2 hrs intra-city).';

    const itRes = document.getElementById('itineraryResult');
    if (itRes) {
      itRes.innerHTML = `
        <div><strong>Destination:</strong> ${dest}</div>
        <div><strong>Start:</strong> ${dateStr || '—'} • <strong>Days:</strong> ${days}</div>
        <hr/>
        ${plan.map(p => `<div>Day ${p.day}: ${p.activity}</div>`).join('')}
        <hr/>
        <div class="subtle">${travelNote}</div>
      `;
    }
  });
}

// ---------- Transport Links ----------
function openGoogleMaps(from, to) {
  const url = `https://www.google.com/maps/dir/${encodeURIComponent(from)}/${encodeURIComponent(to)}`;
  window.open(url, '_blank');
}
// Basic ride-hailing helpers (no SDKs, just web/deeplink-like URLs)
function openUber(from, to) {
  const url = `https://m.uber.com/ul/?action=setPickup&pickup=${encodeURIComponent(from || 'my_location')}&dropoff[formatted_address]=${encodeURIComponent(to || '')}`;
  window.open(url, '_blank');
}
function isAndroid() { return /Android/i.test(navigator.userAgent); }
function isiOS() { return /iPhone|iPad|iPod/i.test(navigator.userAgent); }
function openOla() {
  const storeAndroid = 'https://play.google.com/store/apps/details?id=com.olacabs.customer';
  const storeIOS = 'https://apps.apple.com/in/app/ola-cabs/id539179365';
  const web = 'https://book.olacabs.com/';
  if (isAndroid()) {
    const intent = 'intent://launch#Intent;scheme=olacabs;package=com.olacabs.customer;end';
    window.location.href = intent;
    setTimeout(() => { window.location.href = storeAndroid; }, 1200);
    return;
  }
  if (isiOS()) {
    const scheme = 'olacabs://';
    const ts = Date.now();
    window.location.href = scheme;
    setTimeout(() => { if (Date.now() - ts < 1500) window.location.href = storeIOS; }, 1200);
    return;
  }
  window.open(web, '_blank');
}
function openRapido(from) {
  const storeAndroid = 'https://play.google.com/store/apps/details?id=com.rapido.passenger';
  const storeIOS = 'https://apps.apple.com/in/app/rapido-bike-taxi-auto/id1198464606';
  const web = 'https://rapido.bike/';
  if (isAndroid()) {
    const intent = 'intent://open#Intent;scheme=rapido;package=com.rapido.passenger;end';
    window.location.href = intent;
    setTimeout(() => { window.location.href = storeAndroid; }, 1200);
    return;
  }
  if (isiOS()) {
    const scheme = 'rapido://';
    const ts = Date.now();
    window.location.href = scheme;
    setTimeout(() => { if (Date.now() - ts < 1500) window.location.href = storeIOS; }, 1200);
    return;
  }
  if (from) {
    const q = `${from ? `rapido near ${from}` : 'rapido near me'}`;
    const maps = `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
    window.open(maps, '_blank');
    return;
  }
  window.open(web, '_blank');
}
const gmapsBtn = document.getElementById('openGoogleMaps');
if (gmapsBtn) {
  gmapsBtn.addEventListener('click', () => {
    openGoogleMaps($('#fromCity')?.value || 'Delhi', $('#toCity')?.value || 'Manali');
  });
}

// New: Ride-hailing quick links
const uberBtn = document.getElementById('openUber');
if (uberBtn) {
  uberBtn.addEventListener('click', () => {
    openUber($('#fromCity')?.value || 'Delhi', $('#toCity')?.value || 'Manali');
  });
}
const olaBtn = document.getElementById('openOla');
if (olaBtn) {
  olaBtn.addEventListener('click', () => {
    openOla();
  });
}
const rapidoBtn = document.getElementById('openRapido');
if (rapidoBtn) {
  rapidoBtn.addEventListener('click', () => {
    openRapido($('#fromCity')?.value || 'Delhi');
  });
}

// ---------- Hotels & Food ----------
const gHotelsBtn = document.getElementById('openGoogleHotels');
if (gHotelsBtn) {
  gHotelsBtn.addEventListener('click', () => {
    const dest = $('#destInput')?.value || 'Manali';
    const url = `https://www.google.com/travel/search?q=${encodeURIComponent(dest)}%20hotels`;
    window.open(url, '_blank');
  });
}
const foodBtn = document.getElementById('openFoodSearch');
if (foodBtn) {
  foodBtn.addEventListener('click', () => {
    const dest = $('#destInput')?.value || 'Manali';
    const url = `https://www.google.com/maps/search/${encodeURIComponent(dest + ' best local food')}`;
    window.open(url, '_blank');
    // Also show sample local dishes list if we have them
    const sample = SAMPLES[dest]?.food || [];
    const fl = document.getElementById('foodList');
    if (fl) {
      fl.innerHTML = sample.length
        ? `<strong>Try these:</strong> ${sample.join(', ')}`
        : '<span class="subtle">Tip: Search for local specialties like thali, street food, popular cafes.</span>';
    }
  });
}

// ---------- Safety & Emergency ----------
const hospBtn = document.getElementById('nearestHospital');
if (hospBtn) {
  hospBtn.addEventListener('click', () => {
    const dest = $('#destInput')?.value || '';
    const url = `https://www.google.com/maps/search/${encodeURIComponent('hospital near ' + dest)}`;
    window.open(url, '_blank');
  });
}
const policeBtn = document.getElementById('nearestPolice');
if (policeBtn) {
  policeBtn.addEventListener('click', () => {
    const dest = $('#destInput')?.value || '';
    const url = `https://www.google.com/maps/search/${encodeURIComponent('police station near ' + dest)}`;
    window.open(url, '_blank');
  });
}

// ---------- Local Filters (Month Notes) ----------
const MONTH_NOTES = {
  0: 'Jan: Cool/dry in North. Good for deserts/hills (snow).',
  1: 'Feb: Pleasant weather. Festivals: Maha Shivratri (varies).',
  2: 'Mar: Holi (varies). Start of heat in plains.',
  3: 'Apr: Hot in many regions. Hill stations preferred.',
  4: 'May: Peak heat. Plan early/late activities.',
  5: 'Jun: Monsoon begins (varies by region). Slippery treks.',
  6: 'Jul: Monsoon. Lush landscapes; check weather warnings.',
  7: 'Aug: Monsoon continues. Festivals: Raksha Bandhan, Onam (Kerala).',
  8: 'Sep: Retreating monsoon. Many places pleasant.',
  9: 'Oct: Post-monsoon pleasant. Festivals: Dussehra/Diwali (varies).',
  10: 'Nov: Good weather most regions. High season starts.',
  11: 'Dec: Peak tourist season. Book hotels early.'
};

function populateMonths() {
  const sel = $('#monthSelect');
  const now = new Date();
  for (let m = 0; m < 12; m++) {
    const opt = document.createElement('option');
    opt.value = String(m);
    opt.textContent = new Date(2000, m, 1).toLocaleString('en', { month: 'long' });
    if (m === now.getMonth()) opt.selected = true;
    sel.appendChild(opt);
  }
  updateLocalNotes();
  sel.addEventListener('change', updateLocalNotes);
}
function updateLocalNotes() {
  const m = Number($('#monthSelect').value || new Date().getMonth());
  $('#localNotes').innerHTML = MONTH_NOTES[m] || '—';
}

// ---------- Export to PDF ----------
const exportBtn = document.getElementById('exportPdf');
if (exportBtn) {
  exportBtn.addEventListener('click', async () => {
    // Show loading state
    exportBtn.disabled = true;
    exportBtn.textContent = 'Generating PDF...';
    
    try {
      // Generate a filename based on the trip details
      const dest = document.getElementById('destInput')?.value || 'trip';
      const date = new Date().toISOString().split('T')[0];
      const filename = `trip-planner-${dest.toLowerCase().replace(/\s+/g, '-')}-${date}.pdf`;
      
      // Create a new window with print styles
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>${document.title}</title>
            <style>
              @media print {
                body { font-family: Arial, sans-serif; padding: 20px; }
                .no-print { display: none !important; }
                h1, h2 { color: #333; }
                .trip-details { margin: 20px 0; }
                .section { margin-bottom: 30px; }
              }
            </style>
          </head>
          <body>
            <div class="trip-details">
              <h1>Trip to ${dest}</h1>
              ${document.querySelector('.trip-details')?.innerHTML || ''}
            </div>
            <div class="section">
              <h2>Itinerary</h2>
              ${document.querySelector('#itineraryResult')?.innerHTML || '<p>No itinerary available.</p>'}
            </div>
            <div class="section">
              <h2>Budget</h2>
              ${document.querySelector('#budgetResult')?.innerHTML || '<p>No budget information available.</p>'}
            </div>
            <script>
              // Auto-print and close after a short delay
              setTimeout(() => {
                window.print();
                setTimeout(() => window.close(), 1000);
              }, 500);
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
      
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      // Reset button state
      exportBtn.disabled = false;
      exportBtn.textContent = 'Save as PDF';
    }
    // Using the browser's Print dialog (user can Save as PDF)
    window.print();
  });
}

// ---------- Quick Planner Form (One-click Plan) ----------
const plannerForm = document.getElementById('plannerForm');
if (plannerForm) {
  plannerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    // Read values from quick form
    const from = $('#qFrom').value || 'Delhi'; 
    const to = $('#qTo').value || 'Manali';
    const start = $('#qStart').value || new Date().toISOString().slice(0, 10);
    const days = Number($('#qDays').value || 5);
    const tier = Number($('#qTier').value || 3000);
    const transport = Number($('#qTransport').value || 0);
    const hotel = Number($('#qHotel').value || 0);
    const interestChecked = Array.from(plannerForm.querySelectorAll('input[name="qInterests"]:checked')).map(i => i.value);

    // Populate existing sections' inputs
    $('#fromCity').value = from;
    $('#toCity').value = to;
    $('#destInput').value = to;
    $('#daysInput').value = days;
    $('#tierSelect').value = String(tier);
    $('#transportInput').value = transport;
    $('#hotelInput').value = hotel;

    $('#startDate').value = start;
    $('#itDays').value = days;

    // Sync interests to itinerary form checkboxes
    const itChecks = Array.from(document.querySelectorAll('#itineraryForm input[type="checkbox"]'));
    itChecks.forEach(cb => { cb.checked = interestChecked.includes(cb.value); });

    // Trigger calculations
    const bf = document.getElementById('budgetForm');
    if (bf && bf.requestSubmit) bf.requestSubmit();
    const inf = document.getElementById('itineraryForm');
    if (inf && inf.requestSubmit) inf.requestSubmit();

    // Scroll to results for a nice flow
    const budgetSec = document.getElementById('budget');
    if (budgetSec) budgetSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
