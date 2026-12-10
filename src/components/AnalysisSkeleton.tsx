import { useEffect, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { APP_SIGNATURE, type ScanMode } from '../types/normative';

interface AnalysisSkeletonProps {
  fileName: string;
  scanMode: ScanMode;
  statusMessage?: string | null;
  onCancel?: () => void;
}

const PROGRESS_STAGES = [
  'Lendo integralmente o documento PDF anexado',
  'Estruturando o Resumo Qualificado com referências precisas',
  'Organizando os ramos e subtópicos do Mapa Mental em PDF',
  'Redigindo a mensagem objetiva para WhatsApp',
];

export function AnalysisSkeleton({
  fileName,
  scanMode,
  statusMessage,
  onCancel,
}: AnalysisSkeletonProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIndex((prev) =>
        prev < PROGRESS_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-9 sm:px-8 lg:py-12 space-y-6">
      <div className="rounded-xl border border-slate-800 bg-[#0B101C] p-6">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
              statusMessage
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                : 'bg-sky-500/15 border-sky-500/30 text-sky-400'
            }`}
          >
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-semibold text-white">
                  Executando {scanMode}
                </h2>
                <p className="mt-1 flex items-center gap-2 text-xs text-slate-400 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{fileName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{APP_SIGNATURE}</span>
                </p>
              </div>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Cancelar análise
                </button>
              )}
            </div>
            {statusMessage ? (
              <div className="mt-3 space-y-1">
                <p className="text-sm font-medium text-amber-300">
                  {statusMessage}
                </p>
                <p className="text-xs text-slate-400">
                  Aguarde: a reconexão automática está em andamento e o PDF já selecionado será enviado novamente sem perda de dados.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm font-medium text-sky-400">
                {PROGRESS_STAGES[stageIndex]}...
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
        {[1, 2].map((card) => (
          <div
            key={card}
            className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4"
          >
            <div className="h-4 w-44 rounded bg-slate-800" />
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-slate-800/70" />
              <div className="h-3 w-5/6 rounded bg-slate-800/70" />
            </div>
            <div className="h-9 w-full rounded-lg bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-3 animate-pulse">
        <div className="h-4 w-48 rounded bg-slate-800" />
        <div className="h-3 w-full rounded bg-slate-800/70" />
        <div className="h-3 w-11/12 rounded bg-slate-800/70" />
        <div className="h-3 w-3/4 rounded bg-slate-800/70" />
      </div>
    </div>
  );
}
