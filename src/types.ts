export type Language = 'en' | 'ms' | 'zh';

export type ThemeMode = 'light' | 'dark';

export type UserRole =
  | 'Admin'
  | 'Production Staff'
  | 'QA/QC Manager'
  | 'Auditor'
  | 'Lead Auditor'
  | 'Top Management';

export type UserStatus = 'Active' | 'Locked' | 'Inactive';

export type PlanTier =
  | 'Starter RM150'
  | 'Standard RM300'
  | 'Pro RM450'
  | 'Custom';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  failedAttempts: number;
  isDemo?: boolean;
  uid?: string;
  workspaceId?: string;
  workspaceMode?: 'sample' | 'cloud';
  factoryName?: string;
  phone?: string;
  selectedPlan?: PlanTier;
  trialStartedAt?: string;
  trialEndsAt?: string;
  commitmentConfirmed?: boolean;
  certifications?: string[];
  referralSource?: string;
  quoteNotes?: string;
  inviteId?: string;
  isPendingInvite?: boolean;
  isWorkspaceOwner?: boolean;
}

export type WorkspaceMode = 'sample' | 'cloud';

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  factoryName: string;
  email: string;
  name: string;
  role: UserRole;
  status: 'Pending' | 'Accepted' | 'Revoked';
  invitedBy: string;
  acceptedBy: string;
}

export interface WorkspaceMember {
  uid: string;
  workspaceId: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  inviteId: string;
}

export interface SubscriberRecord {
  uid: string;
  name: string;
  email: string;
  factoryName: string;
  phone: string;
  role: UserRole;
  selectedPlan: PlanTier;
  trialStartedAt: string;
  trialEndsAt: string;
  workspaceId: string;
  certifications?: string[];
  referralSource?: string;
  quoteNotes?: string;
}

export type ProductType = string;

export type ManufacturingCategory =
  | 'Frozen Food Manufacturing'
  | 'Biscuit & Bakery Manufacturing'
  | 'Processed Meat Manufacturing'
  | 'Seafood Manufacturing'
  | 'Ready-to-Eat (RTE) Manufacturing'
  | 'General SME Food Processing';

export type InventoryMethod = 'FEFO' | 'FIFO';

export interface CustomCcpCheckpoint {
  key: string;
  label: string;
  target: number;
  limit: number;
  unit: string;
  direction: 'gte' | 'lte';
}

export interface StorageRequirementRule {
  id: string;
  zoneName: string;
  tempRange: string;
  humidityOrNote: string;
}

export interface SupplierVerificationConfig {
  requireHalalCert: boolean;
  blockExpiredCertOnReceive: boolean;
  expiryWarningDays: number;
  requiredChecks: string[];
}

export interface FactoryConfig {
  manufacturingCategory: ManufacturingCategory;
  productTypes: string[];
  productionProcesses: string[];
  ccpCheckpoints: CustomCcpCheckpoint[];
  monitoringParameters: string[];
  checklists: Record<ComplianceStandard, string[]>;
  storageRequirements: StorageRequirementRule[];
  inventoryMethod: InventoryMethod;
  supplierVerification: SupplierVerificationConfig;
}

export interface Product {
  id: string;
  name: string;
  type: ProductType;
  shelfLifeMonths: number;
}

export type SupplierStatus = 'Active' | 'Inactive' | 'Expired';

export interface Supplier {
  id: string;
  company: string;
  contactPerson: string;
  certificateRef: string;
  status: SupplierStatus;
  expiryDate: string; // YYYY-MM-DD
}

export type InspectionAnswer = 'Pass' | 'Fail' | 'N/A';

export interface MaterialInspection {
  packagingClean: InspectionAnswer;
  labelNotExpired: InspectionAnswer;
  halalVerified: InspectionAnswer;
  tempVehicleOk: InspectionAnswer;
}

export type MaterialDecision = 'Accepted' | 'Rejected';

export interface MaterialLot {
  id: string; // MAT + 10 hex
  lotNumber: string;
  supplierId: string;
  materialName: string;
  deliveryDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  receivedQty: number;
  usedQty: number;
  unit: string;
  reorderLevel: number;
  inspection: MaterialInspection;
  customChecks?: { label: string; answer: InspectionAnswer }[];
  decision: MaterialDecision;
  recordedBy: string;
  recordedAt: string;
}

export type BatchStatus = 'In Progress' | 'Completed' | 'On Hold' | 'Rejected';

export interface BatchMaterialLink {
  lotId: string;
  quantityUsed: number;
}

export type GateStageKey =
  | 'receiving'
  | 'preprocess'
  | 'cooking'
  | 'cooling'
  | 'packing'
  | 'metal'
  | 'labelling'
  | 'release';

export type GateParamType = 'numeric' | 'boolean' | 'duration' | 'count';

