import {
  FactoryConfig,
  GateStageKey,
  ManufacturingCategory,
  QualityGateTemplate,
} from './types';

export const MANUFACTURING_CATEGORIES: ManufacturingCategory[] = [
  'Frozen Food Manufacturing',
  'Biscuit & Bakery Manufacturing',
  'Processed Meat Manufacturing',
  'Seafood Manufacturing',
  'Ready-to-Eat (RTE) Manufacturing',
  'General SME Food Processing',
];

export function buildIndustryPreset(
  category: ManufacturingCategory
): FactoryConfig {
  switch (category) {
    case 'Frozen Food Manufacturing':
      return {
        manufacturingCategory: 'Frozen Food Manufacturing',
        productTypes: ['Frozen Poultry', 'Frozen Pastry', 'Frozen Meat'],
        productionProcesses: [
          'Cold Receiving & Halal Check',
          'Preparation & Blending',
          'Thermal Cooking / Par-Fry',
          'IQF Blast Freezing',
          'Packing & Sealing',
          'Metal Detection',
          'Halal Labelling',
          'Cold Room Release',
        ],
        ccpCheckpoints: [
          {
            key: 'cooking_core',
            label: 'Cooking Core Temperature',
            target: 78,
            limit: 75,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'blast_freezing',
            label: 'IQF Blast Freezer Temperature',
            target: -35,
            limit: -18,
            unit: '°C',
            direction: 'lte',
          },
          {
            key: 'cold_room_storage',
            label: 'Cold Room Storage Temperature',
            target: -20,
            limit: -18,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Core Cooking Temp (°C)',
          'Blast Freezer Temp (°C)',
          'Net Weight (g)',
        ],
        checklists: {
          Halal: [
            'All meat, poultry, and pastry ingredients hold valid JAKIM / recognised Halal certification.',
            'Dedicated Halal cold room, cutters, and batter lines are free from Najis or cross-contamination.',
            'Halal assurance records, pre-op sanitation logs, and staff hygiene checks are up to date.',
            'Finished frozen cartons display the approved Halal Malaysia logo and traceable batch code.',
          ],
          MeSTI: [
            'Processing floors, walls, drains, and stainless contact surfaces are clean and sanitised.',
            'Pest control traps and air curtains at cold room loading bays are intact and pest-free.',
            'Food handlers wear clean insulated attire, hairnets, gloves, and follow handwashing SOPs.',
            'Potable water, ice supply, and chemical storage segregation meet KKM MeSTI standards.',
          ],
          HACCP: [
            'Thermocouples, blast freezer probes, and metal detectors are calibrated within due dates.',
            'Thermal cooking core (≥75°C) and blast freezing (≤-18°C) limits are monitored per batch.',
            'Corrective action & hold procedures were executed immediately for any cold-chain deviation.',
            'Prerequisite programmes (PRP) and QC verification logs are signed off before cold release.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-FRZ-1',
            zoneName: 'Frozen Finished Goods Cold Room',
            tempRange: '≤ -18 °C',
            humidityOrNote: 'Continuous probe log; keep doors sealed during defrost',
          },
          {
            id: 'STG-FRZ-2',
            zoneName: 'Chiller Thawing & Staging Room',
            tempRange: '0 – 4 °C',
            humidityOrNote: 'Max 24h hold for marinated protein prior to cooking',
          },
          {
            id: 'STG-FRZ-3',
            zoneName: 'Dry Batter, Flour & Packaging Store',
            tempRange: '15 – 25 °C',
            humidityOrNote: 'Palletised 15 cm off floor, RH < 65%',
          },
        ],
        inventoryMethod: 'FEFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Packaging intact, clean, and free from freezer burn or damage',
            'Label, lot number, and expiry date readable and not expired',
            'Halal Malaysia / recognised Halal certificate verified',
            'Refrigerated delivery vehicle temperature acceptable (≤ -18 °C / ≤ 4 °C)',
          ],
        },
      };

    case 'Biscuit & Bakery Manufacturing':
      return {
        manufacturingCategory: 'Biscuit & Bakery Manufacturing',
        productTypes: ['Biscuits & Cookies', 'Baked Pastries', 'Bread & Buns'],
        productionProcesses: [
          'Ingredient Receiving',
          'Weighing & Sieving',
          'Dough Mixing & Forming',
          'Oven Baking',
          'Ambient Cooling',
          'Flow-Wrap Packing',
          'Metal Detection',
          'Finished Goods Release',
        ],
        ccpCheckpoints: [
          {
            key: 'oven_baking',
            label: 'Oven Baking Core Temperature',
            target: 185,
            limit: 175,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'water_activity',
            label: 'Post-Bake Water Activity (aw)',
            target: 0.35,
            limit: 0.6,
            unit: 'aw',
            direction: 'lte',
          },
          {
            key: 'dry_storage',
            label: 'Dry Warehouse Temperature',
            target: 23,
            limit: 28,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Oven Baking Temp (°C)',
          'Moisture / Water Activity (aw)',
          'Pack Net Weight (g)',
        ],
        checklists: {
          Halal: [
            'All shortenings, emulsifiers, butter, and flavourings hold valid JAKIM / recognised Halal certification.',
            'Baking trays, mixers, and brushes are animal-bristle-free and dedicated to Halal production.',
            'Allergen & Halal segregation records and line clearance logs are signed before changeover.',
            'Outer tins/packs display approved Halal Malaysia logo and accurate best-before coding.',
          ],
          MeSTI: [
            'Flour sieves, mixers, conveyor belts, and cooling racks are clean and residue-free.',
            'Pest bait stations and insectocutors around dry flour stores are intact and pest-free.',
            'Bakers wear clean uniforms, hairnets, and follow dry-cleaning / allergen SOPs.',
            'Food-grade lubricants and cleaning chemicals are locked separately from ingredients.',
          ],
          HACCP: [
            'Flour sifter mesh (≤2 mm), oven thermometers, and metal detector test pieces are verified.',
            'Oven baking profile and post-bake moisture / aw limits are logged for every batch.',
            'Any failed metal detector or glass/brittle plastic check triggers immediate quarantine.',
            'QA/QC verification sign-off completed before finished goods dispatch.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-BAK-1',
            zoneName: 'Dry Flour & Sugar Warehouse',
            tempRange: '15 – 25 °C',
            humidityOrNote: 'Keep dry (RH < 60%) with pest-proof sealed pallets',
          },
          {
            id: 'STG-BAK-2',
            zoneName: 'Butter, Egg & Cream Chiller',
            tempRange: '0 – 4 °C',
            humidityOrNote: 'Strict FEFO rotation for dairy & egg fillings',
          },
          {
            id: 'STG-BAK-3',
            zoneName: 'Finished Biscuit Dispatch Store',
            tempRange: '18 – 26 °C',
            humidityOrNote: 'Airtight sealed cartons away from direct sunlight',
          },
        ],
        inventoryMethod: 'FIFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Bags/cartons intact, dry, and free from pest or moisture damage',
            'Label, lot number, and best-before date clear and valid',
            'Halal certificate verified (especially shortenings & emulsifiers)',
            'Delivery vehicle clean, dry, and odour-free',
          ],
        },
      };

    case 'Processed Meat Manufacturing':
      return {
        manufacturingCategory: 'Processed Meat Manufacturing',
        productTypes: ['Sausages & Frankfurters', 'Meatballs & Patties', 'Deli & Smoked Meats'],
        productionProcesses: [
          'Raw Meat Receiving',
          'Mincing & Emulsifying',
          'Casing & Forming',
          'Thermal Smoking / Cooking',
          'Rapid Chilling',
          'Vacuum Packing',
          'Metal Detection',
          'Cold Chain Release',
        ],
        ccpCheckpoints: [
          {
            key: 'cooking_core',
            label: 'Thermal Smokehouse Core Temp',
            target: 76,
            limit: 74,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'chiller_storage',
            label: 'Chiller / Cold Room Temp',
            target: 2,
            limit: 4,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Smokehouse Core Temp (°C)',
          'Nitrite / Brine Concentration (ppm)',
          'Vacuum Pack Weight (g)',
        ],
        checklists: {
          Halal: [
            'All carcasses and meat cuts originate from JAKIM-approved Halal abattoirs with veterinary certs.',
            'Processing grinders, stuffers, and smokehouses are strictly dedicated to Halal meat.',
            'Non-meat casings, binders, and spices carry valid Halal certification.',
            'Finished vacuum packs bear verified Halal logo and slaughter/production lot traceability.',
          ],
          MeSTI: [
            'Meat contact grinders, bowls, and floors are deep-cleaned and sanitised at shift end.',
            'Chiller condensation, drains, and pest traps are clean and monitored.',
            'Staff wear clean waterproof aprons, boots, gloves, and follow hygiene dip procedures.',
            'Potable ice/water and sanitation chemicals are segregated per KKM MeSTI rules.',
          ],
          HACCP: [
            'Core temp probes and metal detectors are calibrated daily before start-up.',
            'Thermal lethality (≥74°C core) and rapid chilling (<4°C) limits are logged per batch.',
            'Corrective action & NCR logged immediately for any under-cooked or seal-defect pack.',
            'QA batch release checklist completed prior to cold-chain distribution.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-MET-1',
            zoneName: 'Raw Meat Frozen Store',
            tempRange: '≤ -18 °C',
            humidityOrNote: 'Segregated raw zone; no contact with cooked packs',
          },
          {
            id: 'STG-MET-2',
            zoneName: 'Finished Chilled Meat Store',
            tempRange: '0 – 4 °C',
            humidityOrNote: 'Continuous alarm monitoring; strict FEFO',
          },
        ],
        inventoryMethod: 'FEFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Vacuum/carton packaging intact with no blood leakage or tears',
            'Abattoir health cert, lot code, and expiry readable',
            'JAKIM / recognised Halal slaughter certificate verified',
            'Cold truck temperature within spec (≤ 4 °C chilled / ≤ -18 °C frozen)',
          ],
        },
      };

    case 'Seafood Manufacturing':
      return {
        manufacturingCategory: 'Seafood Manufacturing',
        productTypes: ['Canned & Retort Seafood', 'Surimi & Fish Balls', 'Chilled Fillets'],
        productionProcesses: [
          'Catch Receiving',
          'Sorting & Evisceration',
          'Brining / Forming',
          'Cooking / Retort',
          'Rapid Chilling',
          'Canning / Packing',
          'Metal Detection',
          'Final Release',
        ],
        ccpCheckpoints: [
          {
            key: 'cooking_core',
            label: 'Retort / Cooking Core Temp',
            target: 85,
            limit: 75,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'chiller_storage',
            label: 'Chiller / Ice Storage Temp',
            target: 2,
            limit: 4,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Cooking / Retort Temp (°C)',
          'Brine pH',
          'Net Weight (g)',
        ],
        checklists: {
          Halal: [
            'All seafood species, surimi cryoprotectants, and oils hold valid Halal assurance.',
            'Evisceration and processing lines remain free from prohibited additives.',
            'Sanitation logs and staff hygiene records are current.',
            'Finished packs display accurate Halal logo and batch lot number.',
          ],
          MeSTI: [
            'Wet processing floors, drains, and tables are flushed, scrubbed, and sanitised.',
            'Pest and fly screens are intact across wet receiving bays.',
            'Handlers wear clean boots, aprons, gloves, and hairnets.',
            'Food-grade ice and potable water chlorine checks meet KKM MeSTI standards.',
          ],
          HACCP: [
            'Histamine-risk species chilled ≤4°C upon receiving and during staging.',
            'Cooking / retort core temperature and metal detector checks verified per batch.',
            'Deviation holds applied immediately for any failed seam or temperature reading.',
            'QA final release signed prior to dispatch.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-SEA-1',
            zoneName: 'Wet Chiller & Slurry Ice Room',
            tempRange: '0 – 4 °C',
            humidityOrNote: 'Clean potable ice drainage checked twice per shift',
          },
          {
            id: 'STG-SEA-2',
            zoneName: 'Frozen Seafood Cold Store',
            tempRange: '≤ -18 °C',
            humidityOrNote: 'Air circulation clearance around pallets',
          },
        ],
        inventoryMethod: 'FEFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Insulated tubs/packaging intact, clean, and iced',
            'Freshness / sensory check and lot expiry acceptable',
            'Halal certificate & catch origin verified',
            'Vehicle temperature ≤ 4 °C (chilled) or ≤ -18 °C (frozen)',
          ],
        },
      };

    case 'Ready-to-Eat (RTE) Manufacturing':
      return {
        manufacturingCategory: 'Ready-to-Eat (RTE) Manufacturing',
        productTypes: ['RTE Meals & Retort Pouches', 'Sauces & Pastes', 'Prepared Salads & Bento'],
        productionProcesses: [
          'Ingredient Receiving',
          'Washing & Prep',
          'Kettle Cooking / Retort',
          'Rapid Blast Chill',
          'Clean-Room Portioning',
          'Sealing & Coding',
          'Metal Detection',
          'QA Release',
        ],
        ccpCheckpoints: [
          {
            key: 'cooking_core',
            label: 'Cooking / Retort Core Temp',
            target: 82,
            limit: 75,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'pasteurization',
            label: 'Hot Fill / Sauce Temp',
            target: 85,
            limit: 80,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'chiller_storage',
            label: 'High-Care Chiller Temp',
            target: 3,
            limit: 5,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Cooking Core Temp (°C)',
          'Sauce pH',
          'Pouch Net Weight (g)',
        ],
        checklists: {
          Halal: [
            'All sauces, pastes, proteins, and seasonings hold valid JAKIM / recognised Halal certs.',
            'High-care RTE kitchen utensils and kettles are dedicated exclusively to Halal production.',
            'Halal assurance logs and cleaning records are signed per shift.',
            'Pouches/trays show accurate Halal Malaysia logo and batch code.',
          ],
          MeSTI: [
            'High-care and low-care zones maintain strict separation of utensils and staff.',
            'Pest traps, drains, and air filters are inspected and pest-free.',
            'Food handlers wear clean high-care coats, masks, hairnets, and gloves.',
            'Water quality and chemical segregation comply with KKM MeSTI.',
          ],
          HACCP: [
            'Time-temperature control during cooking and rapid blast-chill (≤5°C) verified.',
            'Pouch seal integrity and metal detection verified per batch.',
            'Immediate hold and corrective action raised for any CCP failure.',
            'QA/QC release completed before chilled or ambient dispatch.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-RTE-1',
            zoneName: 'High-Care Chilled Dispatch',
            tempRange: '0 – 5 °C',
            humidityOrNote: 'Strict FEFO; max shelf-life tracking per batch',
          },
          {
            id: 'STG-RTE-2',
            zoneName: 'Ambient Retort & Dry Store',
            tempRange: '15 – 25 °C',
            humidityOrNote: 'Dry ventilated shelving for retort pouches & spices',
          },
        ],
        inventoryMethod: 'FEFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Primary packaging clean, sealed, and undamaged',
            'Lot number, allergen label, and expiry valid',
            'Halal certificate verified',
            'Delivery vehicle clean and within required temperature range',
          ],
        },
      };

    case 'General SME Food Processing':
    default:
      return {
        manufacturingCategory: 'General SME Food Processing',
        productTypes: ['Packaged Food', 'Beverage & Dairy', 'Condiments & Sauces'],
        productionProcesses: [
          'Receiving',
          'Pre-process',
          'Thermal / Main Process',
          'Cooling / Conditioning',
          'Packing & Sealing',
          'Foreign Matter Check',
          'Labelling',
          'Final Release',
        ],
        ccpCheckpoints: [
          {
            key: 'pasteurization',
            label: 'Pasteurization / Heat Temp',
            target: 75,
            limit: 72,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'cooking_core',
            label: 'Cooking Core Temperature',
            target: 78,
            limit: 75,
            unit: '°C',
            direction: 'gte',
          },
          {
            key: 'chiller_storage',
            label: 'Chiller / Storage Temperature',
            target: 2,
            limit: 4,
            unit: '°C',
            direction: 'lte',
          },
        ],
        monitoringParameters: [
          'Process Temperature (°C)',
          'Product pH / Brix',
          'Net Weight (g)',
        ],
        checklists: {
          Halal: [
            'All raw materials and processing aids hold valid JAKIM / recognised Halal certification.',
            'Dedicated Halal storage, utensils, and processing lines are free from Najis or non-Halal cross-contamination.',
            'Halal assurance records, sanitation logs, and staff hygiene compliance are up to date.',
            'Finished product packaging bears the approved Halal Malaysia logo and accurate batch coding.',
          ],
          MeSTI: [
            'Processing area floors, walls, drains, and food-contact surfaces are clean and sanitised.',
            'Pest control traps and insectocutors are intact, numbered, and free from pest activity.',
            'Food handlers wear clean protective attire, hairnets, and follow handwashing SOPs.',
            'Potable water, ice supply, and chemical storage segregation meet KKM MeSTI requirements.',
          ],
          HACCP: [
            'Critical Control Point (CCP) monitoring instruments are calibrated and within verification dates.',
            'CCP limits (temperature, time, metal detection) are monitored at scheduled frequency.',
            'Corrective action procedures were followed immediately for any CCP deviation.',
            'Prerequisite programmes (PRP) and verification records are signed off by QA/QC.',
          ],
        },
        storageRequirements: [
          {
            id: 'STG-GEN-1',
            zoneName: 'Dry Ingredients & Packaging Store',
            tempRange: '15 – 25 °C',
            humidityOrNote: 'Clean, dry, elevated pallets away from walls',
          },
          {
            id: 'STG-GEN-2',
            zoneName: 'Chilled / Temperature-Controlled Store',
            tempRange: '0 – 4 °C',
            humidityOrNote: 'Daily temperature verification & FEFO rotation',
          },
        ],
        inventoryMethod: 'FEFO',
        supplierVerification: {
          requireHalalCert: true,
          blockExpiredCertOnReceive: true,
          expiryWarningDays: 30,
          requiredChecks: [
            'Packaging intact and clean',
            'Label and lot readable and not expired',
            'Halal logo or certificate verified',
            'Delivery temperature and vehicle condition acceptable',
          ],
        },
      };
  }
}

