import {
  AppState,
  BatchGateRecord,
  CcpReading,
  GateStageKey,
  QualityGateTemplate,
  QualityParameterReading,
} from './types';

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function offsetDateTime(daysFromToday: number, hour: number, min: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}

export const DEFAULT_GATE_TEMPLATES: QualityGateTemplate[] = [
  {
    productType: 'Seafood',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'sf_rec_temp', name: 'Raw Fish Core Temp', type: 'numeric', unit: '°C', min: 0, max: 4, target: 2 },
          { id: 'sf_rec_halal', name: 'Halal Cert & Integrity Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'sf_pre_ph', name: 'Brine Solution pH', type: 'numeric', unit: 'pH', min: 5.5, max: 6.8, target: 6.1 },
          { id: 'sf_pre_clean', name: 'Evisceration & Wash Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'sf_cook_temp', name: 'Retort / Cooking Core Temp', type: 'numeric', unit: '°C', min: 75, max: 121, target: 115 },
          { id: 'sf_cook_time', name: 'Thermal Hold Duration', type: 'duration', unit: 'min', min: 25, max: 45, target: 35 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'sf_cool_time', name: 'Chilling Within 45 Minutes', type: 'duration', unit: 'min', min: 10, max: 45, target: 30 },
          { id: 'sf_cool_temp', name: 'Post-Cool Core Temp', type: 'numeric', unit: '°C', min: 0, max: 4, target: 2.5 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'sf_pack_wt', name: 'Net Weight', type: 'numeric', unit: 'g', min: 182, max: 190, target: 185 },
          { id: 'sf_pack_seal', name: 'Can Double-Seam Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'sf_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'sf_lbl_ok', name: 'Label Correctness & Batch Code', type: 'boolean' },
          { id: 'sf_lbl_halal', name: 'Halal Logo Present', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'sf_rel_aw', name: 'Water Activity (aw)', type: 'numeric', unit: 'aw', min: 0.80, max: 0.96, target: 0.88 },
          { id: 'sf_rel_qa', name: 'QA Final Release Sign-off', type: 'boolean' },
        ],
      },
    ],
  },
  {
    productType: 'Dairy',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'da_rec_temp', name: 'Raw Milk Tanker Temp', type: 'numeric', unit: '°C', min: 1, max: 4, target: 2.5 },
          { id: 'da_rec_halal', name: 'Halal Cert & Integrity Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'da_pre_ph', name: 'Milk Acidity (pH)', type: 'numeric', unit: 'pH', min: 6.5, max: 6.8, target: 6.65 },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'da_cook_temp', name: 'Pasteurization Temperature', type: 'numeric', unit: '°C', min: 72, max: 78, target: 75 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'da_cool_time', name: 'Chilling Within 45 Minutes', type: 'duration', unit: 'min', min: 5, max: 45, target: 25 },
          { id: 'da_cool_temp', name: 'Chiller Storage Temp', type: 'numeric', unit: '°C', min: 0, max: 4, target: 2 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'da_pack_wt', name: 'Net Volume / Weight', type: 'numeric', unit: 'g', min: 995, max: 1010, target: 1000 },
          { id: 'da_pack_seal', name: 'Aseptic Seal Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'da_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'da_lbl_ok', name: 'Label Correctness & Expiry', type: 'boolean' },
          { id: 'da_lbl_halal', name: 'Halal Logo Present', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'da_rel_qa', name: 'QA Final Release Sign-off', type: 'boolean' },
        ],
      },
    ],
  },
  {
    productType: 'Confectionery',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'cf_rec_brix', name: 'Fruit Puree Brix', type: 'numeric', unit: '°Bx', min: 10, max: 16, target: 13 },
          { id: 'cf_rec_halal', name: 'Halal Cert & Integrity Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'cf_pre_ph', name: 'Mix pH', type: 'numeric', unit: 'pH', min: 3.0, max: 3.6, target: 3.3 },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'cf_cook_temp', name: 'Cooking Core Temperature', type: 'numeric', unit: '°C', min: 75, max: 106, target: 88 },
          { id: 'cf_cook_brix', name: 'Final Jam Brix', type: 'numeric', unit: '°Bx', min: 64, max: 68, target: 66 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'cf_cool_time', name: 'Cooling Within 45 Minutes', type: 'duration', unit: 'min', min: 15, max: 45, target: 32 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'cf_pack_wt', name: 'Jar Net Weight', type: 'numeric', unit: 'g', min: 345, max: 358, target: 350 },
          { id: 'cf_pack_seal', name: 'Vacuum Cap Seal Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'cf_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'cf_lbl_ok', name: 'Label Correctness', type: 'boolean' },
          { id: 'cf_lbl_halal', name: 'Halal Logo Present', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'cf_rel_aw', name: 'Water Activity (aw)', type: 'numeric', unit: 'aw', min: 0.72, max: 0.84, target: 0.78 },
          { id: 'cf_rel_qa', name: 'QA Final Release Sign-off', type: 'boolean' },
        ],
      },
    ],
  },
];

