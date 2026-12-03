const paths = {
  home: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  chart: '<path d="M21 13A9 9 0 1 1 11 3v10z"/><path d="M15 3v6h6a8 8 0 0 0-6-6Z"/>',
  wallet: '<path d="M3 6a2 2 0 0 1 2-2h13v4H5a2 2 0 0 1 0-4m-2 2v12a2 2 0 0 0 2 2h15V8H5"/><path d="M20 12h-5a2 2 0 0 0 0 4h5M16 14h.01"/>',
  settings: '<path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  receipt: '<path d="M6 3l2 2 2-2 2 2 2-2 2 2 2-2v18l-2-2-2 2-2-2-2 2-2-2-2 2V3zM9 9h6m-6 4h6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  redo: '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h.01m3 0h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m13 7 4 4M5 19l4-.9L19 8a2.5 2.5 0 0 0-3.5-3.5L5.8 14.4 5 19z"/>',
  wifi: '<path d="M3 9a15 15 0 0 1 18 0m-15 3a10 10 0 0 1 12 0m-9 3a5 5 0 0 1 6 0m-3 3h.01"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  upload: '<path d="M12 15V3m-4 4 4-4 4 4M4 16v4h16v-4"/>',
  cloud: '<path d="M7 17a4 4 0 1 1 .3-8A5.2 5.2 0 0 1 17 8a4.5 4.5 0 0 1 .5 9H16m-7-2 2 2 4-4"/>',
};
const icon = (name) => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
const categories = TRACKER_CATEGORIES;
const navigation = [
  ['overview', 'Overview', 'home'],
  ['calendar', 'Calendar', 'calendar'],
  ['salary', 'Salary plan', 'chart'],
  ['wallets', 'Wallets', 'wallet'],
  ['settings', 'Settings', 'settings'],
];
const $ = (id) => document.getElementById(id);
const screen = $('screen');
const dialog = $('editor');
const form = $('edit-form');
const formatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const shortDateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthYearFormat = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const pesos = (cents) => formatter.format(cents / 100);
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const displayDate = (day, short = false) => (short ? shortDateFormat : dateFormat).format(new Date(day + 'T00:00:00Z'));
const displayMonth = (day) => monthYearFormat.format(new Date(day + 'T00:00:00Z'));
const sum = (items) => items.reduce((total, item) => total + item.amount, 0);
const count = (total, label) => total + ' ' + label + (total === 1 ? '' : 's');

function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((piece) => String(piece).padStart(2, '0')).join('-');
}

function defaults() {
  return {
    name: 'My finances', salary: 0, interval: 11, incomeDate: null, updatedAt: null, schedules: [],
    wallets: [{ id: 'maribank', name: 'Maribank', amount: 0 }, { id: 'gotyme', name: 'GoTyme', amount: 0 }],
    expenses: [
      { id: 'wifi', name: 'WIFI', amount: 70000, date: '2026-11-30', category: 'Utilities', selected: true, paidOn: null },
      { id: 'claude-upcoming', name: 'Claude Pro', amount: 160000, date: '2026-11-30', category: 'Subscriptions', selected: true, paidOn: null },
      { id: 'claude-paid', name: 'Claude Pro', amount: 160000, date: '2026-10-30', category: 'Subscriptions', selected: false, paidOn: '2026-10-30' },
    ],
  };
}

let state;
let revision = 0;
let filter = 'upcoming';
let editing;
let saving = false;
let noticeTimer;
let pointerStart;
let editorTrigger;
let firstLoad = true;
let renderedDay;

function view() {
  const section = location.hash.slice(1);
  return navigation.some(([name]) => name === section) ? section : 'overview';
}
function nextIncome(from = today()) {
  return state.incomeDate ? intervalDate(state.incomeDate, state.interval, from) : null;
}