export interface GateParameterTemplate {
  id: string;
  name: string;
  type: GateParamType;
  unit?: string;
  min?: number;
  max?: number;
  target?: number;
}

export interface QualityGateTemplate {
  productType: ProductType;
  stages: {
    stageKey: GateStageKey;
    parameters: GateParameterTemplate[];
  }[];
}

export type GateStageStatus = 'Pending' | 'Passed' | 'Deviation' | 'Failed';

export interface GateParameterValue {
  paramId: string;
  value: number | 'Pass' | 'Fail' | '';
  passed: boolean;
}

export interface BatchGateRecord {
  stageKey: GateStageKey;
  status: GateStageStatus;
  firstPass: boolean;
  deviationNote?: string;
  completedAt?: string;
  completedBy?: string;
  durationFromPrevMinutes?: number;
  values: GateParameterValue[];
}

export interface Batch {
  id: string; // BAT + 12 hex
  productId: string;
  productionDate: string; // YYYY-MM-DD
  status: BatchStatus;
  materials: BatchMaterialLink[];
  yieldPercent: number;
  reworkCount: number;
  wasteReason?: string;
  wasteKg?: number;
  gates: BatchGateRecord[];
  createdBy: string;
  createdAt: string;
}

export type CcpCheckpointKey = string;

export interface CcpReading {
  id: string; // LOG + 12 hex
  batchId: string;
  checkpoint: CcpCheckpointKey;
  measuredValue: number;
  passed: boolean;
  recordedBy: string;
  recordedAt: string; // ISO
  capturedAt?: string; // ISO for offline sync
  syncedFromOffline?: boolean;
}

export type ComplianceStandard = 'Halal' | 'MeSTI' | 'HACCP';

export interface ComplianceRecord {
  id: string;
  standard: ComplianceStandard;
  batchId?: string;
  answers: InspectionAnswer[]; // length 4
  notes: string;
  status: 'Compliant' | 'Non-Compliant';
  passedCount: number;
  applicableCount: number;
  submittedBy: string;
  submittedAt: string;
  capturedAt?: string;
  syncedFromOffline?: boolean;
}

export type AuditStatus = 'Open' | 'In Review' | 'Closed';

export interface AuditRecord {
  id: string;
  auditType: string;
  auditDate: string;
  status: AuditStatus;
  auditorName: string;
  summary: string;
}

export type NcrSeverity = 'Minor' | 'Major' | 'Critical';
export type NcrStatus = 'Open' | 'In Progress' | 'Resolved';

export interface NcrRecord {
  id: string;
  batchId?: string;
  title: string;
  severity: NcrSeverity;
  status: NcrStatus;
  correctiveAction: string;
  resolutionStatus: string;
  createdDate: string;
  reportedBy: string;
}

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  module: string;
  action: 'Create' | 'Update' | 'Sync' | 'Unlock';
  recordId: string;
  oldValue: string;
  newValue: string;
}

export interface OfflineQueueItem {
  queueId: string;
  type: 'ccp' | 'compliance';
  capturedAt: string;
  payload:
    | {
        batchId: string;
        checkpoint: CcpCheckpointKey;
        measuredValue: number;
        passed: boolean;
        recordedBy: string;
      }
    | {
        standard: ComplianceStandard;
        batchId?: string;
        answers: InspectionAnswer[];
        notes: string;
        status: 'Compliant' | 'Non-Compliant';
        passedCount: number;
        applicableCount: number;
        submittedBy: string;
      };
}

export interface QualityParameterReading {
  id: string;
  productId: string;
  batchId: string;
  parameter: string; // e.g. 'Pasteurization Temp (°C)', 'pH', 'Brix (°Bx)', 'Net Weight (g)', 'Water Activity (aw)'
  unit: string;
  value: number;
  target: number;
  minLimit: number;
  maxLimit: number;
  passed: boolean;
  recordedAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
}

export type PageKey =
  | 'dashboard'
  | 'log-ccp'
  | 'receive-materials'
  | 'batches'
  | 'suppliers'
  | 'compliance-templates'
  | 'traceability'
  | 'audits'
  | 'ncr'
  | 'reports'
  | 'audit-trail'
  | 'quality-trends'
  | 'quality-gates'
  | 'process-capability'
  | 'production-performance'
  | 'inventory'
  | 'products'
  | 'factory-config'
  | 'users';

export interface AppState {
  users: User[];
  products: Product[];
  suppliers: Supplier[];
  materialLots: MaterialLot[];
  batches: Batch[];
  ccpReadings: CcpReading[];
  complianceRecords: ComplianceRecord[];
  audits: AuditRecord[];
  ncrs: NcrRecord[];
  auditTrail: AuditTrailEntry[];
  offlineMode: boolean;
  offlineQueue: OfflineQueueItem[];
  gateTemplates: QualityGateTemplate[];
  qualityReadings: QualityParameterReading[];
  factoryConfig: FactoryConfig;
}
