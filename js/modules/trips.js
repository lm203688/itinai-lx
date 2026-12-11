/* ItinAI business module: local AI trip planner & budget.
   Flow: destination + days + budget + preferences → Gemini BYOK generates a day-by-day itinerary
   with cost estimates → manual edit / reorder → save to IndexedDB → CSV export.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   ctx.db / ctx.gemini / ctx.settings / ctx.limit are attached by earlier factory modules.
   Manual-entry and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'trips',
  title: 'Trips',
  order: 70,
  async init(ctx) {
    const api = makeTrips(ctx.config, ctx);
    ctx.trips = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeTrips(config, ctx) {
  const cfg = config || {};
  const manualLimit = makeLimit({ prefix: cfg.limitPrefix || 'itinai_manual_', max: cfg.manualMax || 5 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'itinai_ai_', max: 20 });
  let editingId = null;
  let viewingId = null;

  const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];
  const TRIP_PROMPT = 'You are a travel planner. Given a destination, number of days, budget, and preferences, generate a day-by-day itinerary with cost estimates. Respond with JSON only: {"dayPlans":[{"day":number,"items":[{"time":"...","activity":"...","cost":number,"notes":"..."}]}],"estBudget":number}. Keep it realistic and practical; use 0 cost for free activities. JSON only.';
  const MOCK_TRIP = { dayPlans: [
    { day: 1, items: [ { time: '09:30', activity: 'Old Town walking tour', cost: 0, notes: 'Free self-guided' }, { time: '12:30', activity: 'Lunch — local market', cost: 15, notes: 'Try the street food' }, { time: '15:00', activity: 'Museum visit', cost: 12, notes: 'Book online' } ] },
    { day: 2, items: [ { time: '10:00', activity: 'Day trip to the coast', cost: 40, notes: 'Train + lunch' }, { time: '18:00', activity: 'Sunset viewpoint', cost: 0, notes: 'Bring water' } ] }
  ], estBudget: 150 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }
  function n(v) { const x = Number(v); return isFinite(x) ? x : 0; }
  function sym(cur) { return cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : (cur || 'USD') + ' '; }
  function money(v, cur) { return sym(cur) + (Number(v) || 0).toFixed(2); }
  function totalCost(trip) { return (trip.dayPlans || []).reduce((a, d) => a + (d.items || []).reduce((b, it) => b + n(it.cost), 0), 0); }

  async function list() {
    const rows = await ctx.db.getAll('trips');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function add(rec) {
    if (!ctx.pro.isPro() && !manualLimit.canUse()) {
      return { ok: false, error: 'Manual-entry limit reached for this month (up to ' + manualLimit.max + '). Pro removes the limit.' };
    }
    rec = Object.assign({ source: 'manual', createdAt: nowIso(), updatedAt: nowIso() }, rec);
    const id = await ctx.db.add('trips', rec);
    manualLimit.recordUsage();
    return { ok: true, id };
  }

  async function update(id, changes) { changes.updatedAt = nowIso(); return ctx.db.update('trips', id, changes); }
  async function remove(id) { return ctx.db.remove('trips', id); }

  async function generate(input, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI generation limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    if (opts.mock) { aiLimit.recordUsage(); return { ok: true, data: MOCK_TRIP }; }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const inputText = TRIP_PROMPT + '\n\nDestination: ' + input.destination + '\nDays: ' + input.days + '\nBudget: ' + input.budget + ' ' + input.currency + '\nPreferences: ' + input.preferences;
    const r = await ctx.gemini.extract(inputText, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const dp = (r.data && r.data.dayPlans) || [];
    if (!Array.isArray(dp) || !dp.length) return { ok: false, error: 'Generation did not return a valid itinerary. Try again.' };
    aiLimit.recordUsage();
    return { ok: true, data: r.data };
  }

  async function testKey() {
    return (ctx.settings && ctx.settings.getKey())
      ? ctx.gemini.testConnection(ctx.settings.getKey())
      : { ok: false, message: 'No key. Add your Gemini key in Settings.' };
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Trip planner</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($14)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Plan a trip</h3>' +
        '<div class="grid2">' +
          '<label><span>Destination</span><input data-x="destination" placeholder="Lisbon, Portugal" /></label>' +
          '<label><span>Days</span><input data-x="days" type="number" min="1" max="30" value="3" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Budget</span><input data-x="budget" type="number" min="0" value="500" /></label>' +
          '<label><span>Currency</span><select data-x="currency">' + CURRENCIES.map((c) => '<option value="' + c + '">' + c + '</option>').join('') + '</select></label>' +
        '</div>' +
        '<label><span>Preferences</span><textarea data-x="preferences" rows="2" placeholder="food, culture, beaches, museums, avoid crowds..."></textarea></label>' +
        '<div class="row"><button class="primary" data-x="gen">Generate itinerary</button>' +
        '<button class="ghost" data-x="test">Test key</button>' +
        '<label class="inline"><input data-x="mock" type="checkbox" /> Mock (offline test)</label></div>' +
        '<p class="muted small" data-x="status">Bring your own key (Settings). Requests go directly to Gemini; we are not in the middle.</p>' +
      '</div>' +
      '<div class="panel narrow" data-x="tripBox" hidden>' +
        '<div class="row between"><h3 data-x="tripTitle">Itinerary</h3>' +
        '<div><button class="primary" data-x="save">Save trip</button>' +
        '<button class="ghost" data-x="clear">Clear</button></div></div>' +
        '<p class="muted small" data-x="tripMeta"></p>' +
        '<div data-x="days"></div>' +
      '</div>' +
      '<div class="panel narrow"><h3>Saved trips</h3><div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    let draft = { dayPlans: [] };
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — manual: ' + manualLimit.remaining() + '/' + manualLimit.max +
        ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const renderDraft = () => {
      const box = q('days');
      const cur = q('currency').value;
      const total = totalCost(draft);
      q('tripMeta').textContent = draft.destination + ' · ' + (draft.dayPlans.length) + ' day(s) · Est. cost ' + money(total, cur) + (draft.budget ? ' of ' + money(draft.budget, cur) + ' budget' : '');
      box.innerHTML = (draft.dayPlans || []).map((d) =>
        '<div class="panel"><h4>Day ' + d.day + '</h4>' +
        '<div class="table-wrap"><table class="mini"><thead><tr><th>Time</th><th>Activity</th><th>Cost</th><th>Notes</th><th></th></tr></thead><tbody>' +
        (d.items || []).map((it, i) => '<tr><td>' + esc(it.time || '') + '</td><td>' + esc(it.activity || '') + '</td><td>' + money(n(it.cost), cur) + '</td><td>' + esc(it.notes || '') + '</td>' +
          '<td><button class="btn-inline" data-ed="' + d.day + ':' + i + '">Edit</button><button class="btn-inline danger" data-rm="' + d.day + ':' + i + '">x</button></td></tr>').join('') +
        '</tbody></table></div>' +
        '<button class="ghost" data-add="' + d.day + '">Add item</button></div>'
      ).join('');
      box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
        const day = Number(b.dataset.add);
        const dayPlan = draft.dayPlans.find((d) => d.day === day);
        if (dayPlan) { dayPlan.items = dayPlan.items || []; dayPlan.items.push({ time: '12:00', activity: '', cost: 0, notes: '' }); renderDraft(); }
      }));
      box.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
        const [day, i] = b.dataset.rm.split(':').map(Number);
        const dayPlan = draft.dayPlans.find((d) => d.day === day);
        if (dayPlan) { dayPlan.items.splice(i, 1); renderDraft(); }
      }));
      box.querySelectorAll('[data-ed]').forEach((b) => b.addEventListener('click', () => {
        const [day, i] = b.dataset.ed.split(':').map(Number);
        const dayPlan = draft.dayPlans.find((d) => d.day === day);
        if (!dayPlan) return;
        const it = dayPlan.items[i];
        const t = prompt('Time (HH:MM)', it.time || ''); if (t === null) return;
        const a = prompt('Activity', it.activity || ''); if (a === null) return;
        const c = prompt('Cost', String(it.cost != null ? it.cost : 0)); if (c === null) return;
        const no = prompt('Notes', it.notes || ''); if (no === null) return;
        it.time = t; it.activity = a; it.cost = n(c); it.notes = no;
        renderDraft();
      }));
    };
    const renderList = async () => {
      const rows = await list();
      const box = q('list');
      if (!rows.length) { box.innerHTML = '<p class="empty">No saved trips yet. Plan one above.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>Destination</th><th>Days</th><th>Budget</th><th></th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.destination) + '</td><td>' + n(r.days) + '</td><td>' + money(r.budget || 0, r.currency || 'USD') + '</td>' +
          '<td><button class="btn-inline" data-view="' + r.id + '">View</button>' +
          '<button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>';
      box.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', async () => {
        const r = await ctx.db.get('trips', Number(b.dataset.view));
        if (!r) return;
        viewingId = Number(b.dataset.view);
        q('destination').value = r.destination || '';
        q('days').value = r.days || 3;
        q('budget').value = r.budget != null ? r.budget : '';
        q('currency').value = r.currency || 'USD';
        q('preferences').value = r.preferences || '';
        draft = Object.assign({}, r, { dayPlans: (r.dayPlans || []).slice() });
        q('tripBox').hidden = false; q('tripTitle').textContent = 'Editing: ' + (r.destination || '');
        renderDraft();
        el.scrollIntoView({ behavior: 'smooth' });
      }));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this trip?')) return;
        await remove(Number(b.dataset.del)); renderList();
      }));
    };

    q('gen').addEventListener('click', async () => {
      const destination = q('destination').value.trim();
      const days = Math.max(1, Math.min(30, n(q('days').value) || 3));
      const budget = n(q('budget').value);
      const currency = q('currency').value;
      const preferences = q('preferences').value.trim();
      if (!destination) { q('status').textContent = 'Enter a destination.'; return; }
      const mock = q('mock').checked;
      q('status').textContent = mock ? 'Generating (mock)...' : 'Generating…';
      const r = await generate({ destination, days, budget, currency, preferences }, { mock });
      if (!r.ok) { q('status').textContent = r.error; return; }
      const dp = (r.data.dayPlans || []).map((d) => Object.assign({}, d, { items: (d.items || []).slice() }));
      draft = { destination, days, budget, currency, preferences, dayPlans: dp, source: 'ai' };
      q('tripBox').hidden = false; q('tripTitle').textContent = 'Itinerary — ' + destination;
      q('status').textContent = 'Generated ' + dp.length + ' day(s). Edit if needed, then Save.';
      renderDraft();
      renderLimits();
    });
    q('test').addEventListener('click', async () => {
      q('status').textContent = 'Testing…';
      const r = await testKey();
      q('status').textContent = r.message;
    });
    q('save').addEventListener('click', async () => {
      if (!draft.destination) { q('status').textContent = 'Generate an itinerary first.'; return; }
      if (!draft.dayPlans.length) { q('status').textContent = 'The itinerary is empty.'; return; }
      if (viewingId != null) { await update(viewingId, draft); q('status').textContent = 'Updated.'; }
      else {
        const res = await add(draft);
        if (!res.ok) { q('status').textContent = res.error; return; }
        q('status').textContent = 'Saved.';
      }
      viewingId = null; renderLimits(); renderList();
    });
    q('clear').addEventListener('click', () => {
      draft = { dayPlans: [] }; viewingId = null; q('tripBox').hidden = true; q('status').textContent = '';
    });
    renderLimits();
    renderList();
  }

  return { list, add, update, remove, generate, testKey, render, totalCost };
}