function button(label, action, symbol, style = 'primary', id = '') {
  return '<button class="button ' + style + '" type="button" data-action="' + action + '" data-id="' + escape(id) + '">'
    + (symbol ? icon(symbol) : '') + escape(label) + '</button>';
}
function iconButton(label, action, symbol, id, style = '') {
  return '<button class="icon-button ' + style + '" type="button" aria-label="' + escape(label)
    + '" title="' + escape(label) + '" data-action="' + action + '" data-id="' + escape(id) + '">' + icon(symbol) + '</button>';
}
function heading(title, lead, action = '') {
  return '<div class="heading"><div><h1>' + title + '</h1><p class="lead">' + lead + '</p></div>' + action + '</div>';
}
function metric(label, value, note, symbol, style = '') {
  return '<article class="metric ' + style + '"><div class="metric-label"><span class="metric-icon '
    + (symbol === 'done' ? 'green' : '') + '">' + icon(symbol) + '</span>' + label + '</div><strong class="metric-value">'
    + value + '</strong><p class="metric-note">' + note + '</p></article>';
}
function panelHead(title, detail = '') {
  return '<div class="panel-head"><div><h2>' + title + '</h2>' + (detail ? '<p class="muted">' + detail + '</p>' : '') + '</div></div>';
}
function summary(label, value) {
  return '<div class="summary-line"><span>' + label + '</span><strong>' + value + '</strong></div>';
}
function expenseIcon(expense) {
  return expense.category === 'Utilities' ? 'wifi' : expense.category === 'Subscriptions' ? 'layers' : 'receipt';
}

function upcomingExpenses() {
  const through = dayNumber(today()) + 7;
  const oneTime = state.expenses.filter((expense) => !expense.scheduleId && !expense.paidOn);
  const recurring = nextRecurringBills(state).filter((expense) => dayNumber(expense.date) <= through);
  return [...oneTime, ...recurring].sort((a, b) => a.date.localeCompare(b.date));
}

function paidExpenses() {
  return state.expenses.filter((expense) => expense.paidOn);
}

function paidRows(payments) {
  const oneTime = [];
  const latestBySchedule = new Map();
  for (const expense of payments) {
    if (!expense.scheduleId) oneTime.push(expense);
    else {
      const latest = latestBySchedule.get(expense.scheduleId);
      if (!latest || expense.date > latest.date) latestBySchedule.set(expense.scheduleId, expense);
    }
  }
  return [...oneTime, ...latestBySchedule.values()]
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.date.localeCompare(a.date));
}

function recurringList() {
  const saved = expensesById(state);
  return '<div class="recurring-list">' + button('Add recurring bill', 'recurring', 'plus', 'secondary')
    + (state.schedules.length ? '<ul class="agenda-list">' + state.schedules.map((rule) => {
      const next = nextRecurringBill(rule, today(), saved);
      const dates = 'Starts ' + displayDate(rule.startDate) + (rule.endDate ? ' · Ends ' + displayDate(rule.endDate) : '');
      return '<li><span class="row-icon">' + icon('redo') + '</span><div class="agenda-name"><strong>' + escape(rule.name)
        + '</strong><span class="tx-sub">' + BILL_FREQUENCIES[rule.frequency] + ' · ' + dates + '</span>'
        + '<span class="tx-sub">' + (next ? 'Next unpaid ' + displayDate(next.date) : 'No future unpaid bills') + '</span></div>'
        + '<strong class="agenda-amount">' + pesos(rule.amount) + '</strong>'
        + iconButton('Edit schedule for ' + rule.name, 'recurring', 'edit', rule.id) + '</li>';
    }).join('') + '</ul>' : '<p class="empty">No recurring bills yet.</p>') + '</div>';
}

