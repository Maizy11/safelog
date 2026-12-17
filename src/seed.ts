import {
  buildDefaultGateTemplate,
  buildIndustryPreset,
  createGeneralDefaultConfig,
} from './factoryPresets';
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

export const DEMO_FACTORY_NAME = 'Bayu Beku Frozen Foods Sdn Bhd (Demo)';

export const DEFAULT_GATE_TEMPLATES: QualityGateTemplate[] = [
  {
    productType: 'Frozen Poultry',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'fp_rec_temp', name: 'Raw Poultry Chiller / Frozen Temp', type: 'numeric', unit: '°C', min: -24, max: 4, target: -18 },
          { id: 'fp_rec_halal', name: 'JAKIM Halal Slaughter Cert Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'fp_pre_temp', name: 'Marination & Batter Mix Temp', type: 'numeric', unit: '°C', min: 0, max: 8, target: 4 },
          { id: 'fp_pre_clean', name: 'Halal Line Clearance & Sanitation', type: 'boolean' },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'fp_cook_temp', name: 'Core Cooking / Par-Fry Temp', type: 'numeric', unit: '°C', min: 75, max: 98, target: 78 },
          { id: 'fp_cook_time', name: 'Thermal Hold Duration', type: 'duration', unit: 'min', min: 4, max: 20, target: 8 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'fp_cool_temp', name: 'IQF Blast Freezer Core Temp', type: 'numeric', unit: '°C', min: -40, max: -18, target: -22 },
          { id: 'fp_cool_time', name: 'Blast Freeze Cycle Time', type: 'duration', unit: 'min', min: 15, max: 55, target: 35 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'fp_pack_wt', name: 'Pack Net Weight', type: 'numeric', unit: 'g', min: 492, max: 515, target: 500 },
          { id: 'fp_pack_seal', name: 'Heat Seal Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'fp_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'fp_lbl_ok', name: 'Batch Code, Best-Before & Storage Info', type: 'boolean' },
          { id: 'fp_lbl_halal', name: 'Halal Malaysia Logo Verified', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'fp_rel_temp', name: 'Cold Room Staging Temp', type: 'numeric', unit: '°C', min: -25, max: -18, target: -20 },
          { id: 'fp_rel_qa', name: 'QA Final Cold-Chain Release', type: 'boolean' },
        ],
      },
    ],
  },
  {
    productType: 'Frozen Pastry',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'fps_rec_temp', name: 'Chilled Filling / Butter Temp', type: 'numeric', unit: '°C', min: 0, max: 5, target: 3 },
          { id: 'fps_rec_halal', name: 'Halal Shortening & Flour Cert', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'fps_pre_clean', name: 'Dough Sheeter & Filling Line Check', type: 'boolean' },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'fps_cook_temp', name: 'Filling Precook Core Temp', type: 'numeric', unit: '°C', min: 75, max: 100, target: 82 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'fps_cool_temp', name: 'IQF Spiral Freezer Core Temp', type: 'numeric', unit: '°C', min: -38, max: -18, target: -21 },
          { id: 'fps_cool_time', name: 'Freezing Cycle Duration', type: 'duration', unit: 'min', min: 15, max: 50, target: 30 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'fps_pack_wt', name: 'Tray Net Weight', type: 'numeric', unit: 'g', min: 395, max: 415, target: 400 },
          { id: 'fps_pack_seal', name: 'Pouch Seal Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'fps_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'fps_lbl_ok', name: 'Allergen & Batch Label Check', type: 'boolean' },
          { id: 'fps_lbl_halal', name: 'Halal Malaysia Logo Verified', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'fps_rel_qa', name: 'QA Final Cold-Chain Release', type: 'boolean' },
        ],
      },
    ],
  },
  {
    productType: 'Frozen Meat',
    stages: [
      {
        stageKey: 'receiving',
        parameters: [
          { id: 'fm_rec_temp', name: 'Frozen Beef Block Temp', type: 'numeric', unit: '°C', min: -25, max: -18, target: -19 },
          { id: 'fm_rec_halal', name: 'JAKIM Halal & Vet Cert Verified', type: 'boolean' },
        ],
      },
      {
        stageKey: 'preprocess',
        parameters: [
          { id: 'fm_pre_temp', name: 'Mincing & Mixing Room Temp', type: 'numeric', unit: '°C', min: 0, max: 10, target: 6 },
        ],
      },
      {
        stageKey: 'cooking',
        parameters: [
          { id: 'fm_cook_temp', name: 'Pre-Sear / Core Lethality Check', type: 'numeric', unit: '°C', min: 75, max: 95, target: 77 },
        ],
      },
      {
        stageKey: 'cooling',
        parameters: [
          { id: 'fm_cool_temp', name: 'Blast Freezer Core Temp', type: 'numeric', unit: '°C', min: -40, max: -18, target: -23 },
          { id: 'fm_cool_time', name: 'Blast Freeze Duration', type: 'duration', unit: 'min', min: 15, max: 45, target: 28 },
        ],
      },
      {
        stageKey: 'packing',
        parameters: [
          { id: 'fm_pack_wt', name: 'Pack Net Weight', type: 'numeric', unit: 'g', min: 592, max: 615, target: 600 },
          { id: 'fm_pack_seal', name: 'Vacuum Pack Seal Integrity', type: 'boolean' },
        ],
      },
      {
        stageKey: 'metal',
        parameters: [
          { id: 'fm_met_rej', name: 'Metal Detector Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
        ],
      },
      {
        stageKey: 'labelling',
        parameters: [
          { id: 'fm_lbl_ok', name: 'Label & Slaughter Lot Traceability', type: 'boolean' },
          { id: 'fm_lbl_halal', name: 'Halal Malaysia Logo Verified', type: 'boolean' },
        ],
      },
      {
        stageKey: 'release',
        parameters: [
          { id: 'fm_rel_qa', name: 'QA Final Cold-Chain Release', type: 'boolean' },
        ],
      },
    ],
  },
];

