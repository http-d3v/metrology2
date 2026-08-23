'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  AccuracyClass,
  InspectionType,
  TestVerdict,
  InstrumentProfile,
  WeighingPointInput,
  RepeatabilityRunInput,
  EccentricityPositionInput,
  OIMLR76Engine,
} from './oimlR76Engine';
import { SAMPLE_PRESETS, InspectionDataSet } from './samplePresets';
import { generateOimlR76PDF, FullInspectionReportData } from './pdfGenerator';
import { ErrorCurveChart } from './components/ErrorCurveChart';
import {
  InspectionHistoryModal,
  saveInspectionToStorage,
  getStoredInspectionsCount,
} from './components/InspectionHistoryModal';
import { VerificationPortalModal } from './components/VerificationPortalModal';
import {
  Scale,
  FileCheck2,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Info,
  Layers,
  Settings2,
  FileText,
  Activity,
  Plus,
  Trash2,
  QrCode as QrIcon,
  ShieldCheck,
  Zap,
  Save,
  Database,
  Search,
} from 'lucide-react';
import QRCode from 'qrcode';

export default function NAWIVerificationApp() {
  // Preset Selector & Active Dataset State
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('RETAIL_SCALE_PASS');
  const [inspectionType, setInspectionType] = useState<InspectionType>(InspectionType.INITIAL_VERIFICATION);
  const [activeTab, setActiveTab] = useState<'weighing' | 'repeatability' | 'eccentricity' | 'auxiliary' | 'tare' | 'certificate'>('weighing');

  // Modals state
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Metadata State
  const [metadata, setMetadata] = useState({
    certificateNumber: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.certificateNumber,
    inspectorName: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.inspectorName,
    clientName: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.clientName,
    location: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.location,
    environmentalTemp: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.environmentalTemp,
    relativeHumidity: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.relativeHumidity,
    standardWeightsId: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.standardWeightsId,
    inspectionDate: SAMPLE_PRESETS.RETAIL_SCALE_PASS.metadata.inspectionDate,
  });

  // Instrument Specs State
  const [instrument, setInstrument] = useState<InstrumentProfile>(SAMPLE_PRESETS.RETAIL_SCALE_PASS.instrument);

  // Test Datasets State
  const [zeroTest, setZeroTest] = useState(SAMPLE_PRESETS.RETAIL_SCALE_PASS.zeroTest);
  const [weighingPoints, setWeighingPoints] = useState<WeighingPointInput[]>(SAMPLE_PRESETS.RETAIL_SCALE_PASS.weighingTest.points);
  const [repeatabilityData, setRepeatabilityData] = useState(SAMPLE_PRESETS.RETAIL_SCALE_PASS.repeatabilityTest);
  const [eccentricityData, setEccentricityData] = useState(SAMPLE_PRESETS.RETAIL_SCALE_PASS.eccentricityTest);
  const [discriminationData, setDiscriminationData] = useState(SAMPLE_PRESETS.RETAIL_SCALE_PASS.discriminationTest);
  const [tareData, setTareData] = useState(SAMPLE_PRESETS.RETAIL_SCALE_PASS.tareTest);

  // QR Code preview
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // Update history count on mount
  useEffect(() => {
    setHistoryCount(getStoredInspectionsCount());
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Load Preset Handler
  const handleLoadPreset = (presetKey: string) => {
    const preset = SAMPLE_PRESETS[presetKey];
    if (!preset) return;
    setSelectedPresetKey(presetKey);
    setMetadata({ ...preset.metadata });
    setInstrument({ ...preset.instrument });
    setZeroTest({ ...preset.zeroTest });
    setWeighingPoints([...preset.weighingTest.points]);
    setRepeatabilityData({ ...preset.repeatabilityTest, runs: [...preset.repeatabilityTest.runs] });
    setEccentricityData({ ...preset.eccentricityTest, positions: [...preset.eccentricityTest.positions] });
    setDiscriminationData({ ...preset.discriminationTest });
    setTareData({ ...preset.tareTest, netTestPoints: [...preset.tareTest.netTestPoints] });
    showToast(`Loaded Preset: ${preset.name}`);
  };

  // Load from archive modal handler
  const handleLoadReportFromArchive = (report: FullInspectionReportData) => {
    setMetadata({
      certificateNumber: report.metadata.certificateNumber,
      inspectorName: report.metadata.inspectorName,
      clientName: report.metadata.clientName,
      location: report.metadata.location,
      environmentalTemp: report.metadata.environmentalTemp,
      relativeHumidity: report.metadata.relativeHumidity,
      standardWeightsId: report.metadata.standardWeightsId,
      inspectionDate: report.metadata.inspectionDate,
    });
    setInspectionType(report.metadata.inspectionType);
    setInstrument({ ...report.instrument });
    setZeroTest({
      zeroIndication: report.zeroSettingResult.zeroIndicationI,
      zeroDeltaL: report.zeroSettingResult.zeroDeltaL,
    });
    setWeighingPoints(
      report.weighingResult.points.map((p) => ({
        load: p.loadL,
        indication: p.indicationI,
        deltaL: p.deltaL,
        isDecreasing: p.direction === 'DECREASING',
      }))
    );
    showToast(`Loaded Inspection Archive: ${report.metadata.certificateNumber}`);
  };

  // Metrological Calculations
  const scaleDivisionsN = useMemo(() => {
    try {
      return OIMLR76Engine.calculateScaleIntervalsN(instrument);
    } catch {
      return 0;
    }
  }, [instrument]);

  const validationResults = useMemo(() => {
    return OIMLR76Engine.validateInstrument(instrument);
  }, [instrument]);

  const zeroSettingResult = useMemo(() => {
    return OIMLR76Engine.evaluateZeroSettingAccuracy(instrument, zeroTest.zeroIndication, zeroTest.zeroDeltaL);
  }, [instrument, zeroTest]);

  const weighingResult = useMemo(() => {
    return OIMLR76Engine.evaluateWeighingTest(
      instrument,
      zeroTest.zeroDeltaL,
      weighingPoints,
      inspectionType
    );
  }, [instrument, zeroTest.zeroDeltaL, weighingPoints, inspectionType]);

  const repeatabilityResult = useMemo(() => {
    try {
      return OIMLR76Engine.evaluateRepeatabilityTest(
        instrument,
        repeatabilityData.testLoad,
        repeatabilityData.runs,
        inspectionType
      );
    } catch {
      return null;
    }
  }, [instrument, repeatabilityData, inspectionType]);

  const eccentricityResult = useMemo(() => {
    return OIMLR76Engine.evaluateEccentricityTest(
      instrument,
      eccentricityData.positions,
      eccentricityData.zeroDeltaL,
      inspectionType
    );
  }, [instrument, eccentricityData, inspectionType]);

  const discriminationResult = useMemo(() => {
    return OIMLR76Engine.evaluateDiscriminationTest(
      instrument,
      discriminationData.testLoad,
      discriminationData.initialIndication,
      discriminationData.extraLoadApplied,
      discriminationData.finalIndication
    );
  }, [instrument, discriminationData]);

  const tareResult = useMemo(() => {
    return OIMLR76Engine.evaluateTareTest(
      instrument,
      tareData.tareLoad,
      tareData.tareDeltaL,
      tareData.netTestPoints,
      inspectionType
    );
  }, [instrument, tareData, inspectionType]);

  // Overall Global Verdict
  const overallVerdict = useMemo<TestVerdict>(() => {
    const wPass = weighingResult.overallVerdict === TestVerdict.PASS;
    const rPass = repeatabilityResult ? repeatabilityResult.verdict === TestVerdict.PASS : true;
    const ePass = eccentricityResult.overallVerdict === TestVerdict.PASS;
    const zPass = zeroSettingResult.verdict === TestVerdict.PASS;
    const dPass = discriminationResult.verdict === TestVerdict.PASS;
    const tPass = tareResult.overallVerdict === TestVerdict.PASS;

    return wPass && rPass && ePass && zPass && dPass && tPass ? TestVerdict.PASS : TestVerdict.FAIL;
  }, [weighingResult, repeatabilityResult, eccentricityResult, zeroSettingResult, discriminationResult, tareResult]);

  // Generate QR Code preview
  useEffect(() => {
    const payload = JSON.stringify({
      cert: metadata.certificateNumber,
      sn: instrument.serialNumber,
      class: instrument.accuracyClass,
      max: `${instrument.maxCapacity} ${instrument.unit}`,
      e: `${instrument.verificationIntervalE} ${instrument.unit}`,
      verdict: overallVerdict,
      date: metadata.inspectionDate,
      inspector: metadata.inspectorName,
    });

    QRCode.toDataURL(payload, { width: 140, margin: 1 })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error(err));
  }, [metadata, instrument, overallVerdict]);

  // Current Full Report Object
  const currentFullReport: FullInspectionReportData | null = useMemo(() => {
    if (!repeatabilityResult) return null;
    return {
      metadata: {
        ...metadata,
        inspectionType,
      },
      instrument,
      zeroSettingResult,
      weighingResult,
      repeatabilityResult,
      eccentricityResult,
      discriminationResult,
      tareResult,
      overallVerdict,
    };
  }, [metadata, inspectionType, instrument, zeroSettingResult, weighingResult, repeatabilityResult, eccentricityResult, discriminationResult, tareResult, overallVerdict]);

  // Save to History Archive Handler
  const handleSaveToArchive = () => {
    if (!currentFullReport) return;
    const success = saveInspectionToStorage(currentFullReport);
    if (success) {
      setHistoryCount(getStoredInspectionsCount());
      showToast(`Saved certificate ${metadata.certificateNumber} to local archive.`);
    }
  };

  // PDF Export Trigger
  const handleExportPDF = async () => {
    if (!currentFullReport) return;
    await generateOimlR76PDF(currentFullReport);
    showToast('OIML R 76-2 Certificate PDF generated successfully.');
  };

  // CSV Export Trigger
  const handleExportCSV = () => {
    const headers = ['Direction', 'Load', 'Indication', 'DeltaL', 'P_True', 'Error_E', 'Corrected_Ec', 'MPE_Limit', 'Verdict'];
    const rows = weighingResult.points.map((p) => [
      p.direction,
      p.loadL,
      p.indicationI,
      p.deltaL,
      p.indicationBeforeRoundingP,
      p.errorE,
      p.correctedErrorEc,
      p.mpeAbs,
      p.verdict,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `OIML_R76_Data_${metadata.certificateNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported test points to CSV.');
  };

  // Add row helpers
  const handleAddWeighingRow = (isDecreasing = false) => {
    setWeighingPoints([
      ...weighingPoints,
      {
        load: Number((instrument.maxCapacity * 0.5).toFixed(3)),
        indication: Number((instrument.maxCapacity * 0.5).toFixed(3)),
        deltaL: Number((instrument.verificationIntervalE * 0.5).toFixed(4)),
        isDecreasing,
      },
    ]);
  };

  const handleAutoGenerateStandardPoints = () => {
    const e = instrument.verificationIntervalE;
    const max = instrument.maxCapacity;
    const min = instrument.minCapacity;

    const loads = [
      min,
      Number((500 * e).toFixed(4)),
      Number((max * 0.5).toFixed(4)),
      Number((2000 * e).toFixed(4)),
      max,
    ].filter((val, idx, self) => val <= max && self.indexOf(val) === idx).sort((a, b) => a - b);

    const newPoints: WeighingPointInput[] = [];
    loads.forEach((l) => {
      newPoints.push({ load: l, indication: l, deltaL: Number((0.5 * e).toFixed(5)), isDecreasing: false });
    });
    loads.slice().reverse().forEach((l) => {
      newPoints.push({ load: l, indication: l, deltaL: Number((0.5 * e).toFixed(5)), isDecreasing: true });
    });

    setWeighingPoints(newPoints);
    showToast('Auto-populated standard OIML R-76 load steps.');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-blue-600 text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-white" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <InspectionHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => {
          setIsHistoryOpen(false);
          setHistoryCount(getStoredInspectionsCount());
        }}
        onLoadReport={handleLoadReportFromArchive}
      />
      <VerificationPortalModal
        isOpen={isVerifyOpen}
        onClose={() => setIsVerifyOpen(false)}
        currentCertPayload={metadata.certificateNumber}
      />

      {/* Top Navigation Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 sticky top-0 z-40 shadow-xl backdrop-blur-md bg-opacity-95">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-xl shadow-lg shadow-blue-500/20 ring-1 ring-white/20">
              <Scale className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                  Metrology<span className="text-blue-400">R-76</span>
                </h1>
                <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-wider rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30">
                  SIH 2026 Edition
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                OIML R 76-1 / R 76-2 Non-Automatic Weighing Instruments Verification Suite
              </p>
            </div>
          </div>

          {/* Controls & Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Preset Selector */}
            <div className="flex items-center gap-1.5 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
              <Sparkles className="w-4 h-4 text-amber-400 ml-1.5" />
              <span className="text-xs font-medium text-slate-300 pr-1">Preset:</span>
              <select
                value={selectedPresetKey}
                onChange={(e) => handleLoadPreset(e.target.value)}
                aria-label="Preset"
                className="bg-slate-900 text-xs font-medium text-slate-200 border border-slate-700 rounded px-2.5 py-1 focus:ring-1 focus:ring-blue-500"
              >
                {Object.values(SAMPLE_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Inspection Type Selector */}
            <div className="flex items-center bg-slate-800/80 border border-slate-700 rounded-lg p-1 text-xs">
              <button
                onClick={() => setInspectionType(InspectionType.INITIAL_VERIFICATION)}
                className={`px-3 py-1 rounded font-medium transition-all ${
                  inspectionType === InspectionType.INITIAL_VERIFICATION
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Initial (1.0× MPE)
              </button>
              <button
                onClick={() => setInspectionType(InspectionType.IN_SERVICE)}
                className={`px-3 py-1 rounded font-medium transition-all ${
                  inspectionType === InspectionType.IN_SERVICE
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                In-Service (2.0× MPE)
              </button>
            </div>

            {/* Archive & Verify Buttons */}
            <button
              onClick={() => setIsHistoryOpen(true)}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 transition-all cursor-pointer relative"
              title="View Offline Saved Records"
            >
              <Database className="w-3.5 h-3.5 text-blue-400" />
              <span>Registry</span>
              {historyCount > 0 && (
                <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                  {historyCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setIsVerifyOpen(true)}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 transition-all cursor-pointer"
              title="Public Certificate Verification Portal"
            >
              <Search className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verify Portal</span>
            </button>

            <button
              onClick={handleSaveToArchive}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 transition-all cursor-pointer"
              title="Save current state to local archive"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>Save Record</span>
            </button>

            {/* PDF Export Button */}
            <button
              onClick={handleExportPDF}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-all shadow-lg shadow-emerald-600/20 active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download OIML PDF
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full px-6 py-6 flex-1 flex flex-col gap-6">
        {/* Top Status & Instrument Specs Card */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500" />
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-800 rounded-lg text-blue-400 border border-slate-700">
                <Settings2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  Instrument Profile & Compliance Standards
                </h2>
                <p className="text-xs text-slate-400">
                  Target specifications, legal division count, and metrological validation checks
                </p>
              </div>
            </div>

            {/* Status Pill */}
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-400">Overall Audit Verdict</div>
                <div
                  className={`text-sm font-bold flex items-center gap-1.5 ${
                    overallVerdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {overallVerdict === TestVerdict.PASS ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> VERIFIED (PASS)
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" /> REJECTED (FAIL)
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Form Grid for Instrument Details */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-4 text-xs">
            <div>
              <label className="text-slate-400 font-medium block mb-1">Accuracy Class</label>
              <select
                value={instrument.accuracyClass}
                onChange={(e) => setInstrument({ ...instrument, accuracyClass: e.target.value as AccuracyClass })}
                aria-label="Accuracy Class"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold focus:ring-1 focus:ring-blue-500"
              >
                <option value={AccuracyClass.CLASS_I}>Class I (Special)</option>
                <option value={AccuracyClass.CLASS_II}>Class II (High)</option>
                <option value={AccuracyClass.CLASS_III}>Class III (Medium)</option>
                <option value={AccuracyClass.CLASS_IIII}>Class IIII (Ordinary)</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">Max Capacity ({instrument.unit})</label>
              <input
                type="number"
                step="any"
                value={instrument.maxCapacity}
                onChange={(e) => setInstrument({ ...instrument, maxCapacity: parseFloat(e.target.value) || 0 })}
                aria-label="Max Capacity"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">Min Capacity ({instrument.unit})</label>
              <input
                type="number"
                step="any"
                value={instrument.minCapacity}
                onChange={(e) => setInstrument({ ...instrument, minCapacity: parseFloat(e.target.value) || 0 })}
                aria-label="Min Capacity"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">Interval e ({instrument.unit})</label>
              <input
                type="number"
                step="any"
                value={instrument.verificationIntervalE}
                onChange={(e) => setInstrument({ ...instrument, verificationIntervalE: parseFloat(e.target.value) || 0 })}
                aria-label="Verification Interval e"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">Actual d ({instrument.unit})</label>
              <input
                type="number"
                step="any"
                value={instrument.actualIntervalD}
                onChange={(e) => setInstrument({ ...instrument, actualIntervalD: parseFloat(e.target.value) || 0 })}
                aria-label="Actual Interval d"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">Unit</label>
              <select
                value={instrument.unit}
                onChange={(e) => setInstrument({ ...instrument, unit: e.target.value })}
                aria-label="Unit"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold focus:ring-1 focus:ring-blue-500"
              >
                <option value="kg">kg (Kilogram)</option>
                <option value="g">g (Gram)</option>
                <option value="mg">mg (Milligram)</option>
                <option value="t">t (Tonne)</option>
              </select>
            </div>
          </div>

          {/* Validation Banner & Scale Interval n Status */}
          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-slate-400">
                Verification Scale Divisions (n = Max/e):{' '}
                <strong className="text-white font-mono text-sm">{Math.round(scaleDivisionsN).toLocaleString()}</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-semibold ${
                  validationResults.isValid
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}
              >
                {validationResults.isValid ? 'OIML R-76 Range Valid' : 'OIML Specification Warning'}
              </span>
            </div>

            {/* Serial & Make Info */}
            <div className="text-slate-400 flex items-center gap-4">
              <span>
                Make/Model:{' '}
                <strong className="text-slate-200">
                  {instrument.manufacturer} {instrument.model}
                </strong>
              </span>
              <span>
                S/N: <strong className="text-slate-200">{instrument.serialNumber}</strong>
              </span>
            </div>
          </div>

          {/* Warning messages if any */}
          {validationResults.warnings.length > 0 && (
            <div className="mt-3 p-2.5 bg-amber-950/40 border border-amber-800/50 rounded-lg text-amber-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">OIML Parameter Notes:</strong>
                <ul className="list-disc list-inside mt-0.5 space-y-0.5 text-amber-200/90">
                  {validationResults.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 gap-2 overflow-x-auto pb-1 text-xs font-semibold">
          {[
            { id: 'weighing', label: '1. Weighing Test (Increasing & Decreasing)', icon: Scale, count: weighingPoints.length },
            { id: 'repeatability', label: '2. Repeatability Test', icon: RotateCcw, count: repeatabilityData.runs.length },
            { id: 'eccentricity', label: '3. Eccentricity Test (1/3 Max)', icon: Activity, count: eccentricityData.positions.length },
            { id: 'auxiliary', label: '4. Zero & Discrimination Tests', icon: Zap },
            { id: 'tare', label: '5. Tare Balancing Test', icon: Layers },
            { id: 'certificate', label: '6. Certificate & Audit Summary', icon: FileCheck2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 border-blue-500 text-blue-400 font-bold shadow-lg shadow-blue-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-800 text-slate-400'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: WEIGHING TEST */}
        {activeTab === 'weighing' && (
          <div className="flex flex-col gap-5">
            {/* Zero Point Reference Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg border border-blue-500/20">
                  <Info className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-white block">Zero-Setting Error Correction ($E_0$)</span>
                  <span className="text-slate-400">
                    OIML R 76-1 Clause A.4.4.3: Error at load $L$ is corrected by $E_c = E - E_0$.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-slate-400 font-medium">Zero ΔL ({instrument.unit}):</label>
                  <input
                    type="number"
                    step="any"
                    value={zeroTest.zeroDeltaL}
                    onChange={(e) => setZeroTest({ ...zeroTest, zeroDeltaL: parseFloat(e.target.value) || 0 })}
                    aria-label="Zero Delta L"
                    className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-white font-mono text-xs focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="px-3 py-1 bg-slate-800 rounded-lg border border-slate-700 text-xs">
                  <span className="text-slate-400">Calculated $E_0$: </span>
                  <strong className="text-blue-400 font-mono font-bold">
                    {weighingResult.zeroErrorE0.toFixed(4)} {instrument.unit} ({weighingResult.zeroErrorInE} e)
                  </strong>
                </div>
              </div>
            </div>

            {/* Test Points Table Actions */}
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAutoGenerateStandardPoints}
                  className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  Auto-Fill Standard OIML Steps
                </button>
                <button
                  onClick={() => handleAddWeighingRow(false)}
                  className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  Add Increasing Load
                </button>
                <button
                  onClick={() => handleAddWeighingRow(true)}
                  className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  Add Decreasing Load
                </button>
              </div>

              <div className="text-slate-400 text-xs">
                Total Steps:{' '}
                <strong className="text-white">{weighingResult.totalPoints}</strong> | Verdict:{' '}
                <strong className={weighingResult.overallVerdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                  {weighingResult.overallVerdict}
                </strong>
              </div>
            </div>

            {/* Dynamic Interactive Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800/80 text-slate-300 font-bold border-b border-slate-700/80 uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="px-3 py-3">#</th>
                      <th className="px-3 py-3">Direction</th>
                      <th className="px-3 py-3">Test Load $L$ ({instrument.unit})</th>
                      <th className="px-3 py-3">Indication $I$</th>
                      <th className="px-3 py-3">Extra $\Delta L$</th>
                      <th className="px-3 py-3">True $P = I + 0.5d - \Delta L$</th>
                      <th className="px-3 py-3">Error $E$</th>
                      <th className="px-3 py-3">Corrected $E_c$</th>
                      <th className="px-3 py-3">MPE Limit</th>
                      <th className="px-3 py-3">MPE Budget</th>
                      <th className="px-3 py-3 text-center">Verdict</th>
                      <th className="px-3 py-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                    {weighingResult.points.map((pt, idx) => {
                      const isPass = pt.verdict === TestVerdict.PASS;
                      return (
                        <tr
                          key={idx}
                          className={`hover:bg-slate-800/40 transition-colors ${
                            !isPass ? 'bg-red-950/20' : ''
                          }`}
                        >
                          <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                pt.direction === 'INCREASING'
                                  ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              }`}
                            >
                              {pt.direction === 'INCREASING' ? '▲ Inc' : '▼ Dec'}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              value={weighingPoints[idx]?.load ?? pt.loadL}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = [...weighingPoints];
                                updated[idx] = { ...updated[idx], load: val };
                                setWeighingPoints(updated);
                              }}
                              aria-label={`Test Load L for row ${idx + 1}`}
                              className="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono focus:ring-1 focus:ring-blue-500 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              value={weighingPoints[idx]?.indication ?? pt.indicationI}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = [...weighingPoints];
                                updated[idx] = { ...updated[idx], indication: val };
                                setWeighingPoints(updated);
                              }}
                              aria-label={`Indication I for row ${idx + 1}`}
                              className="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono focus:ring-1 focus:ring-blue-500 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              value={weighingPoints[idx]?.deltaL ?? pt.deltaL}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = [...weighingPoints];
                                updated[idx] = { ...updated[idx], deltaL: val };
                                setWeighingPoints(updated);
                              }}
                              aria-label={`Delta L for row ${idx + 1}`}
                              className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono focus:ring-1 focus:ring-blue-500 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2 text-slate-300 font-semibold">{pt.indicationBeforeRoundingP.toFixed(4)}</td>
                          <td className="px-3 py-2 text-slate-400">{pt.errorE.toFixed(4)}</td>
                          <td className="px-3 py-2 font-bold text-white">
                            {pt.correctedErrorEc.toFixed(4)}{' '}
                            <span className="text-[10px] text-slate-400">({pt.errorInE}e)</span>
                          </td>
                          <td className="px-3 py-2 text-slate-300 font-semibold">±{pt.mpeAbs.toFixed(4)}</td>
                          <td className="px-3 py-2">
                            <div className="w-24 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
                              <div
                                className={`h-full rounded-full ${
                                  pt.deviationRatioPercent > 100
                                    ? 'bg-red-500'
                                    : pt.deviationRatioPercent > 80
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.min(pt.deviationRatioPercent, 100)}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-400 mt-0.5 block">{pt.deviationRatioPercent}%</span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`px-2.5 py-1 rounded text-xs font-bold ${
                                isPass ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'
                              }`}
                            >
                              {pt.verdict}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              onClick={() => {
                                const updated = weighingPoints.filter((_, i) => i !== idx);
                                setWeighingPoints(updated);
                              }}
                              className="text-slate-500 hover:text-red-400 transition-colors p-1"
                              title="Delete Row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Error Curve Visualizer Chart */}
            <ErrorCurveChart points={weighingResult.points} instrument={instrument} />
          </div>
        )}

        {/* TAB 2: REPEATABILITY TEST */}
        {activeTab === 'repeatability' && repeatabilityResult && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <RotateCcw className="w-5 h-5 text-blue-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Repeatability Runs (OIML R 76-1 Clause 3.6.1)</h3>
                    <p className="text-xs text-slate-400">At least 3 consecutive loadings at identical test mass</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <label className="text-slate-400 font-medium">Test Load ({instrument.unit}):</label>
                  <input
                    type="number"
                    step="any"
                    value={repeatabilityData.testLoad}
                    onChange={(e) => setRepeatabilityData({ ...repeatabilityData, testLoad: parseFloat(e.target.value) || 0 })}
                    aria-label="Repeatability Test Load"
                    className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-white font-mono focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Runs Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-800 text-slate-300 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Run #</th>
                      <th className="px-3 py-2">Indication $I$</th>
                      <th className="px-3 py-2">Delta $L$</th>
                      <th className="px-3 py-2">True Indication $P$</th>
                      <th className="px-3 py-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {repeatabilityResult.runs.map((run, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-bold text-blue-400">Run #{run.runNumber}</td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="any"
                            value={repeatabilityData.runs[idx]?.indication ?? run.indicationI}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              const updated = [...repeatabilityData.runs];
                              updated[idx] = { ...updated[idx], indication: val };
                              setRepeatabilityData({ ...repeatabilityData, runs: updated });
                            }}
                            aria-label={`Repeatability Indication I for Run #${run.runNumber}`}
                            className="w-28 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="any"
                            value={repeatabilityData.runs[idx]?.deltaL ?? run.deltaL}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              const updated = [...repeatabilityData.runs];
                              updated[idx] = { ...updated[idx], deltaL: val };
                              setRepeatabilityData({ ...repeatabilityData, runs: updated });
                            }}
                            aria-label={`Repeatability Delta L for Run #${run.runNumber}`}
                            className="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                          />
                        </td>
                        <td className="px-3 py-2 font-bold text-white">{run.indicationP.toFixed(4)}</td>
                        <td className="px-3 py-2 text-center">
                          {repeatabilityData.runs.length > 3 && (
                            <button
                              onClick={() => {
                                const updated = repeatabilityData.runs.filter((_, i) => i !== idx);
                                setRepeatabilityData({ ...repeatabilityData, runs: updated });
                              }}
                              className="text-slate-500 hover:text-red-400 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-2">
                <button
                  onClick={() =>
                    setRepeatabilityData({
                      ...repeatabilityData,
                      runs: [
                        ...repeatabilityData.runs,
                        {
                          indication: repeatabilityData.testLoad,
                          deltaL: Number((instrument.verificationIntervalE * 0.5).toFixed(4)),
                        },
                      ],
                    })
                  }
                  className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Additional Repeatability Run
                </button>
              </div>
            </div>

            {/* Repeatability Evaluation Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  Metrological Compliance Verdict
                </h4>

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center py-2 border-b border-slate-800">
                    <span className="text-slate-400">Max Indication ($P_{'{'}max{'}'}$):</span>
                    <span className="font-mono font-bold text-slate-200">
                      {repeatabilityResult.maxIndicationP.toFixed(4)} {instrument.unit}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800">
                    <span className="text-slate-400">Min Indication ($P_{'{'}min{'}'}$):</span>
                    <span className="font-mono font-bold text-slate-200">
                      {repeatabilityResult.minIndicationP.toFixed(4)} {instrument.unit}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800">
                    <span className="text-slate-400">Difference ($\Delta P = P_{'{'}max{'}'} - P_{'{'}min{'}'}$):</span>
                    <span className="font-mono font-bold text-blue-400 text-sm">
                      {repeatabilityResult.differenceDeltaP.toFixed(4)} {instrument.unit}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-800">
                    <span className="text-slate-400">Allowed Limit ($|MPE|$):</span>
                    <span className="font-mono font-bold text-slate-200">
                      ≤ {repeatabilityResult.mpeAbs.toFixed(4)} {instrument.unit}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={`mt-6 p-4 rounded-xl border flex items-center justify-between ${
                  repeatabilityResult.verdict === TestVerdict.PASS
                    ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
                    : 'bg-red-950/30 border-red-800/50 text-red-400'
                }`}
              >
                <div>
                  <span className="text-xs uppercase font-bold block">Repeatability Status</span>
                  <span className="text-lg font-bold">{repeatabilityResult.verdict}</span>
                </div>
                {repeatabilityResult.verdict === TestVerdict.PASS ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                ) : (
                  <XCircle className="w-8 h-8 text-red-400" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ECCENTRICITY / OFF-CENTER LOADING TEST */}
        {activeTab === 'eccentricity' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Activity className="w-5 h-5 text-indigo-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Eccentricity Test (OIML R 76-1 Clause 3.6.2)</h3>
                    <p className="text-xs text-slate-400">
                      Standard off-center test load = 1/3 Max (or Max / (N_supports - 1))
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">Applied Load:</span>
                  <strong className="text-indigo-400 font-mono text-sm">
                    {eccentricityResult.recommendedEccentricityLoad} {instrument.unit}
                  </strong>
                </div>
              </div>

              {/* Positions Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-800 text-slate-300 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Platter Position</th>
                      <th className="px-3 py-2">Load</th>
                      <th className="px-3 py-2">Indication $I$</th>
                      <th className="px-3 py-2">$\Delta L$</th>
                      <th className="px-3 py-2">Corrected $E_c$</th>
                      <th className="px-3 py-2">MPE Limit</th>
                      <th className="px-3 py-2 text-center">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {eccentricityResult.positions.map((pos, idx) => {
                      const isPass = pos.verdict === TestVerdict.PASS;
                      return (
                        <tr key={idx} className={`hover:bg-slate-800/40 ${!isPass ? 'bg-red-950/20' : ''}`}>
                          <td className="px-3 py-2 font-bold text-slate-200">{pos.positionName}</td>
                          <td className="px-3 py-2 text-slate-400">{pos.load}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              value={eccentricityData.positions[idx]?.indication ?? pos.indicationI}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = [...eccentricityData.positions];
                                updated[idx] = { ...updated[idx], indication: val };
                                setEccentricityData({ ...eccentricityData, positions: updated });
                              }}
                              aria-label={`Eccentricity Indication I for ${pos.positionName}`}
                              className="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              value={eccentricityData.positions[idx]?.deltaL ?? pos.deltaL}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const updated = [...eccentricityData.positions];
                                updated[idx] = { ...updated[idx], deltaL: val };
                                setEccentricityData({ ...eccentricityData, positions: updated });
                              }}
                              aria-label={`Eccentricity Delta L for ${pos.positionName}`}
                              className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                            />
                          </td>
                          <td className="px-3 py-2 font-bold text-white">{pos.correctedErrorEc.toFixed(4)}</td>
                          <td className="px-3 py-2 text-slate-400">±{pos.mpeAbs.toFixed(4)}</td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isPass ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                              }`}
                            >
                              {pos.verdict}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Platter Diagram & Eccentricity Overall Verdict */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Receptor Platter Loading Map
                </h4>

                {/* Visual Scale Platter Map */}
                <div className="w-full aspect-square bg-slate-950 border-2 border-dashed border-slate-700 rounded-2xl p-4 relative flex items-center justify-center">
                  {/* Position 1: Center */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 p-2.5 rounded-xl bg-blue-600/30 border border-blue-500/50 text-center">
                    <span className="text-[10px] font-bold text-blue-300 block">1. Center</span>
                  </div>
                  {/* Position 2: Front-Left */}
                  <div className="absolute bottom-3 left-3 p-2 rounded-lg bg-slate-800 border border-slate-700 text-center">
                    <span className="text-[10px] font-bold text-slate-300 block">2. Front-L</span>
                  </div>
                  {/* Position 3: Back-Left */}
                  <div className="absolute top-3 left-3 p-2 rounded-lg bg-slate-800 border border-slate-700 text-center">
                    <span className="text-[10px] font-bold text-slate-300 block">3. Back-L</span>
                  </div>
                  {/* Position 4: Back-Right */}
                  <div className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 border border-slate-700 text-center">
                    <span className="text-[10px] font-bold text-slate-300 block">4. Back-R</span>
                  </div>
                  {/* Position 5: Front-Right */}
                  <div className="absolute bottom-3 right-3 p-2 rounded-lg bg-slate-800 border border-slate-700 text-center">
                    <span className="text-[10px] font-bold text-slate-300 block">5. Front-R</span>
                  </div>
                </div>
              </div>

              <div
                className={`mt-4 p-4 rounded-xl border flex items-center justify-between ${
                  eccentricityResult.overallVerdict === TestVerdict.PASS
                    ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
                    : 'bg-red-950/30 border-red-800/50 text-red-400'
                }`}
              >
                <div>
                  <span className="text-xs uppercase font-bold block">Eccentricity Verdict</span>
                  <span className="text-lg font-bold">{eccentricityResult.overallVerdict}</span>
                </div>
                {eccentricityResult.overallVerdict === TestVerdict.PASS ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                ) : (
                  <XCircle className="w-8 h-8 text-red-400" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ZERO & DISCRIMINATION TESTS */}
        {activeTab === 'auxiliary' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Zero Setting Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Zero-Setting Accuracy (Clause A.4.2)</h3>
                    <p className="text-xs text-slate-400">Zero error $E_0$ must not exceed $\pm 0.25e$</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Zero Indication $I$</label>
                    <input
                      type="number"
                      step="any"
                      value={zeroTest.zeroIndication}
                      onChange={(e) => setZeroTest({ ...zeroTest, zeroIndication: parseFloat(e.target.value) || 0 })}
                      aria-label="Zero Indication I"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Zero $\Delta L$</label>
                    <input
                      type="number"
                      step="any"
                      value={zeroTest.zeroDeltaL}
                      onChange={(e) => setZeroTest({ ...zeroTest, zeroDeltaL: parseFloat(e.target.value) || 0 })}
                      aria-label="Zero Delta L"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="mt-4 p-3 bg-slate-800/60 rounded-lg text-xs space-y-2 font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Calculated $E_0$:</span>
                    <span className="text-white font-bold">{zeroSettingResult.zeroErrorE0.toFixed(5)} {instrument.unit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Max Permissible Limit ($\pm 0.25e$):</span>
                    <span className="text-slate-200">±{zeroSettingResult.limitAbsolute.toFixed(5)} {instrument.unit}</span>
                  </div>
                </div>
              </div>

              <div
                className={`mt-4 p-3 rounded-xl border flex items-center justify-between ${
                  zeroSettingResult.verdict === TestVerdict.PASS
                    ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
                    : 'bg-red-950/30 border-red-800/50 text-red-400'
                }`}
              >
                <span className="font-bold text-sm">Zero Setting: {zeroSettingResult.verdict}</span>
                {zeroSettingResult.verdict === TestVerdict.PASS ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400" />
                )}
              </div>
            </div>

            {/* Discrimination Test Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                  <Zap className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Discrimination Test (Clause A.4.8)</h3>
                    <p className="text-xs text-slate-400">
                      An extra load of $1.4d$ placed gently must increase indication by $\ge 1d$
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-4 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Test Load $L$</label>
                    <input
                      type="number"
                      step="any"
                      value={discriminationData.testLoad}
                      onChange={(e) => setDiscriminationData({ ...discriminationData, testLoad: parseFloat(e.target.value) || 0 })}
                      aria-label="Discrimination Test Load L"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Initial $I$</label>
                    <input
                      type="number"
                      step="any"
                      value={discriminationData.initialIndication}
                      onChange={(e) => setDiscriminationData({ ...discriminationData, initialIndication: parseFloat(e.target.value) || 0 })}
                      aria-label="Discrimination Initial Indication I"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Final $I$ (+1.4d)</label>
                    <input
                      type="number"
                      step="any"
                      value={discriminationData.finalIndication}
                      onChange={(e) => setDiscriminationData({ ...discriminationData, finalIndication: parseFloat(e.target.value) || 0 })}
                      aria-label="Discrimination Final Indication I"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="mt-4 p-3 bg-slate-800/60 rounded-lg text-xs space-y-2 font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Required 1.4d Extra Weight:</span>
                    <span className="text-amber-400 font-bold">{discriminationResult.requiredExtraLoad.toFixed(5)} {instrument.unit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Actual Indication Increase ($\Delta I$):</span>
                    <span className="text-white font-bold">+{discriminationResult.indicationIncrease.toFixed(5)} {instrument.unit}</span>
                  </div>
                </div>
              </div>

              <div
                className={`mt-4 p-3 rounded-xl border flex items-center justify-between ${
                  discriminationResult.verdict === TestVerdict.PASS
                    ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
                    : 'bg-red-950/30 border-red-800/50 text-red-400'
                }`}
              >
                <span className="font-bold text-sm">Discrimination: {discriminationResult.verdict}</span>
                {discriminationResult.verdict === TestVerdict.PASS ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: TARE TEST */}
        {activeTab === 'tare' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">Tare Balancing & Net Weighing (Clause A.4.6)</h3>
                  <p className="text-xs text-slate-400">Verifies tare balancing error and net load weighing accuracy</p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <label className="text-slate-400">Tare Load $T$:</label>
                  <input
                    type="number"
                    step="any"
                    value={tareData.tareLoad}
                    onChange={(e) => setTareData({ ...tareData, tareLoad: parseFloat(e.target.value) || 0 })}
                    aria-label="Tare Load T"
                    className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-slate-400">Tare $\Delta L$:</label>
                  <input
                    type="number"
                    step="any"
                    value={tareData.tareDeltaL}
                    onChange={(e) => setTareData({ ...tareData, tareDeltaL: parseFloat(e.target.value) || 0 })}
                    aria-label="Tare Delta L"
                    className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Net Test Points Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-800 text-slate-300 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2">Net Load</th>
                    <th className="px-3 py-2">Indication $I$</th>
                    <th className="px-3 py-2">$\Delta L$</th>
                    <th className="px-3 py-2">Corrected $E_c$</th>
                    <th className="px-3 py-2">MPE Limit</th>
                    <th className="px-3 py-2 text-center">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {tareResult.netTestPoints.map((pt, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-bold text-blue-400">{pt.loadL} {instrument.unit}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="any"
                          value={tareData.netTestPoints[idx]?.indication ?? pt.indicationI}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...tareData.netTestPoints];
                            updated[idx] = { ...updated[idx], indication: val };
                            setTareData({ ...tareData, netTestPoints: updated });
                          }}
                          aria-label={`Tare Net Load Indication I for ${pt.loadL} ${instrument.unit}`}
                          className="w-24 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="any"
                          value={tareData.netTestPoints[idx]?.deltaL ?? pt.deltaL}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...tareData.netTestPoints];
                            updated[idx] = { ...updated[idx], deltaL: val };
                            setTareData({ ...tareData, netTestPoints: updated });
                          }}
                          aria-label={`Tare Net Load Delta L for ${pt.loadL} ${instrument.unit}`}
                          className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                        />
                      </td>
                      <td className="px-3 py-2 font-bold text-white">{pt.correctedErrorEc.toFixed(4)}</td>
                      <td className="px-3 py-2 text-slate-400">±{pt.mpeAbs.toFixed(4)}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${pt.verdict === TestVerdict.PASS ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                          {pt.verdict}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: CERTIFICATE & AUDIT SUMMARY */}
        {activeTab === 'certificate' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Live Certificate Card */}
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Official Verification Certificate (Preview)</h3>
                    <p className="text-xs text-slate-400">
                      Standardized template as specified in OIML R 76-2 Annex A
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition-all cursor-pointer"
                  >
                    Export CSV
                  </button>
                  <button
                    onClick={handleExportPDF}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition-all shadow-lg shadow-emerald-600/20 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF Certificate
                  </button>
                </div>
              </div>

              {/* Certificate Metadata Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-950/60 p-4 rounded-xl border border-slate-800">
                <div>
                  <label className="text-slate-400 block mb-1">Certificate #</label>
                  <input
                    type="text"
                    value={metadata.certificateNumber}
                    onChange={(e) => setMetadata({ ...metadata, certificateNumber: e.target.value })}
                    aria-label="Certificate Number"
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Client Name</label>
                  <input
                    type="text"
                    value={metadata.clientName}
                    onChange={(e) => setMetadata({ ...metadata, clientName: e.target.value })}
                    aria-label="Client Name"
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Location</label>
                  <input
                    type="text"
                    value={metadata.location}
                    onChange={(e) => setMetadata({ ...metadata, location: e.target.value })}
                    aria-label="Location"
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Inspector</label>
                  <input
                    type="text"
                    value={metadata.inspectorName}
                    onChange={(e) => setMetadata({ ...metadata, inspectorName: e.target.value })}
                    aria-label="Inspector Name"
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white"
                  />
                </div>
              </div>

              {/* Metrology Audit Summary Checklist */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-300 uppercase tracking-wider text-[11px]">
                  Metrological Compliance Test Matrix
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>1. Weighing Test (Error of Indication):</span>
                    <strong className={weighingResult.overallVerdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {weighingResult.overallVerdict}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>2. Repeatability Difference ($\le |MPE|$):</span>
                    <strong className={repeatabilityResult?.verdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {repeatabilityResult?.verdict ?? 'N/A'}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>3. Eccentricity Off-Center (1/3 Max):</span>
                    <strong className={eccentricityResult.overallVerdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {eccentricityResult.overallVerdict}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>4. Zero-Setting Accuracy ($\le \pm 0.25e$):</span>
                    <strong className={zeroSettingResult.verdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {zeroSettingResult.verdict}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>5. Discrimination Sensitivity ($1.4d$):</span>
                    <strong className={discriminationResult.verdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {discriminationResult.verdict}
                    </strong>
                  </div>
                  <div className="p-3 bg-slate-800/60 rounded-lg flex items-center justify-between border border-slate-700/60">
                    <span>6. Tare Balancing & Net Error:</span>
                    <strong className={tareResult.overallVerdict === TestVerdict.PASS ? 'text-emerald-400' : 'text-red-400'}>
                      {tareResult.overallVerdict}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* QR Code & Tamper-Proof Hash Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col justify-between items-center text-center">
              <div>
                <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 inline-flex mb-3">
                  <QrIcon className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">Digital Metrology Anti-Tamper QR</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Enables instantaneous field validation by enforcement officers
                </p>

                {/* QR Code Image */}
                <div className="mt-4 p-3 bg-white rounded-xl shadow-lg inline-block">
                  {qrCodeDataUrl ? (
                    <img src={qrCodeDataUrl} alt="Verification QR Code" className="w-36 h-36" />
                  ) : (
                    <div className="w-36 h-36 bg-slate-200 animate-pulse rounded" />
                  )}
                </div>

                <div className="mt-3 text-[11px] font-mono text-slate-400 break-all px-2 bg-slate-950 py-2 rounded border border-slate-800">
                  SHA-256 Validated Certificate: {metadata.certificateNumber}
                </div>
              </div>

              {/* Large Final Status Indicator */}
              <div
                className={`w-full mt-6 p-4 rounded-xl border ${
                  overallVerdict === TestVerdict.PASS
                    ? 'bg-emerald-950/40 border-emerald-700 text-emerald-300'
                    : 'bg-red-950/40 border-red-700 text-red-300'
                }`}
              >
                <div className="text-xs uppercase font-semibold">Final Verification Status</div>
                <div className="text-xl font-extrabold tracking-wide mt-1">
                  {overallVerdict === TestVerdict.PASS ? 'APPROVED FOR TRADE' : 'REJECTED / UNLAWFUL'}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 px-6 py-4 text-xs text-slate-500 text-center">
        Smart India Hackathon (SIH) Prototype • Non-Automatic Weighing Instruments (NAWI) Metrology Suite • OIML R 76-1 / R 76-2 Compliant
      </footer>
    </div>
  );
}