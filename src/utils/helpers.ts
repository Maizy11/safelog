import {
  Batch,
  CcpCheckpointKey,
  GateStageKey,
  PageKey,
  Supplier,
  UserRole,
} from '../types';

export function randomHex(len: number): string {
  const chars = '0123456789ABCDEF';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * 16)];
  }
  return out;
}

export function generateBatchId(): string {
  return `BAT${randomHex(12)}`;
}

export function generateLogId(): string {
  return `LOG${randomHex(12)}`;
}

export function generateMatId(): string {
  return `MAT${randomHex(10)}`;
}

export function generateGenericId(prefix: string): string {
  return `${prefix}${randomHex(8)}`;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-MY', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatDateOnly(dateStr: string): string {
  if (!dateStr) return '—';
  return dateStr.slice(0, 10);
}

export function daysBetweenDates(fromDate: string, toDate: string): number {
  const a = new Date(fromDate.slice(0, 10) + 'T00:00:00');
  const b = new Date(toDate.slice(0, 10) + 'T00:00:00');
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function daysUntil(dateStr: string): number {
  return daysBetweenDates(todayIsoDate(), dateStr);
}

export interface CcpRule {
  key: CcpCheckpointKey;
  target: number;
  limit: number;
  unit: string;
  direction: 'gte' | 'lte'; // <= when target < limit, >= otherwise
}

export const CCP_RULES: Record<CcpCheckpointKey, CcpRule> = {
  pasteurization: {
    key: 'pasteurization',
    target: 75,
    limit: 72,
    unit: '°C',
    direction: 'gte',
  },
  cooking_core: {
    key: 'cooking_core',
    target: 78,
    limit: 75,
    unit: '°C',
    direction: 'gte',
  },
  chiller_storage: {
    key: 'chiller_storage',
    target: 2,
    limit: 4,
    unit: '°C',
    direction: 'lte',
  },
};

export function evaluateCcpReading(
  checkpoint: CcpCheckpointKey,
  value: number
): boolean {
  const rule = CCP_RULES[checkpoint];
  if (rule.direction === 'lte') {
    return value <= rule.limit;
  }
  return value >= rule.limit;
}

export function isSupplierValidForDate(
  supplier: Supplier | undefined,
  deliveryDate: string
): boolean {
  if (!supplier) return false;
  if (supplier.status !== 'Active') return false;
  if (supplier.expiryDate < deliveryDate) return false;
  return true;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][]
): void {
  const escape = (val: string | number | boolean | undefined | null) => {
    const s = val === undefined || val === null ? '' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvLines = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Role permissions
export function canCreateProductionRecords(role: UserRole): boolean {
  return (
    role === 'Admin' ||
    role === 'Production Staff' ||
    role === 'QA/QC Manager'
  );
}

export function canSubmitChecklists(role: UserRole): boolean {
  return (
    role === 'Admin' ||
    role === 'Production Staff' ||
    role === 'QA/QC Manager' ||
    role === 'Auditor' ||
    role === 'Lead Auditor'
  );
}

export function canManageAuditsNcr(role: UserRole): boolean {
  return (
    role === 'Admin' ||
    role === 'QA/QC Manager' ||
    role === 'Auditor' ||
    role === 'Lead Auditor'
  );
}

export function canManageSetup(role: UserRole): boolean {
  return role === 'Admin' || role === 'QA/QC Manager';
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'Admin';
}

export function canViewAuditTrail(role: UserRole): boolean {
  return role === 'Admin' || role === 'Top Management';
}

export function getAllowedPagesForRole(role: UserRole): Set<PageKey> {
  switch (role) {
    case 'Admin':
      return new Set<PageKey>([
        'dashboard',
        'log-ccp',
        'receive-materials',
        'batches',
        'suppliers',
        'compliance-templates',
        'traceability',
        'audits',
        'ncr',
        'reports',
        'audit-trail',
        'quality-trends',
        'quality-gates',
        'process-capability',
        'production-performance',
        'inventory',
        'products',
        'users',
      ]);
    case 'Production Staff':
      return new Set<PageKey>([
        'dashboard',
        'log-ccp',
        'receive-materials',
        'batches',
        'quality-gates',
        'compliance-templates',
        'traceability',
        'inventory',
      ]);
    case 'QA/QC Manager':
      return new Set<PageKey>([
        'dashboard',
        'log-ccp',
        'receive-materials',
        'batches',
        'suppliers',
        'compliance-templates',
        'traceability',
        'audits',
        'ncr',
        'reports',
        'quality-trends',
        'quality-gates',
        'process-capability',
        'production-performance',
        'inventory',
        'products',
      ]);
    case 'Auditor':
    case 'Lead Auditor':
      return new Set<PageKey>([
        'dashboard',
        'compliance-templates',
        'traceability',
        'audits',
        'ncr',
        'reports',
        'quality-trends',
        'quality-gates',
        'process-capability',
      ]);
    case 'Top Management':
      return new Set<PageKey>([
        'dashboard',
        'traceability',
        'audits',
        'ncr',
        'reports',
        'audit-trail',
        'quality-trends',
        'process-capability',
        'production-performance',
        'inventory',
      ]);
  }
}

export function canAccessPage(role: UserRole, page: PageKey): boolean {
  return getAllowedPagesForRole(role).has(page);
}

export const GATE_STAGE_ORDER: GateStageKey[] = [
  'receiving',
  'preprocess',
  'cooking',
  'cooling',
  'packing',
  'metal',
  'labelling',
  'release',
];

export function getBatchGateProgress(batch: Batch): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = batch.gates.length || 8;
  const completed = batch.gates.filter(
    (g) => g.status === 'Passed' || g.status === 'Deviation'
  ).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

// Normal CDF approximation (Abramowitz & Stegun)
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.3193815 +
      t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

// Inverse normal CDF approximation (Peter John Acklam)
export function inverseNormalCdf(p: number): number {
  if (p <= 0) return 6;
  if (p >= 1) return -6;
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q = 0;
  let r = 0;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) *
        q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

export interface CapabilityStats {
  mean: number;
  stdDev: number;
  ucl: number;
  lcl: number;
  cp: number;
  cpk: number;
  dpmo: number;
  sigmaLevel: number;
  ruleViolations: { index: number; reasons: string[] }[];
}

export function calculateCapabilityStats(
  values: number[],
  lsl: number,
  usl: number
): CapabilityStats | null {
  if (values.length < 2) return null;
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1);
  const stdDev = Math.max(Math.sqrt(variance), 0.0001);
  const ucl = mean + 3 * stdDev;
  const lcl = mean - 3 * stdDev;

  const cp = (usl - lsl) / (6 * stdDev);
  const cpu = (usl - mean) / (3 * stdDev);
  const cpl = (mean - lsl) / (3 * stdDev);
  const cpk = Math.min(cpu, cpl);

  const pBelow = normalCdf((lsl - mean) / stdDev);
  const pAbove = 1 - normalCdf((usl - mean) / stdDev);
  const defectProb = Math.min(Math.max(pBelow + pAbove, 1e-9), 0.999999);
  const dpmo = defectProb * 1_000_000;
  // Industry standard short-term sigma level with 1.5 sigma shift
  const zYield = inverseNormalCdf(1 - defectProb);
  const sigmaLevel = Math.max(0, Math.min(6.5, zYield + 1.5));

  // Rule checks: (1) beyond UCL/LCL or spec limits, (2) 7 consecutive points on one side of mean
  const violationsMap = new Map<number, string[]>();
  const addViolation = (idx: number, msg: string) => {
    const prev = violationsMap.get(idx) || [];
    if (!prev.includes(msg)) violationsMap.set(idx, [...prev, msg]);
  };

  values.forEach((v, idx) => {
    if (v > ucl || v < lcl) {
      addViolation(idx, 'Beyond ±3σ control limit');
    }
    if (v > usl || v < lsl) {
      addViolation(idx, 'Beyond specification limit');
    }
  });

  // 7 consecutive points on one side of mean
  let streakSide: 'above' | 'below' | null = null;
  let streakCount = 0;
  values.forEach((v, idx) => {
    if (v > mean) {
      if (streakSide === 'above') {
        streakCount++;
      } else {
        streakSide = 'above';
        streakCount = 1;
      }
    } else if (v < mean) {
      if (streakSide === 'below') {
        streakCount++;
      } else {
        streakSide = 'below';
        streakCount = 1;
      }
    } else {
      streakSide = null;
      streakCount = 0;
    }

    if (streakCount >= 7) {
      for (let k = idx - 6; k <= idx; k++) {
        addViolation(k, '7+ points on one side of mean');
      }
    }
  });

  const ruleViolations = Array.from(violationsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([index, reasons]) => ({ index, reasons }));

  return {
    mean,
    stdDev,
    ucl,
    lcl,
    cp,
    cpk,
    dpmo,
    sigmaLevel,
    ruleViolations,
  };
}