function transactions(unpaid, payments) {
  const paid = filter === 'paid';
  const list = paid ? paidRows(payments) : unpaid;
  const filters = [['upcoming', 'Upcoming'], ['paid', 'Paid'], ['recurring', 'Recurring']]
    .map(([mode, label]) => '<button type="button" class="pill" data-action="filter" data-id="' + mode
      + '" aria-pressed="' + (mode === filter) + '">' + label + '</button>').join('');
  let detail = '';
  if (filter === 'recurring') detail = 'Manage bills that repeat.';
  if (filter === 'upcoming' && state.schedules.length) detail = 'Recurring bills appear 7 days before they’re due.';
  if (paid && list.some((expense) => expense.scheduleId)) {
    detail = 'Shows the latest paid period for each recurring bill. Earlier payments are in Calendar.';
  }
  return '<section class="panel">' + panelHead('Transactions', detail)
    + '<div class="segmented" aria-label="Expense status">' + filters + '</div>'
    + (filter === 'recurring' ? recurringList() : list.length ? '<table class="tx-table" aria-label="' + (paid ? 'Paid' : 'Upcoming') + ' expenses"><thead><tr>'
      + '<th scope="col">Transaction</th><th scope="col">Amount</th><th scope="col" class="date-col">'
      + (paid ? 'Payment status' : 'Due date') + '</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead><tbody>'
      + list.map((expense) => expenseRow(expense, paid)).join('') + '</tbody></table>'
      : '<p class="empty">No ' + (paid ? 'paid' : 'upcoming') + ' expenses.</p>') + '</section>';
}
function expenseActions(expense) {
  const rule = state.schedules.find((item) => item.id === expense.scheduleId);
  let paymentLabel = 'Mark paid: ' + expense.name;
  if (expense.paidOn) {
    paymentLabel = expense.scheduleId ? 'Undo payment for ' + expense.name + ', due ' + displayDate(expense.date)
      : 'Move to upcoming: ' + expense.name;
  }
  return (rule ? iconButton('Edit schedule for ' + expense.name, 'recurring', 'edit', rule.id)
    : iconButton('Edit ' + expense.name, 'expense', 'edit', expense.id))
    + iconButton(paymentLabel, 'toggle-paid', expense.paidOn ? 'redo' : 'done', expense.id, expense.paidOn ? '' : 'check');
}
function expenseRow(expense, paid) {
  const name = escape(expense.name);
  const recurringPayment = paid && Boolean(expense.scheduleId);
  const dateLabel = recurringPayment ? displayMonth(expense.date) + ' paid'
    : paid ? 'Paid ' + displayDate(expense.paidOn) : displayDate(expense.date);
  const scheduledDate = recurringPayment ? '<span class="tx-sub">Due ' + displayDate(expense.date) + '</span>' : '';
  const overdue = !paid && expense.date < today();
  const dateClass = overdue ? ' overdue' : '';
  return '<tr data-expense="' + escape(expense.id) + '"><td><div class="tx-name"><span class="row-icon">'
    + icon(expenseIcon(expense)) + '</span><div><strong>' + name + '</strong><span class="tx-sub">'
    + expense.category + (expense.scheduleId ? ' · Recurring' : '') + '</span><span class="tx-sub mobile-date' + dateClass + '">' + dateLabel
    + (overdue ? ' · overdue' : '') + scheduledDate + '</span></div></div></td><td class="tx-amount">' + pesos(expense.amount)
    + '</td><td class="tx-date date-col' + dateClass + '">' + dateLabel + scheduledDate
    + (overdue ? '<span class="tx-sub overdue">Overdue</span>' : '')
    + '</td><td><div class="row-actions">' + expenseActions(expense) + '</div></td></tr>';
}
function snapshot(full, upcoming, payments) {
  const paid = sum(payments);
  const selected = sum(upcoming.filter((expense) => expense.selected));
  const available = state.salary - paid;
  const left = available - selected;
  const percentage = state.salary ? Math.round(left / state.salary * 100) : null;
  const used = state.salary ? Math.min(100, (paid + selected) / state.salary * 100) : 0;
  const ringText = percentage === null ? '—' : percentage.toLocaleString('en-PH') + '%';
  return '<section class="panel">' + panelHead(full ? 'Salary breakdown' : 'Salary snapshot')
    + '<div class="snapshot"><div class="ring" style="--used:' + used
    + '%"><div class="ring-inner"><strong>' + ringText + '</strong><small>of salary left</small></div></div></div>'
    + summary('Salary', state.salary ? pesos(state.salary) : 'Set your salary')
    + summary('Already paid', pesos(paid))
    + summary('Available after payments', state.salary ? pesos(available) : '—')
    + summary('Selected upcoming bills', pesos(selected))
    + summary('Left after plan', state.salary ? pesos(left) : '—')
    + (full ? '' : '<a class="panel-link" href="#salary">' + icon('chart') + 'Open salary plan</a>') + '</section>';
}
function walletList(editable) {
  const list = editable ? state.wallets : state.wallets.slice(0, 3);
  if (!list.length) return '<p class="empty">No wallets yet.</p>';
  return '<ul class="wallet-list">' + list.map((wallet) =>
    '<li><span class="row-icon green">' + icon('wallet') + '</span><div class="wallet-name"><strong>'
    + escape(wallet.name) + '</strong></div><strong>' + pesos(wallet.amount) + '</strong>'
    + (editable ? iconButton('Edit ' + wallet.name, 'wallet', 'edit', wallet.id) : '') + '</li>').join('') + '</ul>';
}
function overview() {
  const payDate = nextIncome();
  const unpaid = upcomingExpenses();
  const paid = paidExpenses();
  const overdue = unpaid.filter((expense) => expense.date < today()).length;
  return heading('Overview', 'Keep track of what’s due and what’s paid.', button('Add expense', 'expense', 'plus'))
    + '<div class="metrics">'
    + metric('Upcoming expenses', pesos(sum(unpaid)), count(unpaid.length, 'expense') + (overdue ? ' · ' + overdue + ' overdue' : ' to pay'), 'receipt', 'feature')
    + metric('Paid expenses', pesos(sum(paid)), count(paid.length, 'payment') + ' recorded', 'done')
    + metric('Next income', payDate ? displayDate(payDate, true) : 'Set date', payDate ? 'Every ' + count(state.interval, 'day') : 'In Settings', 'calendar')
    + '</div><div class="grid">' + transactions(unpaid, paid) + '<div class="panel-stack">' + snapshot(false, unpaid, paid)
    + '<section class="panel">' + panelHead('Wallet balances') + walletList(false)
    + '<a class="panel-link" href="#wallets">' + icon('wallet') + 'Open wallets</a></section></div></div>';
}
function salaryPage() {
  const expenses = upcomingExpenses();
  const items = expenses.map((expense) => '<label class="selection"><input type="checkbox" data-select="' + escape(expense.id)
    + '"' + (expense.selected ? ' checked' : '') + '><span><strong>' + escape(expense.name)
    + '</strong><small class="tx-sub">Due · ' + displayDate(expense.date)
    + '</small></span><strong>' + pesos(expense.amount) + '</strong></label>').join('');
  return heading('Salary plan', 'Paid expenses are deducted automatically. Choose which upcoming bills to budget for.', button('Edit salary', 'salary', 'edit'))
    + '<div class="grid"><section class="panel">' + panelHead('Expenses in your plan', count(expenses.filter((item) => item.selected).length, 'expense') + ' selected')
    + (items ? '<div class="planner-items">' + items + '</div>' : '<p class="empty">No upcoming expenses to plan for.</p>')
    + '</section>' + snapshot(true, expenses, paidExpenses()) + '</div>';
}
function walletPage() {
  return heading('Wallets', 'Keep a record of the money in each wallet.', button('Add wallet', 'wallet', 'plus'))
    + '<div class="metrics">' + metric('Total balance', pesos(sum(state.wallets)), 'Across ' + count(state.wallets.length, 'wallet'), 'wallet', 'feature')
    + '</div><section class="panel wallet-page">' + panelHead('Your wallets') + walletList(true) + '</section>';
}
function settingsPage() {
  const payDate = nextIncome();
  return heading('Settings', 'Manage your profile and income schedule.')
    + '<div class="grid"><section class="panel">' + panelHead('Profile')
    + '<div class="setting-row"><div><strong>Display name</strong><p>' + escape(state.name) + '</p></div>'
    + button('Edit name', 'profile', 'edit', 'secondary') + '</div></section><section class="panel">'
    + panelHead('Income schedule') + summary('First income date', state.incomeDate ? displayDate(state.incomeDate) : 'Set a date')
    + summary('Repeat interval', 'Every ' + count(state.interval, 'day'))
    + summary('Next income', payDate ? displayDate(payDate) : '—')
    + button('Edit schedule', 'schedule', 'edit', 'secondary') + '</section>' + offlineSettings() + '</div>';
}
function offlineSettings() {
  let detail;
  if (standalone) detail = trackerStatus === 'Backups only'
    ? 'Browser storage is unavailable. Download a backup before closing to keep your changes.'
    : 'This standalone copy keeps records in this browser. Backups can be restored here or in the web app.';
  else detail = offlineReady && trackerStatus !== 'Online only'
    ? 'Offline access is ready on this device. Pending edits sync when you reconnect.'
    : 'Open this tracker online to prepare it for offline use on this device.';
  const conflict = !standalone && trackerRecord.conflict;
  return '<section class="panel offline-panel">' + panelHead('Offline access & backups', detail)
    + (trackerDetail ? '<p class="muted offline-detail">' + escape(trackerDetail) + '</p>' : '')
    + '<div class="backup-actions">' + button('Download backup', 'backup', 'download', 'secondary')
    + button('Restore backup', 'import', 'upload', 'secondary')
    + (!standalone && trackerRecord.draft && !conflict ? button('Sync now', 'reload', 'cloud', 'secondary') : '')
    + (conflict ? button('Review conflict', 'conflict', 'cloud') : '')
    + '</div></section>';
}

