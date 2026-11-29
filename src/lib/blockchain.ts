import {
  BrowserProvider,
  Contract,
  keccak256,
  toUtf8Bytes,
  type ContractTransactionResponse,
  type Eip1193Provider,
} from 'ethers';

const ABI = [
  'function anchorPayment(bytes32 recordHash,bytes32 transactionIdHash,uint8 riskScore,uint8 status) returns (bytes32)',
  'function verifyPayment(bytes32 recordHash) view returns (bytes32 transactionIdHash,address submittedBy,uint8 riskScore,uint8 status,uint64 recordedAt,bool exists)',
  'function getRecordCount() view returns (uint256)',
];

export interface ChainAnchor {
  recordHash: string;
  transactionHash: string;
  contractAddress: string;
  walletAddress: string;
  chainId: number;
}

export interface ChainVerification {
  exists: boolean;
  transactionIdHash: string;
  submittedBy: string;
  riskScore: number;
  status: number;
  recordedAt: number;
  chainId: number;
}

function ethereumProvider(): Eip1193Provider | null {
  return (window as typeof window & { ethereum?: Eip1193Provider }).ethereum ?? null;
}

export function isWalletAvailable(): boolean {
  return Boolean(ethereumProvider());
}

export function getContractAddress(): string {
  return (import.meta.env.VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS as string | undefined)?.trim() || '';
}

async function ensureContractDeployed(provider: BrowserProvider, contractAddress: string, chainId: number): Promise<void> {
  const code = await provider.getCode(contractAddress);
  if (code === '0x') {
    throw new Error(
      `No payment audit contract is deployed at ${contractAddress} on chain ${chainId}. Check the contract address and keep the Hardhat node running.`,
    );
  }
}

function getExpectedChainId(): number {
  const configuredChainId = import.meta.env.VITE_PAYMENT_AUDIT_CHAIN_ID as string | undefined;
  const chainId = Number(configuredChainId);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    throw new Error('Set VITE_PAYMENT_AUDIT_CHAIN_ID to the chain where the audit contract is deployed.');
  }
  return chainId;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function canonicalPaymentHash(input: Record<string, unknown>): string {
  const canonical = stableSerialize(input);
  return keccak256(toUtf8Bytes(canonical));
}

export function paymentAuditPayload(transaction: {
  id: string;
  user_id: string;
  transaction_id: string;
  customer_user_id: string;
  recipient_user_id: string | null;
  amount: number;
  location: string;
  risk_score: number;
  status: 'safe' | 'suspicious';
  risk_factors: string[];
  created_at: string;
}): Record<string, unknown> {
  return {
    id: transaction.id,
    user_id: transaction.user_id,
    transaction_id: transaction.transaction_id,
    customer_user_id: transaction.customer_user_id,
    recipient_user_id: transaction.recipient_user_id,
    amount: transaction.amount,
    location: transaction.location,
    risk_score: transaction.risk_score,
    status: transaction.status,
    risk_factors: transaction.risk_factors,
    created_at: transaction.created_at,
  };
}

export async function connectWallet(): Promise<{ address: string; chainId: number }> {
  const injectedProvider = ethereumProvider();
  if (!injectedProvider) throw new Error('MetaMask or another Ethereum wallet is not installed.');
  const provider = new BrowserProvider(injectedProvider);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== getExpectedChainId()) {
    throw new Error(`Wallet is connected to chain ${network.chainId}; switch to chain ${getExpectedChainId()}.`);
  }
  return { address: await signer.getAddress(), chainId: Number(network.chainId) };
}

export async function anchorPaymentOnChain(input: {
  transactionId: string;
  recordHash: string;
  riskScore: number;
  status: 'safe' | 'suspicious';
}): Promise<ChainAnchor> {
  const injectedProvider = ethereumProvider();
  if (!injectedProvider) throw new Error('MetaMask or another Ethereum wallet is not installed.');
  const contractAddress = getContractAddress();
  if (!contractAddress) throw new Error('Set VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS before anchoring records.');

  const provider = new BrowserProvider(injectedProvider);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== getExpectedChainId()) {
    throw new Error(`Wallet is connected to chain ${network.chainId}; switch to chain ${getExpectedChainId()}.`);
  }
  await ensureContractDeployed(provider, contractAddress, Number(network.chainId));
  const contract = new Contract(contractAddress, ABI, signer);
  const transaction = await contract.anchorPayment(
    input.recordHash,
    keccak256(toUtf8Bytes(input.transactionId)),
    input.riskScore,
    input.status === 'safe' ? 0 : 1,
  ) as ContractTransactionResponse;
  const receipt = await transaction.wait();
  if (!receipt) throw new Error('The blockchain transaction did not return a receipt.');

  return {
    recordHash: input.recordHash,
    transactionHash: receipt.hash,
    contractAddress,
    walletAddress: await signer.getAddress(),
    chainId: Number(network.chainId),
  };
}

export async function verifyPaymentOnChain(recordHash: string): Promise<ChainVerification | null> {
  const injectedProvider = ethereumProvider();
  if (!injectedProvider) throw new Error('MetaMask or another Ethereum wallet is not installed.');
  const contractAddress = getContractAddress();
  if (!contractAddress) throw new Error('Set VITE_PAYMENT_AUDIT_CONTRACT_ADDRESS before verifying records.');

  const provider = new BrowserProvider(injectedProvider);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== getExpectedChainId()) {
    throw new Error(`Wallet is connected to chain ${network.chainId}; switch to chain ${getExpectedChainId()}.`);
  }
  await ensureContractDeployed(provider, contractAddress, Number(network.chainId));
  const contract = new Contract(contractAddress, ABI, provider);
  const [transactionIdHash, submittedBy, riskScore, status, recordedAt, exists] =
    await contract.verifyPayment(recordHash);
  if (!exists) return null;
  return {
    exists: true,
    transactionIdHash: String(transactionIdHash),
    submittedBy: String(submittedBy),
    riskScore: Number(riskScore),
    status: Number(status),
    recordedAt: Number(recordedAt),
    chainId: Number(network.chainId),
  };
}
