export enum AccuracyClass {
  CLASS_I = "I",
  CLASS_II = "II",
  CLASS_III = "III",
  CLASS_IIII = "IIII"
}

export enum InspectionType {
  INITIAL_VERIFICATION = "INITIAL_VERIFICATION",
  IN_SERVICE = "IN_SERVICE"
}

export enum TestVerdict {
  PASS = "PASS",
  FAIL = "FAIL"
}

export interface InstrumentProfile {
  accuracyClass: AccuracyClass;
  maxCapacity: number;
  minCapacity: number;
  verificationIntervalE: number;
  actualIntervalD: number;
  unit: string;
  serialNumber?: string;
  manufacturer?: string;
  model?: string;
  tareMax?: number;
  numSupportPoints?: number;
}

export interface IndicationErrorCalculation {
  indicationBeforeRoundingP: number;
  errorE: number;
  correctedErrorEc: number;
}

export interface WeighingPointInput {
  load: number;
  indication: number;
  deltaL: number;
  isDecreasing?: boolean;
}

export interface WeighingPointResult {
  loadL: number;
  indicationI: number;
  deltaL: number;
  direction: "INCREASING" | "DECREASING";
  indicationBeforeRoundingP: number;
  errorE: number;
  correctedErrorEc: number;
  errorInE: number;
  mpeAbs: number;
  mpeInE: number;
  verdict: TestVerdict;
  deviationRatioPercent: number;
}

export interface WeighingTestResult {
  zeroErrorE0: number;
  zeroErrorInE: number;
  overallVerdict: TestVerdict;
  totalPoints: number;
  points: WeighingPointResult[];
}

export interface RepeatabilityRunInput {
  indication: number;
  deltaL: number;
}

export interface RepeatabilityResult {
  testLoadL: number;
  mpeAbs: number;
  maxIndicationP: number;
  minIndicationP: number;
  differenceDeltaP: number;
  differenceInE: number;
  verdict: TestVerdict;
  runs: Array<{
    runNumber: number;
    indicationI: number;
    deltaL: number;
    indicationP: number;
  }>;
}

export interface EccentricityPositionInput {
  positionName: string;
  load: number;
  indication: number;
  deltaL: number;
}

export interface EccentricityResult {
  recommendedEccentricityLoad: number;
  zeroErrorE0: number;
  overallVerdict: TestVerdict;
  positions: Array<{
    positionName: string;
    load: number;
    indicationI: number;
    deltaL: number;
    indicationP: number;
    errorE: number;
    correctedErrorEc: number;
    mpeAbs: number;
    verdict: TestVerdict;
  }>;
}

export interface ZeroSettingResult {
  zeroIndicationI: number;
  zeroDeltaL: number;
  zeroErrorE0: number;
  limitAbsolute: number;
  limitInE: number;
  errorInE: number;
  verdict: TestVerdict;
}

export interface DiscriminationResult {
  testLoadL: number;
  actualIntervalD: number;
  requiredExtraLoad: number;
  extraLoadApplied: number;
  initialIndicationI: number;
  finalIndicationI: number;
  indicationIncrease: number;
  verdict: TestVerdict;
}

export interface TareTestResult {
  tareLoadT: number;
  tareZeroError: number;
  tareSettingVerdict: TestVerdict;
  overallVerdict: TestVerdict;
  netTestPoints: WeighingPointResult[];
}

export class OIMLR76Engine {
  public static calculateScaleIntervalsN(instrument: InstrumentProfile): number {
    if (instrument.verificationIntervalE <= 0) {
      throw new Error("Verification scale interval 'e' must be strictly positive (> 0).");
    }
    return instrument.maxCapacity / instrument.verificationIntervalE;
  }

