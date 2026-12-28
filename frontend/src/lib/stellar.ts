import {
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { getInitialNetwork, networkConfigs, rememberNetwork, type NetworkName } from "./networks";
import { getWalletAdapter, type WalletId } from "./wallets";

const initialConfig = networkConfigs[getInitialNetwork()];
let network: NetworkName = initialConfig.name;
let rpcUrl = initialConfig.rpcUrl;
let passphrase = initialConfig.passphrase;
let contractId = initialConfig.contractId;
let server = new rpc.Server(rpcUrl);

export type Wallet = { address: string; network: string; networkPassphrase: string; walletId?: WalletId };
export type Shipment = {
  id: string;
  status: string;
  supplier: string;
  token: string;
  total_amount: string;
  released_amount: string;
  milestone_count: number;
  open_disputes: number;
  created_at: number;
  secondary_buyer?: string;
  secondary_approval_pending?: boolean;
};
export type Milestone = { index: number; name: string; payment_percent: number; status: string };
export type DisputeEvidence = {
  submitter: string;
  evidence_hash: string;
  evidence_type: string;
  submitted_ledger: number;
};
export type MilestoneSplitPart = { name: string; payment_percent: number };
export type MilestoneSplitProposal = {
  milestone_index: number;
  proposer: string;
  parts: MilestoneSplitPart[];
};
export type ShipmentDetail = {
  id: string;
  status: string;
  buyers: string[];
  supplier: string;
  logistics: string;
  arbiter: string;
  token: string;
  total_amount: string;
  released_amount: string;
  milestone_count: number;
  open_disputes: number;
  created_at: number;
  milestones: Milestone[];
  arbiter: string;
  logistics: string;
  audit_log?: { action: string; caller: string }[];
};
export type CreateShipmentInput = {
  shipmentId: string;
  supplier: string;
  logistics: string;
  arbiter: string;
  token: string;
  totalAmount: string;
  milestoneMode: "Sequential" | "Parallel";
  milestones: { name: string; paymentPercent: number }[];
};
export type ExtensionState = {
  milestoneIndex: number;
  deadline: number;
  pending: { extraLedgers: number; reason: string } | null;
};

function requireContract(): Contract {
  if (!contractId) throw new Error("Set VITE_STELLAR_CONTRACT_ID in frontend/.env.local first.");
  return new Contract(contractId);
}

function scString(value: string) {
  return nativeToScVal(value, { type: "string" });
}

function scAddress(value: string) {
  return nativeToScVal(value, { type: "address" });
}

function scSymbol(value: string) {
  return nativeToScVal(value, { type: "symbol" });
}

export async function connectWallet(walletId: WalletId = "freighter"): Promise<Wallet> {
  const session = await getWalletAdapter(walletId).connect(passphrase, network);
  return { ...session, walletId };
}
function scU32(value: number) {
  return nativeToScVal(value, { type: "u32" });
}

function scI128(value: string) {
  return nativeToScVal(BigInt(value), { type: "i128" });
}

function scSplitParts(parts: MilestoneSplitPart[]) {
  return xdr.ScVal.scvVec(parts.map((part) => xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: scSymbol("name"), val: scString(part.name) }),
    new xdr.ScMapEntry({ key: scSymbol("payment_percent"), val: scU32(part.payment_percent) }),
  ])));
}

// Soroban unit enums decode as `["Variant"]`; flatten them to the variant name.
function enumName(value: unknown): string {
  return Array.isArray(value) ? String(value[0]) : String(value);
}

async function readContract(address: string, method: string, ...args: xdr.ScVal[]): Promise<unknown> {
  const account = await server.getAccount(address);
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(requireContract().call(method, ...args))
    .setTimeout(30)
    .build();
  const simulated = await server.simulateTransaction(transaction);
  if ("error" in simulated) throw new SimulationError(simulated.error);
  const result = simulated.result;
  if (!result) throw new Error("Contract query returned no result.");
  return scValToNative(result.retval);
}

