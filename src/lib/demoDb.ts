import { severityForScore } from './risk';
import type {
  Profile,
  RiskResult,
  Transaction,
  TransactionAlert,
  TransactionDirection,
  UserRole,
} from './types';
import { supabase } from './supabase';
import type { ChainAnchor } from './blockchain';

const DATABASE_ENDPOINT = '/api/demo-db';
const DATABASE_CHANGED_EVENT = 'sentinelpay-demo-database-changed';

interface DemoAccount extends Profile {
  password_hash: string;
}

interface DemoDatabase {
  accounts: DemoAccount[];
  transactions: Transaction[];
  alerts: TransactionAlert[];
  active_user_id: string | null;
}

interface CreateTransactionInput {
  transaction_id: string;
  customer_user_id: string;
  recipient_email: string;
  amount: number;
  location: string;
  risk: RiskResult;
}

async function readDatabase(): Promise<DemoDatabase> {
  const response = await fetch(DATABASE_ENDPOINT);
  if (!response.ok) {
    const result = (await response.json()) as { error?: string };
    throw new Error(result.error ?? 'Could not read the project db.json file.');
  }

  const data: unknown = await response.json();
  if (
    typeof data !== 'object' ||
    data === null ||
    !('accounts' in data) ||
    !Array.isArray(data.accounts) ||
    !('transactions' in data) ||
    !Array.isArray(data.transactions) ||
    !('alerts' in data) ||
    !Array.isArray(data.alerts) ||
    !('active_user_id' in data) ||
    (typeof data.active_user_id !== 'string' && data.active_user_id !== null)
  ) {
    throw new Error('The project db.json file has an invalid format.');
  }
  return data as DemoDatabase;
}

async function writeDatabase(database: DemoDatabase): Promise<void> {
  const response = await fetch(DATABASE_ENDPOINT, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(database),
  });
  if (!response.ok) {
    const result = (await response.json()) as { error?: string };
    throw new Error(result.error ?? 'Could not save the project db.json file.');
  }

  window.dispatchEvent(new Event(DATABASE_CHANGED_EVENT));
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel(DATABASE_CHANGED_EVENT);
    channel.postMessage(null);
    channel.close();
  }
}

async function hashPassword(password: string): Promise<string> {
  const encoded = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function publicProfile(account: DemoAccount): Profile {
  return {
    id: account.id,
    email: account.email,
    role: account.role,
    created_at: account.created_at,
  };
}

export async function createDemoAccount(
  email: string,
  password: string,
  role: UserRole,
): Promise<Profile> {
  const normalizedEmail = email.trim().toLowerCase();
  const database = await readDatabase();
  if (database.accounts.some((account) => account.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists in db.json.');
  }

  const account: DemoAccount = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    role,
    created_at: new Date().toISOString(),
    password_hash: await hashPassword(password),
  };
  database.accounts.push(account);
  database.active_user_id = account.id;
  await writeDatabase(database);
  return publicProfile(account);
}

export async function signInDemoAccount(email: string, password: string): Promise<Profile> {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const database = await readDatabase();
  const account = database.accounts.find(
    (candidate) =>
      candidate.email.toLowerCase() === normalizedEmail &&
      candidate.password_hash === passwordHash,
  );
  if (!account) {
    throw new Error('Email or password is incorrect in the local db.json database.');
  }

  database.active_user_id = account.id;
  await writeDatabase(database);
  return publicProfile(account);
}

export async function resetDemoPassword(email: string, password: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const database = await readDatabase();
  const account = database.accounts.find(
    (candidate) => candidate.email.toLowerCase() === normalizedEmail,
  );
  if (!account) {
    throw new Error('No local account was found for that email in db.json.');
  }

  account.password_hash = await hashPassword(password);
  await writeDatabase(database);
}

export async function getActiveDemoProfile(): Promise<Profile | null> {
  const database = await readDatabase();
  const account = database.accounts.find((item) => item.id === database.active_user_id);
  return account ? publicProfile(account) : null;
}

export async function signOutDemoAccount(): Promise<void> {
  const database = await readDatabase();
  database.active_user_id = null;
  await writeDatabase(database);
}

export function subscribeToDemoDatabase(listener: () => void): () => void {
  if (supabase) {
    const client = supabase;
    const channel = client
      .channel('payment-monitoring-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, listener)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transaction_alerts' }, listener)
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }

  const notify = () => listener();
  window.addEventListener(DATABASE_CHANGED_EVENT, notify);

  const channel = 'BroadcastChannel' in window
    ? new BroadcastChannel(DATABASE_CHANGED_EVENT)
    : null;
  channel?.addEventListener('message', notify);

  return () => {
    window.removeEventListener(DATABASE_CHANGED_EVENT, notify);
    channel?.removeEventListener('message', notify);
    channel?.close();
  };
}

