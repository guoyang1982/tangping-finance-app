const db = require('./db.cjs');

function mapRowKeys(row) {
  if (!row) return row;
  const mapped = {};
  Object.keys(row).forEach((key) => {
    const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    mapped[camelKey] = row[key];
  });
  return mapped;
}

function mapRows(rows) {
  return rows.map(mapRowKeys);
}

// Accounts repository
function createAccount({ name, type, currency = 'CNY' }) {
  const stmt = db.prepare(
    'INSERT INTO accounts (name, type, currency) VALUES (@name, @type, @currency)'
  );
  const result = stmt.run({ name, type, currency });
  const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(result.lastInsertRowid);
  return mapRowKeys(row);
}

function listAccounts() {
  const rows = db.prepare('SELECT * FROM accounts WHERE is_active = 1 ORDER BY id ASC').all();
  return mapRows(rows);
}

function deactivateAccount(id) {
  db.prepare('UPDATE accounts SET is_active = 0 WHERE id = ?').run(id);
}

function updateAccount({ id, name, type, currency }) {
  const stmt = db.prepare(
    `UPDATE accounts
     SET name = COALESCE(@name, name),
         type = COALESCE(@type, type),
         currency = COALESCE(@currency, currency)
     WHERE id = @id`
  );
  stmt.run({ id, name, type, currency });
  const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  return mapRowKeys(row);
}

// Transactions repository
function createTransaction({ accountId, amount, type, category, occurredAt, note = null }) {
  const stmt = db.prepare(
    `INSERT INTO transactions (account_id, amount, type, category, occurred_at, note)
     VALUES (@accountId, @amount, @type, @category, @occurredAt, @note)`
  );
  const result = stmt.run({ accountId, amount, type, category, occurredAt, note });
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);
  return mapRowKeys(row);
}

function listTransactions({ page = 1, pageSize = 50 }) {
  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `SELECT * FROM transactions
       ORDER BY occurred_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(pageSize, offset);
  return mapRows(rows);
}

function listTransactionsByAccount({ accountId, page = 1, pageSize = 50 }) {
  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `SELECT * FROM transactions
       WHERE account_id = ?
       ORDER BY occurred_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(accountId, pageSize, offset);
  return mapRows(rows);
}

function getAccountBalance(accountId) {
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) AS balance
       FROM transactions
       WHERE account_id = ?`
    )
    .get(accountId);
  return row && row.balance ? row.balance : 0;
}

// Recurring rules repository
function createRecurringRule({
  accountId,
  amount,
  type,
  category,
  description,
  cron,
}) {
  const stmt = db.prepare(
    `INSERT INTO recurring_rules (account_id, amount, type, category, description, cron)
     VALUES (@accountId, @amount, @type, @category, @description, @cron)`
  );
  const result = stmt.run({ accountId, amount, type, category, description, cron });
  const row = db.prepare('SELECT * FROM recurring_rules WHERE id = ?').get(result.lastInsertRowid);
  return mapRowKeys(row);
}

function listRecurringRules({ onlyActive = true } = {}) {
  const sql = onlyActive
    ? 'SELECT * FROM recurring_rules WHERE is_active = 1 ORDER BY id ASC'
    : 'SELECT * FROM recurring_rules ORDER BY id ASC';
  const rows = db.prepare(sql).all();
  return mapRows(rows);
}

function updateRecurringRule({ id, amount, type, category, description, cron, isActive }) {
  const stmt = db.prepare(
    `UPDATE recurring_rules
     SET amount = COALESCE(@amount, amount),
         type = COALESCE(@type, type),
         category = COALESCE(@category, category),
         description = COALESCE(@description, description),
         cron = COALESCE(@cron, cron),
         is_active = COALESCE(@isActive, is_active)
     WHERE id = @id`
  );
  stmt.run({ id, amount, type, category, description, cron, isActive });
  const row = db.prepare('SELECT * FROM recurring_rules WHERE id = ?').get(id);
  return mapRowKeys(row);
}

function deleteRecurringRule(id) {
  db.prepare('DELETE FROM recurring_rules WHERE id = ?').run(id);
}

function generateTransactionsFromRules(nowIso) {
  const now = new Date(nowIso || new Date().toISOString());
  const today = now.toISOString().slice(0, 10);

  const rules = db
    .prepare('SELECT * FROM recurring_rules WHERE is_active = 1')
    .all();

  const created = [];

  for (const rule of rules) {
    // 简化：支持每天(D)、每周(W)、每月(M)三种频率，存放在 cron 字段
    const freq = (rule.cron || '').toUpperCase();
    let shouldGenerate = false;

    if (freq === 'D') {
      shouldGenerate = true;
    } else if (freq === 'W') {
      // 每周一
      shouldGenerate = now.getDay() === 1;
    } else if (freq === 'M') {
      // 每月 1 号
      shouldGenerate = now.getDate() === 1;
    }

    if (!shouldGenerate) continue;

    const occurredAt = `${today}T00:00:00.000Z`;
    const tx = createTransaction({
      accountId: rule.account_id,
      amount: rule.amount,
      type: rule.type,
      category: rule.category,
      occurredAt,
      note: rule.description,
    });

    created.push(tx);
  }

  return created;
}

module.exports = {
  createAccount,
  listAccounts,
  deactivateAccount,
  updateAccount,
  createTransaction,
  listTransactions,
  listTransactionsByAccount,
  getAccountBalance,
  createRecurringRule,
  listRecurringRules,
  updateRecurringRule,
  deleteRecurringRule,
  generateTransactionsFromRules,
};

