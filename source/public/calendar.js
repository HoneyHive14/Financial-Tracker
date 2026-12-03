const calendarDayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
let calendarSelection = null;
const selectedCalendarDay = () => calendarSelection ?? today();

function calendarEntries(data, first, last) {
  const days = new Map();
  function add(date, entry) {
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(entry);
  }
  if (data.incomeDate) {
    for (let date = intervalDate(data.incomeDate, data.interval, first); date && date <= last;
        date = dayAt(dayNumber(date) + data.interval)) {
      add(date, { type: 'payday' });
    }
  }
  for (const expense of data.expenses) {
    if ((!expense.scheduleId || expense.paidOn) && expense.date >= first && expense.date <= last) {
      add(expense.date, { type: expense.paidOn ? 'paid' : 'bill', expense });
    }
  }
  const saved = expensesById(data);
  for (const rule of data.schedules) {
    let from = first;
    while (from) {
      const date = firstOccurrence(rule, from);
      if (!date || date > last) break;
      const expense = recurringExpense(rule, date, saved);
      if (!expense.paidOn) add(date, { type: 'bill', expense });
      from = dayAt(dayNumber(date) + 1);
    }
  }
  return days;
}

const calendarTypes = { payday: 'Payday', bill: 'Due', paid: 'Paid' };

function calendarCell(date, entries, selected, currentDay) {
  const types = Object.keys(calendarTypes).filter((type) => entries.some((entry) => entry.type === type));
  const label = calendarDayFormat.format(dayNumber(date) * DAY_MS)
    + types.map((type) => ', ' + (type === 'payday' ? 'payday'
      : entries.filter((entry) => entry.type === type).length + ' ' + (type === 'bill' ? 'due' : 'paid'))).join('');
  const markers = types.map((type) => '<span class="calendar-marker ' + type + '"><span>'
    + calendarTypes[type] + '</span></span>').join('');
  return '<button class="calendar-day" type="button" data-action="calendar-day" data-id="' + date
    + '" aria-label="' + escape(label) + '" aria-pressed="' + (date === selected) + '"'
    + (date === currentDay ? ' aria-current="date"' : '') + '><span class="calendar-number">' + Number(date.slice(8))
    + '</span><span class="calendar-markers" aria-hidden="true">' + markers + '</span></button>';
}

function calendarAgenda(date, entries) {
  const title = calendarDayFormat.format(dayNumber(date) * DAY_MS);
  const list = entries.map(({ type, expense }) => {
    if (type === 'payday') return '<li><span class="row-icon green">' + icon('calendar')
      + '</span><div class="agenda-name"><strong>Payday</strong><span class="tx-sub">Income schedule</span></div></li>';
    const details = expense.paidOn ? 'Paid ' + displayDate(expense.paidOn, true) : 'Bill due';
    const rule = state.schedules.find((item) => item.id === expense.scheduleId);
    return '<li><span class="row-icon' + (expense.paidOn ? ' green' : '') + '">'
      + icon(expense.paidOn ? 'done' : expenseIcon(expense)) + '</span><div class="agenda-name"><strong>'
      + escape(expense.name) + '</strong><span class="tx-sub">' + details + (rule ? ' · ' + BILL_FREQUENCIES[rule.frequency] : '')
      + '</span></div><strong class="agenda-amount">' + pesos(expense.amount) + '</strong>'
      + '<div class="row-actions">' + expenseActions(expense) + '</div></li>';
  }).join('');
  return '<section class="panel"><div class="panel-head"><h2>' + escape(title) + '</h2></div>'
    + (list ? '<ul class="agenda-list">' + list + '</ul>' : '<p class="empty">No paydays or bills scheduled.</p>') + '</section>';
}

function calendarPage() {
  const currentDay = today();
  const selected = selectedCalendarDay();
  const month = monthNumber(selected);
  const first = monthDay(month, 1);
  const last = monthDay(month, 31);
  const entries = calendarEntries(state, first, last);
  const offset = new Date(dayNumber(first) * DAY_MS).getUTCDay();
  const payDate = nextIncome(currentDay);
  const nextBill = [...state.expenses.filter((expense) => !expense.scheduleId && !expense.paidOn && expense.date >= currentDay),
    ...nextRecurringBills(state, currentDay)].sort((a, b) => a.date.localeCompare(b.date))[0];
  const monthLabel = displayMonth(first);
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const columns = weekdays.map((day) => '<abbr class="calendar-weekday" title="' + day + '">' + day.slice(0, 3) + '</abbr>').join('');
  const blanks = '<span class="calendar-blank" aria-hidden="true"></span>';
  let cells = blanks.repeat(offset);
  const monthLength = Number(last.slice(8));
  for (let day = 1; day <= monthLength; day += 1) {
    const date = first.slice(0, 8) + String(day).padStart(2, '0');
    cells += calendarCell(date, entries.get(date) ?? [], selected, currentDay);
  }
  cells += blanks.repeat((7 - (offset + monthLength) % 7) % 7);
  return heading('Calendar', 'See when you’ll get paid and when your bills are due.',
    button('Add expense', 'add-expense-on', 'plus', 'primary', selected))
    + '<div class="metrics calendar-metrics">'
    + metric('Next payday', payDate ? displayDate(payDate) : 'Set your payday',
      payDate ? 'Every ' + count(state.interval, 'day') : '<a href="#settings">Set up your income schedule</a>', 'calendar', 'feature')
    + metric('Next bill', nextBill ? displayDate(nextBill.date) : 'No upcoming bills',
      nextBill ? escape(nextBill.name) + ' · ' + pesos(nextBill.amount) : 'Add an expense to schedule a bill', 'receipt')
    + '</div><section class="panel calendar-panel" aria-labelledby="calendar-month">'
    + '<div class="calendar-header"><h2 id="calendar-month" aria-live="polite">' + escape(monthLabel) + '</h2>'
    + '<div class="calendar-controls" aria-label="Calendar navigation">'
    + '<button class="button secondary" type="button" data-action="calendar-prev" data-id="" aria-label="Previous month"'
    + (monthDay(month - 1, 1) ? '' : ' disabled') + '>Previous</button>'
    + button('Today', 'calendar-today', null, 'secondary')
    + '<button class="button secondary" type="button" data-action="calendar-next" data-id="" aria-label="Next month"'
    + (monthDay(month + 1, 1) ? '' : ' disabled') + '>Next</button></div></div>'
    + '<div class="calendar-grid">' + columns + cells + '</div>'
    + '<div class="calendar-legend" aria-label="Calendar legend">'
    + Object.entries(calendarTypes).map(([type, label]) => '<span class="calendar-marker ' + type + '">' + label + '</span>').join('')
    + '</div></section>' + calendarAgenda(selected, entries.get(selected) ?? []);
}

function changeCalendar(action, date) {
  if (action === 'calendar-day') calendarSelection = date;
  else if (action === 'calendar-today') calendarSelection = null;
  else {
    const month = monthNumber(selectedCalendarDay());
    calendarSelection = monthDay(month + (action === 'calendar-prev' ? -1 : 1), 1);
  }
  render();
}
