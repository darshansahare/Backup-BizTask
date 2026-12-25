import cassandra from 'cassandra-driver';
import { connectCassandra } from '../config/cassandra.js';
import { emitDomainEvent, SOCKET_EVENTS } from './socketService.js';

const { types } = cassandra;
const TABLES = [
  `CREATE TABLE IF NOT EXISTS activity_logs_by_day (
    log_date date, occurred_at timeuuid, logged_at timestamp, user_id text, username text, action text,
    module text, entity_id text, description text, old_value text, new_value text,
    ip_address text, PRIMARY KEY ((log_date), occurred_at)
  ) WITH CLUSTERING ORDER BY (occurred_at DESC)`,
  `CREATE TABLE IF NOT EXISTS activity_logs_by_user_day (
    user_id text, log_date date, occurred_at timeuuid, logged_at timestamp, username text, action text,
    module text, entity_id text, description text, old_value text, new_value text,
    ip_address text, PRIMARY KEY ((user_id, log_date), occurred_at)
  ) WITH CLUSTERING ORDER BY (occurred_at DESC)`,
  `CREATE TABLE IF NOT EXISTS activity_logs_by_module_day (
    module text, log_date date, occurred_at timeuuid, logged_at timestamp, user_id text, username text,
    action text, entity_id text, description text, old_value text, new_value text,
    ip_address text, PRIMARY KEY ((module, log_date), occurred_at)
  ) WITH CLUSTERING ORDER BY (occurred_at DESC)`,
  `CREATE TABLE IF NOT EXISTS activity_logs_by_action_day (
    action text, log_date date, occurred_at timeuuid, logged_at timestamp, user_id text, username text,
    module text, entity_id text, description text, old_value text, new_value text,
    ip_address text, PRIMARY KEY ((action, log_date), occurred_at)
  ) WITH CLUSTERING ORDER BY (occurred_at DESC)`,
  `CREATE TABLE IF NOT EXISTS activity_logs_by_id (
    occurred_at timeuuid PRIMARY KEY, log_date date, logged_at timestamp, user_id text, username text,
    action text, module text, entity_id text, description text, old_value text,
    new_value text, ip_address text
  )`,
];

const SENSITIVE_KEYS = /(?:password|token|secret|privatekey|credential|securebundle|authorization)|^(gpscoordinates|latitude|longitude|photourl|attendancephoto|privatefileurl)$/i;
const text = (value, max = 2000) => value == null ? null : String(value).slice(0, max);
const safeValue = (value, depth = 0) => {
  if (value instanceof Date) return value.toISOString();
  if (value == null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string') return value.slice(0, 4000);
  if (depth >= 3) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => safeValue(item, depth + 1));
  if (typeof value !== 'object') return String(value);
  return Object.fromEntries(Object.entries(value).slice(0, 50)
    .filter(([key]) => !SENSITIVE_KEYS.test(key.replace(/[_\s-]/g, '')))
    .map(([key, item]) => [key, safeValue(item, depth + 1)]));
};
const jsonValue = (value) => {
  if (value == null) return null;
  const serialized = JSON.stringify(safeValue(value));
  return serialized.length <= 16000 ? serialized : JSON.stringify({ truncated: true });
};
import { getOrgDateFromTimestamp, isValidDateString } from '../utils/orgDateTime.js';

const formatDate = (date) => getOrgDateFromTimestamp(date);
const parseTimeUuid = (value) => {
  try { return types.TimeUuid.fromString(value); } catch { return null; }
};
const rowTimestamp = (value) => {
  const uuid = typeof value?.getDate === 'function' ? value : types.TimeUuid.fromString(String(value));
  return uuid.getDate().toISOString();
};
const compareRowsNewestFirst = (left, right) => {
  const leftUuid = typeof left.occurred_at?.getDatePrecision === 'function' ? left.occurred_at : types.TimeUuid.fromString(String(left.occurred_at));
  const rightUuid = typeof right.occurred_at?.getDatePrecision === 'function' ? right.occurred_at : types.TimeUuid.fromString(String(right.occurred_at));
  const leftTime = leftUuid.getDatePrecision();
  const rightTime = rightUuid.getDatePrecision();
  const leftTicks = BigInt(leftTime.date.getTime()) * 10000n + BigInt(leftTime.ticks);
  const rightTicks = BigInt(rightTime.date.getTime()) * 10000n + BigInt(rightTime.ticks);
  if (leftTicks !== rightTicks) return leftTicks > rightTicks ? -1 : 1;
  return Buffer.compare(rightUuid.buffer, leftUuid.buffer);
};
const mapLog = (row) => ({
  id: String(row.occurred_at),
  userId: row.user_id,
  username: row.username,
  action: row.action,
  module: row.module,
  entityId: row.entity_id,
  description: row.description,
  oldValue: row.old_value ? JSON.parse(row.old_value) : null,
  newValue: row.new_value ? JSON.parse(row.new_value) : null,
  ipAddress: row.ip_address,
  timestamp: (row.logged_at instanceof Date ? row.logged_at : new Date(rowTimestamp(row.occurred_at))).toISOString(),
});

