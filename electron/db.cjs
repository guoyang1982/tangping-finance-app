const path = require('path');
const fs = require('fs');
const os = require('os');
const Database = require('better-sqlite3');

function getDbPath() {
  const home = os.homedir();
  const appDir = path.join(home, '.tangping-finance');
  fs.mkdirSync(appDir, { recursive: true });
  return path.join(appDir, 'data.sqlite3');
}

const db = new Database(getDbPath());

db.exec('PRAGMA foreign_keys = ON;');

const schema = `
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'CNY',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS recurring_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    cron TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (account_id) REFERENCES accounts(id)
  );

  CREATE TABLE IF NOT EXISTS pension_profile (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    city TEXT NOT NULL,
    contribution_years INTEGER NOT NULL,
    base_salary REAL NOT NULL,
    retire_age INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS fire_profile (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lifestyle TEXT NOT NULL,
    annual_spending REAL NOT NULL,
    safe_withdrawal_rate REAL NOT NULL,
    inflation_rate REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

db.exec(schema);

module.exports = db;

