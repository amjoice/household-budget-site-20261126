// Household data: seed sample data, local-storage persistence, and the
// calculations every view shares (monthly totals, category spend, budgets).

import { monthKey, shiftMonth, todayIso, uid } from './format.js';

const STORAGE_KEY = 'hearthledger-v1';

export const CATEGORIES = [
  { name: 'Housing', color: '#14532d', kind: 'need' },
  { name: 'Groceries', color: '#65a30d', kind: 'need' },
  { name: 'Transport', color: '#0e7490', kind: 'need' },
  { name: 'Utilities', color: '#0369a1', kind: 'need' },
  { name: 'Health', color: '#be185d', kind: 'need' },
  { name: 'Kids & school', color: '#7c3aed', kind: 'need' },
  { name: 'Dining out', color: '#d97706', kind: 'want' },
  { name: 'Entertainment', color: '#db2777', kind: 'want' },
  { name: 'Shopping', color: '#9333ea', kind: 'want' },
  { name: 'Subscriptions', color: '#475569', kind: 'want' },
  { name: 'Savings', color: '#0f766e', kind: 'save' },
  { name: 'Income', color: '#16a34a', kind: 'income' },
];

export function categoryColor(name) {
  return CATEGORIES.find((c) => c.name === name)?.color ?? '#78716c';
}

export function categoryKind(name) {
  return CATEGORIES.find((c) => c.name === name)?.kind ?? 'want';
}

