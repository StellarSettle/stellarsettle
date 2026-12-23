import { apiClient } from './client';

export const MAX_SHIPMENT_TAGS = 10;
export const MAX_SHIPMENT_TAG_LENGTH = 32;

export interface Shipment {
  id: string;
  trackingNumber: string;
  status: string;
  origin: string;
  destination: string;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
}

export interface CreateShipmentInput {
  trackingNumber?: string;
  origin: string;
  destination: string;
  tags?: string[];
}

export interface ShipmentListParams {
  tags?: string[];
}

export interface BuyerSummary {
  activeShipments: number;
  totalEscrowUsdc: string;
  releasedThisMonthUsdc: string;
}

export interface SupplierSummary {
  pendingClaimMilestones: number;
  totalClaimableUsdc: string;
  nextExpectedPayoutUsdc?: string | null;
  nextExpectedPayoutAt?: string | null;
}

export interface MilestoneAmendment {
  id: string;
  milestoneId: string;
  timestamp: string;
  changedFields: string[];
  amendedBy: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
}

export interface PartialDispute {
  id: string;
  milestoneId: string;
  shipmentId?: string;
  disputedAmount: string;
  undisputedAmount: string;
  totalAmount?: string;
  currency?: string;
  status?: string;
  reason?: string;
  openedBy?: string;
  openedAt?: string;
  resolvedAt?: string | null;
}

export interface Milestone {
  id: string;
  shipmentId?: string;
  title?: string;
  description?: string;
  amount?: string;
  status?: string;
  disputedAmount?: string;
  undisputedAmount?: string;
  partialDispute?: PartialDispute | null;
}

export async function getShipments(
  params?: ShipmentListParams,
): Promise<Shipment[]> {
  const response = await apiClient.get<Shipment[]>('/shipments', {
    params: params?.tags?.length ? { tags: params.tags.join(',') } : undefined,
  });
  return response.data;
}

export async function createShipment(
  input: CreateShipmentInput,
): Promise<Shipment> {
  const response = await apiClient.post<Shipment>('/shipments', input);
  return response.data;
}

export async function getBuyerSummary(): Promise<BuyerSummary> {
  const response = await apiClient.get<BuyerSummary>('/dashboard/buyer/summary');
  return response.data;
}

export async function getSupplierSummary(): Promise<SupplierSummary> {
  const response = await apiClient.get<SupplierSummary>(
    '/dashboard/supplier/summary',
  );
  return response.data;
}

export async function getShipment(id: string): Promise<Shipment> {
  const response = await apiClient.get<Shipment>(`/shipments/${id}`);
  return response.data;
}

export async function getMilestoneAmendmentHistory(
  shipmentId: string,
): Promise<MilestoneAmendment[]> {
  const response = await apiClient.get<MilestoneAmendment[]>(
    `/shipments/${shipmentId}/milestones/amendments`,
  );
  return response.data;
}

export async function getShipmentMilestones(
  shipmentId: string,
): Promise<Milestone[]> {
  const response = await apiClient.get<Milestone[]>(
    `/shipments/${shipmentId}/milestones`,
  );
  return response.data;
}

export async function getMilestone(
  shipmentId: string,
  milestoneId: string,
): Promise<Milestone> {
  const response = await apiClient.get<Milestone>(
    `/shipments/${shipmentId}/milestones/${milestoneId}`,
  );
  return response.data;
}

export async function getPartialDispute(
  shipmentId: string,
  milestoneId: string,
): Promise<PartialDispute> {
  const response = await apiClient.get<PartialDispute>(
    `/shipments/${shipmentId}/milestones/${milestoneId}/partial-dispute`,
  );
  return response.data;
}

export async function getPartialDisputes(
  shipmentId: string,
): Promise<PartialDispute[]> {
  const response = await apiClient.get<PartialDispute[]>(
    `/shipments/${shipmentId}/partial-disputes`,
  );
  return response.data;
}