async function invokeContract(wallet: Wallet, label: string, method: string, ...args: xdr.ScVal[]): Promise<string> {
  const account = await server.getAccount(wallet.address);
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(requireContract().call(method, ...args))
    .setTimeout(60)
    .build();
  const simulated = await server.simulateTransaction(transaction);
  if ("error" in simulated) throw new Error(simulated.error);
  const prepared = rpc.assembleTransaction(transaction, simulated).build();
  const signedXdr = await getWalletAdapter(wallet.walletId).sign(prepared.toXDR(), {
    networkPassphrase: passphrase,
    address: wallet.address,
  });
  const signedTransaction = TransactionBuilder.fromXDR(signedXdr, passphrase);
  const submitted = await server.sendTransaction(signedTransaction);
  if (submitted.status === "ERROR") throw new Error("The network rejected the signed transaction.");

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const result = await server.getTransaction(submitted.hash);
    if (result.status === "SUCCESS") return submitted.hash;
    if (result.status === "FAILED") throw new Error(`The ${label} transaction failed on-chain.`);
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
  }
  throw new Error(`Transaction ${submitted.hash} is still pending. Check it on Stellar Expert.`);
}

export let appNetwork = network;
export let configuredContractId = contractId;

/** Switch the active network at runtime (no reload). Callers should reconnect the wallet and re-query. */
export function setActiveNetwork(name: NetworkName) {
  const config = networkConfigs[name];
  network = name;
  rpcUrl = config.rpcUrl;
  passphrase = config.passphrase;
  contractId = config.contractId;
  server = new rpc.Server(rpcUrl);
  appNetwork = network;
  configuredContractId = contractId;
  rememberNetwork(name);
}
export async function getShipmentSummary(address: string, shipmentId: string): Promise<Shipment> {
  return await readContract(address, "get_shipment_summary", scString(shipmentId)) as Shipment;
}

export async function getEscrowBalance(address: string, shipmentId: string): Promise<string> {
  const balance = await readContract(address, "get_escrow_balance", scString(shipmentId));
  return String(balance ?? "0");
}

export async function setShipmentMetadata(
  wallet: Wallet,
  shipmentId: string,
  key: string,
  value: string,
): Promise<string> {
  return invokeContract(
    wallet,
    "metadata",
    "set_shipment_metadata",
    scAddress(wallet.address),
    scString(shipmentId),
    scSymbol(key),
    scString(value),
  );
}

// ---- Buyer vault (vault_ui) ----

export async function getVaultBalance(address: string, token: string): Promise<string> {
  const balance = await readContract(address, "get_vault_balance", scAddress(address), scAddress(token));
  return String(balance);
}

export async function vaultDeposit(wallet: Wallet, token: string, amount: string): Promise<string> {
  return invokeContract(wallet, "vault deposit", "vault_deposit", scAddress(wallet.address), scAddress(token), scI128(amount));
}

export async function vaultWithdraw(wallet: Wallet, token: string, amount: string): Promise<string> {
  return invokeContract(wallet, "vault withdrawal", "vault_withdraw", scAddress(wallet.address), scAddress(token), scI128(amount));
}

// ---- Escrow top-up (topup_escrow) ----

export async function topUpEscrow(wallet: Wallet, shipmentId: string, amount: string): Promise<string> {
  return invokeContract(wallet, "top-up", "top_up_escrow", scAddress(wallet.address), scString(shipmentId), scI128(amount));
}

// ---- Milestones & dispute evidence (evidence_upload_ui) ----

export async function getMilestones(address: string, shipmentId: string): Promise<Milestone[]> {
  const shipment = await readContract(address, "get_shipment", scString(shipmentId)) as {
    milestones: { name: string; payment_percent: number; status: unknown }[];
  };
  return shipment.milestones.map((milestone, index) => ({
    index,
    name: milestone.name,
    payment_percent: Number(milestone.payment_percent),
    status: enumName(milestone.status),
  }));
}

export async function getShipmentDetail(address: string, shipmentId: string): Promise<ShipmentDetail> {
  const shipment = await readContract(address, "get_shipment", scString(shipmentId)) as {
    id: string;
    status: unknown;
    buyers: string[];
    supplier: string;
    logistics: string;
    arbiter: string;
    token: string;
    total_amount: number | string;
    released_amount: number | string;
    milestones: { name: string; payment_percent: number; status: unknown }[];
    open_dispute_count?: number;
    created_at: number;
  };
  return {
    id: String(shipment.id ?? shipmentId),
    status: enumName(shipment.status),
    buyers: shipment.buyers,
    supplier: shipment.supplier,
    logistics: shipment.logistics,
    arbiter: shipment.arbiter,
    token: shipment.token,
    total_amount: String(shipment.total_amount ?? "0"),
    released_amount: String(shipment.released_amount ?? "0"),
    milestone_count: shipment.milestones.length,
    open_disputes: Number(shipment.open_dispute_count ?? 0),
    created_at: Number(shipment.created_at ?? 0),
    milestones: shipment.milestones.map((milestone, index) => ({
      index,
      name: milestone.name,
      payment_percent: Number(milestone.payment_percent),
      status: enumName(milestone.status),
    })),
  };
}

