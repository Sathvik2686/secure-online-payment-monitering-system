import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, LogOut, Loader2, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { createDemoTransaction, getUserDemoTransactions, subscribeToDemoDatabase } from '@/lib/demoDb';
import { saveTransactionAudit } from '@/lib/demoDb';
import { getErrorMessage } from '@/lib/errors';
import {
  anchorPaymentOnChain,
  canonicalPaymentHash,
  getContractAddress,
  isWalletAvailable,
  paymentAuditPayload,
} from '@/lib/blockchain';
import type {
  Transaction,
  TransactionWithAlert,
  RiskResult,
} from '@/lib/types';
import MetricCards from './MetricCards';
import TransactionForm from './TransactionForm';
import TransactionsTable from './TransactionsTable';

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [activityNotice, setActivityNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setTransactions(user ? await getUserDemoTransactions(user.id) : []);
      setDataError(null);
    } catch (error) {
      setDataError(getErrorMessage(error, 'Could not load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
    return subscribeToDemoDatabase(() => { void loadData(); });
  }, [loadData]);

  const enriched: TransactionWithAlert[] = transactions;

  const completedTransactions = transactions.filter((t) => t.status === 'safe');
  const suspicious = transactions.filter((t) => t.status === 'suspicious').length;
  const safe = completedTransactions.length;
  const totalVolume = completedTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
  const avgRisk = transactions.length
    ? transactions.reduce((sum, t) => sum + t.risk_score, 0) / transactions.length
    : 0;
  const sent = completedTransactions.filter((t) => t.direction === 'sent').length;
  const received = completedTransactions.filter((t) => t.direction === 'received').length;

  async function handleSubmit(input: {
    transaction_id: string;
    customer_user_id: string;
    recipient_email: string;
    amount: number;
    location: string;
    risk: RiskResult;
  }) {
    if (!user) throw new Error('Sign in before creating a transaction.');
    setActivityNotice(null);
    const transaction = await createDemoTransaction(user.id, input);
    setTransactions(await getUserDemoTransactions(user.id));
    if (transaction.status === 'suspicious') {
      setActivityNotice(
        `Blocked suspicious attempt (risk ${transaction.risk_score}/100). It is recorded for review, but the recipient cannot see it and it was not anchored on-chain.`,
      );
      return;
    }
    if (!getContractAddress()) {
      setActivityNotice('Transaction saved. Blockchain anchoring is not configured; deploy the contract and set VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS.');
      return;
    }
    if (!isWalletAvailable()) {
      setActivityNotice('Transaction saved, but not anchored: install a browser wallet such as MetaMask.');
      return;
    }
    try {
      const recordHash = canonicalPaymentHash(paymentAuditPayload(transaction));
      const anchor = await anchorPaymentOnChain({
        transactionId: transaction.transaction_id,
        recordHash,
        riskScore: transaction.risk_score,
        status: transaction.status,
      });
      await saveTransactionAudit(transaction.id, anchor);
      setActivityNotice(`Blockchain audit anchored. Transaction hash: ${anchor.transactionHash}`);
      setTransactions(await getUserDemoTransactions(user.id));
    } catch (error) {
      setActivityNotice(
        `Transaction was saved, but blockchain anchoring failed: ${error instanceof Error ? error.message : 'Unknown wallet or network error.'}`,
      );
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-950">
        <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-950 bg-grid">
      <header className="sticky top-0 z-20 border-b border-ink-800/60 bg-ink-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/15 ring-1 ring-brand-400/30">
              <ShieldCheck className="h-5 w-5 text-brand-300" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-50">
                Sentinel<span className="text-gradient">Pay</span>
              </p>
              <p className="text-[10px] text-slate-500">Personal Payment Activity</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-slate-300">{user?.email}</p>
              <p className="text-[10px] text-slate-500">User Account</p>
            </div>
            <button
              onClick={signOut}
              className="btn-ghost !px-3 !py-2"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {dataError && (
          <p className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            Could not load transactions: {dataError}
          </p>
        )}
        {activityNotice && (
          <p className="mb-5 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-100">
            {activityNotice}
          </p>
        )}
        <div className="mb-5 rounded-xl border border-sky-400/20 bg-sky-500/5 px-4 py-3 text-sm text-sky-100">
          <strong>Prototype notice:</strong> transactions are simulated records. Risk results are rule-based
          indicators—not proof of fraud or a guarantee that a payment is safe. No money is transferred.
        </div>
        <div className="mb-6 animate-fade-up">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-50 sm:text-2xl">My Payment Activity</h1>
            <span className="chip bg-brand-500/15 text-brand-300">User</span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Record simulated transfers, review risk estimates, and track your sent and received activity.
          </p>
        </div>

        <div className="mb-6 animate-fade-up" style={{ animationDelay: '40ms' }}>
          <MetricCards
            total={transactions.length}
            suspicious={suspicious}
            safe={safe}
            sent={sent}
            received={received}
            totalVolume={totalVolume}
            avgRisk={avgRisk}
          />
        </div>

        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl border border-sky-400/15 bg-sky-500/5 p-4">
              <div>
                <p className="text-xs text-slate-400">Sent transactions</p>
                <p className="mt-1 text-xl font-bold text-slate-100">{sent}</p>
              </div>
              <ArrowUpRight className="h-6 w-6 text-sky-300" />
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-violet-400/15 bg-violet-500/5 p-4">
              <div>
                <p className="text-xs text-slate-400">Received transactions</p>
                <p className="mt-1 text-xl font-bold text-slate-100">{received}</p>
              </div>
              <ArrowDownLeft className="h-6 w-6 text-violet-300" />
            </div>
          </div>
          <div className="space-y-6">
            <div className="animate-fade-up" style={{ animationDelay: '80ms' }}>
              <TransactionForm onSubmit={handleSubmit} />
            </div>
            <div className="animate-fade-up" style={{ animationDelay: '120ms' }}>
              <TransactionsTable transactions={enriched} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