  public static validateInstrument(instrument: InstrumentProfile): { isValid: boolean; warnings: string[] } {
    const warnings: string[] = [];
    const n = this.calculateScaleIntervalsN(instrument);
    const e = instrument.verificationIntervalE;
    const minCap = instrument.minCapacity;

    switch (instrument.accuracyClass) {
      case AccuracyClass.CLASS_I:
        if (n < 50000) {
          warnings.push(`Class I requires n >= 50,000 scale intervals (Current n = ${Math.round(n)}).`);
        }
        if (minCap < 100 * e - 1e-9) {
          warnings.push(`Class I minimum capacity Min must be >= 100e (${100 * e}${instrument.unit}), found ${minCap}${instrument.unit}.`);
        }
        break;

      case AccuracyClass.CLASS_II:
        if (n < 100 || n > 100000) {
          warnings.push(`Class II requires 100 <= n <= 100,000 scale intervals (Current n = ${Math.round(n)}).`);
        }
        if (minCap < 20 * e - 1e-9) {
          warnings.push(`Class II minimum capacity Min must be >= 20e (${20 * e}${instrument.unit}), found ${minCap}${instrument.unit}.`);
        }
        break;

      case AccuracyClass.CLASS_III:
        if (n < 100 || n > 10000) {
          warnings.push(`Class III requires 100 <= n <= 10,000 scale intervals (Current n = ${Math.round(n)}).`);
        }
        if (minCap < 20 * e - 1e-9) {
          warnings.push(`Class III minimum capacity Min must be >= 20e (${20 * e}${instrument.unit}), found ${minCap}${instrument.unit}.`);
        }
        break;

      case AccuracyClass.CLASS_IIII:
        if (n < 100 || n > 1000) {
          warnings.push(`Class IIII requires 100 <= n <= 1,000 scale intervals (Current n = ${Math.round(n)}).`);
        }
        if (minCap < 10 * e - 1e-9) {
          warnings.push(`Class IIII minimum capacity Min must be >= 10e (${10 * e}${instrument.unit}), found ${minCap}${instrument.unit}.`);
        }
        break;
    }

    return {
      isValid: warnings.length === 0,
      warnings
    };
  }

  public static getMpeInScaleIntervals(
    accuracyClass: AccuracyClass,
    loadInE: number,
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): number {
    const m = Math.abs(loadInE);
    let baseMpe: number;

    switch (accuracyClass) {
      case AccuracyClass.CLASS_I:
        if (m <= 50000) baseMpe = 0.5;
        else if (m <= 200000) baseMpe = 1.0;
        else baseMpe = 1.5;
        break;

      case AccuracyClass.CLASS_II:
        if (m <= 5000) baseMpe = 0.5;
        else if (m <= 20000) baseMpe = 1.0;
        else baseMpe = 1.5;
        break;

      case AccuracyClass.CLASS_III:
        if (m <= 500) baseMpe = 0.5;
        else if (m <= 2000) baseMpe = 1.0;
        else baseMpe = 1.5;
        break;

      case AccuracyClass.CLASS_IIII:
        if (m <= 50) baseMpe = 0.5;
        else if (m <= 200) baseMpe = 1.0;
        else baseMpe = 1.5;
        break;

      default:
        throw new Error(`Unknown accuracy class: ${accuracyClass}`);
    }

    const multiplier = inspectionType === InspectionType.IN_SERVICE ? 2.0 : 1.0;
    return baseMpe * multiplier;
  }

  public static getMpeAbsolute(
    instrument: InstrumentProfile,
    load: number,
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): number {
    const loadInE = load / instrument.verificationIntervalE;
    const mpeInE = this.getMpeInScaleIntervals(instrument.accuracyClass, loadInE, inspectionType);
    return mpeInE * instrument.verificationIntervalE;
  }

  public static calculateTurningPointIndication(
    indicationI: number,
    deltaL: number,
    intervalDOrE: number
  ): number {
    return indicationI + 0.5 * intervalDOrE - deltaL;
  }

  public static calculateIndicationError(
    loadL: number,
    indicationI: number,
    deltaL: number,
    intervalDOrE: number,
    zeroErrorE0: number = 0.0
  ): IndicationErrorCalculation {
    const P = this.calculateTurningPointIndication(indicationI, deltaL, intervalDOrE);
    const E = P - loadL;
    const Ec = E - zeroErrorE0;

    return {
      indicationBeforeRoundingP: parseFloat(P.toFixed(8)),
      errorE: parseFloat(E.toFixed(8)),
      correctedErrorEc: parseFloat(Ec.toFixed(8))
    };
  }

