const standalone = document.documentElement.hasAttribute('data-standalone');
const storagePrefix = 'finance-tracker/offline/v1/';
let trackerRecord;
let trackerStatus = 'Connecting…';
let trackerDetail = '';
let offlineReady = false;

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(storagePrefix + key)); }
  catch { return null; }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(storagePrefix + key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

const trackerData = (record = trackerRecord) => record.draft ?? record.base;
const ownerKey = (owner) => 'owner/' + owner;
function ownerRecord(owner) {
  const record = readLocal(ownerKey(owner));
  if (!record || record.owner !== owner || !Number.isSafeInteger(record.revision) || record.revision < 0
    || !validTracker(record.base) || (record.draft !== null && !validTracker(record.draft))) return null;
  return { ...record, base: cleanTracker(record.base), draft: record.draft && cleanTracker(record.draft) };
}

function cacheRecord(record) {
  if (standalone) return writeLocal('standalone', trackerData(record));
  const saved = writeLocal(ownerKey(record.owner), record);
  return saved && writeLocal('lastOwner', record.owner);
}

function serverRecord(result) {
  return { owner: result.owner, revision: result.revision, base: result.data ? cleanTracker(result.data) : defaults(), draft: null };
}

class TrackerRequestError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
    this.retryable = status === 0 || [502, 503, 504].includes(status);
  }
}

async function requestTracker(options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    let response;
    try {
      response = await fetch('/api/tracker', { cache: 'no-store', signal: controller.signal, ...options });
    } catch {
      throw new TrackerRequestError('Connection unavailable.');
    }
    if ([502, 503, 504].includes(response.status)) {
      throw new TrackerRequestError('The tracker server is temporarily unavailable.', response.status);
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new TrackerRequestError('Sign in again to connect to your tracker.', 401);
    }
    const result = await response.json();
    if (!response.ok) throw new TrackerRequestError(result.error || 'Could not connect to your tracker.', response.status);
    if (typeof result.owner !== 'string' || !Number.isSafeInteger(result.revision)
      || (result.data !== null && !validTracker(result.data))) {
      throw new TrackerRequestError('Your saved records could not be read.', 422);
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

function mergeTracker(base, local, remote, preferOffline = false) {
  let conflicts = false;
  const equal = (a, b) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);
  function pick(before, offline, saved) {
    if (equal(offline, before)) return saved;
    if (equal(saved, before) || equal(offline, saved)) return offline;
    conflicts = true;
    return preferOffline ? offline : saved;
  }
  function mergeRecords(before, offline, saved, fields) {
    const byId = (list) => new Map(list.map((item) => [item.id, item]));
    const [b, l, r] = [before, offline, saved].map(byId);
    const ids = new Set([...r.keys(), ...l.keys()]);
    const records = [];
    for (const id of ids) {
      const original = b.get(id);
      const edited = l.get(id);
      const synced = r.get(id);
      if (!original || !edited || !synced) {
        const chosen = pick(original, edited, synced);
        if (chosen) records.push(chosen);
      } else {
        const merged = { id };
        for (const field of fields) {
          if (Array.isArray(field)) {
            const values = pick(...[original, edited, synced].map((record) => field.map((key) => record[key])));
            for (const [index, key] of field.entries()) merged[key] = values[index];
          } else merged[field] = pick(original[field], edited[field], synced[field]);
        }
        records.push(merged);
      }
    }
    return records;
  }
  const data = { ...remote };
  for (const field of ['name', 'salary', 'interval', 'incomeDate']) {
    data[field] = pick(base[field], local[field], remote[field]);
  }
  data.wallets = mergeRecords(base.wallets, local.wallets, remote.wallets, ['name', 'amount']);
  data.expenses = mergeRecords(base.expenses, local.expenses, remote.expenses,
    ['name', 'amount', 'date', 'category', 'paidOn', 'selected', 'scheduleId']);
  // Merge date rules together so concurrent edits cannot produce an invalid range.
  data.schedules = mergeRecords(base.schedules ?? [], local.schedules ?? [], remote.schedules ?? [],
    ['name', 'amount', 'category', ['startDate', 'frequency', 'endDate']]);
  return { data, conflicts };
}

function setTrackerStatus(status, detail = '') {
  trackerStatus = status;
  trackerDetail = detail;
}

async function syncTracker(remote, resolution = null) {
  if (!trackerRecord.draft) return;
  const { owner, revision, base, draft } = trackerRecord;
  let latest = remote || { owner, revision, data: base };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (latest.owner !== owner) throw new TrackerRequestError('Switch back to the account that owns these edits.', 403);
    let data = draft;
    if (latest.revision !== revision) {
      const merged = mergeTracker(base, draft, latest.data || defaults(), resolution === 'offline');
      if (merged.conflicts && !resolution) {
        trackerRecord.conflict = true;
        cacheRecord(trackerRecord);
        setTrackerStatus('Sync conflict', 'Some of the same records changed on another device. Review the conflict before syncing.');
        return;
      }
      data = merged.data;
    }
    try {
      const result = await requestTracker({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Tracker-Owner': owner },
        body: JSON.stringify({ revision: latest.revision, data }),
      });
      trackerRecord = serverRecord(result);
      cacheRecord(trackerRecord);
      setTrackerStatus('Synced');
      return;
    } catch (error) {
      if (error.status !== 409 || attempt === 2) throw error;
      latest = await requestTracker();
    }
  }
}