function iso(year, monthIndex, day) {
  const d = new Date(year, monthIndex, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seedState() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const tx = [];
  const add = (date, desc, category, amount, member, account = 'Joint account') =>
    tx.push({ id: uid() + tx.length, date, desc, category, amount, member, account });

  // Six months of history so the trend and report pages have real shape.
  const history = [
    { off: -5, salary: 5200, rent: 1650, groc: 612, util: 214, trans: 236, dine: 188, sub: 74, health: 96, kids: 142, shop: 164, save: 500 },
    { off: -4, salary: 5200, rent: 1650, groc: 588, util: 198, trans: 251, dine: 214, sub: 74, health: 64, kids: 168, shop: 121, save: 500 },
    { off: -3, salary: 5450, rent: 1650, groc: 641, util: 226, trans: 218, dine: 176, sub: 82, health: 132, kids: 154, shop: 238, save: 650 },
    { off: -2, salary: 5450, rent: 1650, groc: 604, util: 209, trans: 264, dine: 231, sub: 82, health: 88, kids: 181, shop: 149, save: 650 },
    { off: -1, salary: 5450, rent: 1650, groc: 657, util: 238, trans: 229, dine: 204, sub: 82, health: 74, kids: 196, shop: 187, save: 700 },
  ];
  for (const h of history) {
    const mm = m + h.off;
    add(iso(y, mm, 1), 'Salary — Maya (Northwind Studio)', 'Income', h.salary * 0.62, 'Maya');
    add(iso(y, mm, 1), 'Salary — Daniel (City Library)', 'Income', h.salary * 0.38, 'Daniel');
    add(iso(y, mm, 2), 'Rent — 14 Willow Lane', 'Housing', -h.rent, 'Maya');
    add(iso(y, mm, 5), 'Weekly shop — FreshMart', 'Groceries', -h.groc * 0.55, 'Daniel');
    add(iso(y, mm, 19), 'Weekly shop — FreshMart', 'Groceries', -h.groc * 0.45, 'Maya');
    add(iso(y, mm, 8), 'Electricity & gas', 'Utilities', -h.util, 'Maya');
    add(iso(y, mm, 11), 'Fuel & bus passes', 'Transport', -h.trans, 'Daniel');
    add(iso(y, mm, 14), 'Family dinner out', 'Dining out', -h.dine, 'Maya');
    add(iso(y, mm, 15), 'Streaming, music & apps', 'Subscriptions', -h.sub, 'Daniel');
    add(iso(y, mm, 17), 'Pharmacy & dentist', 'Health', -h.health, 'Maya');
    add(iso(y, mm, 20), 'School supplies & clubs', 'Kids & school', -h.kids, 'Daniel');
    add(iso(y, mm, 22), 'Clothes & household bits', 'Shopping', -h.shop, 'Maya');
    add(iso(y, mm, 25), 'Transfer to savings', 'Savings', -h.save, 'Maya', 'Savings account');
  }

  // This month, itemised day by day up to today.
  const day = (d) => Math.min(d, today);
  add(iso(y, m, 1), 'Salary — Maya (Northwind Studio)', 'Income', 3379, 'Maya');
  add(iso(y, m, 1), 'Salary — Daniel (City Library)', 'Income', 2071, 'Daniel');
  add(iso(y, m, 2), 'Rent — 14 Willow Lane', 'Housing', -1650, 'Maya');
  add(iso(y, m, day(3)), 'Weekly shop — FreshMart', 'Groceries', -148.35, 'Daniel');
  add(iso(y, m, day(4)), 'Coffee & pastries — Corner Bakery', 'Dining out', -18.4, 'Maya');
  add(iso(y, m, day(5)), 'Broadband — FibreFast', 'Utilities', -54.99, 'Maya');
  add(iso(y, m, day(6)), 'Bus passes (×2)', 'Transport', -96, 'Daniel');
  add(iso(y, m, day(7)), 'Electricity & gas', 'Utilities', -168.22, 'Maya');
  add(iso(y, m, day(8)), 'Weekly shop — FreshMart', 'Groceries', -132.8, 'Maya');
  add(iso(y, m, day(9)), 'Cinema tickets — family of four', 'Entertainment', -46, 'Daniel');
  add(iso(y, m, day(10)), 'Streaming bundle', 'Subscriptions', -27.98, 'Daniel');
  add(iso(y, m, day(11)), 'Fuel — car', 'Transport', -58.5, 'Maya');
  add(iso(y, m, day(12)), 'Pharmacy — prescriptions', 'Health', -34.6, 'Maya');
  add(iso(y, m, day(13)), 'School trip deposit — Leo', 'Kids & school', -75, 'Daniel');
  add(iso(y, m, day(14)), 'Pizza night', 'Dining out', -52.3, 'Maya');
  add(iso(y, m, day(15)), 'Music & cloud storage', 'Subscriptions', -21.98, 'Maya');
  add(iso(y, m, day(16)), 'Weekly shop — FreshMart', 'Groceries', -141.15, 'Daniel');
  add(iso(y, m, day(17)), 'Winter boots — Sofia', 'Shopping', -64.99, 'Maya');
  add(iso(y, m, day(18)), 'Water bill', 'Utilities', -41.3, 'Daniel');
  add(iso(y, m, day(19)), 'Freelance design — Maya', 'Income', 420, 'Maya');
  add(iso(y, m, day(20)), 'Transfer to emergency fund', 'Savings', -700, 'Maya', 'Savings account');
  add(iso(y, m, day(21)), 'Swimming lessons — Leo & Sofia', 'Kids & school', -88, 'Daniel');
  add(iso(y, m, day(22)), 'Weekly shop — Market Co-op', 'Groceries', -119.45, 'Maya');
  add(iso(y, m, day(23)), 'Car insurance (monthly)', 'Transport', -112.4, 'Maya');
  add(iso(y, m, day(24)), 'Birthday gift — Grandma Rose', 'Shopping', -38, 'Daniel');
  add(iso(y, m, day(25)), 'Dentist check-ups', 'Health', -92, 'Maya');
  add(iso(y, m, day(25)), 'Board-game night supplies', 'Entertainment', -24.5, 'Daniel');
  if (today >= 26) add(iso(y, m, 26), 'Top-up shop — FreshMart', 'Groceries', -47.2, 'Daniel');
  if (today >= 26) add(iso(y, m, 26), 'Plumber — kitchen tap repair', 'Housing', -85, 'Maya');

  return {
    settings: {
      household: 'The Hartley Household',
      currency: 'USD',
      members: [
        { name: 'Maya', role: 'Parent', color: '#14532d' },
        { name: 'Daniel', role: 'Parent', color: '#0e7490' },
        { name: 'Leo', role: 'Child · 10', color: '#d97706' },
        { name: 'Sofia', role: 'Child · 7', color: '#db2777' },
      ],
    },
    transactions: tx.sort((a, b) => (a.date < b.date ? 1 : -1)),
    budgets: {
      Housing: 1700, Groceries: 650, Transport: 300, Utilities: 320, Health: 180,
      'Kids & school': 250, 'Dining out': 220, Entertainment: 120, Shopping: 200,
      Subscriptions: 90, Savings: 700,
    },
    goals: [
      { id: uid() + 'g1', name: 'Emergency fund', target: 12000, saved: 8450, deadline: iso(y + 1, 5, 30), color: '#0f766e', note: 'Six months of essentials, kept untouched.' },
      { id: uid() + 'g2', name: 'Summer holiday — Cornwall', target: 2400, saved: 1560, deadline: iso(y + 1, 6, 15), color: '#d97706', note: 'Cottage, train fares and ice-cream money.' },
      { id: uid() + 'g3', name: 'New boiler', target: 3200, saved: 980, deadline: iso(y + 1, 2, 1), color: '#0369a1', note: 'The old one rattles every morning.' },
      { id: uid() + 'g4', name: 'Leo & Sofia — bikes', target: 600, saved: 415, deadline: iso(y, m + 1, 20), color: '#db2777', note: 'Bigger bikes before the spring term.' },
    ],
    bills: [
      { id: uid() + 'b1', name: 'Rent — 14 Willow Lane', amount: 1650, dueDay: 2, category: 'Housing', autopay: true, paid: true },
      { id: uid() + 'b2', name: 'Broadband — FibreFast', amount: 54.99, dueDay: 5, category: 'Utilities', autopay: true, paid: true },
      { id: uid() + 'b3', name: 'Electricity & gas', amount: 168.22, dueDay: 7, category: 'Utilities', autopay: true, paid: true },
      { id: uid() + 'b4', name: 'Water', amount: 41.3, dueDay: 18, category: 'Utilities', autopay: false, paid: true },
      { id: uid() + 'b5', name: 'Car insurance', amount: 112.4, dueDay: 23, category: 'Transport', autopay: true, paid: true },
      { id: uid() + 'b6', name: 'Council tax', amount: 146, dueDay: 28, category: 'Housing', autopay: true, paid: false },
      { id: uid() + 'b7', name: 'Mobile phones (×2)', amount: 58, dueDay: 29, category: 'Utilities', autopay: true, paid: false },
      { id: uid() + 'b8', name: 'Home insurance', amount: 39.5, dueDay: 30, category: 'Housing', autopay: false, paid: false },
    ],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions) && parsed.settings) return parsed;
    }
  } catch { /* fall through to seed */ }
  const seed = seedState();
  saveState(seed);
  return seed;
}