export async function getMaxEvidencePerMilestone(address: string): Promise<number> {
  return Number(await readContract(address, "get_max_evidence_per_milestone"));
}

export async function getDisputeEvidence(address: string, shipmentId: string, milestoneIndex: number): Promise<DisputeEvidence[]> {
  const entries = await readContract(address, "get_dispute_evidence", scString(shipmentId), scU32(milestoneIndex)) as DisputeEvidence[];
  return entries.map((entry) => ({ ...entry, submitted_ledger: Number(entry.submitted_ledger) }));
}

export async function submitDisputeEvidence(
  wallet: Wallet,
  shipmentId: string,
  milestoneIndex: number,
  evidenceHash: string,
  evidenceType: string,
): Promise<string> {
  return invokeContract(
    wallet,
    "evidence",
    "submit_dispute_evidence",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
    scString(evidenceHash),
    scSymbol(evidenceType),
  );
}

export async function hashEvidenceDescription(description: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(description);
  const subtle = globalThis.crypto?.subtle || (typeof window !== "undefined" ? window.crypto?.subtle : undefined);
  if (!subtle) {
    throw new Error("WebCrypto is not supported in this environment.");
  }
  const hashBuffer = await subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function raiseDispute(
  wallet: Wallet,
  shipmentId: string,
  milestoneIndex: number,
  evidenceHash?: string,
): Promise<string> {
  const txHash = await invokeContract(
    wallet,
    "dispute",
    "raise_dispute",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
  );
  if (evidenceHash) {
    try {
      await submitDisputeEvidence(wallet, shipmentId, milestoneIndex, evidenceHash, "document");
    } catch {
      // Evidence submission is supplementary to opening the dispute
    }
  }
  return txHash;
}

export async function openDisputeWithEvidence(
  wallet: Wallet,
  shipmentId: string,
  milestoneIndex: number,
  evidenceDescription: string,
): Promise<{ txHash: string; evidenceHash: string }> {
  const evidenceHash = await hashEvidenceDescription(evidenceDescription);
  const txHash = await raiseDispute(wallet, shipmentId, milestoneIndex, evidenceHash);
  return { txHash, evidenceHash };
}

// ---- Milestone split proposals (milestone_split_ui) ----

export async function getMilestoneSplitProposal(address: string, shipmentId: string): Promise<MilestoneSplitProposal | null> {
  const proposal = await readContract(address, "get_milestone_split_proposal", scString(shipmentId)) as MilestoneSplitProposal | null | undefined;
  if (!proposal) return null;
  return {
    milestone_index: Number(proposal.milestone_index),
    proposer: proposal.proposer,
    parts: proposal.parts.map((part) => ({ name: part.name, payment_percent: Number(part.payment_percent) })),
  };
}

export async function proposeMilestoneSplit(
  wallet: Wallet,
  shipmentId: string,
  milestoneIndex: number,
  parts: MilestoneSplitPart[],
): Promise<string> {
  return invokeContract(
    wallet,
    "split proposal",
    "propose_milestone_split",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
    scSplitParts(parts),
  );
}

export async function approveMilestoneSplit(wallet: Wallet, shipmentId: string, milestoneIndex: number): Promise<string> {
  return invokeContract(
    wallet,
    "split approval",
    "approve_milestone_split",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
  );
}

function scMilestone(name: string, paymentPercent: number): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: scSymbol("deadline_ledger"), val: scU32(0) }),
    new xdr.ScMapEntry({ key: scSymbol("dispute_opened_ledger"), val: scNone() }),
    new xdr.ScMapEntry({ key: scSymbol("name"), val: scString(name.trim()) }),
    new xdr.ScMapEntry({ key: scSymbol("payment_percent"), val: scU32(paymentPercent) }),
    new xdr.ScMapEntry({ key: scSymbol("penalty_bps_per_ledger"), val: scU32(0) }),
    new xdr.ScMapEntry({ key: scSymbol("proof_hash"), val: scString("") }),
    new xdr.ScMapEntry({ key: scSymbol("proof_submitted_ledger"), val: scNone() }),
    new xdr.ScMapEntry({ key: scSymbol("release_after_ledger"), val: scU32(0) }),
    new xdr.ScMapEntry({ key: scSymbol("status"), val: xdr.ScVal.scvVec([scSymbol("Pending")]) }),
  ]);
}

