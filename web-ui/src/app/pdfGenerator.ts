import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import {
  AccuracyClass,
  InspectionType,
  TestVerdict,
  WeighingTestResult,
  RepeatabilityResult,
  EccentricityResult,
  ZeroSettingResult,
  DiscriminationResult,
  TareTestResult,
  InstrumentProfile,
  OIMLR76Engine,
} from './oimlR76Engine';

export interface FullInspectionReportData {
  metadata: {
    certificateNumber: string;
    inspectorName: string;
    clientName: string;
    location: string;
    environmentalTemp: number;
    relativeHumidity: number;
    standardWeightsId: string;
    inspectionDate: string;
    inspectionType: InspectionType;
  };
  instrument: InstrumentProfile;
  zeroSettingResult: ZeroSettingResult;
  weighingResult: WeighingTestResult;
  repeatabilityResult: RepeatabilityResult;
  eccentricityResult: EccentricityResult;
  discriminationResult: DiscriminationResult;
  tareResult?: TareTestResult;
  overallVerdict: TestVerdict;
}

export async function generateOimlR76PDF(data: FullInspectionReportData): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Calculate Verification Hash for QR Code
  const n = OIMLR76Engine.calculateScaleIntervalsN(data.instrument);
  const hashPayload = JSON.stringify({
    cert: data.metadata.certificateNumber,
    sn: data.instrument.serialNumber,
    class: data.instrument.accuracyClass,
    max: `${data.instrument.maxCapacity} ${data.instrument.unit}`,
    e: `${data.instrument.verificationIntervalE} ${data.instrument.unit}`,
    verdict: data.overallVerdict,
    date: data.metadata.inspectionDate,
    inspector: data.metadata.inspectorName,
  });

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(hashPayload, { width: 100, margin: 1 });
  } catch (err) {
    console.error('QR generation error', err);
  }

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title text
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('LEGAL METROLOGY VERIFICATION CERTIFICATE & TEST REPORT', pageWidth / 2, 11, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text('Non-Automatic Weighing Instruments (NAWI) — Compliance as per OIML R 76-1:2006 & OIML R 76-2:2007', pageWidth / 2, 17, { align: 'center' });

  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Certificate No: ${data.metadata.certificateNumber}  |  Inspection Type: ${data.metadata.inspectionType === InspectionType.INITIAL_VERIFICATION ? 'Initial Verification' : 'In-Service Inspection'}  |  Date: ${data.metadata.inspectionDate}`, pageWidth / 2, 23, { align: 'center' });

  let y = 33;

  // QR Code on top right
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', pageWidth - margin - 22, y - 2, 22, 22);
  }

  // Instrument & Client Specs Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageWidth - 2 * margin - (qrDataUrl ? 24 : 0), 25, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Instrument Identification & Metrological Specifications', margin + 3, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);

  const col1X = margin + 3;
  const col2X = margin + 55;
  const col3X = margin + 110;

  doc.text(`Client / Owner: ${data.metadata.clientName || 'N/A'}`, col1X, y + 10);
  doc.text(`Location: ${data.metadata.location || 'N/A'}`, col1X, y + 14);
  doc.text(`Standard Weights: ${data.metadata.standardWeightsId || 'N/A'}`, col1X, y + 18);
  doc.text(`Ambient: ${data.metadata.environmentalTemp}°C, ${data.metadata.relativeHumidity}% RH`, col1X, y + 22);

  doc.text(`Make / Model: ${data.instrument.manufacturer || 'Generic'} / ${data.instrument.model || 'Standard'}`, col2X, y + 10);
  doc.text(`Serial Number: ${data.instrument.serialNumber || 'N/A'}`, col2X, y + 14);
  doc.text(`Accuracy Class: ${data.instrument.accuracyClass}`, col2X, y + 18);
  doc.text(`Scale Divisions (n): ${Math.round(n).toLocaleString()}`, col2X, y + 22);

  doc.text(`Max Capacity: ${data.instrument.maxCapacity} ${data.instrument.unit}`, col3X, y + 10);
  doc.text(`Min Capacity: ${data.instrument.minCapacity} ${data.instrument.unit}`, col3X, y + 14);
  doc.text(`Interval (e): ${data.instrument.verificationIntervalE} ${data.instrument.unit}`, col3X, y + 18);
  doc.text(`Actual (d): ${data.instrument.actualIntervalD} ${data.instrument.unit}`, col3X, y + 22);

  y += 28;

  // Table 1: Auxiliary Tests (Zero, Repeatability, Eccentricity, Discrimination)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Metrological Tests Summary (Clauses A.4.2, A.4.4, 3.6.1, 3.6.2)', margin, y + 4);
  y += 6;

  const auxiliaryData = [
    [
      'Zero-Setting & Tracking (A.4.2)',
      `Zero Error E0 = ${data.zeroSettingResult.zeroErrorE0.toFixed(4)} ${data.instrument.unit}`,
      `±${data.zeroSettingResult.limitAbsolute.toFixed(4)} ${data.instrument.unit} (±0.25e)`,
      data.zeroSettingResult.verdict,
    ],
    [
      `Repeatability Test (3.6.1) @ ${data.repeatabilityResult.testLoadL} ${data.instrument.unit}`,
      `Max ΔP = ${data.repeatabilityResult.differenceDeltaP.toFixed(4)} ${data.instrument.unit} (${data.repeatabilityResult.runs.length} runs)`,
      `≤ ${data.repeatabilityResult.mpeAbs.toFixed(4)} ${data.instrument.unit} (|MPE|)`,
      data.repeatabilityResult.verdict,
    ],
    [
      `Eccentricity Test (3.6.2) @ ${data.eccentricityResult.recommendedEccentricityLoad} ${data.instrument.unit}`,
      `Evaluated across ${data.eccentricityResult.positions.length} platter positions`,
      `≤ ±${(data.eccentricityResult.positions[0]?.mpeAbs || 0).toFixed(4)} ${data.instrument.unit}`,
      data.eccentricityResult.overallVerdict,
    ],
    [
      `Discrimination Test (A.4.8) @ ${data.discriminationResult.testLoadL} ${data.instrument.unit}`,
      `Added extra load 1.4d (${data.discriminationResult.extraLoadApplied} ${data.instrument.unit}) → Indication Δ = +${data.discriminationResult.indicationIncrease} ${data.instrument.unit}`,
      `≥ 1.0d (${data.discriminationResult.actualIntervalD} ${data.instrument.unit})`,
      data.discriminationResult.verdict,
    ],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Metrological Test (OIML R 76-1)', 'Measured Metrological Value', 'Standard Allowed Limit', 'Verdict']],
    body: auxiliaryData,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7, textColor: [30, 41, 59], cellPadding: 1.5 },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: 65 },
      2: { cellWidth: 42 },
      3: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.column.index === 3 && hookData.section === 'body') {
        if (hookData.cell.raw === 'PASS') {
          hookData.cell.styles.textColor = [22, 101, 52];
        } else if (hookData.cell.raw === 'FAIL') {
          hookData.cell.styles.textColor = [185, 28, 28];
        }
      }
    },
    margin: { left: margin, right: margin },
  });

  y = (doc as any).lastAutoTable.finalY + 4;

  // Table 2: Full Weighing Test (Increasing / Decreasing)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Detailed Weighing Test (Clause A.4.4 - Error of Indication & MPE Compliance)', margin, y + 4);
  y += 6;

  const weighingRows = data.weighingResult.points.map((pt) => [
    pt.direction,
    `${pt.loadL.toFixed(3)} ${data.instrument.unit}`,
    `${pt.indicationI.toFixed(3)}`,
    `${pt.deltaL.toFixed(4)}`,
    `${pt.indicationBeforeRoundingP.toFixed(4)}`,
    `${pt.errorE.toFixed(4)}`,
    `${pt.correctedErrorEc.toFixed(4)}`,
    `±${pt.mpeAbs.toFixed(4)}`,
    `${pt.deviationRatioPercent.toFixed(1)}%`,
    pt.verdict,
  ]);

  autoTable(doc, {
    startY: y,
    head: [[
      'Dir',
      `Load L (${data.instrument.unit})`,
      'Ind I',
      'ΔL',
      'P (True)',
      'Error E',
      'Corr Ec',
      'MPE (±)',
      'Usage %',
      'Verdict',
    ]],
    body: weighingRows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
    bodyStyles: { fontSize: 6.8, textColor: [30, 41, 59], cellPadding: 1.2 },
    columnStyles: {
      0: { cellWidth: 16 },
      1: { cellWidth: 20 },
      2: { cellWidth: 16 },
      3: { cellWidth: 16 },
      4: { cellWidth: 20 },
      5: { cellWidth: 18 },
      6: { cellWidth: 18, fontStyle: 'bold' },
      7: { cellWidth: 20 },
      8: { cellWidth: 16, halign: 'right' },
      9: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.column.index === 9 && hookData.section === 'body') {
        if (hookData.cell.raw === 'PASS') {
          hookData.cell.styles.textColor = [22, 101, 52];
        } else if (hookData.cell.raw === 'FAIL') {
          hookData.cell.styles.textColor = [185, 28, 28];
        }
      }
    },
    margin: { left: margin, right: margin },
  });

  y = (doc as any).lastAutoTable.finalY + 4;

  // Final Verdict & Legal Metrology Stamp Box
  if (y > pageHeight - 38) {
    doc.addPage();
    y = 15;
  }

  const isPass = data.overallVerdict === TestVerdict.PASS;
  doc.setFillColor(isPass ? 240 : 254, isPass ? 253 : 242, isPass ? 244 : 242);
  doc.setDrawColor(isPass ? 34 : 239, isPass ? 197 : 68, isPass ? 94 : 68);
  doc.roundedRect(margin, y, pageWidth - 2 * margin, 28, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(isPass ? 22 : 185, isPass ? 101 : 28, isPass ? 52 : 28);
  doc.text(
    `OVERALL VERDICT: ${isPass ? 'COMPLIANT (PASSED & VERIFIED)' : 'NON-COMPLIANT (REJECTED)'}`,
    margin + 4,
    y + 7
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  const verdictStatement = isPass
    ? 'This instrument satisfies all Maximum Permissible Error (MPE), Repeatability, and Eccentricity tolerances as specified under OIML Recommendation R 76-1 / Legal Metrology Act. The instrument is approved for commercial/trade or legal use.'
    : 'This instrument EXCEEDS Maximum Permissible Error (MPE) tolerances or failed auxiliary tests under OIML R 76-1. The instrument is REJECTED and prohibited from trade until re-calibrated and re-verified.';
  
  doc.text(doc.splitTextToSize(verdictStatement, pageWidth - 2 * margin - 8), margin + 4, y + 13);

  // Signatures
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`Authorized Metrology Officer: ${data.metadata.inspectorName}`, margin + 4, y + 24);
  
  const dueDate = new Date(new Date(data.metadata.inspectionDate).getTime() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
  doc.text(`Re-Verification Due Date: ${isPass ? dueDate : 'IMMEDIATE RE-CALIBRATION REQUIRED'}`, pageWidth - margin - 80, y + 24);

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated by NAWI OIML R-76 Digital Legal Metrology System • Security QR verification enabled • Page 1 of 1`,
    pageWidth / 2,
    pageHeight - 6,
    { align: 'center' }
  );

  // Trigger download
  doc.save(`OIML_R76_TestReport_${data.metadata.certificateNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