function buildInitialGates(
  productType: string,
  completedCount: number,
  options?: { deviationAt?: GateStageKey; nonFirstPassAt?: GateStageKey }
): BatchGateRecord[] {
  const tpl =
    DEFAULT_GATE_TEMPLATES.find((t) => t.productType === productType) ||
    buildDefaultGateTemplate(productType);
  return tpl.stages.map((st, idx) => {
    const isCompleted = idx < completedCount;
    const isDev = options?.deviationAt === st.stageKey;
    const isRework = options?.nonFirstPassAt === st.stageKey;
    return {
      stageKey: st.stageKey,
      status: isCompleted ? (isDev ? 'Deviation' : 'Passed') : 'Pending',
      firstPass: isCompleted ? !isDev && !isRework : true,
      deviationNote: isDev
        ? 'Minor blast freezer defrost hold logged and re-verified by QA.'
        : undefined,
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

  const prod1 = 'PRD-FRZ-NUG-01';
  const prod2 = 'PRD-FRZ-KRP-02';
  const prod3 = 'PRD-FRZ-BRG-03';

  const sup1 = 'SUP-TERNAK-01';
  const sup2 = 'SUP-TEPUNG-02';
  const sup3 = 'SUP-REMPAH-03';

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
      measuredValue: 78.6,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-13, 9, 15),
    },
    {
      id: 'LOG1A002B2C3D4E',
      batchId: bat1,
      checkpoint: 'blast_freezing',
      measuredValue: -23.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-13, 10, 40),
    },
    {
      id: 'LOG1A003B2C3D4E',
      batchId: bat1,
      checkpoint: 'cold_room_storage',
      measuredValue: -19.8,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-12, 14, 5),
    },
    {
      id: 'LOG1A004B2C3D4E',
      batchId: bat1,
      checkpoint: 'cold_room_storage',
      measuredValue: -20.5,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-11, 14, 20),
    },
    {
      id: 'LOG1A005B2C3D4E',
      batchId: bat4,
      checkpoint: 'cooking_core',
      measuredValue: 72.1,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-10, 8, 50),
    },
    {
      id: 'LOG1A006B2C3D4E',
      batchId: bat4,
      checkpoint: 'cooking_core',
      measuredValue: 77.9,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-10, 9, 30),
    },
    {
      id: 'LOG1A007B2C3D4E',
      batchId: bat4,
      checkpoint: 'cold_room_storage',
      measuredValue: -14.2,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-9, 15, 10),
    },
    {
      id: 'LOG1A008B2C3D4E',
      batchId: bat2,
      checkpoint: 'cooking_core',
      measuredValue: 81.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-7, 8, 15),
    },
    {
      id: 'LOG1A009B2C3D4E',
      batchId: bat2,
      checkpoint: 'blast_freezing',
      measuredValue: -21.8,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-6, 10, 30),
    },
    {
      id: 'LOG1A010B2C3D4E',
      batchId: bat2,
      checkpoint: 'cooking_core',
      measuredValue: 79.2,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-5, 9, 45),
    },
    {
      id: 'LOG1A011B2C3D4E',
      batchId: bat2,
      checkpoint: 'blast_freezing',
      measuredValue: -15.4,
      passed: false,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-4, 11, 20),
    },
    {
      id: 'LOG1A012B2C3D4E',
      batchId: bat2,
      checkpoint: 'blast_freezing',
      measuredValue: -24.6,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-4, 11, 55),
    },
    {
      id: 'LOG1A013B2C3D4E',
      batchId: bat2,
      checkpoint: 'cold_room_storage',
      measuredValue: -19.6,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-3, 13, 15),
    },
    {
      id: 'LOG1A014B2C3D4E',
      batchId: bat3,
      checkpoint: 'cooking_core',
      measuredValue: 77.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-2, 9, 0),
    },
    {
      id: 'LOG1A015B2C3D4E',
      batchId: bat3,
      checkpoint: 'cold_room_storage',
      measuredValue: -20.1,
      passed: true,
      recordedBy: 'Siti Aishah Rahman',
      recordedAt: offsetDateTime(-2, 16, 10),
    },
    {
      id: 'LOG1A016B2C3D4E',
      batchId: bat2,
      checkpoint: 'cooking_core',
      measuredValue: 80.3,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-1, 10, 0),
    },
    {
      id: 'LOG1A017B2C3D4E',
      batchId: bat2,
      checkpoint: 'cold_room_storage',
      measuredValue: -20.4,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(-1, 14, 45),
    },
    {
      id: 'LOG1A018B2C3D4E',
      batchId: bat2,
      checkpoint: 'blast_freezing',
      measuredValue: -22.9,
      passed: true,
      recordedBy: 'Ahmad Faizal Ismail',
      recordedAt: offsetDateTime(0, 8, 30),
    },
  ];

  // Quality parameter readings across frozen products for Quality Trends & Six Sigma Process Capability
  const qualityReadings: QualityParameterReading[] = [
    // Frozen Chicken Nuggets (IQF) - Core Cooking Temp (°C) (target 78, min 75, max 85) — 14 points
    ...[78.1, 77.8, 78.4, 78.0, 78.6, 77.9, 78.2, 78.5, 78.7, 78.3, 78.1, 72.1, 78.9, 78.2].map(
      (val, i) => ({
        id: `QR-NUG-${i + 1}`,
        productId: prod1,
        batchId: bat1,
        parameter: 'Core Cooking Temp (°C)',
        unit: '°C',
        value: val,
        target: 78,
        minLimit: 75,
        maxLimit: 85,
        passed: val >= 75 && val <= 85,
        recordedAt: offsetDateTime(-13 + i, 9, 0),
      })
    ),
    // Frozen Curry Puff (Karipap Pusing) - Net Weight (g) (target 400, min 395, max 415) — 12 points
    ...[401.2, 400.4, 402.1, 399.8, 401.5, 403.0, 400.7, 401.1, 399.5, 400.2, 392.4, 400.8].map(
      (val, i) => ({
        id: `QR-KRP-${i + 1}`,
        productId: prod2,
        batchId: bat2,
        parameter: 'Net Weight (g)',
        unit: 'g',
        value: val,
        target: 400,
        minLimit: 395,
        maxLimit: 415,
        passed: val >= 395 && val <= 415,
        recordedAt: offsetDateTime(-11 + i, 10, 30),
      })
    ),
    // Frozen Beef Burger Patty - Blast Freezer Temp (°C) (target -22, min -38, max -18) — 12 points
    ...[-22.4, -21.9, -23.1, -22.0, -22.8, -23.4, -21.6, -22.5, -23.0, -22.1, -15.4, -22.7].map(
      (val, i) => ({
        id: `QR-BRG-${i + 1}`,
        productId: prod3,
        batchId: bat3,
        parameter: 'Blast Freezer Temp (°C)',
        unit: '°C',
        value: val,
        target: -22,
        minLimit: -38,
        maxLimit: -18,
        passed: val >= -38 && val <= -18,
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
        factoryName: DEMO_FACTORY_NAME,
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
        factoryName: DEMO_FACTORY_NAME,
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
        factoryName: DEMO_FACTORY_NAME,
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
        factoryName: DEMO_FACTORY_NAME,
      },
      {
        id: 'USR-LAUD-05',
        name: 'Dr. Kavitha Nair',
        email: 'lead.auditor@safelog.test',
        password: 'Password@123',
        role: 'Lead Auditor',
        status: 'Active',
        failedAttempts: 0,
        factoryName: DEMO_FACTORY_NAME,
      },
      {
        id: 'USR-MGMT-06',
        name: 'Encik Razak Mansor',
        email: 'director@safelog.test',
        password: 'Password@123',
        role: 'Top Management',
        status: 'Active',
        failedAttempts: 0,
        factoryName: DEMO_FACTORY_NAME,
      },
      {
        id: 'USR-LOCKED-07',
        name: 'Hafizuddin Omar',
        email: 'hafiz@safelog.test',
        password: 'Password@123',
        role: 'Production Staff',
        status: 'Locked',
        failedAttempts: 5,
        factoryName: DEMO_FACTORY_NAME,
      },
    ],
    products: [
      {
        id: prod1,
        name: 'Frozen Chicken Nuggets (IQF 500g)',
        type: 'Frozen Poultry',
        shelfLifeMonths: 12,
      },
      {
        id: prod2,
        name: 'Frozen Curry Puff / Karipap Pusing (400g)',
        type: 'Frozen Pastry',
        shelfLifeMonths: 9,
      },
      {
        id: prod3,
        name: 'Frozen Marinated Beef Burger Patty (600g)',
        type: 'Frozen Meat',
        shelfLifeMonths: 12,
      },
    ],
    suppliers: [
      {
        id: sup1,
        company: 'Ternak Halal Poultry & Meat Sdn Bhd',
        contactPerson: 'Encik Azlan Yusof',
        certificateRef: 'DEMO-HALAL-MYS-2024-0812',
        status: 'Active',
        expiryDate: offsetDate(185),
      },
      {
        id: sup2,
        company: 'Desa Tepung & Shortening Supply Co',
        contactPerson: 'Ms. Tan Mei Ling',
        certificateRef: 'DEMO-HALAL-MYS-2025-1140',
        status: 'Active',
        expiryDate: offsetDate(18),
      },
      {
        id: sup3,
        company: 'Cahaya Rempah & Marinade Resource',
        contactPerson: 'Puan Zaiton Bakar',
        certificateRef: 'DEMO-HALAL-MYS-2023-0499',
        status: 'Expired',
        expiryDate: offsetDate(-42),
      },
    ],
    materialLots: [
      {
        id: mat1,
        lotNumber: 'LOT-AYM-2601',
        supplierId: sup1,
        materialName: 'Deboned Halal Chicken Breast (Frozen)',
        deliveryDate: offsetDate(-12),
        expiryDate: offsetDate(120),
        receivedQty: 600,
        usedQty: 380,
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
        lotNumber: 'LOT-TPG-8814',
        supplierId: sup2,
        materialName: 'Pastry Flour & Halal Butter Margin Mix',
        deliveryDate: offsetDate(-5),
        expiryDate: offsetDate(14),
        receivedQty: 450,
        usedQty: 360,
        unit: 'kg',
        reorderLevel: 120,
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
        lotNumber: 'LOT-DGG-4402',
        supplierId: sup1,
        materialName: 'Halal Boneless Beef Chuck (Frozen)',
        deliveryDate: offsetDate(-3),
        expiryDate: offsetDate(95),
        receivedQty: 400,
        usedQty: 160,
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
        lotNumber: 'LOT-BCR-1190',
        supplierId: sup2,
        materialName: 'Golden Batter & Breadcrumb Coating',
        deliveryDate: offsetDate(-10),
        expiryDate: offsetDate(210),
        receivedQty: 350,
        usedQty: 120,
        unit: 'kg',
        reorderLevel: 80,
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
        lotNumber: 'LOT-RMP-0093',
        supplierId: sup3,
        materialName: 'Black Pepper & Soy Marinade Premix',
        deliveryDate: offsetDate(-4),
        expiryDate: offsetDate(60),
        receivedQty: 60,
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
        materials: [
          { lotId: mat1, quantityUsed: 240 },
          { lotId: mat4, quantityUsed: 120 },
        ],
        yieldPercent: 96.4,
        reworkCount: 0,
        wasteReason: 'Batter line trim',
        wasteKg: 6.4,
        gates: buildInitialGates('Frozen Poultry', 8),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-11, 7, 30),
      },
      {
        id: bat2,
        productId: prod2,
        productionDate: offsetDate(-3),
        status: 'In Progress',
        materials: [{ lotId: mat2, quantityUsed: 360 }],
        yieldPercent: 97.2,
        reworkCount: 1,
        wasteReason: 'Dough edge trim',
        wasteKg: 11.2,
        gates: buildInitialGates('Frozen Pastry', 5, { nonFirstPassAt: 'cooling' }),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-3, 7, 0),
      },
      {
        id: bat3,
        productId: prod3,
        productionDate: offsetDate(-2),
        status: 'In Progress',
        materials: [{ lotId: mat3, quantityUsed: 160 }],
        yieldPercent: 95.8,
        reworkCount: 0,
        wasteReason: 'Patty forming variance',
        wasteKg: 4.1,
        gates: buildInitialGates('Frozen Meat', 3),
        createdBy: 'Ahmad Faizal Ismail',
        createdAt: offsetDateTime(-2, 8, 0),
      },
      {
        id: bat4,
        productId: prod1,
        productionDate: offsetDate(-9),
        status: 'Rejected',
        materials: [{ lotId: mat1, quantityUsed: 140 }],
        yieldPercent: 83.5,
        reworkCount: 2,
        wasteReason: 'Cold room excursion & under-cook',
        wasteKg: 18.6,
        gates: buildInitialGates('Frozen Poultry', 4, { deviationAt: 'cooking' }),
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
        notes: 'All JAKIM Halal abattoir certificates verified for Frozen Chicken Nuggets batch.',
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
        notes: 'IQF tunnel sanitation and cold room hygiene verified.',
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
        notes: 'Blast freezer excursion to -15.4°C recorded 4 days ago; quarantine hold executed.',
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
        auditType: 'Halal Cold-Chain Internal Audit',
        auditDate: offsetDate(-14),
        status: 'Closed',
        auditorName: 'Lim Wei Ming',
        summary: 'Routine Halal assurance verification across frozen meat cold rooms and IQF lines.',
      },
      {
        id: 'AUD-2026-002',
        auditType: 'KKM MeSTI & HACCP Surveillance',
        auditDate: offsetDate(-2),
        status: 'In Review',
        auditorName: 'Dr. Kavitha Nair',
        summary: 'Thermal cooking core logs, blast freezer calibration, and cold-chain release check.',
      },
    ],
    ncrs: [
      {
        id: 'NCR-2026-011',
        batchId: bat2,
        title: 'IQF blast freezer temperature drifted to -15.4°C',
        severity: 'Critical',
        status: 'Open',
        correctiveAction: 'Hold curry puff trays in Buffer Room A, defrost evaporator coil, re-freeze to ≤-18°C.',
        resolutionStatus: 'Awaiting refrigeration technician sign-off',
        createdDate: offsetDate(-4),
        reportedBy: 'Siti Aishah Rahman',
      },
      {
        id: 'NCR-2026-012',
        batchId: bat4,
        title: 'Cold room storage reached -14.2°C during loading',
        severity: 'Major',
        status: 'In Progress',
        correctiveAction: 'Repair loading bay strip curtain and quarantine affected nugget pallets.',
        resolutionStatus: 'Door seal replacement underway',
        createdDate: offsetDate(-9),
        reportedBy: 'Ahmad Faizal Ismail',
      },
      {
        id: 'NCR-2026-009',
        batchId: bat1,
        title: 'Minor frost condensation on outer carton barcode',
        severity: 'Minor',
        status: 'Resolved',
        correctiveAction: 'Wiped cartons and re-printed thermal freezer-grade labels on 10 boxes.',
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
        newValue: 'Status: In Progress, Product: Frozen Chicken Nuggets (IQF 500g)',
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
        newValue: 'Blast Freezer: -15.4 °C (Fail)',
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
    factoryConfig: buildIndustryPreset('Frozen Food Manufacturing'),
  };
}

export function createBlankWorkspaceState(ownerUser?: AppState['users'][number]): AppState {
  const defaultConfig = createGeneralDefaultConfig();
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
    gateTemplates: defaultConfig.productTypes.map((pt) =>
      buildDefaultGateTemplate(pt)
    ),
    qualityReadings: [],
    factoryConfig: defaultConfig,
  };
}