function scShipmentOptions(milestoneMode: "Sequential" | "Parallel"): xdr.ScVal {
  return nativeToScVal({
    arbiter_fee_bps: 0,
    arbiter_panel: [],
    backup_arbiter: null,
    confirmation_cooldown_ledgers: null,
    deadlines: [],
    dispute_bond_amount: "0",
    dispute_bond_bps: 0,
    dispute_cooldown_ledgers: 0,
    dispute_timeout_seconds: 0,
    expires_at_ledger: null,
    fund_from_vault: false,
    grace_period_ledgers: 0,
    holdback_ledgers: 0,
    inspected_milestones: [],
    inspector: null,
    jurisdiction: null,
    late_penalty_bps_per_ledger: 0,
    logistics_fee_bps: 0,
    metadata_hash: null,
    milestone_mode: milestoneMode,
    milestone_quantities: [],
    milestone_splits: [],
    milestone_suppliers: [],
    penalty_bps: 0,
    proof_submitters: [],
    quality_grades: [],
    refund_recipient: null,
    require_dual_attestation: false,
    retainage_bps: 0,
    response_deadline: 0,
    review_window_ledgers: null,
    supplier_collateral: "0",
    warranty_bps: 0,
    warranty_ledgers: 0,
  });
}

export async function createShipment(wallet: Wallet, input: CreateShipmentInput): Promise<string> {
  const milestones = xdr.ScVal.scvVec(input.milestones.map((milestone) =>
    scMilestone(milestone.name, milestone.paymentPercent)));
  return invokeContract(
    wallet,
    "create shipment",
    "create_shipment",
    scString(input.shipmentId),
    xdr.ScVal.scvVec([scAddress(wallet.address)]),
    scAddress(input.supplier),
    scAddress(input.logistics),
    scAddress(input.arbiter),
    scAddress(input.token),
    scI128(input.totalAmount),
    milestones,
    scShipmentOptions(input.milestoneMode),
  );
}

export async function createShipmentFromTemplate(
  wallet: Wallet,
  input: Omit<CreateShipmentInput, "milestones" | "milestoneMode"> & { templateName: string; milestoneMode: "Sequential" | "Parallel" },
): Promise<string> {
  return invokeContract(
    wallet,
    "create shipment from template",
    "create_shipment_from_template",
    scString(input.shipmentId),
    xdr.ScVal.scvVec([scAddress(wallet.address)]),
    scAddress(input.supplier),
    scAddress(input.logistics),
    scAddress(input.arbiter),
    scAddress(input.token),
    scI128(input.totalAmount),
    scString(input.templateName),
    scShipmentOptions(input.milestoneMode),
  );
}

export async function saveMilestoneTemplate(
  wallet: Wallet,
  name: string,
  milestones: { name: string; paymentPercent: number }[],
): Promise<string> {
  return invokeContract(
    wallet,
    "save milestone template",
    "save_milestone_template",
    scAddress(wallet.address),
    scString(name),
    xdr.ScVal.scvVec(milestones.map((milestone) => scMilestone(milestone.name, milestone.paymentPercent))),
  );
}

export async function listMilestoneTemplates(address: string): Promise<string[]> {
  const result = await readContract(address, "list_milestone_templates", scAddress(address));
  return (Array.isArray(result) ? result : []).map(String);
}

export async function getMilestoneTemplate(address: string, name: string): Promise<Milestone[]> {
  const result = await readContract(address, "get_milestone_template", scAddress(address), scString(name)) as {
    name: string;
    payment_percent: number;
  }[];
  return (Array.isArray(result) ? result : []).map((milestone, index) => ({
    index,
    name: milestone.name,
    payment_percent: Number(milestone.payment_percent),
    status: "Pending",
  }));
}

