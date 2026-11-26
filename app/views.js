// One renderer per page. Each returns HTML for the page body; main.js wires
// the controls after insertion. All figures come from store.js calculations.

import { donutChart, hBars, progressRing, sparkline, trendChart } from './charts.js';
import { CURRENCIES, esc, fmtDate, fmtDateShort, money, moneyShort, monthLabel, pct, shiftMonth, todayIso } from './format.js';
import { CATEGORIES, categoryColor, categoryKind, lastMonths, memberSpend, monthTotals, monthTransactions, spendByCategory, upcomingBills } from './store.js';

function kpi(label, value, sub, tone = '') {
  return `<div class="kpi ${tone}"><span class="kpi-label">${esc(label)}</span><strong class="kpi-value">${esc(value)}</strong><span class="kpi-sub">${esc(sub)}</span></div>`;
}

function budgetRow(state, key, category) {
  const spent = spendByCategory(state, key).find((s) => s.category === category)?.amount ?? 0;
  const limit = state.budgets[category] ?? 0;
  const frac = limit ? spent / limit : 0;
  const over = limit > 0 && spent > limit;
  const near = limit > 0 && !over && frac >= 0.85;
  return { category, spent, limit, frac, over, near, left: limit - spent };
}

export function dashboardView(state, key) {
  const cur = state.settings.currency;
  const totals = monthTotals(state, key);
  const prev = monthTotals(state, shiftMonth(key, -1));
  const cats = spendByCategory(state, key).filter((c) => c.category !== 'Savings');
  const spendTotal = cats.reduce((s, c) => s + c.amount, 0);
  const budgets = Object.keys(state.budgets).map((c) => budgetRow(state, key, c)).sort((a, b) => b.frac - a.frac);
  const bills = upcomingBills(state, key);
  const recent = monthTransactions(state, key).slice(0, 7);
  const trend = lastMonths(state, 6, key).map((m) => ({ ...m, label: monthLabel(m.key), short: monthLabel(m.key, { short: true }) }));
  const overCount = budgets.filter((b) => b.over).length;
  const dayOfMonth = Number(todayIso().slice(8, 10));
  const daysInMonth = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0).getDate();
  const dailyPace = dayOfMonth ? totals.spending / dayOfMonth : 0;
  const projected = dailyPace * daysInMonth;
  const topCat = cats[0];
  const insights = [];
  if (topCat) insights.push(`${topCat.category} is your biggest cost this month at ${money(topCat.amount, cur)} (${pct(topCat.amount, spendTotal)} of spending).`);
  if (overCount) insights.push(`${overCount} budget${overCount > 1 ? 's are' : ' is'} over its limit — see Budgets to rebalance.`);
  insights.push(`At the current pace you will spend about ${money(projected, cur, { cents: false })} by month-end.`);
  insights.push(`You kept ${pct(totals.saved + Math.max(0, totals.left), totals.income)} of income this month; last month it was ${pct(prev.saved + Math.max(0, prev.left), prev.income)}.`);

  return `
  <section class="hero">
    <div>
      <h1>${esc(monthLabel(key))} at a glance</h1>
      <p class="lede">${esc(state.settings.household)} brought in <strong>${esc(money(totals.income, cur))}</strong>, spent <strong>${esc(money(totals.spending, cur))}</strong> and set aside <strong>${esc(money(totals.saved, cur))}</strong>. ${totals.left >= 0 ? `That leaves <strong>${esc(money(totals.left, cur))}</strong> still unassigned.` : `Spending ran <strong>${esc(money(-totals.left, cur))}</strong> past income.`}</p>
    </div>
    <div class="hero-ring">${progressRing(totals.savingsRate, { size: 110, color: '#0f766e', label: 'Savings rate' })}<span>Savings rate</span></div>
  </section>
  <section class="kpi-grid">
    ${kpi('Income', money(totals.income, cur), `${totals.count} transactions logged`)}
    ${kpi('Spent', money(totals.spending, cur), `avg ${money(dailyPace, cur)} a day so far`)}
    ${kpi('Saved', money(totals.saved, cur), 'moved to savings this month')}
    ${kpi('Left to assign', money(totals.left, cur), totals.left >= 0 ? `${money(totals.left / Math.max(1, daysInMonth - dayOfMonth), cur)} a day for the ${Math.max(0, daysInMonth - dayOfMonth)} days left` : 'over income — trim a budget', totals.left >= 0 ? 'good' : 'bad')}
  </section>
  <div class="grid-2">
    <section class="card">
      <h2>Where the money went</h2>
      <div class="donut-wrap">
        ${donutChart(cats.slice(0, 8), { currency: cur, centreValue: moneyShort(spendTotal, cur), centreLabel: 'spent' })}
        <ul class="legend">${cats.slice(0, 8).map((c) => `<li><span class="dot" style="background:${c.color}"></span>${esc(c.category)}<strong>${esc(money(c.amount, cur))}</strong><em>${esc(pct(c.amount, spendTotal))}</em></li>`).join('')}</ul>
      </div>
    </section>
    <section class="card">
      <h2>Income vs spending — last 6 months</h2>
      ${trendChart(trend, { currency: cur })}
      <p class="chart-key"><span class="key-in"></span>Income <span class="key-out"></span>Out (spending + savings) <span class="key-net"></span>Kept</p>
      <div class="mini-stats">
        <span>Best month kept<strong>${esc(money(Math.max(...trend.map((t) => t.left + t.saved)), cur))}</strong></span>
        <span>6-month average spend<strong>${esc(money(trend.reduce((s, t) => s + t.spending, 0) / trend.length, cur))}</strong></span>
        <span>Spend trend ${sparkline(trend.map((t) => t.spending), { color: '#d97706' })}</span>
      </div>
    </section>
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Budgets needing attention</h2>
      ${budgets.slice(0, 5).map((b) => `
        <div class="budget-line">
          <span class="budget-name"><span class="dot" style="background:${categoryColor(b.category)}"></span>${esc(b.category)}</span>
          <span class="budget-track"><span class="budget-fill ${b.over ? 'over' : b.near ? 'near' : ''}" style="width:${Math.min(100, b.frac * 100).toFixed(1)}%"></span></span>
          <span class="budget-fig">${esc(money(b.spent, cur, { cents: false }))} / ${esc(money(b.limit, cur, { cents: false }))}</span>
          ${b.over ? `<span class="badge badge-bad">Over by ${esc(money(-b.left, cur, { cents: false }))}</span>` : b.near ? '<span class="badge badge-warn">Nearly full</span>' : `<span class="badge badge-ok">${esc(money(b.left, cur, { cents: false }))} left</span>`}
        </div>`).join('')}
      <p><a class="btn btn-ghost btn-small" href="#/budgets">Open all budgets →</a></p>
    </section>
    <section class="card">
      <h2>Coming up</h2>
      ${bills.length ? bills.slice(0, 4).map((b) => `<div class="bill-line"><span><strong>${esc(b.name)}</strong><small>due ${esc(fmtDateShort(b.due))}${b.autopay ? ' · autopay' : ' · manual'}</small></span><span class="bill-amt">${esc(money(b.amount, cur))}</span>${b.overdue ? '<span class="badge badge-bad">Overdue</span>' : ''}</div>`).join('') : '<p>All bills for this month are paid. 🎉</p>'}
      <p><a class="btn btn-ghost btn-small" href="#/bills">Open bills →</a></p>
      <h3>Savings jars</h3>
      ${state.goals.slice(0, 3).map((g) => `<div class="goal-line"><span>${esc(g.name)}</span><span class="goal-track"><span class="goal-fill" style="width:${Math.min(100, (g.saved / g.target) * 100).toFixed(1)}%;background:${g.color}"></span></span><strong>${esc(pct(g.saved, g.target))}</strong></div>`).join('')}
      <p><a class="btn btn-ghost btn-small" href="#/goals">Open goals →</a></p>
    </section>
  </div>
  <section class="card">
    <h2>Latest transactions</h2>
    ${txTable(recent, cur, { compact: true })}
    <p><a class="btn btn-ghost btn-small" href="#/transactions">See all transactions →</a></p>
  </section>
  <section class="card insight-card">
    <h2>Household insights</h2>
    <ul class="insights">${insights.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  </section>`;
}