export async function getDemoProfiles(): Promise<Profile[]> {
  if (supabase) {
    const { data, error } = await supabase.from('profiles')
      .select('id,email,role,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Profile[];
  }
  const database = await readDatabase();
  return database.accounts
    .map(publicProfile)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getDemoTransactions(): Promise<Transaction[]> {
  if (supabase) {
    const { data, error } = await supabase.from('transactions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as Transaction[]).map((transaction) => ({
      ...transaction,
      amount: Number(transaction.amount),
    }));
  }
  const database = await readDatabase();
  return database.transactions.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getUserDemoTransactions(userId: string): Promise<Transaction[]> {
  if (supabase) {
    const { data, error } = await supabase.from('transactions')
      .select('*')
      .or(`user_id.eq.${userId},recipient_user_id.eq.${userId}`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as Transaction[]).map((transaction) => ({
      ...transaction,
      amount: Number(transaction.amount),
      direction: transaction.recipient_user_id === userId ? 'received' : 'sent',
    }));
  }
  const database = await readDatabase();
  return database.transactions
    .filter((transaction) =>
      transaction.user_id === userId ||
      (transaction.recipient_user_id === userId && transaction.status === 'safe'),
    )
    .map((transaction) => ({
      ...transaction,
      direction: (transaction.recipient_user_id === userId ? 'received' : 'sent') as TransactionDirection,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getDemoAlerts(): Promise<TransactionAlert[]> {
  if (supabase) {
    const { data, error } = await supabase.from('transaction_alerts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as TransactionAlert[];
  }
  const database = await readDatabase();
  return database.alerts.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createDemoTransaction(
  senderId: string,
  input: CreateTransactionInput,
): Promise<Transaction> {
  if (supabase) {
    const { data, error } = await supabase.rpc('send_transaction', {
      p_transaction_id: input.transaction_id,
      p_customer_user_id: input.customer_user_id,
      p_recipient_email: input.recipient_email,
      p_amount: input.amount,
      p_location: input.location,
      p_risk_score: input.risk.score,
      p_status: input.risk.status,
      p_risk_factors: input.risk.risk_factors,
    }).single();
    if (error) throw error;
    return { ...(data as Transaction), amount: Number((data as Transaction).amount) };
  }
  const database = await readDatabase();
  const sender = database.accounts.find((account) => account.id === senderId);
  const recipient = database.accounts.find(
    (account) => account.email.toLowerCase() === input.recipient_email.trim().toLowerCase(),
  );

  if (!sender) throw new Error('Your local demo account could not be found in db.json.');
  if (!recipient) throw new Error('No local account was found for that recipient email.');
  if (recipient.id === senderId) throw new Error('You cannot send a transaction to your own account.');

  const transaction: Transaction = {
    id: crypto.randomUUID(),
    user_id: sender.id,
    transaction_id: input.transaction_id,
    customer_user_id: input.customer_user_id,
    recipient_user_id: recipient.id,
    sender_email: sender.email,
    recipient_email: recipient.email,
    direction: 'sent',
    amount: input.amount,
    location: input.location,
    risk_score: input.risk.score,
    status: input.risk.status,
    risk_factors: input.risk.risk_factors,
    created_at: new Date().toISOString(),
  };
  database.transactions.unshift(transaction);

  if (transaction.status === 'suspicious') {
    const alert: TransactionAlert = {
      id: crypto.randomUUID(),
      transaction_id: transaction.id,
      user_id: sender.id,
      title: `Suspicious transaction ${transaction.transaction_id}`,
      message: `Risk score ${transaction.risk_score}/100. Factors: ${transaction.risk_factors.join('; ')}.`,
      severity: severityForScore(transaction.risk_score),
      is_resolved: false,
      created_at: transaction.created_at,
    };
    database.alerts.unshift(alert);
  }

  await writeDatabase(database);
  return transaction;
}

export async function updateDemoAlert(id: string, resolved: boolean): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('transaction_alerts')
      .update({ is_resolved: resolved })
      .eq('id', id);
    if (error) throw error;
    return;
  }
  const database = await readDatabase();
  const alert = database.alerts.find((item) => item.id === id);
  if (!alert) throw new Error('The alert no longer exists in db.json.');
  alert.is_resolved = resolved;
  await writeDatabase(database);
}

export async function deleteDemoAlert(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('transaction_alerts').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const database = await readDatabase();
  database.alerts = database.alerts.filter((alert) => alert.id !== id);
  await writeDatabase(database);
}

export async function deleteDemoTransaction(id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const database = await readDatabase();
  database.transactions = database.transactions.filter((transaction) => transaction.id !== id);
  database.alerts = database.alerts.filter((alert) => alert.transaction_id !== id);
  await writeDatabase(database);
}

export async function saveTransactionAudit(id: string, anchor: ChainAnchor): Promise<void> {
  if (supabase) {
    const { error } = await supabase.rpc('attach_payment_audit', {
      p_transaction_id: id,
      p_audit_hash: anchor.recordHash,
      p_chain_transaction_hash: anchor.transactionHash,
      p_contract_address: anchor.contractAddress,
      p_chain_id: anchor.chainId,
      p_wallet_address: anchor.walletAddress,
    });
    if (error) throw error;
    return;
  }
  const database = await readDatabase();
  const transaction = database.transactions.find((item) => item.id === id);
  if (!transaction) throw new Error('The local transaction no longer exists.');
  Object.assign(transaction, {
    audit_hash: anchor.recordHash,
    chain_transaction_hash: anchor.transactionHash,
    audit_contract_address: anchor.contractAddress,
    audit_chain_id: anchor.chainId,
    audit_wallet_address: anchor.walletAddress,
  });
  await writeDatabase(database);
}
