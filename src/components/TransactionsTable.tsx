import { Search, ShieldCheck, AlertTriangle, ArrowUpDown, Inbox, ExternalLink, BadgeCheck } from 'lucide-react';
import { useState, useMemo } from 'react';
import { keccak256, toUtf8Bytes } from 'ethers';
import type { TransactionDirection, TransactionWithAlert } from '@/lib/types';
import {
  canonicalPaymentHash,
  getContractAddress,
  paymentAuditPayload,
  verifyPaymentOnChain,
} from '@/lib/blockchain';

interface TransactionsTableProps {
  transactions: TransactionWithAlert[];
}

type SortKey = 'created_at' | 'amount' | 'risk_score';
type DirectionFilter = 'all' | TransactionDirection;

export default function TransactionsTable({ transactions }: TransactionsTableProps) {
  const [query, setQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [verification, setVerification] = useState<Record<string, string>>({});

  async function verifyTransaction(transaction: TransactionWithAlert) {
    if (!transaction.audit_hash) return;
    setVerification((current) => ({ ...current, [transaction.id]: 'Checking…' }));
    try {
      const proof = await verifyPaymentOnChain(transaction.audit_hash);
      const matchesLocalRecord = canonicalPaymentHash(paymentAuditPayload(transaction)) === transaction.audit_hash;
      if (!proof) {
        setVerification((current) => ({ ...current, [transaction.id]: 'Not found on chain' }));
      } else if (
        !matchesLocalRecord ||
        proof.transactionIdHash !== keccak256(toUtf8Bytes(transaction.transaction_id)) ||
        proof.riskScore !== transaction.risk_score ||
        proof.status !== (transaction.status === 'safe' ? 0 : 1) ||
        proof.chainId !== transaction.audit_chain_id ||
        proof.submittedBy.toLowerCase() !== transaction.audit_wallet_address?.toLowerCase() ||
        getContractAddress().toLowerCase() !== transaction.audit_contract_address?.toLowerCase()
      ) {
        setVerification((current) => ({ ...current, [transaction.id]: 'Mismatch: record may have changed' }));
      } else {
        setVerification((current) => ({ ...current, [transaction.id]: 'Verified on chain' }));
      }
    } catch (error) {
      setVerification((current) => ({
        ...current,
        [transaction.id]: error instanceof Error ? error.message : 'Verification failed.',
      }));
    }
  }

  const filtered = useMemo(() => {
    let rows = [...transactions];
    if (directionFilter !== 'all') {
      rows = rows.filter((t) => t.status === 'safe' && t.direction === directionFilter);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      rows = rows.filter(
        (t) =>
          t.transaction_id.toLowerCase().includes(q) ||
          t.customer_user_id.toLowerCase().includes(q) ||
          (t.sender_email ?? '').toLowerCase().includes(q) ||
          (t.recipient_email ?? '').toLowerCase().includes(q) ||
          t.location.toLowerCase().includes(q),
      );
    }
    rows.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [transactions, directionFilter, query, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  return (
    <div className="rounded-2xl glass p-5 shadow-card sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-slate-100">Transaction History</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input-field pl-9 py-2 text-xs sm:w-56"
              placeholder="Search ID, account, location…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex rounded-lg bg-ink-900/60 p-0.5">
            {(['all', 'sent', 'received'] as DirectionFilter[]).map((direction) => (
              <button
                key={direction}
                onClick={() => setDirectionFilter(direction)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition ${
                  directionFilter === direction ? 'bg-brand-500 text-ink-950' : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                {direction}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Inbox className="mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm text-slate-400">
            {transactions.length === 0 ? 'No transactions submitted yet.' : 'No transactions match your filters.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink-700/40 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3 font-medium">Transaction</th>
                <th className="px-3 py-3 font-medium">Type</th>
                <th className="px-3 py-3 font-medium">Account</th>
                <th className="px-3 py-3 font-medium">
                  <button onClick={() => toggleSort('amount')} className="inline-flex items-center gap-1 hover:text-slate-300">
                    Amount <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-medium">Location</th>
                <th className="px-3 py-3 font-medium">
                  <button onClick={() => toggleSort('risk_score')} className="inline-flex items-center gap-1 hover:text-slate-300">
                    Risk <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Blockchain audit</th>
                <th className="px-3 py-3 font-medium">
                  <button onClick={() => toggleSort('created_at')} className="inline-flex items-center gap-1 hover:text-slate-300">
                    Time <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800/60">
              {filtered.map((t) => (
                <tr key={t.id} className="group transition hover:bg-ink-800/30">
                  <td className="px-3 py-3 font-mono text-xs text-slate-200">{t.transaction_id}</td>
                  <td className="px-3 py-3">
                    <span className={`chip ${t.status === 'suspicious' ? 'bg-amber-500/15 text-amber-300' : t.direction === 'sent' ? 'bg-sky-500/15 text-sky-300' : 'bg-violet-500/15 text-violet-300'}`}>
                      {t.status === 'suspicious' ? 'Blocked attempt' : t.direction === 'sent' ? 'Sent' : 'Received'}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-400">
                    {t.direction === 'sent' ? t.recipient_email ?? t.customer_user_id : t.sender_email ?? 'Unknown sender'}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-200">
                    \u20B9{t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-300">{t.location}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-700/60">
                        <div
                          className={`h-full rounded-full ${t.risk_score >= 80 ? 'bg-red-400' : t.risk_score >= 50 ? 'bg-amber-400' : 'bg-brand-400'}`}
                          style={{ width: `${t.risk_score}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-slate-300">{t.risk_score}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {t.status === 'safe' ? (
                      <span className="chip bg-emerald-500/15 text-emerald-300">
                        <ShieldCheck className="h-3 w-3" /> Safe
                      </span>
                    ) : (
                      <span className="chip bg-amber-500/15 text-amber-300">
                        <AlertTriangle className="h-3 w-3" /> Blocked · suspicious
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {new Date(t.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    {t.audit_hash ? (
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => { void verifyTransaction(t); }}
                          className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" /> Verify
                        </button>
                        {t.chain_transaction_hash && Number(t.audit_chain_id) === 11155111 && (
                          <a
                            href={`https://sepolia.etherscan.io/tx/${t.chain_transaction_hash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1 text-slate-400 hover:text-slate-200"
                          >
                            Explorer <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {verification[t.id] && (
                          <p className={verification[t.id].startsWith('Verified') ? 'text-emerald-300' : 'text-amber-300'}>
                            {verification[t.id]}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500">Not anchored</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
