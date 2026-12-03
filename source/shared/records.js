const TRACKER_CATEGORIES = ['Utilities', 'Subscriptions', 'Food', 'Transport', 'Shopping', 'Other'];
const BILL_FREQUENCIES = {
  daily: 'Daily',
  weekly: 'Weekly',
  fortnightly: 'Every two weeks',
  monthly: 'Monthly',
  yearly: 'Yearly',
};
const MAX_AMOUNT = 99999999999;
const TRACKER_LIMIT_MESSAGE = 'Check your entries. The tracker supports up to 500 expense records, 100 recurring schedules and 100 wallets.';
const validAmount = (amount) => Number.isSafeInteger(amount) && amount >= 0 && amount <= MAX_AMOUNT;
const validText = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01') return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function uniqueItems(items, limit, valid) {
  return Array.isArray(items) && items.length <= limit
    && items.every((item) => item && validText(item.id, 64) && valid(item))
    && new Set(items.map((item) => item.id)).size === items.length;
}

const validScheduleId = (id) => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
const occurrenceId = (id, date) => 'repeat-' + id + '-' + date;
const validBill = (bill) => validText(bill.name, 70) && validAmount(bill.amount) && bill.amount > 0
  && TRACKER_CATEGORIES.includes(bill.category);

function validTracker(state) {
  if (!state || !validText(state.name, 70) || !validAmount(state.salary)
      || (state.incomeDate !== null && !validDate(state.incomeDate)) || !Number.isSafeInteger(state.interval)
      || state.interval < 1 || state.interval > 365) return false;
  return uniqueItems(state.wallets, 100, (wallet) =>
    validText(wallet.name, 70) && validAmount(wallet.amount))
    && uniqueItems(state.expenses, 500, (expense) => validBill(expense)
      && validDate(expense.date) && (expense.paidOn === null || validDate(expense.paidOn))
      && typeof expense.selected === 'boolean'
      && (expense.scheduleId === undefined || (validScheduleId(expense.scheduleId)
        && expense.id === occurrenceId(expense.scheduleId, expense.date))))
    && (state.schedules === undefined || uniqueItems(state.schedules, 100, (schedule) =>
      validScheduleId(schedule.id) && validBill(schedule) && validDate(schedule.startDate)
      && typeof schedule.frequency === 'string' && Object.hasOwn(BILL_FREQUENCIES, schedule.frequency)
      && (schedule.endDate === null || (validDate(schedule.endDate) && schedule.endDate >= schedule.startDate))));
}

function cleanTracker(state) {
  const { name, salary, incomeDate, interval, wallets, expenses, schedules = [], updatedAt } = state;
  return {
    name, salary, incomeDate, interval,
    updatedAt: typeof updatedAt === 'string' && Number.isFinite(Date.parse(updatedAt)) ? updatedAt : null,
    wallets: wallets.map(({ id, name, amount }) => ({ id, name, amount })),
    expenses: expenses.map(({ id, name, amount, date, category, paidOn, selected, scheduleId }) =>
      ({ id, name, amount, date, category, paidOn, selected, ...(scheduleId ? { scheduleId } : {}) })),
    schedules: schedules.map(({ id, name, amount, category, startDate, frequency, endDate }) =>
      ({ id, name, amount, category, startDate, frequency, endDate })),
  };
}
