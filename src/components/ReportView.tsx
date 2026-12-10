import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileDown,
  Loader2,
  MessageSquare,
  Network,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  APP_PRODUCT_NAME,
  FEJEX_BRAND_NAME,
  type SavedAnalysisRecord,
} from '../types/normative';
import { formatDateTimeBr, formatFileSize } from '../utils/formatters';
import {
  sanitizeNormativeAnalysis,
  sanitizeWhatsAppText,
} from '../utils/textSanitizer';
import {
  deriveMindMapData,
  exportAnalysisToPdf,
  exportMindMapToPdf,
} from '../utils/pdfExport';
import { FejexLogo } from './FejexLogo';

interface ReportViewProps {
  record: SavedAnalysisRecord;
  onNewAnalysis: () => void;
}

export function ReportView({ record, onNewAnalysis }: ReportViewProps) {
  const analysis = useMemo(
    () => sanitizeNormativeAnalysis(record.analysis),
    [record.analysis]
  );

  const scanMode =
    record.scanMode ??
    analysis.identification.scanMode ??
    'Scan de Normativas Legais';

  const mindMapPreview = useMemo(
    () =>
      deriveMindMapData({
        ...record,
        scanMode,
        analysis,
      }),
    [record, scanMode, analysis]
  );

  const [isExportingSummaryPdf, setIsExportingSummaryPdf] = useState(false);
  const [isExportingMindMapPdf, setIsExportingMindMapPdf] = useState(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);
  const [isEditingWhatsapp, setIsEditingWhatsapp] = useState(false);
  const [whatsappDraft, setWhatsappDraft] = useState(analysis.whatsappMessage);

  useEffect(() => {
    setWhatsappDraft(analysis.whatsappMessage);
    setIsEditingWhatsapp(false);
    setCopiedWhatsapp(false);
  }, [record.id, analysis.whatsappMessage]);

  const sanitizedWhatsappDraft = useMemo(
    () => sanitizeWhatsAppText(whatsappDraft),
    [whatsappDraft]
  );
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(sanitizedWhatsappDraft)}`;

  const handleExportSummaryPdf = async () => {
    if (isExportingSummaryPdf) return;
    setIsExportingSummaryPdf(true);
    try {
      await exportAnalysisToPdf({
        ...record,
        scanMode,
        analysis,
      });
    } finally {
      setIsExportingSummaryPdf(false);
    }
  };

  const handleExportMindMapPdf = async () => {
    if (isExportingMindMapPdf) return;
    setIsExportingMindMapPdf(true);
    try {
      await exportMindMapToPdf({
        ...record,
        scanMode,
        analysis,
      });
    } finally {
      setIsExportingMindMapPdf(false);
    }
  };

  const handleCopyWhatsapp = async () => {
    try {
      await navigator.clipboard.writeText(sanitizedWhatsappDraft);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = sanitizedWhatsappDraft;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedWhatsapp(true);
    setTimeout(() => setCopiedWhatsapp(false), 2400);
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 lg:py-10 space-y-6">
      {/* Compact FeJEx Identity & Analyzed Document Header */}
      <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120]">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-black px-6 py-4 text-white border-b border-sky-500/40">
          <div className="flex items-center gap-3.5 min-w-0">
            <FejexLogo className="h-8 w-12" />
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold tracking-tight text-white">
                {APP_PRODUCT_NAME}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {FEJEX_BRAND_NAME}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline font-mono text-xs tabular-nums text-slate-400">
              {formatDateTimeBr(record.analyzedAt)}
            </span>
            <button
              type="button"
              onClick={onNewAnalysis}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-white transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Nova análise</span>
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span className="font-semibold text-sky-300">{scanMode}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-xs sm:max-w-md">{record.fileName}</span>
            <span aria-hidden="true">·</span>
            <span>{formatFileSize(record.fileSize)}</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
            {analysis.identification.documentAnalyzed}
          </h1>
        </div>
      </section>

      {/* Primary Delivery Actions: 1) Resumo em PDF  &  2) Mapa Mental em PDF */}
      <section
        aria-label="Downloads da análise em PDF"
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {/* Deliverable 1: Baixar Resumo em PDF */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B101C] p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
                <FileDown className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Resumo Qualificado em PDF
                </h2>
                <p className="text-[11px] text-slate-400">
                  Relatório completo, estruturado e alinhado
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Documento editorial pronto para consulta e arquivamento, com identidade {APP_PRODUCT_NAME} / FeJEx, seções organizadas, citações limpas sem LaTeX e sem a mensagem de WhatsApp.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleExportSummaryPdf()}
            disabled={isExportingSummaryPdf}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isExportingSummaryPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>Gerando Resumo em PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4 shrink-0" />
                <span>Baixar Resumo em PDF</span>
              </>
            )}
          </button>
        </div>

        {/* Deliverable 2: Baixar Mapa Mental em PDF */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B101C] p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Network className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Mapa Mental em PDF
                </h2>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {mindMapPreview.branches.length} ramos temáticos · Paisagem A4
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Visualização hierárquica com tema central, ramos coloridos e subtópicos concisos — gerado diretamente da análise atual, sem consumo extra de cota e sem texto de WhatsApp.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {mindMapPreview.branches.map((branch, idx) => (
                <span
                  key={idx}
                  className="rounded border border-slate-800 bg-[#070B14] px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {branch.title}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleExportMindMapPdf()}
            disabled={isExportingMindMapPdf}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isExportingMindMapPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>Gerando Mapa Mental em PDF...</span>
              </>
            ) : (
              <>
                <Network className="h-4 w-4 shrink-0" />
                <span>Baixar Mapa Mental em PDF</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Deliverable 3: Mensagem para WhatsApp (Ready to Copy & Paste) */}
      <section
        aria-label="Mensagem pronta para WhatsApp"
        className="rounded-xl border border-slate-800 bg-[#0B101C] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Mensagem para WhatsApp
              </h2>
              <p className="text-[11px] text-slate-400">
                Pronta para copiar e colar · Não incluída nos PDFs baixados
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditingWhatsapp((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5 shrink-0" />
              <span>{isEditingWhatsapp ? 'Concluir edição' : 'Ajustar texto'}</span>
            </button>

            {whatsappDraft !== analysis.whatsappMessage && (
              <button
                type="button"
                onClick={() => setWhatsappDraft(analysis.whatsappMessage)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Restaurar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopyWhatsapp()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
            >
              {copiedWhatsapp ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>Copiada</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                  <span>Copiar mensagem</span>
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="p-6">
          {isEditingWhatsapp ? (
            <textarea
              rows={11}
              value={whatsappDraft}
              onChange={(e) => setWhatsappDraft(e.target.value)}
              aria-label="Editar mensagem para WhatsApp"
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] p-4 font-sans text-sm leading-relaxed text-slate-100 focus:border-sky-400 resize-y"
            />
          ) : (
            <div className="rounded-lg border border-slate-800/90 bg-[#070B14] p-5 text-sm leading-relaxed text-slate-100 whitespace-pre-line">
              {sanitizedWhatsappDraft}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