function findControl(selector, key) {
  return [...document.querySelectorAll(selector)].find((element) => key(element));
}
function render() {
  const active = document.activeElement;
  const section = view();
  $('navigation').innerHTML = navigation.map(([id, label, symbol]) =>
    '<a class="nav-item" href="#' + id + '"' + (section === id ? ' aria-current="page"' : '') + '>'
    + icon(symbol) + label + '</a>').join('');
  if (active?.matches('.nav-item')) findControl('.nav-item', (el) => el.hash === active.hash)?.focus();
  if (!state) return;
  renderedDay = today();
  $('profile-name').textContent = state.name;
  $('initial').textContent = [...state.name][0].toLocaleUpperCase();
  $('sync').innerHTML = icon('cloud') + escape(trackerStatus);
  $('sync').title = state.updatedAt
    ? 'Last edit ' + new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(state.updatedAt))
    : trackerStatus;
  const syncAlert = trackerRecord.conflict && section !== 'settings'
    ? '<div class="sync-alert"><span>Some edits need a sync decision.</span><a href="#settings">Review in Settings</a></div>'
    : '';
  screen.innerHTML = syncAlert + { overview, calendar: calendarPage, salary: salaryPage, wallets: walletPage, settings: settingsPage }[section]();
  if (active?.dataset.select) {
    findControl('[data-select]', (el) => el.dataset.select === active.dataset.select)?.focus();
  } else if (active?.dataset.action && !dialog.contains(active)) {
    focusAction(active.dataset.action, active.dataset.id);
  }
}
function focusAction(action, id) {
  const target = findControl('#screen [data-action]', (el) => el.dataset.action === action && el.dataset.id === id);
  if (target) target.focus({ preventScroll: true });
  else if (action === 'toggle-paid') focusAction('filter', filter);
}
function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').hidden = false;
  $('notice').textContent = message;
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 5200);
}