export async function requestExtension(
  wallet: Wallet,
  shipmentId: string,
  milestoneIndex: number,
  extraLedgers: number,
  reason?: string,
): Promise<string> {
  if (reason !== undefined) {
    return invokeContract(
      wallet,
      "extension request",
      "request_extension_with_reason",
      scAddress(wallet.address),
      scString(shipmentId),
      scU32(milestoneIndex),
      scU32(extraLedgers),
      scString(reason),
    );
  }
  return invokeContract(
    wallet,
    "extension request",
    "request_extension",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
    scU32(extraLedgers),
  );
}

export async function approveExtension(wallet: Wallet, shipmentId: string, milestoneIndex: number): Promise<string> {
  return invokeContract(
    wallet,
    "extension approval",
    "approve_extension",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
  );
}

export async function denyExtension(wallet: Wallet, shipmentId: string, milestoneIndex: number): Promise<string> {
  return invokeContract(
    wallet,
    "extension denial",
    "deny_extension",
    scAddress(wallet.address),
    scString(shipmentId),
    scU32(milestoneIndex),
  );
}

export async function getExtensionState(address: string, shipmentId: string, milestoneIndex: number): Promise<ExtensionState> {
  const [deadline, pending] = await Promise.all([
    readContract(address, "get_milestone_deadline", scString(shipmentId), scU32(milestoneIndex)),
    readContract(address, "get_extension_request", scString(shipmentId), scU32(milestoneIndex)),
  ]);
  const request = pending as { extra_ledgers?: number; reason?: string } | null;
  return {
    milestoneIndex,
    deadline: Number(deadline ?? 0),
    pending: request ? {
      extraLedgers: Number(request.extra_ledgers ?? 0),
      reason: String(request.reason ?? ""),
    } : null,
  };
}

export function getShipmentSummary(address: string, shipmentId: string): Promise<Shipment> {
  return readContract<Shipment>(address, "get_shipment_summary", scString(shipmentId));
}

export function setShipmentMetadata(wallet: Wallet, shipmentId: string, key: string, value: string): Promise<string> {
  return invokeContract(wallet, "metadata", "set_shipment_metadata", scAddress(wallet.address), scString(shipmentId), scSymbol(key), scString(value));
}

// ---- Admin ----

export function isPaused(address: string): Promise<boolean> {
  return readContract<boolean>(address, "is_paused");
}

export function hasRole(address: string, role: Role, target: string): Promise<boolean> {
  return readContract<boolean>(address, "has_role", scEnum(role), scAddress(target));
}

export function getFeeConfig(address: string): Promise<FeeConfig | null> {
  return readContract<FeeConfig | null>(address, "get_fee_config");
}

export function setPaused(wallet: Wallet, paused: boolean): Promise<string> {
  return invokeContract(wallet, paused ? "pause" : "unpause", "set_paused", scAddress(wallet.address), xdr.ScVal.scvBool(paused));
}

export function setRole(wallet: Wallet, role: Role, target: string, grant: boolean): Promise<string> {
  return invokeContract(wallet, grant ? "grant role" : "revoke role", grant ? "grant_role" : "revoke_role", scAddress(wallet.address), scEnum(role), scAddress(target));
}

export function setFeeConfig(wallet: Wallet, feeBps: number, treasury: string): Promise<string> {
  return invokeContract(wallet, "fee config", "set_fee_config", scAddress(wallet.address), scU32(feeBps), scAddress(treasury));
}

// ---- Arbiter ----

export async function getArbiterDisputes(arbiter: string): Promise<DisputeEntry[]> {
  const [shipmentIds, active] = await Promise.all([
    readContract<string[]>(arbiter, "get_shipments_by_arbiter", scAddress(arbiter), scNone(), scU32(200)),
    readContract<DisputeEntry[]>(arbiter, "get_active_disputes"),
  ]);
  const assigned = new Set(shipmentIds);
  return active.filter((entry) => assigned.has(entry.shipment_id));
}

export function resolveDispute(wallet: Wallet, shipmentId: string, milestoneIndex: number, approve: boolean): Promise<string> {
  return invokeContract(wallet, "resolve dispute", "resolve_dispute", scAddress(wallet.address), scString(shipmentId), scU32(milestoneIndex), xdr.ScVal.scvBool(approve), scNone());
}

export const appNetwork = network;
export const configuredContractId = contractId;