function buildInitialGates(
  productType: 'Seafood' | 'Dairy' | 'Confectionery',
  completedCount: number,
  options?: { deviationAt?: GateStageKey; nonFirstPassAt?: GateStageKey }
): BatchGateRecord[] {
  const tpl = DEFAULT_GATE_TEMPLATES.find((t) => t.productType === productType)!;
  return tpl.stages.map((st, idx) => {
    const isCompleted = idx < completedCount;
    const isDev = options?.deviationAt === st.stageKey;
    const isRework = options?.nonFirstPassAt === st.stageKey;
    return {
      stageKey: st.stageKey,
      status: isCompleted ? (isDev ? 'Deviation' : 'Passed') : 'Pending',
      firstPass: isCompleted ? !isDev && !isRework : true,
      deviationNote: isDev ? 'Minor thermal hold adjustment logged by QA.' : undefined,
      completedAt: isCompleted ? offsetDateTime(-3, 8 + idx, 15) : undefined,
      completedBy: isCompleted ? 'Siti Aishah Rahman' : undefined,
      durationFromPrevMinutes: isCompleted && idx > 0 ? 32 + idx * 4 : undefined,
      values: st.parameters.map((p) => {
        if (!isCompleted) {
          return { paramId: p.id, value: '', passed: false };
        }
        if (p.type === 'boolean') {
          return { paramId: p.id, value: 'Pass', passed: true };
        }
        return {
          paramId: p.id,
          value: p.target ?? p.min ?? 0,
          passed: true,
        };
      }),
    };
  });
}