let schemaPromise;
const ensureSchema = async () => {
  const client = await connectCassandra();
  if (!schemaPromise) {
    schemaPromise = Promise.all(TABLES.map((query) => client.execute(query)))
      .catch((error) => { schemaPromise = undefined; throw error; });
  }
  await schemaPromise;
  return client;
};

const insertStatement = (table, partitionColumns, columns) => {
  const names = [...partitionColumns, 'log_date', 'occurred_at', ...columns];
  return `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`;
};
const writeProjection = (client, table, partitionColumns, partitionValues, date, id, values) => {
  const columns = ['logged_at', 'user_id', 'username', 'action', 'module', 'entity_id', 'description', 'old_value', 'new_value', 'ip_address']
    .filter((column) => !partitionColumns.includes(column));
  const query = insertStatement(table, partitionColumns, columns);
  const params = [...partitionValues, types.LocalDate.fromString(date), id, ...columns.map((key) => values[key])];
  return { query, params };
};

export const recordActivity = (req, event) => {
  try {
    const userId = req.user?.id;
    if (!userId || !event?.module || !event?.action) return;
    const occurredAt = types.TimeUuid.now();
    const loggedAt = occurredAt.getDate();
    const logDate = formatDate(loggedAt);
    const values = {
      logged_at: loggedAt,
      user_id: text(userId, 128),
      username: text(req.user?.username || req.user?.fullName || req.user?.email || userId, 200),
      action: text(event.action, 100),
      module: text(event.module, 100),
      entity_id: text(event.entityId, 200),
      description: text(event.description, 2000),
      old_value: jsonValue(event.oldValue),
      new_value: jsonValue(event.newValue),
      ip_address: text(req.ip || req.socket?.remoteAddress, 100),
    };
    void (async () => {
      try {
        const client = await ensureSchema();
        const columns = Object.keys(values);
        const baseValues = [types.LocalDate.fromString(logDate), occurredAt, ...columns.map((key) => values[key])];
        const queries = [
          writeProjection(client, 'activity_logs_by_day', [], [], logDate, occurredAt, values),
          writeProjection(client, 'activity_logs_by_user_day', ['user_id'], [values.user_id], logDate, occurredAt, values),
          writeProjection(client, 'activity_logs_by_module_day', ['module'], [values.module], logDate, occurredAt, values),
          writeProjection(client, 'activity_logs_by_action_day', ['action'], [values.action], logDate, occurredAt, values),
          { query: `INSERT INTO activity_logs_by_id (log_date, occurred_at, ${columns.join(', ')}) VALUES (${Array.from({ length: columns.length + 2 }, () => '?').join(', ')})`, params: baseValues },
        ];
        await client.batch(queries, { prepare: true, logged: true });
        emitDomainEvent({
          eventType: SOCKET_EVENTS.ACTIVITY_LOG_CREATED,
          entityId: String(occurredAt),
          actorUserId: values.user_id,
          rooms: ['org:management'],
          summary: { module: values.module, action: values.action },
        });
      } catch (error) {
        console.error('Activity log write failed:', error.message);
      }
    })();
  } catch (error) {
    console.error('Activity log preparation failed:', error.message);
  }
};