export function txTable(rows, cur, { compact = false } = {}) {
  if (!rows.length) return '<p class="empty">No transactions match. Add one above, or clear the filters.</p>';
  return `<div class="table-wrap"><table class="tx-table">
    <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Who</th>${compact ? '' : '<th>Account</th>'}<th class="num">Amount</th>${compact ? '' : '<th></th>'}</tr></thead>
    <tbody>${rows.map((t) => `<tr>
      <td class="nowrap">${esc(fmtDateShort(t.date))}</td>
      <td>${esc(t.desc)}</td>
      <td><span class="chip"><span class="dot" style="background:${categoryColor(t.category)}"></span>${esc(t.category)}</span></td>
      <td>${esc(t.member)}</td>
      ${compact ? '' : `<td>${esc(t.account)}</td>`}
      <td class="num ${t.amount >= 0 ? 'pos' : 'neg'}">${esc(money(t.amount, cur, { sign: true }))}</td>
      ${compact ? '' : `<td class="nowrap"><button class="btn btn-ghost btn-tiny" data-edit-tx="${esc(t.id)}">Edit</button> <button class="btn btn-danger btn-tiny" data-del-tx="${esc(t.id)}">Delete</button></td>`}
    </tr>`).join('')}</tbody></table></div>`;
}

export function transactionsView(state, key, filters, editing) {
  const cur = state.settings.currency;
  let rows = monthTransactions(state, key);
  if (filters.q) rows = rows.filter((t) => `${t.desc} ${t.category} ${t.member}`.toLowerCase().includes(filters.q.toLowerCase()));
  if (filters.category) rows = rows.filter((t) => t.category === filters.category);
  if (filters.member) rows = rows.filter((t) => t.member === filters.member);
  const totals = monthTotals(state, key);
  const shownIn = rows.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const shownOut = rows.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0);
  const members = state.settings.members.map((m) => m.name);
  const form = editing ?? { id: '', date: todayIso(), desc: '', category: 'Groceries', amount: '', member: members[0] ?? 'Maya', account: 'Joint account', type: 'expense' };
  return `
  <h1>Transactions — ${esc(monthLabel(key))}</h1>
  <p class="lede">Every coin in and out for ${esc(state.settings.household)}. Add, edit or delete entries; totals, budgets and charts update everywhere at once.</p>
  <section class="card" id="tx-form-card">
    <h2>${editing ? 'Edit transaction' : 'Add a transaction'}</h2>
    <form id="tx-form" class="form-grid">
      <input type="hidden" name="id" value="${esc(form.id)}">
      <label>Date <input type="date" name="date" required value="${esc(form.date)}"></label>
      <label class="wide">Description <input type="text" name="desc" required maxlength="90" placeholder="e.g. Weekly shop — FreshMart" value="${esc(form.desc)}"></label>
      <label>Category <select name="category">${CATEGORIES.map((c) => `<option ${c.name === form.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Type <select name="type"><option value="expense" ${form.type !== 'income' ? 'selected' : ''}>Money out</option><option value="income" ${form.type === 'income' ? 'selected' : ''}>Money in</option></select></label>
      <label>Amount <input type="number" name="amount" required min="0.01" step="0.01" placeholder="0.00" value="${esc(form.amount)}"></label>
      <label>Who <select name="member">${members.map((m) => `<option ${m === form.member ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      <label>Account <select name="account">${['Joint account', 'Savings account', 'Cash', 'Credit card'].map((a) => `<option ${a === form.account ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">${editing ? 'Save changes' : 'Add transaction'}</button>${editing ? '<button class="btn btn-ghost" type="button" data-cancel-edit>Cancel</button>' : ''}</div>
    </form>
  </section>
  <section class="card">
    <div class="filter-row">
      <label class="grow">Search <input type="search" id="tx-search" placeholder="Search descriptions…" value="${esc(filters.q)}"></label>
      <label>Category <select id="tx-category"><option value="">All categories</option>${CATEGORIES.map((c) => `<option ${c.name === filters.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Who <select id="tx-member"><option value="">Everyone</option>${members.map((m) => `<option ${m === filters.member ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    </div>
    <p class="filter-summary">Showing <strong>${rows.length}</strong> of ${totals.count} transactions · in <strong class="pos">${esc(money(shownIn, cur))}</strong> · out <strong class="neg">${esc(money(shownOut, cur))}</strong> · net <strong>${esc(money(shownIn - shownOut, cur, { sign: true }))}</strong></p>
    ${txTable(rows, cur)}
  </section>`;
}

export function budgetsView(state, key) {
  const cur = state.settings.currency;
  const rows = Object.keys(state.budgets).map((c) => budgetRow(state, key, c)).sort((a, b) => b.frac - a.frac);
  const totalLimit = rows.reduce((s, r) => s + r.limit, 0);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);
  const unbudgeted = CATEGORIES.filter((c) => c.kind !== 'income' && !(c.name in state.budgets));
  const kinds = ['need', 'want', 'save'].map((kind) => {
    const spent = spendByCategory(state, key).filter((c) => c.kind === kind).reduce((s, c) => s + c.amount, 0);
    return { kind, spent };
  });
  const income = monthTotals(state, key).income;
  return `
  <h1>Budgets — ${esc(monthLabel(key))}</h1>
  <p class="lede">A limit for every category. Bars fill as money goes out; anything past its limit is flagged so the household can rebalance before month-end.</p>
  <section class="kpi-grid">
    ${kpi('Total budgeted', money(totalLimit, cur), `across ${rows.length} categories`)}
    ${kpi('Spent so far', money(totalSpent, cur), `${pct(totalSpent, totalLimit)} of the plan`)}
    ${kpi('Still available', money(totalLimit - totalSpent, cur), totalLimit - totalSpent >= 0 ? 'left across all budgets' : 'over the total plan', totalLimit - totalSpent >= 0 ? 'good' : 'bad')}
    ${kpi('Over budget', String(rows.filter((r) => r.over).length), rows.some((r) => r.over) ? rows.filter((r) => r.over).map((r) => r.category).join(', ') : 'every category within its limit', rows.some((r) => r.over) ? 'bad' : 'good')}
  </section>
  <section class="card">
    <h2>50 / 30 / 20 check</h2>
    <p>Needs, wants and savings against income of ${esc(money(income, cur))}. The classic guide is 50% needs, 30% wants, 20% saved.</p>
    ${kinds.map((k) => `<div class="budget-line"><span class="budget-name">${k.kind === 'need' ? 'Needs' : k.kind === 'want' ? 'Wants' : 'Savings'}</span><span class="budget-track"><span class="budget-fill" style="width:${Math.min(100, income ? (k.spent / income) * 100 : 0).toFixed(1)}%"></span></span><span class="budget-fig">${esc(money(k.spent, cur, { cents: false }))} · ${esc(pct(k.spent, income))}</span></div>`).join('')}
  </section>
  <div class="budget-grid">
    ${rows.map((b) => `<section class="card budget-card ${b.over ? 'is-over' : ''}">
      <h3><span class="dot" style="background:${categoryColor(b.category)}"></span>${esc(b.category)} <small>${esc(categoryKind(b.category))}</small></h3>
      <p class="budget-big">${esc(money(b.spent, cur))} <span>of ${esc(money(b.limit, cur))}</span></p>
      <span class="budget-track big"><span class="budget-fill ${b.over ? 'over' : b.near ? 'near' : ''}" style="width:${Math.min(100, b.frac * 100).toFixed(1)}%"></span></span>
      <p>${b.over ? `<span class="badge badge-bad">Over by ${esc(money(-b.left, cur))}</span>` : b.left === 0 ? '<span class="badge badge-ok">Exactly on target</span>' : b.near ? `<span class="badge badge-warn">Nearly full — ${esc(money(b.left, cur))} left</span>` : `<span class="badge badge-ok">${esc(money(b.left, cur))} left</span>`} <span class="muted">${esc(pct(b.spent, b.limit))} used</span></p>
      <form class="inline-form" data-budget-form="${esc(b.category)}"><label>Monthly limit <input type="number" name="limit" min="0" step="1" value="${esc(b.limit)}"></label><button class="btn btn-small" type="submit">Set</button><button class="btn btn-danger btn-small" type="button" data-del-budget="${esc(b.category)}">Remove</button></form>
    </section>`).join('')}
  </div>
  ${unbudgeted.length ? `<section class="card"><h2>Add a budget</h2><form id="add-budget-form" class="inline-form"><label>Category <select name="category">${unbudgeted.map((c) => `<option>${esc(c.name)}</option>`).join('')}</select></label><label>Monthly limit <input type="number" name="limit" min="1" step="1" required placeholder="150"></label><button class="btn btn-primary btn-small" type="submit">Add budget</button></form></section>` : ''}`;
}

export function goalsView(state) {
  const cur = state.settings.currency;
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  return `
  <h1>Savings goals</h1>
  <p class="lede">Jars on the shelf for the things this household is saving toward. Add money to a jar whenever the month allows.</p>
  <section class="kpi-grid">
    ${kpi('Saved in jars', money(totalSaved, cur), `of ${money(totalTarget, cur)} in targets`)}
    ${kpi('Overall progress', pct(totalSaved, totalTarget), `${state.goals.length} active goals`)}
    ${kpi('Nearest deadline', state.goals.length ? fmtDate([...state.goals].sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0].deadline) : '—', state.goals.length ? [...state.goals].sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0].name : 'no goals yet')}
  </section>
  <div class="goal-grid">
    ${state.goals.map((g) => {
      const frac = g.target ? g.saved / g.target : 0;
      const monthsLeft = Math.max(1, Math.round((new Date(`${g.deadline}T00:00:00`) - new Date()) / (30.44 * 864e5)));
      const perMonth = Math.max(0, (g.target - g.saved) / monthsLeft);
      return `<section class="card goal-card">
        <div class="goal-head">${progressRing(frac, { size: 84, color: g.color, label: g.name })}<div><h3>${esc(g.name)}</h3><p class="muted">${esc(g.note)}</p><p class="muted">By ${esc(fmtDate(g.deadline))} · ${monthsLeft} month${monthsLeft > 1 ? 's' : ''} to go</p></div></div>
        <p class="budget-big">${esc(money(g.saved, cur))} <span>of ${esc(money(g.target, cur))}</span></p>
        <span class="goal-track big"><span class="goal-fill" style="width:${Math.min(100, frac * 100).toFixed(1)}%;background:${g.color}"></span></span>
        <p class="muted">${frac >= 1 ? 'Goal reached — nicely done!' : `Save about ${esc(money(perMonth, cur, { cents: false }))} a month to arrive on time.`}</p>
        <form class="inline-form" data-goal-add="${esc(g.id)}"><label>Add <input type="number" name="amount" min="1" step="1" required placeholder="50"></label><button class="btn btn-small" type="submit">Add to jar</button><button class="btn btn-danger btn-small" type="button" data-del-goal="${esc(g.id)}">Remove</button></form>
      </section>`;
    }).join('')}
  </div>
  <section class="card">
    <h2>Start a new jar</h2>
    <form id="add-goal-form" class="form-grid">
      <label class="wide">Goal name <input type="text" name="name" required maxlength="60" placeholder="e.g. Garden shed"></label>
      <label>Target <input type="number" name="target" min="1" step="1" required placeholder="1000"></label>
      <label>Already saved <input type="number" name="saved" min="0" step="1" value="0"></label>
      <label>Deadline <input type="date" name="deadline" required></label>
      <label>Colour <input type="color" name="color" value="#0f766e"></label>
      <label class="wide">Note <input type="text" name="note" maxlength="90" placeholder="What is it for?"></label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Create goal</button></div>
    </form>
  </section>`;
}

export function billsView(state, key) {
  const cur = state.settings.currency;
  const today = todayIso();
  const rows = state.bills.map((b) => ({ ...b, due: `${key}-${String(Math.min(b.dueDay, 28)).padStart(2, '0')}` })).sort((a, b) => a.dueDay - b.dueDay);
  const total = rows.reduce((s, b) => s + b.amount, 0);
  const paid = rows.filter((b) => b.paid).reduce((s, b) => s + b.amount, 0);
  const subs = monthTransactions(state, key).filter((t) => t.category === 'Subscriptions');
  return `
  <h1>Bills & subscriptions — ${esc(monthLabel(key))}</h1>
  <p class="lede">Everything that leaves the account on a schedule, so nothing surprises the household. Mark a bill paid as it clears.</p>
  <section class="kpi-grid">
    ${kpi('Bills this month', money(total, cur), `${rows.length} scheduled payments`)}
    ${kpi('Already paid', money(paid, cur), `${rows.filter((b) => b.paid).length} of ${rows.length} bills`)}
    ${kpi('Still to go out', money(total - paid, cur), rows.filter((b) => !b.paid).length ? `next: ${rows.find((b) => !b.paid)?.name ?? ''}` : 'all clear')}
    ${kpi('Subscriptions', money(subs.reduce((s, t) => s - t.amount, 0), cur), `${subs.length} charges this month`)}
  </section>
  <section class="card">
    <h2>Monthly bills</h2>
    <div class="table-wrap"><table class="tx-table">
      <thead><tr><th>Bill</th><th>Category</th><th>Due</th><th>Payment</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map((b) => `<tr>
        <td><strong>${esc(b.name)}</strong></td>
        <td><span class="chip"><span class="dot" style="background:${categoryColor(b.category)}"></span>${esc(b.category)}</span></td>
        <td class="nowrap">${esc(fmtDateShort(b.due))}</td>
        <td>${b.autopay ? 'Autopay' : 'Manual'}</td>
        <td class="num">${esc(money(b.amount, cur))}</td>
        <td>${b.paid ? '<span class="badge badge-ok">Paid</span>' : b.due < today ? '<span class="badge badge-bad">Overdue</span>' : '<span class="badge badge-warn">Due soon</span>'}</td>
        <td class="nowrap"><button class="btn btn-ghost btn-tiny" data-toggle-bill="${esc(b.id)}">${b.paid ? 'Mark unpaid' : 'Mark paid'}</button> <button class="btn btn-danger btn-tiny" data-del-bill="${esc(b.id)}">Delete</button></td>
      </tr>`).join('')}</tbody>
    </table></div>
  </section>
  <section class="card">
    <h2>Add a bill</h2>
    <form id="add-bill-form" class="form-grid">
      <label class="wide">Bill name <input type="text" name="name" required maxlength="60" placeholder="e.g. Gym membership"></label>
      <label>Amount <input type="number" name="amount" min="0.01" step="0.01" required placeholder="0.00"></label>
      <label>Due day of month <input type="number" name="dueDay" min="1" max="31" required placeholder="15"></label>
      <label>Category <select name="category">${CATEGORIES.filter((c) => c.kind !== 'income').map((c) => `<option>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="autopay"> Pays automatically</label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Add bill</button></div>
    </form>
  </section>`;
}

export function reportsView(state, key) {
  const cur = state.settings.currency;
  const months = lastMonths(state, 6, key).map((m) => ({ ...m, label: monthLabel(m.key), short: monthLabel(m.key, { short: true }) }));
  const cats = spendByCategory(state, key);
  const prevCats = new Map(spendByCategory(state, shiftMonth(key, -1)).map((c) => [c.category, c.amount]));
  const members = memberSpend(state, key);
  const totals = monthTotals(state, key);
  const subsTotal = cats.find((c) => c.category === 'Subscriptions')?.amount ?? 0;
  const biggest = cats[0];
  const fastest = cats.map((c) => ({ ...c, delta: prevCats.get(c.category) ? (c.amount - prevCats.get(c.category)) / prevCats.get(c.category) : 0 })).sort((a, b) => b.delta - a.delta)[0];
  return `
  <h1>Reports — ${esc(monthLabel(key))}</h1>
  <p class="lede">The story of the household's money: trends, category shifts and what to watch next month.</p>
  <section class="card">
    <h2>Cash flow — last 6 months</h2>
    ${trendChart(months, { currency: cur, height: 250 })}
    <p class="chart-key"><span class="key-in"></span>Income <span class="key-out"></span>Out (spending + savings) <span class="key-net"></span>Kept</p>
    <div class="table-wrap"><table class="tx-table">
      <thead><tr><th>Month</th><th class="num">Income</th><th class="num">Spent</th><th class="num">Saved</th><th class="num">Kept</th><th class="num">Savings rate</th></tr></thead>
      <tbody>${months.map((m) => `<tr><td>${esc(m.label)}</td><td class="num pos">${esc(money(m.income, cur))}</td><td class="num neg">${esc(money(m.spending, cur))}</td><td class="num">${esc(money(m.saved, cur))}</td><td class="num">${esc(money(m.left + m.saved, cur))}</td><td class="num">${esc(pct(m.saved + Math.max(0, m.left), m.income))}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>
  <div class="grid-2">
    <section class="card">
      <h2>Spending by category</h2>
      ${hBars(cats, { currency: cur })}
    </section>
    <section class="card">
      <h2>Category change vs last month</h2>
      <div class="table-wrap"><table class="tx-table">
        <thead><tr><th>Category</th><th class="num">This month</th><th class="num">Change</th></tr></thead>
        <tbody>${cats.map((c) => {
          const prev = prevCats.get(c.category) ?? 0;
          const delta = prev ? ((c.amount - prev) / prev) * 100 : 0;
          return `<tr><td><span class="dot" style="background:${c.color}"></span> ${esc(c.category)}</td><td class="num">${esc(money(c.amount, cur))}</td><td class="num ${delta > 5 ? 'neg' : delta < -5 ? 'pos' : ''}">${prev ? `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(0)}%` : 'new'}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
    </section>
  </div>
  <div class="grid-2">
    <section class="card">
      <h2>Who spent what</h2>
      ${hBars(members.map((m) => ({ label: m.member, amount: m.amount, color: state.settings.members.find((x) => x.name === m.member)?.color ?? '#78716c' })), { currency: cur })}
      <p class="muted">Spending logged by each household member this month (income excluded).</p>
    </section>
    <section class="card insight-card">
      <h2>Insights</h2>
      <ul class="insights">
        ${biggest ? `<li><strong>${esc(biggest.category)}</strong> took the largest share at ${esc(money(biggest.amount, cur))} (${esc(pct(biggest.amount, totals.spending + totals.saved))} of everything that went out).</li>` : ''}
        ${fastest && fastest.delta > 0.05 ? `<li><strong>${esc(fastest.category)}</strong> rose fastest, up ${(fastest.delta * 100).toFixed(0)}% on last month.</li>` : '<li>No category jumped by more than 5% on last month — a steady month.</li>'}
        <li>Subscriptions cost <strong>${esc(money(subsTotal, cur))}</strong> this month, ${esc(pct(subsTotal, totals.income, 1))} of income. Cancelling one unused service frees that much every month.</li>
        <li>Savings rate is <strong>${esc(pct(totals.saved + Math.max(0, totals.left), totals.income))}</strong>. At this rate the household keeps about <strong>${esc(money((totals.saved + Math.max(0, totals.left)) * 12, cur, { cents: false }))}</strong> a year.</li>
        <li>Fixed bills total <strong>${esc(money(state.bills.reduce((s, b) => s + b.amount, 0), cur))}</strong> a month — ${esc(pct(state.bills.reduce((s, b) => s + b.amount, 0), totals.income))} of income is spoken for before the month starts.</li>
      </ul>
    </section>
  </div>`;
}

export function settingsView(state) {
  const s = state.settings;
  return `
  <h1>Settings</h1>
  <p class="lede">Household details, currency and your data. Everything is stored only in this browser.</p>
  <section class="card">
    <h2>Household</h2>
    <form id="settings-form" class="form-grid">
      <label class="wide">Household name <input type="text" name="household" required maxlength="60" value="${esc(s.household)}"></label>
      <label>Currency <select name="currency">${Object.entries(CURRENCIES).map(([code, c]) => `<option value="${code}" ${code === s.currency ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Save settings</button></div>
    </form>
  </section>
  <section class="card">
    <h2>Household members</h2>
    <ul class="member-list">${s.members.map((m) => `<li><span class="avatar" style="background:${esc(m.color)}">${esc(m.name.slice(0, 1))}</span><span><strong>${esc(m.name)}</strong><small>${esc(m.role)}</small></span><button class="btn btn-danger btn-tiny" data-del-member="${esc(m.name)}">Remove</button></li>`).join('')}</ul>
    <form id="add-member-form" class="inline-form">
      <label>Name <input type="text" name="name" required maxlength="30" placeholder="e.g. Grandma Rose"></label>
      <label>Role <input type="text" name="role" maxlength="30" placeholder="e.g. Parent"></label>
      <label>Colour <input type="color" name="color" value="#0e7490"></label>
      <button class="btn btn-small" type="submit">Add member</button>
    </form>
  </section>
  <section class="card">
    <h2>Your data</h2>
    <p>${state.transactions.length} transactions, ${Object.keys(state.budgets).length} budgets, ${state.goals.length} goals and ${state.bills.length} bills are stored in this browser's local storage.</p>
    <div class="form-actions">
      <button class="btn" data-export>Export JSON backup</button>
      <label class="btn file-btn">Import backup <input type="file" id="import-file" accept="application/json" hidden></label>
      <button class="btn btn-danger" data-reset>Reset to sample data</button>
    </div>
    <p class="muted">Export before switching browsers. Import replaces the current data with the backup's contents.</p>
  </section>`;
}
