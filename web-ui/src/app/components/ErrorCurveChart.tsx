'use client';

import React from 'react';
import { WeighingPointResult, InstrumentProfile } from '../oimlR76Engine';

interface ErrorCurveChartProps {
  points: WeighingPointResult[];
  instrument: InstrumentProfile;
}

export const ErrorCurveChart: React.FC<ErrorCurveChartProps> = ({ points, instrument }) => {
  if (!points || points.length === 0) return null;

  // Find range for scaling
  const maxLoad = Math.max(...points.map((p) => p.loadL), instrument.maxCapacity || 1);
  const maxMpe = Math.max(...points.map((p) => p.mpeAbs), instrument.verificationIntervalE * 1.5 || 0.01);
  const maxAbsError = Math.max(...points.map((p) => Math.abs(p.correctedErrorEc)), maxMpe);
  const yRange = maxAbsError * 1.25;

  const width = 760;
  const height = 240;
  const paddingLeft = 60;
  const paddingRight = 30;
  const paddingTop = 25;
  const paddingBottom = 40;

  const plotWidth = width - paddingLeft - paddingRight;
  const plotHeight = height - paddingTop - paddingBottom;
  const zeroY = paddingTop + plotHeight / 2;

  const scaleX = (load: number) => paddingLeft + (load / maxLoad) * plotWidth;
  const scaleY = (errorVal: number) => zeroY - (errorVal / yRange) * (plotHeight / 2);

  // Sort increasing points for clean line rendering
  const incPoints = points.filter((p) => p.direction === 'INCREASING').sort((a, b) => a.loadL - b.loadL);
  const decPoints = points.filter((p) => p.direction === 'DECREASING').sort((a, b) => a.loadL - b.loadL);

  // Generate MPE boundary path (Upper and Lower stepped envelope)
  const sortedByLoad = [...points].sort((a, b) => a.loadL - b.loadL);
  const upperMpePath = sortedByLoad.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(p.loadL)} ${scaleY(p.mpeAbs)}`).join(' ');
  const lowerMpePath = sortedByLoad.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(p.loadL)} ${scaleY(-p.mpeAbs)}`).join(' ');

  const incLinePath = incPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(p.loadL)} ${scaleY(p.correctedErrorEc)}`).join(' ');
  const decLinePath = decPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(p.loadL)} ${scaleY(p.correctedErrorEc)}`).join(' ');

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col gap-2">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div>
          <h4 className="text-xs font-bold text-white flex items-center gap-2">
            <span>Metrological Error Envelope ($E_c$ vs MPE Tolerance Band)</span>
          </h4>
          <p className="text-[11px] text-slate-400">
            Real-time visual curve of corrected indication error across the full capacity range 0 to Max
          </p>
        </div>
        <div className="flex items-center gap-4 text-[10px] font-semibold">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-0.5 bg-red-400 border-b border-dashed" />
            <span className="text-red-400">±MPE Envelope</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1 bg-blue-400 rounded-full" />
            <span className="text-blue-400">▲ Increasing Load</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1 bg-amber-400 rounded-full" />
            <span className="text-amber-400">▼ Decreasing Load</span>
          </div>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[600px] select-none">
          {/* Background Grid */}
          <rect x={paddingLeft} y={paddingTop} width={plotWidth} height={plotHeight} fill="#0b0f19" rx="6" />

          {/* Zero Error Baseline */}
          <line
            x1={paddingLeft}
            y1={zeroY}
            x2={paddingLeft + plotWidth}
            y2={zeroY}
            stroke="#334155"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <text x={paddingLeft - 8} y={zeroY + 3} fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">
            0.0
          </text>

          {/* Upper & Lower MPE Limits Lines & Shading */}
          {upperMpePath && (
            <path d={upperMpePath} fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
          )}
          {lowerMpePath && (
            <path d={lowerMpePath} fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
          )}

          {/* Positive Y-axis max label */}
          <text x={paddingLeft - 8} y={paddingTop + 10} fill="#ef4444" fontSize="8" textAnchor="end" fontFamily="monospace">
            +{yRange.toFixed(4)}
          </text>
          {/* Negative Y-axis max label */}
          <text x={paddingLeft - 8} y={height - paddingBottom} fill="#ef4444" fontSize="8" textAnchor="end" fontFamily="monospace">
            -{yRange.toFixed(4)}
          </text>

          {/* Curve for Increasing Loads */}
          {incLinePath && <path d={incLinePath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

          {/* Curve for Decreasing Loads */}
          {decLinePath && <path d={decLinePath} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 3" strokeLinecap="round" strokeLinejoin="round" />}

          {/* Data Points */}
          {points.map((p, idx) => {
            const cx = scaleX(p.loadL);
            const cy = scaleY(p.correctedErrorEc);
            const isPass = p.verdict === 'PASS';
            const isInc = p.direction === 'INCREASING';

            return (
              <g key={idx} className="transition-transform hover:scale-125 cursor-pointer">
                <circle
                  cx={cx}
                  cy={cy}
                  r={isPass ? 4.5 : 6}
                  fill={!isPass ? '#ef4444' : isInc ? '#38bdf8' : '#fbbf24'}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
                {/* Value tooltip on point */}
                <text
                  x={cx}
                  y={cy - 7}
                  fill={!isPass ? '#f87171' : '#94a3b8'}
                  fontSize="7.5"
                  textAnchor="middle"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {p.correctedErrorEc >= 0 ? `+${p.correctedErrorEc.toFixed(3)}` : p.correctedErrorEc.toFixed(3)}
                </text>
              </g>
            );
          })}

          {/* X Axis Ticks & Labels */}
          {sortedByLoad.map((p, idx) => {
            const x = scaleX(p.loadL);
            return (
              <g key={idx}>
                <line x1={x} y1={height - paddingBottom} x2={x} y2={height - paddingBottom + 4} stroke="#475569" />
                <text
                  x={x}
                  y={height - paddingBottom + 14}
                  fill="#94a3b8"
                  fontSize="8"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {p.loadL}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={paddingLeft + plotWidth / 2}
            y={height - 8}
            fill="#64748b"
            fontSize="9"
            textAnchor="middle"
            fontWeight="bold"
          >
            Applied Test Load $L$ ({instrument.unit})
          </text>
          <text
            x={14}
            y={paddingTop + plotHeight / 2}
            fill="#64748b"
            fontSize="9"
            textAnchor="middle"
            fontWeight="bold"
            transform={`rotate(-90 14 ${paddingTop + plotHeight / 2})`}
          >
            Corrected Error $E_c$ ({instrument.unit})
          </text>
        </svg>
      </div>
    </div>
  );
};