const validDate = (value) => isValidDateString(value);
const encodeCursor = (payload) => Buffer.from(JSON.stringify(payload)).toString('base64url');
const decodeCursor = (cursor) => {
  try { return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')); } catch { return null; }
};
const daysBetween = (from, to) => {
  const days = [];
  for (let time = Date.parse(`${to}T00:00:00Z`); time >= Date.parse(`${from}T00:00:00Z`); time -= 86400000) {
    days.push(formatDate(new Date(time)));
  }
  return days;
};

export const listActivityLogs = async (query) => {
  if (query.cursor != null && (typeof query.cursor !== 'string' || query.cursor.length > 2048)) return { error: 'Invalid activity log cursor.' };
  const cursorPayload = query.cursor ? decodeCursor(query.cursor) : null;
  if (query.cursor && !cursorPayload) return { error: 'Invalid activity log cursor.' };
  for (const key of ['from', 'to', 'userId', 'module', 'action', 'limit', 'sort']) {
    if (query[key] != null && typeof query[key] !== 'string') return { error: `${key} must be a single string value.` };
  }
  const from = query.from || cursorPayload?.from || formatDate(new Date(Date.now() - 6 * 86400000));
  const to = query.to || cursorPayload?.to || formatDate(new Date());
  const filters = {
    userId: query.userId?.trim() || cursorPayload?.filters?.userId || '',
    module: query.module?.trim() || cursorPayload?.filters?.module || '',
    action: query.action?.trim() || cursorPayload?.filters?.action || '',
  };
  const sort = query.sort || cursorPayload?.sort || 'desc';
  if (!['asc', 'desc'].includes(sort)) return { error: 'sort must be asc or desc.' };
  if (filters.userId.length > 128 || filters.module.length > 100 || filters.action.length > 100) return { error: 'One or more activity log filters exceed the supported length.' };
  if (!validDate(from) || !validDate(to) || from > to) return { error: 'Use valid from/to dates in YYYY-MM-DD format.' };
  if (daysBetween(from, to).length > 31) return { error: 'Date ranges cannot exceed 31 days.' };
  if (cursorPayload && (cursorPayload.from !== from || cursorPayload.to !== to || cursorPayload.sort !== sort || JSON.stringify(cursorPayload.filters) !== JSON.stringify(filters))) {
    return { error: 'Cursor filters must match the original request.' };
  }
  const limit = query.limit == null ? 50 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return { error: 'limit must be an integer from 1 to 100.' };
  const before = cursorPayload ? parseTimeUuid(cursorPayload.before) : null;
  if (cursorPayload && !before) return { error: 'Invalid activity log cursor.' };

  const projection = filters.userId
    ? { table: 'activity_logs_by_user_day', partition: filters.userId }
    : filters.module
      ? { table: 'activity_logs_by_module_day', partition: filters.module }
      : filters.action
        ? { table: 'activity_logs_by_action_day', partition: filters.action }
        : { table: 'activity_logs_by_day', partition: null };
  const partitionColumn = projection.table === 'activity_logs_by_user_day' ? 'user_id'
    : projection.table === 'activity_logs_by_module_day' ? 'module'
      : projection.table === 'activity_logs_by_action_day' ? 'action' : null;
  const dayResults = await Promise.all(daysBetween(from, to).map(async (day) => {
    const partitionWhere = partitionColumn ? `${partitionColumn} = ? AND log_date = ?` : 'log_date = ?';
    const partitionValues = partitionColumn ? [projection.partition, types.LocalDate.fromString(day)] : [types.LocalDate.fromString(day)];
    const where = before ? `${partitionWhere} AND occurred_at ${sort === 'asc' ? '>' : '<'} ?` : partitionWhere;
    const params = before ? [...partitionValues, before] : partitionValues;
    const statement = `SELECT * FROM ${projection.table} WHERE ${where}${sort === 'asc' ? ' ORDER BY occurred_at ASC' : ''}`;
    let pageState;
    const matches = [];
    do {
      const result = await (await ensureSchema()).execute(statement, params, { prepare: true, fetchSize: 100, pageState });
      for (const row of result.rows) {
        if ((!filters.userId || row.user_id === filters.userId) &&
            (!filters.module || row.module === filters.module) &&
            (!filters.action || row.action === filters.action)) matches.push(row);
      }
      pageState = result.pageState;
    } while (pageState && matches.length < limit + 1);
    return matches;
  }));
  const items = dayResults.flat().sort((left, right) => sort === 'asc'
    ? compareRowsNewestFirst(right, left)
    : compareRowsNewestFirst(left, right));
  const page = items.slice(0, limit);
  const hasMore = items.length > limit;
  return {
    items: page.map(mapLog),
    nextCursor: hasMore ? encodeCursor({ before: String(page[page.length - 1].occurred_at), from, to, filters, sort }) : null,
    from,
    to,
  };
};

export const getActivityLog = async (id) => {
  const occurredAt = parseTimeUuid(id);
  if (!occurredAt) return { error: 'Activity log id must be a valid time UUID.' };
  const client = await ensureSchema();
  const result = await client.execute('SELECT * FROM activity_logs_by_id WHERE occurred_at = ?', [occurredAt], { prepare: true });
  return result.first() ? mapLog(result.first()) : null;
};
