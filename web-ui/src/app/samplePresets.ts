import { AccuracyClass, InstrumentProfile, WeighingPointInput, RepeatabilityRunInput, EccentricityPositionInput } from './oimlR76Engine';

export interface InspectionDataSet {
  id: string;
  name: string;
  description: string;
  category: string;
  metadata: {
    certificateNumber: string;
    inspectorName: string;
    clientName: string;
    location: string;
    environmentalTemp: number; // °C
    relativeHumidity: number; // %
    standardWeightsId: string;
    inspectionDate: string;
  };
  instrument: InstrumentProfile;
  zeroTest: {
    zeroIndication: number;
    zeroDeltaL: number;
  };
  weighingTest: {
    zeroPointDeltaL: number;
    points: WeighingPointInput[];
  };
  repeatabilityTest: {
    testLoad: number;
    runs: RepeatabilityRunInput[];
  };
  eccentricityTest: {
    testLoad: number;
    zeroDeltaL: number;
    positions: EccentricityPositionInput[];
  };
  discriminationTest: {
    testLoad: number;
    initialIndication: number;
    extraLoadApplied: number;
    finalIndication: number;
  };
  tareTest: {
    tareLoad: number;
    tareDeltaL: number;
    netTestPoints: Array<{ netLoad: number; indication: number; deltaL: number }>;
  };
}

