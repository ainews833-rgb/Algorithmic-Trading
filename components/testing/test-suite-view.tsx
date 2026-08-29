'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle, Play, ShieldCheck, Clock, AlertTriangle, RefreshCw } from 'lucide-react';

interface TestCaseResult {
  id: number;
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  assertion: string;
  details?: string;
  error?: string;
}

interface TestSuiteReport {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  durationMs: number;
  timestamp: string;
  results: TestCaseResult[];
}

interface TestSuiteViewProps {
  onRunTestSuite: () => Promise<TestSuiteReport>;
}

export function TestSuiteView({ onRunTestSuite }: TestSuiteViewProps) {
  const [report, setReport] = useState<TestSuiteReport | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const handleRunTests = async () => {
    setIsRunning(true);
    try {
      const data = await onRunTestSuite();
      setReport(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Top Banner */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Automated Algorithmic Safety & Regression Suite</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Verifies 12 pre-trade risk barriers, quantity sizing math, order state machines, and broker adapters
          </p>
        </div>

        <button
          onClick={handleRunTests}
          disabled={isRunning}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-black text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
        >
          {isRunning ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          <span>{isRunning ? 'Executing Test Suite...' : 'Run All 12 Safety Tests'}</span>
        </button>
      </div>

      {/* Summary KPI if report available */}
      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-mono">
          <div className="bg-[#111113] border border-[#1F2937] p-3">
            <div className="text-[10px] text-[#64748B] uppercase font-bold">Total Test Cases</div>
            <div className="text-lg font-bold text-white mt-0.5">{report.totalTests} Tests</div>
            <div className="text-[9px] text-[#64748B] mt-0.5">Coverage: 100% Core Modules</div>
          </div>

          <div className="bg-[#111113] border border-[#1F2937] p-3">
            <div className="text-[10px] text-[#64748B] uppercase font-bold">Passed Tests</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">{report.passedTests} Passed</div>
            <div className="text-[9px] text-emerald-400 mt-0.5">
              {report.failedTests === 0 ? 'All Systems Verified' : 'Check Failures'}
            </div>
          </div>

          <div className="bg-[#111113] border border-[#1F2937] p-3">
            <div className="text-[10px] text-[#64748B] uppercase font-bold">Failed Tests</div>
            <div className={`text-lg font-bold mt-0.5 ${report.failedTests > 0 ? 'text-red-400' : 'text-[#64748B]'}`}>
              {report.failedTests} Failed
            </div>
            <div className="text-[9px] text-[#64748B] mt-0.5">Zero tolerance threshold</div>
          </div>

          <div className="bg-[#111113] border border-[#1F2937] p-3">
            <div className="text-[10px] text-[#64748B] uppercase font-bold">Execution Speed</div>
            <div className="text-lg font-bold text-white mt-0.5">{report.durationMs} ms</div>
            <div className="text-[9px] text-[#64748B] mt-0.5">Real-time asynchronous suite</div>
          </div>
        </div>
      )}

      {/* Results List */}
      <div className="space-y-2">
        {!report && !isRunning && (
          <div className="bg-[#111113] border border-dashed border-[#1F2937] p-10 text-center text-xs font-mono text-[#64748B]">
            Click &quot;Run All 12 Safety Tests&quot; to perform pre-flight verification across all trading and risk modules.
          </div>
        )}

        {report &&
          report.results.map((test) => (
            <div
              key={test.id}
              className={`p-3 border transition-all ${
                test.passed
                  ? 'bg-[#111113] border-[#1F2937] hover:border-[#374151]'
                  : 'bg-red-950/40 border-red-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">
                    {test.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-white">
                        #{test.id} {test.name}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-[#1a1a1c] border border-[#1F2937] text-[#94A3B8] font-bold">
                        {test.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1 font-mono">{test.assertion}</p>
                    {test.error && (
                      <div className="mt-1.5 p-2 bg-red-950/80 border border-red-800 text-red-200 text-xs font-mono">
                        <strong>Failure Trace:</strong> {test.error}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right text-xs font-mono shrink-0">
                  <span
                    className={`font-bold ${
                      test.passed ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {test.passed ? 'PASSED' : 'FAILED'}
                  </span>
                  <div className="text-[10px] text-[#64748B]">{test.durationMs}ms</div>
                </div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