async function loadTracker() {
  if (standalone) {
    const saved = readLocal('standalone');
    trackerRecord = { base: validTracker(saved) ? cleanTracker(saved) : defaults(), draft: null };
    setTrackerStatus(cacheRecord(trackerRecord) ? 'On this device' : 'Backups only');
    return trackerData();
  }
  let server;
  try {
    server = await requestTracker();
  } catch (error) {
    if (!error.retryable) throw error;
    const lastOwner = readLocal('lastOwner');
    trackerRecord = (typeof lastOwner === 'string' && ownerRecord(lastOwner)) || null;
    if (!trackerRecord) throw new Error('Open the tracker online once on this device to set up offline access.');
    setTrackerStatus(trackerRecord.draft ? 'Offline · edits pending' : 'Offline');
    return trackerData();
  }
  const saved = ownerRecord(server.owner);
  trackerRecord = saved?.draft ? saved : serverRecord(server);
  const available = cacheRecord(trackerRecord);
  setTrackerStatus(available ? 'Synced' : 'Online only', available ? '' : 'This browser could not store an offline copy.');
  if (trackerRecord.draft) {
    try { await syncTracker(server); }
    catch (error) {
      setTrackerStatus(error.retryable ? 'Offline · edits pending' : 'Edits pending', error.message);
    }
  }
  return trackerData();
}

async function storeTracker(next) {
  if (!validTracker(next)) throw new Error(TRACKER_LIMIT_MESSAGE);
  const data = cleanTracker({ ...next, updatedAt: new Date().toISOString() });
  if (standalone) {
    trackerRecord = { base: data, draft: null };
    setTrackerStatus(cacheRecord(trackerRecord) ? 'Saved on this device' : 'Backups only');
    return trackerData();
  }
  const previous = trackerRecord;
  trackerRecord = { ...previous, draft: data };
  const durable = cacheRecord(trackerRecord);
  if (!navigator.onLine && durable) {
    setTrackerStatus('Offline · edits pending');
    return trackerData();
  }
  try {
    await syncTracker();
    if (trackerRecord.draft && !durable) throw new Error('This browser could not store the edit. Connect online to try again.');
  } catch (error) {
    if (error.retryable && durable) setTrackerStatus('Offline · edits pending');
    else {
      trackerRecord = previous;
      if (durable) cacheRecord(previous);
      throw error;
    }
  }
  return trackerData();
}

async function resolveTracker(keepOffline) {
  const latest = await requestTracker();
  if (latest.owner !== trackerRecord.owner) throw new Error('Switch back to the account that owns these edits.');
  await syncTracker(latest, keepOffline ? 'offline' : 'synced');
  return trackerData();
}

function exportTracker(data) {
  const blob = new Blob([JSON.stringify({ format: 'finance-tracker', version: 1, data }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Finance-Tracker-' + today() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function registerOffline(onReady) {
  if (standalone || !('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    offlineReady = true;
    onReady();
  } catch { /* The signed-in tracker still works while connected. */ }
}