async function load({ quiet = false } = {}) {
  if (saving) return;
  saving = true;
  try {
    state = await loadTracker();
    render();
    if (firstLoad) {
      firstLoad = false;
      registerOffline(() => { if (!dialog.open) render(); });
    }
  } catch (error) {
    if (quiet) return;
    const signIn = error.status === 401 && !standalone;
    $('sync').textContent = signIn ? 'Signed out' : 'Connection unavailable';
    screen.innerHTML = '<p role="alert" class="error">' + escape(error.message) + '</p><br>'
      + (signIn ? '<a class="button primary" href="/signin-with-chatgpt?return_to=%2F" target="_top">Continue with ChatGPT</a>'
        : button('Try again', 'reload', null, 'secondary'));
  } finally {
    saving = false;
  }
}
async function save(change) {
  if (!state || saving) return false;
  const next = structuredClone(state);
  change(next);
  saving = true;
  $('sync').textContent = 'Saving…';
  try {
    state = await storeTracker(next);
    render();
    return true;
  } catch (error) {
    render();
    if (dialog.open) {
      $('form-error').textContent = error.message;
      $('form-error').hidden = false;
    } else notify(error.message);
    return false;
  } finally {
    saving = false;
  }
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function field(label, name, value, properties) {
  return '<label class="field">' + label + '<input name="' + name + '" value="' + escape(value) + '" ' + properties + '></label>';
}
const amountField = (label, value, min = '0') => field(label, 'amount', value === '' ? '' : (value / 100).toFixed(2),
  'type="number" inputmode="decimal" min="' + min + '" max="999999999.99" step="0.01" required');
const dateField = (label, name, value, required = true) =>
  field(label, name, value, 'type="date" min="' + MIN_DAY + '" max="' + MAX_DAY + '"' + (required ? ' required' : ''));
const textField = (label, value) => field(label, 'name', value, 'required maxlength="70"');

function billFields(item, date, repeat, frequency = '') {
  const category = item?.category || 'Other';
  return textField('Transaction name', item?.name || '')
    + '<div class="fields-two">' + amountField('Amount (₱)', item?.amount ?? '', '0.01')
    + dateField('Due date', 'date', date) + '</div>'
    + '<label class="field">Category<select name="category">'
    + categories.map((name) => '<option' + (name === category ? ' selected' : '') + '>' + name + '</option>').join('')
    + '</select></label>'
    + (repeat ? '<label class="field">Repeat<select name="frequency">'
      + (repeat === 'optional' ? '<option value="">Does not repeat</option>' : '')
      + Object.entries(BILL_FREQUENCIES).map(([value, label]) => '<option value="' + value + '"'
        + (value === frequency ? ' selected' : '') + '>' + label + '</option>').join('')
      + '</select></label><div id="repeat-end"' + (frequency ? '' : ' hidden') + '>'
      + dateField('End date (optional)', 'endDate', item?.endDate || '', false) + '</div>' : '');
}

function openEditor(type, id, trigger, dateHint = today()) {
  const expense = type === 'expense' && state.expenses.find((item) => item.id === id);
  const rule = type === 'recurring' && state.schedules.find((item) => item.id === id);
  const wallet = type === 'wallet' && state.wallets.find((item) => item.id === id);
  const removalLabel = rule ? 'schedule' : type;
  const definitions = {
    expense: [expense ? 'Edit expense' : 'Add expense', () =>
      billFields(expense, expense?.date || dateHint, !expense?.paidOn && 'optional')
      + '<label id="paid-choice" class="field-check"><input type="checkbox" name="paid"'
      + (expense?.paidOn ? ' checked' : '') + '> Paid</label>'
      + '<div id="paid-date"' + (expense?.paidOn ? '' : ' hidden') + '>'
      + dateField('Paid on', 'paidOn', expense?.paidOn || today(), Boolean(expense?.paidOn)) + '</div>'],
    recurring: [rule ? 'Edit recurring bill' : 'Add recurring bill', () =>
      billFields(rule, rule?.startDate || dateHint, 'required', rule?.frequency || 'monthly')],
    wallet: [wallet ? 'Edit wallet' : 'Add wallet', () => textField('Wallet name', wallet?.name || '') + amountField('Balance (₱)', wallet?.amount ?? '')],
    salary: ['Edit salary', () => amountField('Salary (₱)', state.salary)],
    profile: ['Edit display name', () => textField('Display name', state.name)],
    schedule: ['Edit income schedule', () => dateField('First income date', 'incomeDate', state.incomeDate || today())
      + field('Repeat every (days)', 'interval', state.interval, 'type="number" inputmode="numeric" min="1" max="365" step="1" required')],
  };
  const [title, fields] = definitions[type];
  editing = { type, id, removalLabel, remove: false };
  editorTrigger = trigger;
  $('editor-title').textContent = title;
  $('fields').innerHTML = fields() + (expense || wallet || rule
    ? button('Remove ' + removalLabel, 'confirm-remove', null, 'secondary') : '');
  $('form-error').hidden = true;
  $('save-button').textContent = 'Save';
  $('save-button').className = 'button primary';
  dialog.showModal();
}
function confirmRemoval() {
  editing.remove = true;
  $('editor-title').textContent = 'Remove ' + editing.removalLabel + '?';
  const detail = editing.type === 'recurring' ? 'This removes unpaid occurrences. Paid bills stay in your history.'
    : 'This will permanently remove this ' + editing.type + ' from your tracker.';
  $('fields').innerHTML = '<p class="muted">' + detail + '</p>';
  $('form-error').hidden = true;
  $('save-button').textContent = 'Remove';
  $('save-button').className = 'button danger';
  dialog.querySelector('[data-action="close"]:last-child')?.focus();
}
function setItem(items, id, record) {
  const index = items.findIndex((item) => item.id === id);
  if (index >= 0) items[index] = { ...items[index], ...record };
  else items.push({ id: id || newId(), ...record });
}
function applyForm(next, values, current) {
  const { type, id, remove } = current;
  const amount = Math.round(Number(values.get('amount')) * 100);
  if (remove) {
    if (type === 'expense') next.expenses = next.expenses.filter((item) => item.id !== id);
    if (type === 'wallet') next.wallets = next.wallets.filter((item) => item.id !== id);
    if (type === 'recurring') {
      next.schedules = next.schedules.filter((item) => item.id !== id);
      next.expenses = next.expenses.filter((item) => item.scheduleId !== id || item.paidOn);
    }
  } else if (type === 'recurring' || values.get('frequency')) {
    const rule = {
      id: type === 'recurring' && id ? id : newId(), name: values.get('name').trim(), amount,
      category: values.get('category'), startDate: values.get('date'),
      frequency: values.get('frequency'), endDate: values.get('endDate') || null,
    };
    setItem(next.schedules, rule.id, rule);
    if (type === 'expense') {
      const previous = next.expenses.find((item) => item.id === id);
      next.expenses = next.expenses.filter((item) => item.id !== id);
      if (previous?.selected) {
        saveOccurrence(next, { ...recurringExpense(rule, rule.startDate, new Map()), selected: true });
      }
    } else {
      next.expenses = next.expenses.filter((item) => item.scheduleId !== rule.id || item.paidOn
        || firstOccurrence(rule, item.date) === item.date);
    }
  } else if (type === 'expense') {
    const previous = next.expenses.find((item) => item.id === id);
    const paidOn = values.has('paid') ? values.get('paidOn') : null;
    setItem(next.expenses, id, {
      name: values.get('name').trim(), amount, category: values.get('category'), date: values.get('date'), paidOn,
      selected: previous?.selected ?? !paidOn, scheduleId: undefined,
    });
  } else if (type === 'wallet') {
    setItem(next.wallets, id, { name: values.get('name').trim(), amount });
  } else if (type === 'salary') next.salary = amount;
  else if (type === 'profile') next.name = values.get('name').trim();
  else if (type === 'schedule') {
    next.incomeDate = values.get('incomeDate');
    next.interval = Number(values.get('interval'));
  }
}

function openDataEditor(type, trigger) {
  const descriptions = {
    import: ['Restore backup', '<p>Restoring a backup replaces the records in this tracker. Download a backup of your current records first if you want to keep a copy.</p>'
      + '<label class="field">Tracker backup<input name="backup" type="file" accept=".json,application/json" required></label>', 'Restore'],
    conflict: ['Resolve sync conflict', '<p>Both copies include edits to the same fields. Choose which values to use for those fields. Changes to different fields will be combined.</p>'
      + '<label class="field">Use these values<select name="resolution"><option value="synced">Synced values from the other device</option>'
      + '<option value="offline">Offline values from this device</option></select></label>', 'Sync'],
  };
  const [title, content, submit] = descriptions[type];
  editing = { type };
  editorTrigger = trigger;
  $('editor-title').textContent = title;
  $('fields').innerHTML = content;
  $('form-error').hidden = true;
  $('save-button').textContent = submit;
  $('save-button').className = 'button primary';
  dialog.showModal();
}

async function submitDataEditor(type, values) {
  if (type === 'conflict') {
    $('sync').textContent = 'Syncing…';
    state = await resolveTracker(values.get('resolution') === 'offline');
    render();
    return true;
  }
  const file = values.get('backup');
  if (!file?.size || file.size > 1000000) throw new Error('Choose a valid Finance Tracker backup file under 1 MB.');
  let backup;
  try { backup = JSON.parse(await file.text()); }
  catch { throw new Error('This backup file could not be read.'); }
  if (backup?.format !== 'finance-tracker' || backup.version !== 1 || !validTracker(backup.data)) {
    throw new Error('Choose a backup downloaded from Finance Tracker.');
  }
  $('sync').textContent = 'Restoring…';
  state = await storeTracker(cleanTracker(backup.data));
  render();
  return true;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saving) return;
  const values = new FormData(form);
  let error;
  if (values.has('name') && !values.get('name').trim()) error = 'Enter a name.';
  if (values.get('frequency') && values.get('endDate') && values.get('endDate') < values.get('date')) {
    error = 'Choose an end date on or after the first due date.';
  }
  if (error) {
    $('form-error').textContent = error;
    $('form-error').hidden = false;
    return;
  }
  const current = editing;
  $('save-button').disabled = true;
  $('form-error').hidden = true;
  let success;
  if (['import', 'conflict'].includes(current.type)) {
    saving = true;
    try { success = await submitDataEditor(current.type, values); }
    catch (error) {
      render();
      $('form-error').textContent = error.message;
      $('form-error').hidden = false;
    } finally { saving = false; }
  } else success = await save((next) => applyForm(next, values, current));
  $('save-button').disabled = false;
  if (success) {
    if (!current.remove && values.get('frequency')) {
      filter = 'recurring';
      render();
    } else if (current.type === 'expense' && !current.remove) {
      filter = values.has('paid') ? 'paid' : 'upcoming';
      render();
    }
    dialog.close();
    notify(current.type === 'conflict' ? 'Records synced.' : current.type === 'import' ? 'Backup restored.'
      : current.remove ? 'Removed.' : 'Changes saved.');
  }
});
dialog.addEventListener('close', () => {
  if (editorTrigger) focusAction(editorTrigger.dataset.action, editorTrigger.dataset.id);
  if (document.activeElement === document.body) {
    screen.querySelector('.heading button')?.focus({ preventScroll: true });
  }
});
dialog.addEventListener('cancel', (event) => { if (saving) event.preventDefault(); });