export const SAMPLE_PRESETS: Record<string, InspectionDataSet> = {
  RETAIL_SCALE_PASS: {
    id: 'RETAIL_SCALE_PASS',
    name: 'Retail Counter Scale (Class III - 15kg)',
    description: 'Standard grocery scale with 5g interval. All metrological tests compliant.',
    category: 'Commercial',
    metadata: {
      certificateNumber: 'LM-DEL-2026-0892',
      inspectorName: 'Dev Kumar Tiwari (Sr. Metrologist)',
      clientName: 'Apex Supermart Retail Ltd.',
      location: 'New Delhi, Hub 4',
      environmentalTemp: 23.5,
      relativeHumidity: 48,
      standardWeightsId: 'NPL/CAL/F2/2025-991',
      inspectionDate: new Date().toISOString().split('T')[0],
    },
    instrument: {
      accuracyClass: AccuracyClass.CLASS_III,
      manufacturer: 'Avery Weigh-Tronix',
      model: 'FX-150-Eco',
      serialNumber: 'AW-2024-88412',
      maxCapacity: 15.0,
      minCapacity: 0.1,
      verificationIntervalE: 0.005,
      actualIntervalD: 0.005,
      unit: 'kg',
      tareMax: 5.0,
      numSupportPoints: 4,
    },
    zeroTest: {
      zeroIndication: 0.0,
      zeroDeltaL: 0.0025, // turning point at 0.5e
    },
    weighingTest: {
      zeroPointDeltaL: 0.0025,
      points: [
        { load: 0.1, indication: 0.1, deltaL: 0.0025, isDecreasing: false },
        { load: 2.5, indication: 2.5, deltaL: 0.0025, isDecreasing: false }, // 500e = 2.5kg (MPE = 0.5e = 0.0025kg)
        { load: 7.5, indication: 7.5, deltaL: 0.0020, isDecreasing: false }, // 50% Max
        { load: 10.0, indication: 10.0, deltaL: 0.0025, isDecreasing: false }, // 2000e = 10kg (MPE = 1.0e = 0.0050kg)
        { load: 15.0, indication: 15.0, deltaL: 0.0020, isDecreasing: false }, // Max (MPE = 1.5e = 0.0075kg)
        { load: 10.0, indication: 10.0, deltaL: 0.0025, isDecreasing: true },
        { load: 7.5, indication: 7.5, deltaL: 0.0020, isDecreasing: true },
        { load: 2.5, indication: 2.5, deltaL: 0.0025, isDecreasing: true },
        { load: 0.1, indication: 0.1, deltaL: 0.0025, isDecreasing: true },
      ],
    },
    repeatabilityTest: {
      testLoad: 7.5, // ~50% Max
      runs: [
        { indication: 7.5, deltaL: 0.0025 },
        { indication: 7.5, deltaL: 0.0025 },
        { indication: 7.5, deltaL: 0.0020 },
      ],
    },
    eccentricityTest: {
      testLoad: 5.0, // 1/3 Max
      zeroDeltaL: 0.0025,
      positions: [
        { positionName: 'Position 1 (Center)', load: 5.0, indication: 5.0, deltaL: 0.0025 },
        { positionName: 'Position 2 (Front-Left)', load: 5.0, indication: 5.0, deltaL: 0.0020 },
        { positionName: 'Position 3 (Back-Left)', load: 5.0, indication: 5.0, deltaL: 0.0025 },
        { positionName: 'Position 4 (Back-Right)', load: 5.0, indication: 5.0, deltaL: 0.0030 },
        { positionName: 'Position 5 (Front-Right)', load: 5.0, indication: 5.0, deltaL: 0.0025 },
      ],
    },
    discriminationTest: {
      testLoad: 7.5,
      initialIndication: 7.5,
      extraLoadApplied: 0.007, // 1.4d = 1.4 * 0.005 = 0.007
      finalIndication: 7.505, // increases by 1d
    },
    tareTest: {
      tareLoad: 2.0,
      tareDeltaL: 0.0025,
      netTestPoints: [
        { netLoad: 1.0, indication: 1.0, deltaL: 0.0025 },
        { netLoad: 5.0, indication: 5.0, deltaL: 0.0025 },
        { netLoad: 10.0, indication: 10.0, deltaL: 0.0020 },
      ],
    },
  },

  LAB_BALANCE_PASS: {
    id: 'LAB_BALANCE_PASS',
    name: 'Precision Analytical Balance (Class II - 220g)',
    description: 'High-precision pharmaceutical balance with e=1mg, d=0.1mg.',
    category: 'Pharmaceutical / Lab',
    metadata: {
      certificateNumber: 'LM-MUM-2026-4419',
      inspectorName: 'Dev Kumar Tiwari (Sr. Metrologist)',
      clientName: 'Sun Pharma QC Laboratories',
      location: 'Andheri West, Mumbai',
      environmentalTemp: 20.0,
      relativeHumidity: 42,
      standardWeightsId: 'NPL/CAL/E2/2025-102',
      inspectionDate: new Date().toISOString().split('T')[0],
    },
    instrument: {
      accuracyClass: AccuracyClass.CLASS_II,
      manufacturer: 'Mettler Toledo',
      model: 'XSR-225DU',
      serialNumber: 'MT-LAB-99231',
      maxCapacity: 220.0,
      minCapacity: 0.02,
      verificationIntervalE: 0.001,
      actualIntervalD: 0.0001,
      unit: 'g',
      tareMax: 220.0,
      numSupportPoints: 4,
    },
    zeroTest: {
      zeroIndication: 0.0,
      zeroDeltaL: 0.00005,
    },
    weighingTest: {
      zeroPointDeltaL: 0.00005,
      points: [
        { load: 0.02, indication: 0.02, deltaL: 0.00005, isDecreasing: false },
        { load: 5.0, indication: 5.0, deltaL: 0.00005, isDecreasing: false }, // 5000e = 5g (MPE = 0.5e = 0.0005g)
        { load: 20.0, indication: 20.0, deltaL: 0.00004, isDecreasing: false }, // 20000e = 20g (MPE = 1.0e = 0.001g)
        { load: 100.0, indication: 100.0, deltaL: 0.00005, isDecreasing: false }, // 100g
        { load: 220.0, indication: 220.0, deltaL: 0.00006, isDecreasing: false }, // Max (MPE = 1.5e = 0.0015g)
        { load: 100.0, indication: 100.0, deltaL: 0.00005, isDecreasing: true },
        { load: 20.0, indication: 20.0, deltaL: 0.00005, isDecreasing: true },
        { load: 5.0, indication: 5.0, deltaL: 0.00005, isDecreasing: true },
      ],
    },
    repeatabilityTest: {
      testLoad: 100.0,
      runs: [
        { indication: 100.0, deltaL: 0.00005 },
        { indication: 100.0, deltaL: 0.00005 },
        { indication: 100.0, deltaL: 0.00004 },
        { indication: 100.0, deltaL: 0.00005 },
        { indication: 100.0, deltaL: 0.00005 },
      ],
    },
    eccentricityTest: {
      testLoad: 70.0, // ~ 1/3 Max
      zeroDeltaL: 0.00005,
      positions: [
        { positionName: 'Position 1 (Center)', load: 70.0, indication: 70.0, deltaL: 0.00005 },
        { positionName: 'Position 2 (Front-Left)', load: 70.0, indication: 70.0, deltaL: 0.00004 },
        { positionName: 'Position 3 (Back-Left)', load: 70.0, indication: 70.0, deltaL: 0.00005 },
        { positionName: 'Position 4 (Back-Right)', load: 70.0, indication: 70.0, deltaL: 0.00006 },
        { positionName: 'Position 5 (Front-Right)', load: 70.0, indication: 70.0, deltaL: 0.00005 },
      ],
    },
    discriminationTest: {
      testLoad: 100.0,
      initialIndication: 100.0,
      extraLoadApplied: 0.00014, // 1.4d = 1.4 * 0.0001 = 0.00014
      finalIndication: 100.0001,
    },
    tareTest: {
      tareLoad: 50.0,
      tareDeltaL: 0.00005,
      netTestPoints: [
        { netLoad: 10.0, indication: 10.0, deltaL: 0.00005 },
        { netLoad: 50.0, indication: 50.0, deltaL: 0.00005 },
        { netLoad: 100.0, indication: 100.0, deltaL: 0.00005 },
      ],
    },
  },

  WEIGHBRIDGE_PASS: {
    id: 'WEIGHBRIDGE_PASS',
    name: 'Industrial Heavy Weighbridge (Class III - 50 Ton)',
    description: 'Vehicle weighbridge with e=10kg, 50,000kg capacity.',
    category: 'Industrial / Logistics',
    metadata: {
      certificateNumber: 'LM-GUJ-2026-7810',
      inspectorName: 'Dev Kumar Tiwari (Sr. Metrologist)',
      clientName: 'Adani Logistics Port Terminal',
      location: 'Mundra Port, Gujarat',
      environmentalTemp: 31.0,
      relativeHumidity: 65,
      standardWeightsId: 'NPL/CAL/M1/2025-450',
      inspectionDate: new Date().toISOString().split('T')[0],
    },
    instrument: {
      accuracyClass: AccuracyClass.CLASS_III,
      manufacturer: 'Essae-Teraoka',
      model: 'WB-50000-HD',
      serialNumber: 'ESS-2023-55019',
      maxCapacity: 50000.0,
      minCapacity: 200.0,
      verificationIntervalE: 10.0,
      actualIntervalD: 10.0,
      unit: 'kg',
      tareMax: 20000.0,
      numSupportPoints: 6,
    },
    zeroTest: {
      zeroIndication: 0.0,
      zeroDeltaL: 5.0,
    },
    weighingTest: {
      zeroPointDeltaL: 5.0,
      points: [
        { load: 200.0, indication: 200.0, deltaL: 5.0, isDecreasing: false },
        { load: 5000.0, indication: 5000.0, deltaL: 5.0, isDecreasing: false }, // 500e
        { load: 20000.0, indication: 20000.0, deltaL: 4.0, isDecreasing: false }, // 2000e
        { load: 35000.0, indication: 35000.0, deltaL: 6.0, isDecreasing: false },
        { load: 50000.0, indication: 50000.0, deltaL: 5.0, isDecreasing: false }, // Max
        { load: 35000.0, indication: 35000.0, deltaL: 5.0, isDecreasing: true },
        { load: 20000.0, indication: 20000.0, deltaL: 5.0, isDecreasing: true },
        { load: 5000.0, indication: 5000.0, deltaL: 5.0, isDecreasing: true },
      ],
    },
    repeatabilityTest: {
      testLoad: 25000.0,
      runs: [
        { indication: 25000.0, deltaL: 5.0 },
        { indication: 25000.0, deltaL: 5.0 },
        { indication: 25000.0, deltaL: 4.0 },
      ],
    },
    eccentricityTest: {
      testLoad: 10000.0, // 50,000 / (6-1) = 10,000kg
      zeroDeltaL: 5.0,
      positions: [
        { positionName: 'Section 1 (Left Approach)', load: 10000.0, indication: 10000.0, deltaL: 5.0 },
        { positionName: 'Section 2 (Mid-Left)', load: 10000.0, indication: 10000.0, deltaL: 4.0 },
        { positionName: 'Section 3 (Center)', load: 10000.0, indication: 10000.0, deltaL: 5.0 },
        { positionName: 'Section 4 (Mid-Right)', load: 10000.0, indication: 10000.0, deltaL: 6.0 },
        { positionName: 'Section 5 (Right Exit)', load: 10000.0, indication: 10000.0, deltaL: 5.0 },
      ],
    },
    discriminationTest: {
      testLoad: 25000.0,
      initialIndication: 25000.0,
      extraLoadApplied: 14.0, // 1.4 * 10 = 14kg
      finalIndication: 25010.0,
    },
    tareTest: {
      tareLoad: 10000.0,
      tareDeltaL: 5.0,
      netTestPoints: [
        { netLoad: 5000.0, indication: 5000.0, deltaL: 5.0 },
        { netLoad: 15000.0, indication: 15000.0, deltaL: 5.0 },
        { netLoad: 30000.0, indication: 30000.0, deltaL: 6.0 },
      ],
    },
  },

  FAIL_DRIFT_DEMO: {
    id: 'FAIL_DRIFT_DEMO',
    name: 'Faulty / Non-Compliant Scale (Demonstration)',
    description: 'Scale showing severe load-cell drift and corner load failure for presentation demo.',
    category: 'Fault Simulation',
    metadata: {
      certificateNumber: 'LM-REJ-2026-0041',
      inspectorName: 'Dev Kumar Tiwari (Sr. Metrologist)',
      clientName: 'Mandatory Re-Verification Unit',
      location: 'Inspection Lab B',
      environmentalTemp: 25.0,
      relativeHumidity: 55,
      standardWeightsId: 'NPL/CAL/F1/2025-331',
      inspectionDate: new Date().toISOString().split('T')[0],
    },
    instrument: {
      accuracyClass: AccuracyClass.CLASS_III,
      manufacturer: 'Generic Scale Corp',
      model: 'GSC-30K',
      serialNumber: 'FAULT-2026-01',
      maxCapacity: 30.0,
      minCapacity: 0.1,
      verificationIntervalE: 0.01,
      actualIntervalD: 0.01,
      unit: 'kg',
      tareMax: 10.0,
      numSupportPoints: 4,
    },
    zeroTest: {
      zeroIndication: 0.0,
      zeroDeltaL: 0.005,
    },
    weighingTest: {
      zeroPointDeltaL: 0.005,
      points: [
        { load: 0.2, indication: 0.2, deltaL: 0.005, isDecreasing: false },
        { load: 5.0, indication: 5.01, deltaL: 0.001, isDecreasing: false }, // Drifted out of tolerance!
        { load: 15.0, indication: 15.03, deltaL: 0.001, isDecreasing: false }, // Severe failure
        { load: 30.0, indication: 30.05, deltaL: 0.002, isDecreasing: false }, // Extreme error
      ],
    },
    repeatabilityTest: {
      testLoad: 15.0,
      runs: [
        { indication: 15.0, deltaL: 0.005 },
        { indication: 15.03, deltaL: 0.002 },
        { indication: 14.98, deltaL: 0.007 },
      ],
    },
    eccentricityTest: {
      testLoad: 10.0,
      zeroDeltaL: 0.005,
      positions: [
        { positionName: 'Position 1 (Center)', load: 10.0, indication: 10.0, deltaL: 0.005 },
        { positionName: 'Position 2 (Front-Left)', load: 10.0, indication: 10.04, deltaL: 0.001 }, // Corner failure
        { positionName: 'Position 3 (Back-Left)', load: 10.0, indication: 10.0, deltaL: 0.005 },
        { positionName: 'Position 4 (Back-Right)', load: 10.0, indication: 10.05, deltaL: 0.002 }, // Corner failure
        { positionName: 'Position 5 (Front-Right)', load: 10.0, indication: 10.0, deltaL: 0.005 },
      ],
    },
    discriminationTest: {
      testLoad: 15.0,
      initialIndication: 15.0,
      extraLoadApplied: 0.014,
      finalIndication: 15.0, // Failed to respond to 1.4d
    },
    tareTest: {
      tareLoad: 5.0,
      tareDeltaL: 0.005,
      netTestPoints: [
        { netLoad: 5.0, indication: 5.04, deltaL: 0.001 },
      ],
    },
  },
};