  public static evaluateWeighingPoint(
    instrument: InstrumentProfile,
    loadL: number,
    indicationI: number,
    deltaL: number,
    zeroErrorE0: number = 0.0,
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION,
    isDecreasing: boolean = false
  ): WeighingPointResult {
    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const calc = this.calculateIndicationError(loadL, indicationI, deltaL, dOrE, zeroErrorE0);
    const mpeAbs = this.getMpeAbsolute(instrument, loadL, inspectionType);
    const mpeInE = this.getMpeInScaleIntervals(
      instrument.accuracyClass,
      loadL / instrument.verificationIntervalE,
      inspectionType
    );

    const absEc = Math.abs(calc.correctedErrorEc);
    const passed = absEc <= mpeAbs + 1e-9;

    return {
      loadL,
      indicationI,
      deltaL,
      direction: isDecreasing ? "DECREASING" : "INCREASING",
      indicationBeforeRoundingP: calc.indicationBeforeRoundingP,
      errorE: calc.errorE,
      correctedErrorEc: calc.correctedErrorEc,
      errorInE: parseFloat((calc.correctedErrorEc / instrument.verificationIntervalE).toFixed(4)),
      mpeAbs: parseFloat(mpeAbs.toFixed(6)),
      mpeInE,
      verdict: passed ? TestVerdict.PASS : TestVerdict.FAIL,
      deviationRatioPercent: mpeAbs > 0 ? parseFloat(((absEc / mpeAbs) * 100).toFixed(2)) : 0.0
    };
  }

  public static evaluateWeighingTest(
    instrument: InstrumentProfile,
    zeroPointDeltaL: number,
    testPoints: WeighingPointInput[],
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): WeighingTestResult {
    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const P0 = this.calculateTurningPointIndication(0.0, zeroPointDeltaL, dOrE);
    const E0 = P0 - 0.0;

    const evaluatedPoints: WeighingPointResult[] = [];
    let allPassed = true;

    for (const pt of testPoints) {
      const res = this.evaluateWeighingPoint(
        instrument,
        pt.load,
        pt.indication,
        pt.deltaL,
        E0,
        inspectionType,
        pt.isDecreasing ?? false
      );
      if (res.verdict === TestVerdict.FAIL) {
        allPassed = false;
      }
      evaluatedPoints.push(res);
    }

    return {
      zeroErrorE0: parseFloat(E0.toFixed(8)),
      zeroErrorInE: parseFloat((E0 / instrument.verificationIntervalE).toFixed(4)),
      overallVerdict: allPassed ? TestVerdict.PASS : TestVerdict.FAIL,
      totalPoints: evaluatedPoints.length,
      points: evaluatedPoints
    };
  }

  public static evaluateRepeatabilityTest(
    instrument: InstrumentProfile,
    loadL: number,
    runs: RepeatabilityRunInput[],
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): RepeatabilityResult {
    if (!runs || runs.length < 3) {
      throw new Error("Repeatability test requires at least 3 consecutive weighing runs.");
    }

    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const pValues: number[] = [];
    const evaluatedRuns = runs.map((run, idx) => {
      const P = this.calculateTurningPointIndication(run.indication, run.deltaL, dOrE);
      pValues.push(P);
      return {
        runNumber: idx + 1,
        indicationI: run.indication,
        deltaL: run.deltaL,
        indicationP: parseFloat(P.toFixed(8))
      };
    });

    const maxP = Math.max(...pValues);
    const minP = Math.min(...pValues);
    const deltaP = maxP - minP;

    const mpeAbs = this.getMpeAbsolute(instrument, loadL, inspectionType);
    const passed = deltaP <= mpeAbs + 1e-9;

    return {
      testLoadL: loadL,
      mpeAbs: parseFloat(mpeAbs.toFixed(6)),
      maxIndicationP: parseFloat(maxP.toFixed(8)),
      minIndicationP: parseFloat(minP.toFixed(8)),
      differenceDeltaP: parseFloat(deltaP.toFixed(8)),
      differenceInE: parseFloat((deltaP / instrument.verificationIntervalE).toFixed(4)),
      verdict: passed ? TestVerdict.PASS : TestVerdict.FAIL,
      runs: evaluatedRuns
    };
  }