async function togglePaid(id) {
  const item = findExpense(state, id);
  if (!item || saving) return;
  const paidOn = item.paidOn ? null : today();
  const success = await save((next) => {
    const bill = { ...item, paidOn };
    if (!paidOn && item.scheduleId) {
      const rule = next.schedules.find((schedule) => schedule.id === item.scheduleId);
      if (!rule || firstOccurrence(rule, item.date) !== item.date) delete bill.scheduleId;
    }
    saveOccurrence(next, bill);
  });
  if (success) notify(paidOn ? 'Expense marked as paid.' : item.scheduleId ? 'Payment marked as unpaid.' : 'Expense moved to upcoming.');
}
document.addEventListener('click', (event) => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id } = control.dataset;
  if (action === 'reload') { load(); return; }
  if (saving) return;
  if (action === 'backup') { exportTracker(state); return; }
  if (action === 'import' || action === 'conflict') { openDataEditor(action, control); return; }
  if (action === 'close') dialog.close();
  else if (action === 'confirm-remove') confirmRemoval();
  else if (action.startsWith('calendar-')) changeCalendar(action, id);
  else if (action === 'add-expense-on') openEditor('expense', '', control, id);
  else if (action === 'filter') { filter = id; render(); }
  else if (action === 'toggle-paid') togglePaid(id);
  else openEditor(action, id, control);
});
document.addEventListener('change', (event) => {
  const input = event.target;
  if (dialog.contains(input)) {
    if (input.name === 'paid') {
      $('paid-date').hidden = !input.checked;
      form.elements.paidOn.required = input.checked;
    }
    if (input.name === 'frequency') {
      $('repeat-end').hidden = !input.value;
      form.elements.endDate.disabled = !input.value;
      if ($('paid-choice')) {
        $('paid-choice').hidden = Boolean(input.value);
        form.elements.paid.disabled = Boolean(input.value);
        $('paid-date').hidden = Boolean(input.value) || !form.elements.paid.checked;
        form.elements.paidOn.required = !$('paid-date').hidden;
      }
    }
  }
  const id = input.dataset.select;
  if (!id) return;
  const item = findExpense(state, id);
  if (!item || item.paidOn) return;
  if (saving) { input.checked = item.selected; return; }
  const selected = input.checked;
  save((next) => { saveOccurrence(next, { ...item, selected }); });
});
screen.addEventListener('pointerdown', (event) => {
  const row = event.target.closest('[data-expense]');
  if (event.pointerType !== 'touch' || !row || event.target.closest('button')) return;
  pointerStart = { x: event.clientX, y: event.clientY, pointer: event.pointerId, id: row.dataset.expense };
  screen.setPointerCapture(event.pointerId);
});
screen.addEventListener('pointerup', (event) => {
  if (!pointerStart || pointerStart.pointer !== event.pointerId) return;
  const { x, y, id } = pointerStart;
  pointerStart = null;
  if (event.clientX - x > 65 && Math.abs(event.clientY - y) < 30 && filter === 'upcoming') togglePaid(id);
});
screen.addEventListener('pointercancel', () => { pointerStart = null; });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
function refreshTracker() {
  if (document.hidden || !state || saving || dialog.open) return;
  if (renderedDay !== today()) render();
  if (!standalone) load({ quiet: true });
}
window.addEventListener('online', refreshTracker);
window.addEventListener('offline', () => {
  if (standalone || !state || saving) return;
  setTrackerStatus(trackerRecord.draft ? 'Offline · edits pending' : 'Offline');
  if (!dialog.open) render();
});
document.addEventListener('visibilitychange', refreshTracker);
render();
load();
