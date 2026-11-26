// HearthLedger router and control wiring. Hash routes:
//   #/                 dashboard
//   #/transactions     add / edit / delete / search transactions
//   #/budgets          per-category limits with progress and warnings
//   #/goals            savings jars
//   #/bills            bills & subscriptions tracker
//   #/reports          trends, category shifts, insights
//   #/settings         currency, members, data backup
// window.__shotReady flips true once a page is on screen (screenshot hook).

import { monthLabel, todayIso, uid } from './format.js';
import { currentMonthKey, loadState, monthsWithData, resetState, saveState } from './store.js';
import { billsView, budgetsView, dashboardView, goalsView, reportsView, settingsView, transactionsView } from './views.js';

let state = loadState();
let selectedMonth = currentMonthKey();
let txFilters = { q: '', category: '', member: '' };
let editingTx = null;

const app = document.getElementById('app');
const monthSelect = document.getElementById('global-month');
const toastEl = document.getElementById('toast');

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function persist() {
  saveState(state);
}

function syncMonthPicker() {
  const months = monthsWithData(state);
  if (!months.includes(selectedMonth)) selectedMonth = months[0] ?? currentMonthKey();
  monthSelect.innerHTML = months.map((k) => `<option value="${k}" ${k === selectedMonth ? 'selected' : ''}>${monthLabel(k)}</option>`).join('');
}

function syncChrome(route) {
  document.getElementById('household-name').textContent = state.settings.household;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route));
}

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const name = path.replace(/^\//, '') || 'dashboard';
  return { name: ['transactions', 'budgets', 'goals', 'bills', 'reports', 'settings'].includes(name) ? name : 'dashboard', params };
}