export function createSeedState(): AppState {
  const bat1 = 'BAT9A4F102C8E31';
  const bat2 = 'BAT4C881B7E029A';
  const bat3 = 'BAT7F02D49A115E';
  const bat4 = 'BAT2E61C93B047D';

  const prod1 = 'PRD-SEAFOOD-01';
  const prod2 = 'PRD-DAIRY-02';
  const prod3 = 'PRD-CONF-03';

  const sup1 = 'SUP-MAJU-01';
  const sup2 = 'SUP-FRESH-02';
  const sup3 = 'SUP-CAHAYA-03';

  const mat1 = 'MAT8A12F04C9B';
  const mat2 = 'MAT3D71E92A05';
  const mat3 = 'MAT6B40C18F72';
  const mat4 = 'MAT9E25A71D34';
  const mat5 = 'MAT1C58B30E91';

  const ccpReadings: CcpReading[] = [
    {
      id: 'LOG1A001B2C3D4E',
      batchId: bat1,
      checkpoint: 'cooking_core',
      measuredValue: 79.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-13, 9, 15),
    },
    {
      id: 'LOG1A002B2C3D4E',
      batchId: bat1,
      checkpoint: 'chiller_storage',
      measuredValue: 2.3,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-13, 11, 40),
    },
    {
      id: 'LOG1A003B2C3D4E',
      batchId: bat1,
      checkpoint: 'cooking_core',
      measuredValue: 77.8,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-12, 10, 5),
    },
    {
      id: 'LOG1A004B2C3D4E',
      batchId: bat1,
      checkpoint: 'chiller_storage',
      measuredValue: 1.9,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-11, 14, 20),
    },
    {
      id: 'LOG1A005B2C3D4E',
      batchId: bat4,
      checkpoint: 'cooking_core',
      measuredValue: 73.2,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-10, 8, 50),
    },
    {
      id: 'LOG1A006B2C3D4E',
      batchId: bat4,
      checkpoint: 'cooking_core',
      measuredValue: 78.6,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-10, 9, 30),
    },
    {
      id: 'LOG1A007B2C3D4E',
      batchId: bat4,
      checkpoint: 'chiller_storage',
      measuredValue: 4.8,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-9, 15, 10),
    },
    {
      id: 'LOG1A008B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 75.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-7, 8, 15),
    },
    {
      id: 'LOG1A009B2C3D4E',
      batchId: bat2,
      checkpoint: 'chiller_storage',
      measuredValue: 2.1,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-6, 10, 30),
    },
    {
      id: 'LOG1A010B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 74.9,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-5, 9, 45),
    },
    {
      id: 'LOG1A011B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 70.6,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-4, 11, 20),
    },
    {
      id: 'LOG1A012B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 75.8,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-4, 11, 55),
    },
    {
      id: 'LOG1A013B2C3D4E',
      batchId: bat2,
      checkpoint: 'chiller_storage',
      measuredValue: 2.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-3, 13, 15),
    },
    {
      id: 'LOG1A014B2C3D4E',
      batchId: bat3,
      checkpoint: 'cooking_core',
      measuredValue: 79.1,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-2, 9, 0),
    },
    {
      id: 'LOG1A015B2C3D4E',
      batchId: bat3,
      checkpoint: 'chiller_storage',
      measuredValue: 2.8,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-2, 16, 10),
    },
    {
      id: 'LOG1A016B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 75.2,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-1, 10, 0),
    },
    {
      id: 'LOG1A017B2C3D4E',
      batchId: bat2,
      checkpoint: 'chiller_storage',
      measuredValue: 2.0,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-1, 14, 45),
    },
    {
      id: 'LOG1A018B2C3D4E',
      batchId: bat2,
      checkpoint: 'pasteurization',
      measuredValue: 75.6,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(0, 8, 30),
    },
  ];

  // Quality parameter readings across products for Quality Trends & Six Sigma Process Capability
  const qualityReadings: QualityParameterReading[] = [
    // UHT Full Cream Milk - Pasteurization Temp (°C) (target 75, min 72, max 78) — 14 points
    ...[75.1, 74.8, 75.3, 75.0, 75.4, 75.2, 75.6, 75.5, 75.7, 75.3, 75.4, 70.6, 75.8, 75.2].map(
      (val, i) => ({
        id: `QR-DAIRY-${i + 1}`,
        productId: prod2,
        batchId: bat2,
        parameter: 'Pasteurization Temp (°C)',
        unit: '°C',
        value: val,
        target: 75,
        minLimit: 72,
        maxLimit: 78,
        passed: val >= 72 && val <= 78,
        recordedAt: offsetDateTime(-13 + i, 9, 0),
      })
    ),
    // Canned Tuna in Brine - Net Weight (g) (target 185, min 182, max 190) — 12 points
    ...[185.2, 184.9, 185.6, 185.4, 185.8, 186.1, 185.3, 185.5, 184.7, 185.0, 181.2, 185.1].map(
      (val, i) => ({
        id: `QR-TUNA-${i + 1}`,
        productId: prod1,
        batchId: bat1,
        parameter: 'Net Weight (g)',
        unit: 'g',
        value: val,
        target: 185,
        minLimit: 182,
        maxLimit: 190,
        passed: val >= 182 && val <= 190,
        recordedAt: offsetDateTime(-11 + i, 10, 30),
      })
    ),
    // Strawberry Fruit Jam - Brix (°Bx) (target 66, min 64, max 68) — 12 points
    ...[66.1, 65.8, 66.3, 66.0, 65.9, 66.2, 66.4, 66.5, 66.6, 66.4, 63.4, 66.1].map(
      (val, i) => ({
        id: `QR-JAM-${i + 1}`,
        productId: prod3,
        batchId: bat3,
        parameter: 'Final Brix (°Bx)',
        unit: '°Bx',
        value: val,
        target: 66,
        minLimit: 64,
        maxLimit: 68,
        passed: val >= 64 && val <= 68,
        recordedAt: offsetDateTime(-11 + i, 11, 15),
      })
    ),
  ];

  return {
    users: [
      {
        id: 'USR-ADMIN-01',
        name: 'Puan Nurul Huda',
        email: 'admin@safelog.test',
        password: 'Password@123',
        role: 'Admin',
        status: 'Active',
        failedAttempts: 0,
      },
      {
        id: 'USR-QA-02',
        name: 'Siti Aishah Rahman',
        email: 'qa.demo@safelog.test',
        password: 'Demo@1234',
        role: 'QA/QC Manager',
        status: 'Active',
        failedAttempts: 0,
        isDemo: true,
      },
      {
        id: 'USR-PROD-03',
        name: 'Ahmad Faizal Ismail',
        email: 'prod.demo@safelog.test',
        password: 'Demo@1234',
        role: 'Production Staff',
        status: 'Active',
        failedAttempts: 0,
        isDemo: true,
      },
      {
        id: 'USR-AUDIT-04',
        name: 'Lim Wei Ming',
        email: 'audit.demo@safelog.test',
        password: 'Demo@1234',
        role: 'Auditor',
        status: 'Active',
        failedAttempts: 0,
        isDemo: true,
      },
      {
        id: 'USR-LAUD-05',
        name: 'Dr. Kavitha Nair',
        email: 'lead.auditor@safelog.test',
        password: 'Password@123',
        role: 'Lead Auditor',
        status: 'Active',
        failedAttempts: 0,
      },
      {
        id: 'USR-MGMT-06',
        name: 'Encik Razak Mansor',
        email: 'director@safelog.test',
        password: 'Password@123',
        role: 'Top Management',
        status: 'Active',
        failedAttempts: 0,
      },
      {
        id: 'USR-LOCKED-07',
        name: 'Hafizuddin Omar',
        email: 'hafiz@safelog.test',
        password: 'Password@123',
        role: 'Production Staff',
        status: 'Locked',
        failedAttempts: 5,
      },
    ],
    products: [
      {
        id: prod1,
        name: 'Canned Tuna in Brine',
        type: 'Seafood',
        shelfLifeMonths: 24,
      },
      {
        id: prod2,
        name: 'UHT Full Cream Milk',
        type: 'Dairy',
        shelfLifeMonths: 9,
      },
      {
        id: prod3,
        name: 'Strawberry Fruit Jam',
        type: 'Confectionery',
        shelfLifeMonths: 12,
      },
    ],
    suppliers: [
      {
        id: sup1,
        company: 'Maju Food Ingredients Sdn Bhd',
        contactPerson: 'Encik Azlan Yusof',
        certificateRef: 'DEMO-HALAL-MYS-2024-0812',
        status: 'Active',
        expiryDate: offsetDate(185),
      },
      {
        id: sup2,
        company: 'FreshFarms Supply Co',
        contactPerson: 'Ms. Tan Mei Ling',
        certificateRef: 'DEMO-HALAL-MYS-2025-1140',
        status: 'Active',
        expiryDate: offsetDate(18),
      },
      {
        id: sup3,
        company: 'Cahaya Agro Resource',
        contactPerson: 'Puan Zaiton Bakar',
        certificateRef: 'DEMO-HALAL-MYS-2023-0499',
        status: 'Expired',
        expiryDate: offsetDate(-42),
      },
    ],
    materialLots: [
      {
        id: mat1,
        lotNumber: 'LOT-TUN-2601',
        supplierId: sup1,
        materialName: 'Yellowfin Tuna Loins (Frozen)',
        deliveryDate: offsetDate(-12),
        expiryDate: offsetDate(120),
        receivedQty: 500,
        usedQty: 320,
        unit: 'kg',
        reorderLevel: 150,
        inspection: {
          packagingClean: 'Pass',
          labelNotExpired: 'Pass',
          halalVerified: 'Pass',
          tempVehicleOk: 'Pass',
        },
        decision: 'Accepted',
        recordedBy: 'Ahmad Faizal Ismail',
        recordedAt: offsetDateTime(-12, 7, 45),
      },
      {
        id: mat2,
        lotNumber: 'LOT-MLK-8814',
        supplierId: sup2,
        materialName: 'Fresh Raw Cow Milk (Chilled)',
        deliveryDate: offsetDate(-5),
        expiryDate: offsetDate(9),
        receivedQty: 800,
        usedQty: 690,
        unit: 'L',
        reorderLevel: 200,
        inspection: {
          packagingClean: 'Pass',
          labelNotExpired: 'Pass',
          halalVerified: 'Pass',
          tempVehicleOk: 'Pass',
        },
        decision: 'Accepted',
        recordedBy: 'Ahmad Faizal Ismail',
        recordedAt: offsetDateTime(-5, 6, 30),
      },
      {
        id: mat3,
        lotNumber: 'LOT-STR-4402',
        supplierId: sup1,
        materialName: 'Cameron Strawberry Puree',
        deliveryDate: offsetDate(-3),
        expiryDate: offsetDate(75),
        receivedQty: 300,
        usedQty: 110,
        unit: 'kg',
        reorderLevel: 100,
        inspection: {
          packagingClean: 'Pass',
          labelNotExpired: 'Pass',
          halalVerified: 'Pass',
          tempVehicleOk: 'Pass',
        },
        decision: 'Accepted',
        recordedBy: 'Siti Aishah Rahman',
        recordedAt: offsetDateTime(-3, 8, 10),
      },
      {
        id: mat4,
        lotNumber: 'LOT-SUG-1190',
        supplierId: sup1,
        materialName: 'Refined Cane Sugar',
        deliveryDate: offsetDate(-10),
        expiryDate: offsetDate(240),
        receivedQty: 400,
        usedQty: 140,
        unit: 'kg',
        reorderLevel: 120,
        inspection: {
          packagingClean: 'Pass',
          labelNotExpired: 'Pass',
          halalVerified: 'Pass',
          tempVehicleOk: 'N/A',
        },
        decision: 'Accepted',
        recordedBy: 'Ahmad Faizal Ismail',
        recordedAt: offsetDateTime(-10, 9, 0),
      },
      {
        id: mat5,
        lotNumber: 'LOT-PEC-0093',
        supplierId: sup3,
        materialName: 'Fruit Pectin Powder',
        deliveryDate: offsetDate(-4),
        expiryDate: offsetDate(60),
        receivedQty: 50,
        usedQty: 0,
        unit: 'kg',
        reorderLevel: 20,
        inspection: {
          packagingClean: 'Pass',
          labelNotExpired: 'Pass',
          halalVerified: 'Fail',
          tempVehicleOk: 'Pass',
        },
        decision: 'Rejected',
        recordedBy: 'Siti Aishah Rahman',
        recordedAt: offsetDateTime(-4, 14, 15),
      },
    ],
    batches: [
      {
        id: bat1,
        productId: prod1,
        productionDate: offsetDate(-11),
        status: 'Completed',
        materials: [{ lotId: mat1, quantityUsed: 200 }],
        yieldPercent: 96.4,
        reworkCount: 0,
        wasteReason: 'Trimming loss',
        wasteKg: 7.2,
        gates: buildInitialGates('Seafood', 8),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-11, 7, 30),
      },
      {
        id: bat2,
        productId: prod2,
        productionDate: offsetDate(-3),
        status: 'In Progress',
        materials: [{ lotId: mat2, quantityUsed: 690 }],
        yieldPercent: 97.8,
        reworkCount: 1,
        wasteReason: 'Line purge',
        wasteKg: 14.5,
        gates: buildInitialGates('Dairy', 5, { nonFirstPassAt: 'cooking' }),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-3, 7, 0),
      },
      {
        id: bat3,
        productId: prod3,
        productionDate: offsetDate(-2),
        status: 'In Progress',
        materials: [
          { lotId: mat3, quantityUsed: 110 },
          { lotId: mat4, quantityUsed: 140 },
        ],
        yieldPercent: 95.1,
        reworkCount: 0,
        wasteReason: 'Jar fill variance',
        wasteKg: 4.8,
        gates: buildInitialGates('Confectionery', 3),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-2, 8, 0),
      },
      {
        id: bat4,
        productId: prod1,
        productionDate: offsetDate(-9),
        status: 'Rejected',
        materials: [{ lotId: mat1, quantityUsed: 120 }],
        yieldPercent: 84.0,
        reworkCount: 2,
        wasteReason: 'Thermal deviation & seal fault',
        wasteKg: 19.2,
        gates: buildInitialGates('Seafood', 4, { deviationAt: 'cooking' }),
        createdBy: 'Siti Aishah Rahman',
        createdAt: offsetDateTime(-9, 7, 45),
      },
    ],
    ccpReadings,
    complianceRecords: [
      {
        id: 'CHK-260101',
        standard: 'Halal',
        batchId: bat1,
        answers: ['Pass', 'Pass', 'Pass', 'Pass'],
        notes: 'All JAKIM Halal certificates verified for Tuna batch.',
        status: 'Compliant',
        passedCount: 4,
        applicableCount: 4,
        submittedBy: 'Siti Aishah Rahman',
        submittedAt: offsetDateTime(-11, 15, 0),
      },
      {
        id: 'CHK-260102',
        standard: 'MeSTI',
        batchId: bat1,
        answers: ['Pass', 'Pass', 'Pass', 'Pass'],
        notes: 'Pre-op sanitation and handler hygiene verified.',
        status: 'Compliant',
        passedCount: 4,
        applicableCount: 4,
        submittedBy: 'Lim Wei Ming',
        submittedAt: offsetDateTime(-11, 16, 15),
      },
      {
        id: 'CHK-260103',
        standard: 'HACCP',
        batchId: bat2,
        answers: ['Pass', 'Pass', 'Fail', 'Pass'],
        notes: 'Pasteurization drop recorded on 4 days ago; corrective hold applied.',
        status: 'Non-Compliant',
        passedCount: 3,
        applicableCount: 4,
        submittedBy: 'Siti Aishah Rahman',
        submittedAt: offsetDateTime(-4, 12, 30),
      },
    ],
    audits: [
      {
        id: 'AUD-2026-001',
        auditType: 'Halal Internal Audit',
        auditDate: offsetDate(-14),
        status: 'Closed',
        auditorName: 'Lim Wei Ming',
        summary: 'Routine Halal assurance verification across dry and cold stores.',
      },
      {
        id: 'AUD-2026-002',
        auditType: 'KKM MeSTI Surveillance',
        auditDate: offsetDate(-2),
        status: 'In Review',
        auditorName: 'Dr. Kavitha Nair',
        summary: 'Sanitation, pest control logs, and dairy pasteurization line check.',
      },
    ],
    ncrs: [
      {
        id: 'NCR-2026-011',
        batchId: bat2,
        title: 'Pasteurization temperature dipped to 70.6°C',
        severity: 'Critical',
        status: 'Open',
        correctiveAction: 'Divert milk to holding tank, inspect steam valve, re-pasteurize.',
        resolutionStatus: 'Awaiting valve calibration sign-off',
        createdDate: offsetDate(-4),
        reportedBy: 'Siti Aishah Rahman',
      },
      {
        id: 'NCR-2026-012',
        batchId: bat4,
        title: 'Chiller storage temperature reached 4.8°C',
        severity: 'Major',
        status: 'In Progress',
        correctiveAction: 'Technician adjusting chiller thermostat; batch quarantined on hold.',
        resolutionStatus: 'Defrost cycle under review',
        createdDate: offsetDate(-9),
        reportedBy: 'Ahmad Faizal Ismail',
      },
      {
        id: 'NCR-2026-009',
        batchId: bat1,
        title: 'Minor carton ink smudge on outer label',
        severity: 'Minor',
        status: 'Resolved',
        correctiveAction: 'Cleaned inkjet printhead and re-labelled 12 cartons.',
        resolutionStatus: 'Verified & closed',
        createdDate: offsetDate(-11),
        reportedBy: 'Lim Wei Ming',
      },
    ],
    auditTrail: [
      {
        id: 'TRL-0001',
        timestamp: offsetDateTime(-11, 7, 30),
        userName: 'Ahmad Faizal Ismail',
        userRole: 'Production Staff',
        module: 'Batches',
        action: 'Create',
        recordId: bat1,
        oldValue: '—',
        newValue: 'Status: In Progress, Product: Canned Tuna in Brine',
      },
      {
        id: 'TRL-0002',
        timestamp: offsetDateTime(-11, 16, 40),
        userName: 'Siti Aishah Rahman',
        userRole: 'QA/QC Manager',
        module: 'Batches',
        action: 'Update',
        recordId: bat1,
        oldValue: 'Status: In Progress',
        newValue: 'Status: Completed',
      },
      {
        id: 'TRL-0003',
        timestamp: offsetDateTime(-4, 11, 20),
        userName: 'Ahmad Faizal Ismail',
        userRole: 'Production Staff',
        module: 'Log CCP Reading',
        action: 'Create',
        recordId: 'LOG1A011B2C3D4E',
        oldValue: '—',
        newValue: 'Pasteurization: 70.6 °C (Fail)',
      },
      {
        id: 'TRL-0004',
        timestamp: offsetDateTime(-4, 12, 10),
        userName: 'Siti Aishah Rahman',
        userRole: 'QA/QC Manager',
        module: 'NCR',
        action: 'Create',
        recordId: 'NCR-2026-011',
        oldValue: '—',
        newValue: 'Severity: Critical, Status: Open',
      },
    ],
    offlineMode: false,
    offlineQueue: [],
    gateTemplates: DEFAULT_GATE_TEMPLATES,
    qualityReadings,
  };
}

export function createBlankWorkspaceState(ownerUser?: AppState['users'][number]): AppState {
  return {
    users: ownerUser ? [ownerUser] : [],
    products: [],
    suppliers: [],
    materialLots: [],
    batches: [],
    ccpReadings: [],
    complianceRecords: [],
    audits: [],
    ncrs: [],
    auditTrail: [],
    offlineMode: false,
    offlineQueue: [],
    gateTemplates: DEFAULT_GATE_TEMPLATES,
    qualityReadings: [],
  };
}