export function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage full/blocked: keep running in memory */ }
}

export function resetState() {
  const seed = seedState();
  saveState(seed);
  return seed;
}

export function currentMonthKey() {
  return monthKey(new Date());
}

export function monthsWithData(state) {
  const keys = new Set(state.transactions.map((t) => monthKey(t.date)));
  keys.add(currentMonthKey());
  return [...keys].sort().reverse();
}

export function monthTransactions(state, key) {
  return state.transactions.filter((t) => monthKey(t.date) === key);
}

export function monthTotals(state, key) {
  const rows = monthTransactions(state, key);
  const income = rows.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const spending = rows.filter((t) => t.amount < 0 && t.category !== 'Savings').reduce((s, t) => s - t.amount, 0);
  const saved = rows.filter((t) => t.category === 'Savings').reduce((s, t) => s - t.amount, 0);
  return { income, spending, saved, left: income - spending - saved, savingsRate: income ? (saved + Math.max(0, income - spending - saved)) / income : 0, count: rows.length };
}

export function spendByCategory(state, key) {
  const totals = new Map();
  for (const t of monthTransactions(state, key)) {
    if (t.amount >= 0) continue;
    totals.set(t.category, (totals.get(t.category) ?? 0) - t.amount);
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount, color: categoryColor(category), kind: categoryKind(category) }))
    .sort((a, b) => b.amount - a.amount);
}

export function lastMonths(state, count, endKey) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const key = shiftMonth(endKey, -i);
    out.push({ key, ...monthTotals(state, key) });
  }
  return out;
}

export function memberSpend(state, key) {
  const totals = new Map();
  for (const t of monthTransactions(state, key)) {
    if (t.amount >= 0) continue;
    totals.set(t.member, (totals.get(t.member) ?? 0) - t.amount);
  }
  return [...totals.entries()].map(([member, amount]) => ({ member, amount })).sort((a, b) => b.amount - a.amount);
}

export function upcomingBills(state, key) {
  const today = todayIso();
  return state.bills
    .map((b) => ({ ...b, due: `${key}-${String(Math.min(b.dueDay, 28)).padStart(2, '0')}` }))
    .filter((b) => !b.paid)
    .sort((a, b) => (a.due < b.due ? -1 : 1))
    .map((b) => ({ ...b, overdue: b.due < today }));
}