export function createGeneralDefaultConfig(): FactoryConfig {
  return buildIndustryPreset('General SME Food Processing');
}

const DEFAULT_STAGE_KEYS: GateStageKey[] = [
  'receiving',
  'preprocess',
  'cooking',
  'cooling',
  'packing',
  'metal',
  'labelling',
  'release',
];

export function buildDefaultGateTemplate(productType: string): QualityGateTemplate {
  const slug =
    productType
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'custom';

  return {
    productType,
    stages: DEFAULT_STAGE_KEYS.map((stageKey) => {
      switch (stageKey) {
        case 'receiving':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_rec_halal`, name: 'Halal Cert & Integrity Check', type: 'boolean' },
              { id: `${slug}_rec_pkg`, name: 'Packaging & Condition Check', type: 'boolean' },
            ],
          };
        case 'preprocess':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_pre_clean`, name: 'Line Clearance & Sanitation', type: 'boolean' },
            ],
          };
        case 'cooking':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_cook_temp`, name: 'Thermal / Process Temp', type: 'numeric', unit: '°C', min: 70, max: 195, target: 78 },
            ],
          };
        case 'cooling':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_cool_time`, name: 'Cooling / Stabilization Duration', type: 'duration', unit: 'min', min: 5, max: 60, target: 30 },
            ],
          };
        case 'packing':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_pack_wt`, name: 'Net Weight', type: 'numeric', unit: 'g', min: 95, max: 1050, target: 500 },
              { id: `${slug}_pack_seal`, name: 'Seal Integrity Check', type: 'boolean' },
            ],
          };
        case 'metal':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_met_rej`, name: 'Metal / Foreign Matter Rejects', type: 'count', unit: 'pcs', min: 0, max: 1, target: 0 },
            ],
          };
        case 'labelling':
          return {
            stageKey,
            parameters: [
              { id: `${slug}_lbl_ok`, name: 'Label, Batch Code & Expiry', type: 'boolean' },
              { id: `${slug}_lbl_halal`, name: 'Halal Logo Present', type: 'boolean' },
            ],
          };
        case 'release':
        default:
          return {
            stageKey,
            parameters: [
              { id: `${slug}_rel_qa`, name: 'QA Final Release Sign-off', type: 'boolean' },
            ],
          };
      }
    }),
  };
}