function render() {
  window.__shotReady = false;
  syncMonthPicker();
  const { name, params } = parseRoute();
  syncChrome(name);
  const titles = { dashboard: 'Dashboard', transactions: 'Transactions', budgets: 'Budgets', goals: 'Goals', bills: 'Bills', reports: 'Reports', settings: 'Settings' };
  document.title = `${titles[name]} | HearthLedger`;
  if (name === 'dashboard') app.innerHTML = dashboardView(state, selectedMonth);
  else if (name === 'transactions') app.innerHTML = transactionsView(state, selectedMonth, txFilters, editingTx);
  else if (name === 'budgets') app.innerHTML = budgetsView(state, selectedMonth);
  else if (name === 'goals') app.innerHTML = goalsView(state);
  else if (name === 'bills') app.innerHTML = billsView(state, selectedMonth);
  else if (name === 'reports') app.innerHTML = reportsView(state, selectedMonth);
  else app.innerHTML = settingsView(state);
  if (params.get('add') === '1') {
    document.querySelector('#tx-form input[name="desc"]')?.focus();
    document.getElementById('tx-form-card')?.scrollIntoView({ behavior: 'smooth' });
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

monthSelect.addEventListener('change', () => {
  selectedMonth = monthSelect.value;
  editingTx = null;
  render();
});

window.addEventListener('hashchange', () => {
  editingTx = null;
  render();
});

app.addEventListener('submit', (event) => {
  const form = event.target;
  const data = new FormData(form);
  if (form.id === 'tx-form') {
    event.preventDefault();
    const amount = Math.abs(Number(data.get('amount'))) || 0;
    const signed = data.get('type') === 'income' || data.get('category') === 'Income' ? amount : -amount;
    const row = {
      id: data.get('id') || uid(),
      date: String(data.get('date') || todayIso()),
      desc: String(data.get('desc') || '').trim(),
      category: String(data.get('category')),
      amount: Math.round(signed * 100) / 100,
      member: String(data.get('member')),
      account: String(data.get('account')),
    };
    if (!row.desc || !row.amount) { toast('Give the transaction a description and an amount.'); return; }
    const at = state.transactions.findIndex((t) => t.id === row.id);
    if (at >= 0) state.transactions[at] = row; else state.transactions.unshift(row);
    state.transactions.sort((a, b) => (a.date < b.date ? 1 : -1));
    editingTx = null;
    persist();
    toast(at >= 0 ? 'Transaction updated.' : 'Transaction added.');
    render();
  } else if (form.dataset.budgetForm) {
    event.preventDefault();
    state.budgets[form.dataset.budgetForm] = Math.max(0, Number(data.get('limit')) || 0);
    persist();
    toast(`Budget for ${form.dataset.budgetForm} updated.`);
    render();
  } else if (form.id === 'add-budget-form') {
    event.preventDefault();
    state.budgets[String(data.get('category'))] = Math.max(1, Number(data.get('limit')) || 0);
    persist();
    toast('Budget added.');
    render();
  } else if (form.dataset.goalAdd) {
    event.preventDefault();
    const goal = state.goals.find((g) => g.id === form.dataset.goalAdd);
    if (goal) goal.saved = Math.round((goal.saved + (Number(data.get('amount')) || 0)) * 100) / 100;
    persist();
    toast('Added to the jar.');
    render();
  } else if (form.id === 'add-goal-form') {
    event.preventDefault();
    state.goals.push({
      id: uid(),
      name: String(data.get('name') || '').trim(),
      target: Math.max(1, Number(data.get('target')) || 0),
      saved: Math.max(0, Number(data.get('saved')) || 0),
      deadline: String(data.get('deadline') || todayIso()),
      color: String(data.get('color') || '#0f766e'),
      note: String(data.get('note') || '').trim(),
    });
    persist();
    toast('Goal created.');
    render();
  } else if (form.id === 'add-bill-form') {
    event.preventDefault();
    state.bills.push({
      id: uid(),
      name: String(data.get('name') || '').trim(),
      amount: Math.max(0, Number(data.get('amount')) || 0),
      dueDay: Math.min(31, Math.max(1, Number(data.get('dueDay')) || 1)),
      category: String(data.get('category')),
      autopay: data.get('autopay') === 'on',
      paid: false,
    });
    persist();
    toast('Bill added.');
    render();
  } else if (form.id === 'settings-form') {
    event.preventDefault();
    state.settings.household = String(data.get('household') || '').trim() || state.settings.household;
    state.settings.currency = String(data.get('currency'));
    persist();
    toast('Settings saved.');
    render();
  } else if (form.id === 'add-member-form') {
    event.preventDefault();
    const name = String(data.get('name') || '').trim();
    if (name && !state.settings.members.some((m) => m.name === name)) {
      state.settings.members.push({ name, role: String(data.get('role') || '').trim(), color: String(data.get('color') || '#0e7490') });
    }
    persist();
    toast('Member added.');
    render();
  }
});

app.addEventListener('click', (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  if (el.dataset.editTx) {
    const tx = state.transactions.find((t) => t.id === el.dataset.editTx);
    if (tx) {
      editingTx = { ...tx, amount: Math.abs(tx.amount), type: tx.amount >= 0 ? 'income' : 'expense' };
      render();
      document.getElementById('tx-form-card')?.scrollIntoView({ behavior: 'smooth' });
    }
  } else if (el.dataset.delTx) {
    state.transactions = state.transactions.filter((t) => t.id !== el.dataset.delTx);
    persist();
    toast('Transaction deleted.');
    render();
  } else if ('cancelEdit' in el.dataset) {
    editingTx = null;
    render();
  } else if (el.dataset.delBudget) {
    delete state.budgets[el.dataset.delBudget];
    persist();
    toast('Budget removed.');
    render();
  } else if (el.dataset.delGoal) {
    state.goals = state.goals.filter((g) => g.id !== el.dataset.delGoal);
    persist();
    toast('Goal removed.');
    render();
  } else if (el.dataset.toggleBill) {
    const bill = state.bills.find((b) => b.id === el.dataset.toggleBill);
    if (bill) bill.paid = !bill.paid;
    persist();
    toast(bill?.paid ? 'Bill marked paid.' : 'Bill marked unpaid.');
    render();
  } else if (el.dataset.delBill) {
    state.bills = state.bills.filter((b) => b.id !== el.dataset.delBill);
    persist();
    toast('Bill deleted.');
    render();
  } else if (el.dataset.delMember) {
    state.settings.members = state.settings.members.filter((m) => m.name !== el.dataset.delMember);
    persist();
    toast('Member removed.');
    render();
  } else if ('export' in el.dataset) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hearthledger-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup downloaded.');
  } else if ('reset' in el.dataset) {
    state = resetState();
    selectedMonth = currentMonthKey();
    editingTx = null;
    toast('Sample data restored.');
    render();
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id === 'tx-search') { txFilters.q = event.target.value; renderKeepingFocus('tx-search'); }
});

app.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && event.target.id === 'tx-search') {
    txFilters = { q: '', category: '', member: '' };
    renderKeepingFocus('tx-search');
  }
  if (event.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) {
    const search = document.getElementById('tx-search');
    if (search) { event.preventDefault(); search.focus(); }
  }
});

app.addEventListener('change', (event) => {
  if (event.target.id === 'tx-category') { txFilters.category = event.target.value; render(); }
  if (event.target.id === 'tx-member') { txFilters.member = event.target.value; render(); }
  if (event.target.id === 'import-file') {
    const file = event.target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        if (parsed && Array.isArray(parsed.transactions) && parsed.settings) {
          state = parsed;
          persist();
          selectedMonth = currentMonthKey();
          toast('Backup imported.');
          render();
        } else toast('That file is not a HearthLedger backup.');
      } catch { toast('Could not read that backup file.'); }
    });
  }
});

function renderKeepingFocus(id) {
  const el = document.getElementById(id);
  const start = el?.selectionStart ?? 0;
  render();
  const next = document.getElementById(id);
  if (next) { next.focus(); next.setSelectionRange(start, start); }
}

render();
