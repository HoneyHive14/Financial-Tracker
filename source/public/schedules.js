const DAY_MS = 86400000;
const MIN_DAY = '1900-01-01';
const MAX_DAY = '9999-12-31';
const dayNumber = (day) => Date.parse(day + 'T00:00:00Z') / DAY_MS;
const monthNumber = (day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
const fixedIntervals = { daily: 1, weekly: 7, fortnightly: 14 };

function dayAt(number) {
  if (number < dayNumber(MIN_DAY) || number > dayNumber(MAX_DAY)) return null;
  return new Date(number * DAY_MS).toISOString().slice(0, 10);
}

function monthDay(month, day) {
  const year = Math.floor(month / 12);
  if (year < 1900 || year > 9999) return null;
  const monthIndex = month % 12;
  const length = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return dayAt(Date.UTC(year, monthIndex, Math.min(day, length)) / DAY_MS);
}

function intervalDate(start, days, from) {
  const anchor = dayNumber(start);
  const steps = Math.max(0, Math.ceil((dayNumber(from) - anchor) / days));
  return dayAt(anchor + steps * days);
}

function firstOccurrence(rule, from) {
  let date;
  if (Object.hasOwn(fixedIntervals, rule.frequency)) {
    date = intervalDate(rule.startDate, fixedIntervals[rule.frequency], from);
  } else {
    const start = monthNumber(rule.startDate);
    const interval = rule.frequency === 'yearly' ? 12 : 1;
    const steps = Math.max(0, Math.floor((monthNumber(from) - start) / interval));
    const month = start + steps * interval;
    const day = Number(rule.startDate.slice(8));
    date = monthDay(month, day);
    if (date && date < from) date = monthDay(month + interval, day);
  }
  return date && (!rule.endDate || date <= rule.endDate) ? date : null;
}

function recurringExpense(rule, date, saved) {
  const id = occurrenceId(rule.id, date);
  const previous = saved.get(id);
  if (previous?.paidOn) return previous;
  return { id, scheduleId: rule.id, name: rule.name, amount: rule.amount, category: rule.category,
    date, paidOn: null, selected: previous?.selected ?? false };
}

function nextRecurringBill(rule, from, saved) {
  while (from) {
    const date = firstOccurrence(rule, from);
    if (!date) return null;
    const bill = recurringExpense(rule, date, saved);
    if (!bill.paidOn) return bill;
    from = dayAt(dayNumber(date) + 1);
  }
  return null;
}

function expensesById(data) {
  return new Map(data.expenses.map((expense) => [expense.id, expense]));
}

function nextRecurringBills(data, from) {
  const saved = expensesById(data);
  return data.schedules.map((rule) => nextRecurringBill(rule, from ?? rule.startDate, saved)).filter(Boolean);
}

function findExpense(data, id) {
  const saved = expensesById(data);
  const previous = saved.get(id);
  if (previous && (!previous.scheduleId || previous.paidOn)) return previous;
  const match = /^repeat-([a-f0-9]{32})-(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!match || !validDate(match[2])) return null;
  const rule = data.schedules.find((item) => item.id === match[1]);
  return rule && firstOccurrence(rule, match[2]) === match[2] ? recurringExpense(rule, match[2], saved) : null;
}

function saveOccurrence(data, bill) {
  const index = data.expenses.findIndex((expense) => expense.id === bill.id);
  if (bill.paidOn || bill.selected || !bill.scheduleId) {
    if (index < 0) data.expenses.push(bill);
    else data.expenses[index] = bill;
  } else if (index >= 0) data.expenses.splice(index, 1);
}
