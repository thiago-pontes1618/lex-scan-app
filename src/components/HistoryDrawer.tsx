import { useState } from 'react';
import { FileText, Search, Trash2, X } from 'lucide-react';
import type { SavedAnalysisRecord } from '../types/normative';
import { formatDateTimeBr } from '../utils/formatters';
import { sanitizeNormativeText } from '../utils/textSanitizer';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  history: SavedAnalysisRecord[];
  activeRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onDeleteRecord: (id: string) => void;
}

export function HistoryDrawer({
  open,
  onClose,
  history,
  activeRecordId,
  onSelectRecord,
  onDeleteRecord,
}: HistoryDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');

  if (!open) return null;

  const filtered = history.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const modeLabel =
      item.scanMode ??
      item.analysis.identification.scanMode ??
      'Scan de Normativas Legais';
    return (
      item.fileName.toLowerCase().includes(q) ||
      modeLabel.toLowerCase().includes(q) ||
      item.analysis.identification.documentAnalyzed.toLowerCase().includes(q)
    );
  });

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Histórico local de análises"
        className="relative z-10 flex h-full w-80 max-w-[90vw] flex-col border-l border-slate-800 bg-[#070D1A] text-slate-100 shadow-2xl"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5 shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-white">
              Análises Recentes
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              ({history.length})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {history.length > 0 && (
          <div className="border-b border-slate-800 p-4 shrink-0">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar por documento ou modo"
                aria-label="Filtrar análises recentes"
                className="w-full rounded-lg border border-slate-800 bg-[#0B1120] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 transition-colors"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3">
          {history.length === 0 ? (
            <p className="px-3 py-6 text-xs leading-relaxed text-slate-400">
              Os documentos analisados neste navegador aparecerão aqui para baixar novamente o Resumo em PDF, o Mapa Mental em PDF ou copiar a mensagem para WhatsApp.
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-3 py-6 text-xs text-slate-400">
              Nenhum documento encontrado para "{searchQuery}".
            </p>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map((item) => {
                const isActive = item.id === activeRecordId;
                const modeLabel =
                  item.scanMode ??
                  item.analysis.identification.scanMode ??
                  'Scan de Normativas Legais';
                return (
                  <li key={item.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRecord(item.id);
                        onClose();
                      }}
                      className={`w-full rounded-lg border px-3 py-2.5 pr-9 text-left transition-colors ${
                        isActive
                          ? 'border-sky-500/50 bg-sky-500/10 text-white'
                          : 'border-transparent hover:border-slate-800 hover:bg-[#0B1120] text-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <FileText
                          aria-hidden="true"
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-sky-400' : 'text-slate-500'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-slate-100">
                            {sanitizeNormativeText(
                              item.analysis.identification.documentAnalyzed,
                              { stripMarkdown: true }
                            ) || item.fileName}
                          </p>
                          <p className="mt-1 truncate text-[11px] text-slate-400 tabular-nums">
                            {modeLabel} · {formatDateTimeBr(item.analyzedAt).split(',')[0]}
                          </p>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRecord(item.id);
                      }}
                      aria-label={`Remover análise ${item.fileName}`}
                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-slate-800 hover:text-rose-400 transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
