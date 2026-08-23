'use client';

import React, { useState, useEffect } from 'react';
import { FullInspectionReportData, generateOimlR76PDF } from '../pdfGenerator';
import {
  X,
  Trash2,
  Download,
  FolderOpen,
  Search,
  CheckCircle2,
  XCircle,
  Database,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';

interface InspectionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadReport: (report: FullInspectionReportData) => void;
}

const STORAGE_KEY = 'OIML_R76_INSPECTION_ARCHIVES';

export function saveInspectionToStorage(report: FullInspectionReportData): boolean {
  try {
    const existingStr = localStorage.getItem(STORAGE_KEY);
    const list: FullInspectionReportData[] = existingStr ? JSON.parse(existingStr) : [];
    
    // Check if certificate exists, update or add
    const index = list.findIndex((r) => r.metadata.certificateNumber === report.metadata.certificateNumber);
    if (index >= 0) {
      list[index] = report;
    } else {
      list.unshift(report);
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    console.error('Failed to save to local storage', err);
    return false;
  }
}

export function getStoredInspectionsCount(): number {
  try {
    const existingStr = localStorage.getItem(STORAGE_KEY);
    return existingStr ? JSON.parse(existingStr).length : 0;
  } catch {
    return 0;
  }
}

export const InspectionHistoryModal: React.FC<InspectionHistoryModalProps> = ({
  isOpen,
  onClose,
  onLoadReport,
}) => {
  const [reports, setReports] = useState<FullInspectionReportData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'FAIL'>('ALL');

  const loadReports = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setReports(JSON.parse(stored));
      } else {
        setReports([]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadReports();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredReports = reports.filter((r) => {
    const matchesSearch =
      r.metadata.certificateNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.metadata.clientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.instrument.serialNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.instrument.manufacturer || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || r.overallVerdict === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleDelete = (certNo: string) => {
    const updated = reports.filter((r) => r.metadata.certificateNumber !== certNo);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setReports(updated);
  };

  const handleClearAll = () => {
    if (confirm('Are you sure you want to clear all archived inspection records?')) {
      localStorage.removeItem(STORAGE_KEY);
      setReports([]);
    }
  };

  const handleExportRegistryCSV = () => {
    if (reports.length === 0) return;
    const headers = ['Certificate_No', 'Date', 'Type', 'Client', 'Location', 'Make', 'Model', 'Serial_No', 'Class', 'Max', 'e', 'Verdict', 'Inspector'];
    const rows = reports.map((r) => [
      r.metadata.certificateNumber,
      r.metadata.inspectionDate,
      r.metadata.inspectionType,
      `"${r.metadata.clientName}"`,
      `"${r.metadata.location}"`,
      r.instrument.manufacturer,
      r.instrument.model,
      r.instrument.serialNumber,
      r.instrument.accuracyClass,
      `${r.instrument.maxCapacity} ${r.instrument.unit}`,
      `${r.instrument.verificationIntervalE} ${r.instrument.unit}`,
      r.overallVerdict,
      `"${r.metadata.inspectorName}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `OIML_R76_Inspection_Registry_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Field Inspection Archive & Registry
              </h3>
              <p className="text-xs text-slate-400">
                Offline local storage of verified NAWI test records and official OIML certificates
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Search, Filters & Export */}
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by Certificate #, Client, Serial Number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5 text-xs">
              {(['ALL', 'PASS', 'FAIL'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    statusFilter === filter ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <button
              onClick={handleExportRegistryCSV}
              disabled={reports.length === 0}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              Export Registry CSV
            </button>

            {reports.length > 0 && (
              <button
                onClick={handleClearAll}
                className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-1"
                title="Clear All Stored Records"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Content Table / List */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredReports.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Database className="w-12 h-12 mx-auto mb-3 opacity-30 text-slate-400" />
              <p className="text-sm font-medium text-slate-400">No inspection records found</p>
              <p className="text-xs text-slate-500 mt-1">
                Save an inspection from the main inspection screen to archive it here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 overflow-hidden">
              {filteredReports.map((r, idx) => {
                const isPass = r.overallVerdict === 'PASS';
                return (
                  <div
                    key={idx}
                    className="p-4 bg-slate-900/60 hover:bg-slate-800/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {isPass ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white text-xs">
                            {r.metadata.certificateNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isPass ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                            }`}
                          >
                            {r.overallVerdict}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {r.metadata.inspectionDate}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 font-medium mt-1">
                          {r.metadata.clientName} • <span className="text-slate-400">{r.metadata.location}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {r.instrument.manufacturer} {r.instrument.model} (S/N: {r.instrument.serialNumber}) • Max {r.instrument.maxCapacity}{r.instrument.unit}, e={r.instrument.verificationIntervalE}{r.instrument.unit} ({r.instrument.accuracyClass})
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() => {
                          onLoadReport(r);
                          onClose();
                        }}
                        className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Load into workspace"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Load
                      </button>
                      <button
                        onClick={() => generateOimlR76PDF(r)}
                        className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-700 transition-colors cursor-pointer"
                        title="Download PDF Certificate"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        PDF
                      </button>
                      <button
                        onClick={() => handleDelete(r.metadata.certificateNumber)}
                        className="p-1.5 text-slate-500 hover:text-red-400 transition-colors rounded hover:bg-slate-800"
                        title="Delete Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