  public static evaluateEccentricityTest(
    instrument: InstrumentProfile,
    positions: EccentricityPositionInput[],
    zeroDeltaL: number = 0.0,
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): EccentricityResult {
    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const P0 = this.calculateTurningPointIndication(0.0, zeroDeltaL, dOrE);
    const E0 = P0 - 0.0;

    const numSupports = instrument.numSupportPoints && instrument.numSupportPoints > 1 ? instrument.numSupportPoints : 4;
    const recommendedLoad = instrument.maxCapacity / (numSupports - 1);

    let allPassed = true;
    const evaluatedPositions = positions.map((pos) => {
      const calc = this.calculateIndicationError(pos.load, pos.indication, pos.deltaL, dOrE, E0);
      const mpeAbs = this.getMpeAbsolute(instrument, pos.load, inspectionType);
      const passed = Math.abs(calc.correctedErrorEc) <= mpeAbs + 1e-9;

      if (!passed) {
        allPassed = false;
      }

      return {
        positionName: pos.positionName,
        load: pos.load,
        indicationI: pos.indication,
        deltaL: pos.deltaL,
        indicationP: calc.indicationBeforeRoundingP,
        errorE: calc.errorE,
        correctedErrorEc: calc.correctedErrorEc,
        mpeAbs: parseFloat(mpeAbs.toFixed(6)),
        verdict: passed ? TestVerdict.PASS : TestVerdict.FAIL
      };
    });

    return {
      recommendedEccentricityLoad: parseFloat(recommendedLoad.toFixed(4)),
      zeroErrorE0: parseFloat(E0.toFixed(8)),
      overallVerdict: allPassed ? TestVerdict.PASS : TestVerdict.FAIL,
      positions: evaluatedPositions
    };
  }

  public static evaluateZeroSettingAccuracy(
    instrument: InstrumentProfile,
    zeroIndicationI: number,
    zeroDeltaL: number
  ): ZeroSettingResult {
    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const P0 = this.calculateTurningPointIndication(zeroIndicationI, zeroDeltaL, dOrE);
    const E0 = P0 - 0.0;
    const limitAbs = 0.25 * instrument.verificationIntervalE;
    const passed = Math.abs(E0) <= limitAbs + 1e-9;

    return {
      zeroIndicationI,
      zeroDeltaL,
      zeroErrorE0: parseFloat(E0.toFixed(8)),
      limitAbsolute: parseFloat(limitAbs.toFixed(6)),
      limitInE: 0.25,
      errorInE: parseFloat((E0 / instrument.verificationIntervalE).toFixed(4)),
      verdict: passed ? TestVerdict.PASS : TestVerdict.FAIL
    };
  }

  public static evaluateDiscriminationTest(
    instrument: InstrumentProfile,
    loadL: number,
    initialIndicationI: number,
    extraLoadApplied: number,
    finalIndicationI: number
  ): DiscriminationResult {
    const d = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const requiredExtra = 1.4 * d;
    const expectedMinIncrease = d;
    const actualIncrease = finalIndicationI - initialIndicationI;
    const passed = actualIncrease >= expectedMinIncrease - 1e-9;

    return {
      testLoadL: loadL,
      actualIntervalD: d,
      requiredExtraLoad: parseFloat(requiredExtra.toFixed(6)),
      extraLoadApplied,
      initialIndicationI,
      finalIndicationI,
      indicationIncrease: parseFloat(actualIncrease.toFixed(6)),
      verdict: passed ? TestVerdict.PASS : TestVerdict.FAIL
    };
  }

  public static evaluateTareTest(
    instrument: InstrumentProfile,
    tareLoadT: number,
    tareDeltaL: number,
    netTestPoints: Array<{ netLoad: number; indication: number; deltaL: number }>,
    inspectionType: InspectionType = InspectionType.INITIAL_VERIFICATION
  ): TareTestResult {
    const dOrE = instrument.actualIntervalD > 0 ? instrument.actualIntervalD : instrument.verificationIntervalE;
    const Ptare = this.calculateTurningPointIndication(0.0, tareDeltaL, dOrE);
    const Etare = Ptare - 0.0;
    const tareLimit = 0.25 * instrument.verificationIntervalE;
    const tareSettingPass = Math.abs(Etare) <= tareLimit + 1e-9;

    let allNetPass = tareSettingPass;
    const netEvaluated: WeighingPointResult[] = [];

    for (const pt of netTestPoints) {
      const evalPt = this.evaluateWeighingPoint(
        instrument,
        pt.netLoad,
        pt.indication,
        pt.deltaL,
        Etare,
        inspectionType
      );
      if (evalPt.verdict === TestVerdict.FAIL) {
        allNetPass = false;
      }
      netEvaluated.push(evalPt);
    }

    return {
      tareLoadT,
      tareZeroError: parseFloat(Etare.toFixed(8)),
      tareSettingVerdict: tareSettingPass ? TestVerdict.PASS : TestVerdict.FAIL,
      overallVerdict: allNetPass ? TestVerdict.PASS : TestVerdict.FAIL,
      netTestPoints: netEvaluated
    };
  }
}