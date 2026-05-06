const {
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
} = require('./repositories.cjs');

// Multi-account management API
function apiCreateAccount(payload) {
  return createAccount(payload);
}

function apiEditAccount(payload) {
  return updateAccount(payload);
}

function apiDeactivateAccount(id) {
  deactivateAccount(id);
}

function apiListAccountsWithBalance() {
  const accounts = listAccounts();
  return accounts.map((acc) => ({
    ...acc,
    balance: getAccountBalance(acc.id),
  }));
}

// Bookkeeping API
function apiAddTransaction(payload) {
  return createTransaction(payload);
}

function apiListTransactions(params = {}) {
  return listTransactions(params);
}

function apiListTransactionsForAccount({ accountId, page, pageSize }) {
  return listTransactionsByAccount({ accountId, page, pageSize });
}

// Recurring rules API
function apiCreateRecurringRule(payload) {
  return createRecurringRule(payload);
}

function apiListRecurringRules(params = {}) {
  return listRecurringRules(params);
}

function apiUpdateRecurringRule(payload) {
  return updateRecurringRule(payload);
}

function apiDeleteRecurringRule(id) {
  return deleteRecurringRule(id);
}

function apiGenerateTransactionsFromRules(nowIso) {
  return generateTransactionsFromRules(nowIso);
}

module.exports = {
  apiCreateAccount,
  apiEditAccount,
  apiDeactivateAccount,
  apiListAccountsWithBalance,
  apiAddTransaction,
  apiListTransactions,
  apiListTransactionsForAccount,
  apiCreateRecurringRule,
  apiListRecurringRules,
  apiUpdateRecurringRule,
  apiDeleteRecurringRule,
  apiGenerateTransactionsFromRules,
};

