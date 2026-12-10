import { useCallback, useEffect, useRef, useState } from 'react';
import { History, LogOut, Plus } from 'lucide-react';
import { LoginScreen } from './components/LoginScreen';
import { UploadWorkspace } from './components/UploadWorkspace';
import { AnalysisSkeleton } from './components/AnalysisSkeleton';
import { ReportView } from './components/ReportView';
import { HistoryDrawer } from './components/HistoryDrawer';
import { FejexLogo } from './components/FejexLogo';
import {
  APP_PRODUCT_NAME,
  FEJEX_BRAND_NAME,
  MAX_PDF_SIZE_LABEL,
  type AnalysisErrorInfo,
  type AnalysisOutcome,
  type SavedAnalysisRecord,
  type ScanMode,
} from './types/normative';

const STORAGE_KEY = 'fejex_lex_scan_history_v1';
const LEGACY_STORAGE_KEY = 'fejex_decodificador_normativo_v1';
const MAX_SAVED_RECORDS = 20;

interface AuthSession {
  token: string;
  identifier: string;
}

function normalizeStoredRecords(parsed: unknown): SavedAnalysisRecord[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item) => item && item.analysis && item.analysis.identification)
    .map((item) => {
      const resolvedMode: ScanMode =
        item.scanMode ??
        item.analysis?.identification?.scanMode ??
        'Scan de Normativas Legais';
      return {
        ...item,
        scanMode: resolvedMode,
        analysis: {
          ...item.analysis,
          isNormative: true as const,
          identification: {
            ...item.analysis.identification,
            scanMode: resolvedMode,
          },
        },
      };
    });
}

function loadSavedHistory(): SavedAnalysisRecord[] {
  try {
    const currentRaw = window.localStorage.getItem(STORAGE_KEY);
    if (currentRaw) {
      return normalizeStoredRecords(JSON.parse(currentRaw));
    }

    // Seamless one-time migration from legacy storage key if present
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacyRaw) return [];
    const migrated = normalizeStoredRecords(JSON.parse(legacyRaw));
    if (migrated.length > 0) {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(migrated.slice(0, MAX_SAVED_RECORDS))
      );
    }
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    return migrated;
  } catch {
    return [];
  }
}

function saveHistory(records: SavedAnalysisRecord[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_SAVED_RECORDS))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export default function App() {
  // Auth session token stays strictly in React memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSession | null>(null);

  const [history, setHistory] = useState<SavedAnalysisRecord[]>(() =>
    loadSavedHistory()
  );
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>(
    'Scan de Normativas Legais'
  );
  const [additionalContext, setAdditionalContext] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingMeta, setAnalyzingMeta] = useState<{
    fileName: string;
    scanMode: ScanMode;
    statusMessage?: string | null;
  } | null>(null);
  const [errorInfo, setErrorInfo] = useState<AnalysisErrorInfo | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [workspaceResetKey, setWorkspaceResetKey] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const analysisRequestIdRef = useRef(0);

  const cancelInFlightAnalysis = useCallback(() => {
    analysisRequestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsAnalyzing(false);
    setAnalyzingMeta(null);
  }, []);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const activeRecord =
    history.find((item) => item.id === activeRecordId) ?? null;

  const handleAuthenticated = useCallback(
    (token: string, identifier: string) => {
      setSession({ token, identifier });
      setErrorInfo(null);
    },
    []
  );

  const handleLogout = useCallback(async () => {
    const token = session?.token;
    cancelInFlightAnalysis();
    setSession(null);
    setSelectedFile(null);
    setActiveRecordId(null);
    setErrorInfo(null);
    setHistoryOpen(false);
    setWorkspaceResetKey((prev) => prev + 1);
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  }, [cancelInFlightAnalysis, session?.token]);

  const handleClearErrors = useCallback(() => {
    setErrorInfo(null);
  }, []);

  const handleSelectFile = useCallback(
    (file: File | null) => {
      cancelInFlightAnalysis();
      setSelectedFile(file);
      setErrorInfo(null);
    },
    [cancelInFlightAnalysis]
  );

  const runAnalysis = useCallback(
    async (file: File, mode: ScanMode, context: string) => {
      if (!session?.token) return;

      cancelInFlightAnalysis();
      const requestId = ++analysisRequestIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setSelectedFile(file);
      setScanMode(mode);
      setAdditionalContext(context);
      setErrorInfo(null);
      setIsAnalyzing(true);
      setAnalyzingMeta({
        fileName: file.name,
        scanMode: mode,
        statusMessage: null,
      });

      try {
        // Stage 1 (Client): Read PDF bytes reliably via arrayBuffer and validate PDF signature
        let pdfBuffer: ArrayBuffer;
        try {
          pdfBuffer = await file.arrayBuffer();
        } catch (readErr: unknown) {
          if (requestId !== analysisRequestIdRef.current) return;
          console.error(
            '[Lex Scan][leitura_pdf] Falha ao ler bytes do arquivo PDF:',
            readErr
          );
          setErrorInfo({
            stage: 'leitura_pdf',
            stageLabel: 'Leitura do arquivo PDF',
            message:
              'Não foi possível ler o arquivo PDF selecionado no dispositivo. Verifique se o arquivo não foi movido ou bloqueado pelo sistema.',
            technicalDetail:
              readErr instanceof Error
                ? readErr.message
                : 'Erro ao executar file.arrayBuffer().',
          });
          setActiveRecordId(null);
          return;
        }

        if (requestId !== analysisRequestIdRef.current) return;

        if (pdfBuffer.byteLength === 0) {
          console.error(
            '[Lex Scan][leitura_pdf] Arquivo PDF vazio (0 bytes):',
            file.name
          );
          setErrorInfo({
            stage: 'leitura_pdf',
            stageLabel: 'Leitura do arquivo PDF',
            message:
              'O arquivo PDF anexado está vazio (0 bytes). Selecione um documento válido.',
            technicalDetail: `Arquivo "${file.name}" possui 0 bytes.`,
          });
          setActiveRecordId(null);
          return;
        }

        const headerBytes = new Uint8Array(
          pdfBuffer,
          0,
          Math.min(pdfBuffer.byteLength, 1024)
        );
        const headerText = new TextDecoder('latin1').decode(headerBytes);
        if (!headerText.includes('%PDF-')) {
          console.error(
            '[Lex Scan][leitura_pdf] Cabeçalho %PDF- não encontrado:',
            {
              fileName: file.name,
              size: pdfBuffer.byteLength,
            }
          );
          setErrorInfo({
            stage: 'leitura_pdf',
            stageLabel: 'Leitura do arquivo PDF',
            message:
              'O arquivo selecionado não possui assinatura interna de PDF (%PDF-). Confirme se é um documento PDF válido e não outro formato renomeado.',
            technicalDetail:
              'Assinatura %PDF- ausente nos primeiros 1024 bytes.',
          });
          setActiveRecordId(null);
          return;
        }

        // Stage 2 (Network/API): Send intact PDF blob to server-side Gemini endpoint
        const verifiedBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
        const buildAnalyzeFormData = () => {
          const fd = new FormData();
          fd.append('pdf', verifiedBlob, file.name);
          fd.append('scanMode', mode);
          if (context.trim()) {
            fd.append('additionalContext', context.trim());
          }
          return fd;
        };

        const isHtmlLikeResponse = (
          ct: string,
          text: string,
          cacheControlHeader: string
        ): boolean => {
          const normalizedCt = ct.toLowerCase();
          const trimmed = text.trim();
          const hasHtmlMarkup =
            /^(?:<!doctype\s+html|<html\b|<head\b|<title\b|<body\b|<meta\b)/i.test(
              trimmed
            ) ||
            /<html\b|<\/html>|<!doctype\s+html/i.test(trimmed.slice(0, 600));
          const hasNoStoreInterstitial =
            /no-cache/i.test(cacheControlHeader) &&
            /no-store/i.test(cacheControlHeader) &&
            trimmed.startsWith('<');
          return (
            normalizedCt.includes('text/html') ||
            hasHtmlMarkup ||
            hasNoStoreInterstitial ||
            /Starting\s+Server/i.test(text)
          );
        };

        const isStartingServerHtml = (text: string): boolean =>
          /Starting\s+Server/i.test(text);

        const formatDelayLabel = (ms: number): string => {
          const seconds = ms / 1000;
          return Number.isInteger(seconds)
            ? `${seconds}s`
            : `${seconds.toFixed(1).replace('.', ',')}s`;
        };

        const sleepWithAbort = (ms: number, signal: AbortSignal) =>
          new Promise<void>((resolve, reject) => {
            if (signal.aborted) {
              reject(new DOMException('Aborted', 'AbortError'));
              return;
            }
            const timer = window.setTimeout(() => {
              signal.removeEventListener('abort', onAbort);
              resolve();
            }, ms);
            const onAbort = () => {
              window.clearTimeout(timer);
              reject(new DOMException('Aborted', 'AbortError'));
            };
            signal.addEventListener('abort', onAbort, { once: true });
          });

        const fetchWithTimeout = async (
          url: string,
          init: RequestInit,
          timeoutMs: number,
          parentSignal: AbortSignal
        ): Promise<Response> => {
          const timeoutController = new AbortController();
          let timedOut = false;

          const onParentAbort = () => timeoutController.abort();
          if (parentSignal.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          parentSignal.addEventListener('abort', onParentAbort, { once: true });

          const timer = window.setTimeout(() => {
            timedOut = true;
            timeoutController.abort();
          }, timeoutMs);

          try {
            return await fetch(url, {
              ...init,
              signal: timeoutController.signal,
            });
          } catch (err: unknown) {
            if (timedOut && !parentSignal.aborted) {
              throw new Error(
                `Tempo limite (${formatDelayLabel(timeoutMs)}) excedido na verificação de prontidão do servidor.`
              );
            }
            throw err;
          } finally {
            window.clearTimeout(timer);
            parentSignal.removeEventListener('abort', onParentAbort);
          }
        };

        // Pre-flight readiness check on /api/health (short timeout) before uploading full PDF
        const HEALTH_TIMEOUT_MS = 4500;
        const HEALTH_RETRY_DELAYS_MS = [1500, 3000, 4500];
        let serverReady = false;
        let lastHealthFailureDetail = '';

        for (
          let healthAttempt = 0;
          healthAttempt <= HEALTH_RETRY_DELAYS_MS.length;
          healthAttempt++
        ) {
          if (requestId !== analysisRequestIdRef.current) return;

          if (healthAttempt > 0) {
            setAnalyzingMeta((prev) =>
              prev
                ? {
                    ...prev,
                    statusMessage: `Verificando prontidão do servidor antes de enviar o PDF — tentativa ${healthAttempt} de ${HEALTH_RETRY_DELAYS_MS.length}...`,
                  }
                : prev
            );
          }

          try {
            const healthRes = await fetchWithTimeout(
              '/api/health',
              { method: 'GET', cache: 'no-store' },
              HEALTH_TIMEOUT_MS,
              controller.signal
            );

            if (requestId !== analysisRequestIdRef.current) return;

            const healthCt = healthRes.headers.get('content-type') || '';
            const healthCache = healthRes.headers.get('cache-control') || '';
            const healthText = await healthRes.text().catch(() => '');

            if (
              healthRes.ok &&
              !isHtmlLikeResponse(healthCt, healthText, healthCache)
            ) {
              try {
                const parsedHealth = JSON.parse(healthText) as {
                  ok?: boolean;
                };
                if (parsedHealth?.ok === true) {
                  serverReady = true;
                  break;
                }
              } catch {
                // Non-JSON response — treat as not ready yet
              }
            }

            const snippet = healthText.replace(/\s+/g, ' ').trim().slice(0, 140);
            lastHealthFailureDetail = `GET /api/health -> HTTP ${healthRes.status} (${healthCt || 'sem content-type'})${snippet ? ` · ${snippet}` : ''}`;
          } catch (healthErr: unknown) {
            if (
              requestId !== analysisRequestIdRef.current ||
              (healthErr instanceof DOMException &&
                healthErr.name === 'AbortError')
            ) {
              return;
            }
            lastHealthFailureDetail =
              healthErr instanceof Error
                ? `GET /api/health -> ${healthErr.name}: ${healthErr.message}`
                : 'GET /api/health -> falha de conexão';
          }

          if (healthAttempt < HEALTH_RETRY_DELAYS_MS.length) {
            const delayMs = HEALTH_RETRY_DELAYS_MS[healthAttempt] ?? 3000;
            const nextProbe = healthAttempt + 1;
            console.warn(
              `[Lex Scan][rede] Servidor ainda não respondeu em /api/health (${lastHealthFailureDetail}). Nova verificação ${nextProbe}/${HEALTH_RETRY_DELAYS_MS.length} em ${delayMs}ms...`
            );
            setAnalyzingMeta((prev) =>
              prev
                ? {
                    ...prev,
                    statusMessage: `Aguardando prontidão do servidor antes de enviar o PDF — nova verificação (${nextProbe}/${HEALTH_RETRY_DELAYS_MS.length}) em ${formatDelayLabel(delayMs)}...`,
                  }
                : prev
            );
            try {
              await sleepWithAbort(delayMs, controller.signal);
            } catch (abortErr: unknown) {
              if (
                requestId !== analysisRequestIdRef.current ||
                (abortErr instanceof DOMException &&
                  abortErr.name === 'AbortError')
              ) {
                return;
              }
            }
            if (requestId !== analysisRequestIdRef.current) return;
          }
        }

        if (requestId !== analysisRequestIdRef.current) return;

        if (!serverReady) {
          console.error(
            '[Lex Scan][rede] Verificação de prontidão /api/health falhou após retentativas:',
            lastHealthFailureDetail
          );
          setErrorInfo({
            stage: 'rede',
            stageLabel: 'Verificação de prontidão e conexão com o servidor',
            message:
              'Não foi possível confirmar a disponibilidade do servidor antes do envio do PDF. Pode haver indisponibilidade temporária do servidor no ambiente de pré-visualização ou falha na conexão com a internet. Seu arquivo PDF, modo selecionado e foco opcional foram mantidos — aguarde alguns instantes e tente novamente.',
            technicalDetail: `${lastHealthFailureDetail || 'Falha ao consultar /api/health'} · Verificações realizadas: ${HEALTH_RETRY_DELAYS_MS.length + 1}`,
          });
          setActiveRecordId(null);
          return;
        }

        setAnalyzingMeta((prev) =>
          prev ? { ...prev, statusMessage: null } : prev
        );

        const MAX_TRANSIENT_RETRIES = 3;
        const TRANSIENT_RETRY_DELAYS_MS = [2000, 4000, 6000];

        let response: Response | null = null;
        let rawResponseText = '';
        let contentType = 'desconhecido';
        let cacheControl = '';
        let bodySnippet = '';
        let totalAttempts = 0;

        for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
          totalAttempts = attempt + 1;
          if (attempt > 0) {
            setAnalyzingMeta((prev) =>
              prev
                ? {
                    ...prev,
                    statusMessage: `Reenviando o PDF após oscilação de conexão — tentativa automática ${attempt} de ${MAX_TRANSIENT_RETRIES}...`,
                  }
                : prev
            );
          }

          try {
            response = await fetch('/api/analyze', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${session.token}`,
              },
              body: buildAnalyzeFormData(),
              signal: controller.signal,
            });
          } catch (networkErr: unknown) {
            if (
              requestId !== analysisRequestIdRef.current ||
              (networkErr instanceof DOMException &&
                networkErr.name === 'AbortError')
            ) {
              return;
            }

            if (attempt < MAX_TRANSIENT_RETRIES) {
              const delayMs = TRANSIENT_RETRY_DELAYS_MS[attempt] ?? 6000;
              const nextRetryNumber = attempt + 1;
              console.warn(
                `[Lex Scan][rede] Falha temporária de conexão na tentativa ${totalAttempts} (${networkErr instanceof Error ? networkErr.message : 'network error'}). Nova tentativa ${nextRetryNumber}/${MAX_TRANSIENT_RETRIES} em ${delayMs}ms...`
              );
              setAnalyzingMeta((prev) =>
                prev
                  ? {
                      ...prev,
                      statusMessage: `Falha temporária de conexão com o servidor — tentativa automática ${nextRetryNumber} de ${MAX_TRANSIENT_RETRIES} em ${formatDelayLabel(delayMs)}...`,
                    }
                  : prev
              );
              try {
                await sleepWithAbort(delayMs, controller.signal);
              } catch (abortErr: unknown) {
                if (
                  requestId !== analysisRequestIdRef.current ||
                  (abortErr instanceof DOMException &&
                    abortErr.name === 'AbortError')
                ) {
                  return;
                }
              }
              if (requestId !== analysisRequestIdRef.current) return;
              continue;
            }

            console.error(
              '[Lex Scan][rede] Falha de rede persistiu após retentativas automáticas:',
              networkErr
            );
            setErrorInfo({
              stage: 'rede',
              stageLabel: 'Envio do PDF e conexão com o servidor',
              message: `Não foi possível concluir a conexão com o servidor para enviar o PDF após ${MAX_TRANSIENT_RETRIES} novas tentativas automáticas. Pode haver indisponibilidade temporária do servidor do ambiente de pré-visualização ou falha na conexão com a internet. Seu arquivo PDF, modo selecionado e foco opcional foram mantidos — tente novamente em instantes.`,
              technicalDetail: [
                networkErr instanceof Error
                  ? `${networkErr.name}: ${networkErr.message}`
                  : 'Falha de rede na requisição fetch.',
                `Tentativas realizadas: ${totalAttempts} (1 inicial + ${MAX_TRANSIENT_RETRIES} automáticas · intervalos 2s, 4s e 6s)`,
              ].join(' · '),
            });
            setActiveRecordId(null);
            return;
          }

          if (requestId !== analysisRequestIdRef.current) return;

          rawResponseText = await response.text().catch(() => '');
          contentType = response.headers.get('content-type') || 'desconhecido';
          cacheControl = response.headers.get('cache-control') || '';
          bodySnippet = rawResponseText.replace(/\s+/g, ' ').trim().slice(0, 220);

          if (
            isHtmlLikeResponse(contentType, rawResponseText, cacheControl) &&
            attempt < MAX_TRANSIENT_RETRIES
          ) {
            const delayMs = TRANSIENT_RETRY_DELAYS_MS[attempt] ?? 6000;
            const nextRetryNumber = attempt + 1;
            console.warn(
              `[Lex Scan][rede] Resposta HTML temporária recebida na tentativa ${totalAttempts} (${contentType}). Nova tentativa ${nextRetryNumber}/${MAX_TRANSIENT_RETRIES} em ${delayMs}ms...`
            );
            setAnalyzingMeta((prev) =>
              prev
                ? {
                    ...prev,
                    statusMessage: `O servidor está finalizando a inicialização/conexão — tentativa automática ${nextRetryNumber} de ${MAX_TRANSIENT_RETRIES} em ${formatDelayLabel(delayMs)}...`,
                  }
                : prev
            );
            try {
              await sleepWithAbort(delayMs, controller.signal);
            } catch (abortErr: unknown) {
              if (
                requestId !== analysisRequestIdRef.current ||
                (abortErr instanceof DOMException &&
                  abortErr.name === 'AbortError')
              ) {
                return;
              }
            }
            if (requestId !== analysisRequestIdRef.current) return;
            continue;
          }

          if (attempt > 0) {
            setAnalyzingMeta((prev) =>
              prev ? { ...prev, statusMessage: null } : prev
            );
          }

          break;
        }

        if (!response || requestId !== analysisRequestIdRef.current) return;

        // Handle persistent HTML responses only after all automatic retries have been exhausted
        if (isHtmlLikeResponse(contentType, rawResponseText, cacheControl)) {
          const startingServer = isStartingServerHtml(rawResponseText);
          console.error(
            '[Lex Scan][rede] Resposta HTML persistiu após retentativas automáticas em /api/analyze:',
            {
              status: response.status,
              contentType,
              cacheControl,
              startingServer,
              totalAttempts,
              bodySnippet,
            }
          );
          setErrorInfo({
            stage: startingServer ? 'rede' : 'processamento_resposta',
            stageLabel: startingServer
              ? 'Inicialização do servidor do ambiente'
              : 'Resposta HTML temporária do servidor',
            message: startingServer
              ? `O servidor do ambiente continuou iniciando/reiniciando mesmo após ${MAX_TRANSIENT_RETRIES} novas tentativas automáticas. Aguarde alguns instantes e clique novamente em iniciar scan.`
              : `O servidor retornou uma página HTML temporária em vez da análise em JSON mesmo após ${MAX_TRANSIENT_RETRIES} novas tentativas automáticas. Aguarde alguns instantes e tente novamente.`,
            technicalDetail: [
              `HTTP ${response.status} (${contentType})`,
              cacheControl ? `Cache-Control: ${cacheControl}` : '',
              `Tentativas realizadas: ${totalAttempts} (1 inicial + ${MAX_TRANSIENT_RETRIES} automáticas)`,
              `Trecho: ${bodySnippet || '(resposta HTML)'}`,
            ]
              .filter(Boolean)
              .join(' · '),
          });
          setActiveRecordId(null);
          return;
        }

        type AnalyzeApiResponse = {
          outcome?: AnalysisOutcome;
          error?: string;
          stage?: AnalysisErrorInfo['stage'];
          stageLabel?: string;
          technicalDetail?: string;
        };
        let payload: AnalyzeApiResponse | null = null;
        let jsonParseErrorDetail: string | null = null;

        if (rawResponseText) {
          try {
            const decoded: unknown = JSON.parse(rawResponseText);
            if (
              decoded &&
              typeof decoded === 'object' &&
              !Array.isArray(decoded)
            ) {
              payload = decoded as AnalyzeApiResponse;
            } else {
              jsonParseErrorDetail = `JSON retornado não é um objeto (tipo: ${Array.isArray(decoded) ? 'array' : typeof decoded}).`;
            }
          } catch (parseErr: unknown) {
            jsonParseErrorDetail =
              parseErr instanceof Error
                ? parseErr.message
                : 'Falha ao interpretar JSON.';
            console.error(
              '[Lex Scan][processamento_resposta] Resposta não-JSON do servidor:',
              {
                status: response.status,
                statusText: response.statusText,
                contentType,
                bodySnippet,
                parseErr,
              }
            );
          }
        }

        if (response.status === 401) {
          setSession(null);
          return;
        }

        const hasValidOutcome =
          Boolean(payload?.outcome) &&
          typeof payload?.outcome === 'object' &&
          payload?.outcome?.isNormative === true;

        if (!response.ok || !hasValidOutcome) {
          if (response.ok && !hasValidOutcome) {
            const receivedKeys =
              payload && typeof payload === 'object'
                ? Object.keys(payload)
                : [];
            const detailParts = [
              `Status: HTTP ${response.status} (${contentType})`,
              jsonParseErrorDetail
                ? `Erro de JSON: ${jsonParseErrorDetail}`
                : `Chaves recebidas: [${receivedKeys.join(', ') || 'nenhuma'}]`,
              `Trecho da resposta: ${bodySnippet || '(corpo vazio)'}`,
            ];
            const missingOutcomeMessage = payload?.error
              ? payload.error
              : jsonParseErrorDetail
                ? 'O servidor respondeu com status OK, mas o objeto estruturado da análise não foi retornado em formato JSON válido.'
                : 'O servidor respondeu com status OK, mas o objeto estruturado da análise ("outcome") não foi retornado.';
            const technicalDetail =
              payload?.technicalDetail || detailParts.join(' · ');

            console.error(
              '[Lex Scan][processamento_resposta] Resposta OK sem outcome válido:',
              {
                status: response.status,
                contentType,
                jsonParseErrorDetail,
                receivedKeys,
                bodySnippet,
              }
            );

            setErrorInfo({
              stage: payload?.stage ?? 'processamento_resposta',
              stageLabel:
                payload?.stageLabel ?? 'Processamento da resposta da análise',
              message: missingOutcomeMessage,
              technicalDetail,
            });
            setActiveRecordId(null);
            return;
          }

          const combinedErrorText = `${payload?.error ?? ''} ${payload?.technicalDetail ?? ''} ${bodySnippet}`;
          const isQuotaResponse =
            response.status === 429 ||
            /RESOURCE_EXHAUSTED|quota/i.test(combinedErrorText);
          const isDailyQuotaResponse =
            isQuotaResponse &&
            /per.?day|PerDay|daily|free_tier_requests|limit:\s*0|diári/i.test(
              combinedErrorText
            );

          const fallbackStage: AnalysisErrorInfo['stage'] =
            payload?.stage ??
            (isQuotaResponse || response.status >= 500
              ? 'chamada_gemini'
              : 'rede');
          const fallbackLabel = isDailyQuotaResponse
            ? 'Limite diário de cota da API do Gemini'
            : (payload?.stageLabel ??
              (isQuotaResponse
                ? 'Limite de cota da API do Gemini'
                : response.status === 413
                  ? 'Envio do arquivo PDF'
                  : response.status === 504 || response.status === 502
                    ? 'Tempo de resposta do servidor / Gemini'
                    : response.status === 404
                      ? 'Rota da API no servidor'
                      : 'Processamento da análise'));
          const fallbackMessage = isDailyQuotaResponse
            ? payload?.error && /cota|limite/i.test(payload.error)
              ? payload.error
              : 'A cota diária de requisições da API do Gemini foi atingida no momento. Aguarde a reposição da cota ou reveja o plano e os limites do projeto no Google AI Studio.'
            : (payload?.error ??
              (isQuotaResponse
                ? 'O limite de requisições da API do Gemini foi atingido no momento. Aguarde a reposição da cota ou reveja o plano e os limites do projeto no Google AI Studio.'
                : response.status === 413
                  ? `O arquivo PDF ultrapassou o limite máximo de ${MAX_PDF_SIZE_LABEL} aceito pelo servidor.`
                  : response.status === 504
                    ? 'O tempo limite da requisição foi atingido enquanto o PDF era processado. Tente novamente em instantes.'
                    : `Falha na comunicação com o servidor (HTTP ${response.status}) ao analisar o PDF.`));
          const technicalDetail =
            payload?.technicalDetail ??
            [
              `HTTP ${response.status} ${response.statusText || ''}`.trim(),
              `Content-Type: ${contentType}`,
              bodySnippet ? `Trecho: ${bodySnippet}` : '',
            ]
              .filter(Boolean)
              .join(' · ');

          console.error('[Lex Scan][erro_analise]', {
            stage: fallbackStage,
            stageLabel: fallbackLabel,
            status: response.status,
            contentType,
            message: fallbackMessage,
            technicalDetail,
          });

          setErrorInfo({
            stage: fallbackStage,
            stageLabel: fallbackLabel,
            message: fallbackMessage,
            technicalDetail,
          });
          setActiveRecordId(null);
          return;
        }

        const resolvedOutcome = payload!.outcome!;
        if (
          requestId !== analysisRequestIdRef.current ||
          !resolvedOutcome.isNormative
        ) {
          return;
        }

        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const newRecord: SavedAnalysisRecord = {
          id,
          fileName: file.name,
          fileSize: file.size,
          analyzedAt: new Date().toISOString(),
          scanMode: mode,
          additionalContext: context.trim() || undefined,
          analysis: {
            ...resolvedOutcome,
            identification: {
              ...resolvedOutcome.identification,
              scanMode: mode,
            },
          },
          completedActions: [],
        };

        setHistory((prev) => [newRecord, ...prev].slice(0, MAX_SAVED_RECORDS));
        setActiveRecordId(id);
        setScanMode(mode);
      } catch (err: unknown) {
        if (
          requestId !== analysisRequestIdRef.current ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        console.error(
          '[Lex Scan][processamento_resposta] Erro inesperado:',
          err
        );
        setErrorInfo({
          stage: 'processamento_resposta',
          stageLabel: 'Processamento da análise',
          message:
            err instanceof Error
              ? err.message
              : 'Ocorreu um erro inesperado durante a análise do PDF.',
          technicalDetail: err instanceof Error ? err.name : undefined,
        });
        setActiveRecordId(null);
      } finally {
        if (requestId === analysisRequestIdRef.current) {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          setIsAnalyzing(false);
          setAnalyzingMeta(null);
        }
      }
    },
    [cancelInFlightAnalysis, session?.token]
  );

  const handleSubmit = () => {
    if (!selectedFile) return;
    setErrorInfo(null);
    void runAnalysis(selectedFile, scanMode, additionalContext);
  };

  const handleCancelAnalysis = () => {
    cancelInFlightAnalysis();
    setErrorInfo(null);
  };

  const handleNewAnalysis = () => {
    cancelInFlightAnalysis();
    setSelectedFile(null);
    setActiveRecordId(null);
    setErrorInfo(null);
    setWorkspaceResetKey((prev) => prev + 1);
  };

  const handleSelectRecord = (id: string) => {
    cancelInFlightAnalysis();
    setActiveRecordId(id);
    setErrorInfo(null);
  };

  const handleDeleteRecord = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeRecordId === id) {
      setActiveRecordId(null);
    }
  };

  // Pre-access 50/50 Login & Rotating Silver Ring screen
  if (!session) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060911] text-slate-100">
      {/* Clean 3-Zone Top Header */}
      <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-800/80 bg-[#060911]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          {/* Zone 1: Single-line product wordmark */}
          <button
            type="button"
            onClick={handleNewAnalysis}
            className="font-display text-base font-bold tracking-tight text-white hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            {APP_PRODUCT_NAME}
          </button>

          {/* Zone 2: Clean single-line text navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            <button
              type="button"
              onClick={handleNewAnalysis}
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                !activeRecord ? 'text-white' : 'hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Nova Análise</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>Recentes ({history.length})</span>
            </button>
          </nav>

          {/* Zone 3: Session action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Abrir análises recentes"
              className="sm:hidden inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B1120] px-3 text-xs font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap shrink-0 tabular-nums"
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>{history.length}</span>
            </button>

            <span
              title={session.identifier}
              className="hidden md:inline-block max-w-[180px] truncate text-xs text-slate-400"
            >
              {session.identifier}
            </span>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1">
        {isAnalyzing && analyzingMeta ? (
          <AnalysisSkeleton
            fileName={analyzingMeta.fileName}
            scanMode={analyzingMeta.scanMode}
            statusMessage={analyzingMeta.statusMessage}
            onCancel={handleCancelAnalysis}
          />
        ) : activeRecord ? (
          <ReportView record={activeRecord} onNewAnalysis={handleNewAnalysis} />
        ) : (
          <UploadWorkspace
            selectedFile={selectedFile}
            onSelectFile={handleSelectFile}
            onClearErrors={handleClearErrors}
            scanMode={scanMode}
            onSelectScanMode={setScanMode}
            additionalContext={additionalContext}
            onChangeContext={setAdditionalContext}
            onSubmit={handleSubmit}
            isLoading={isAnalyzing}
            errorInfo={errorInfo}
            resetKey={workspaceResetKey}
          />
        )}
      </main>

      {/* Persistent Reduced Footer with Small FeJEx Logo + Lex Scan + FeJEx Technology, Innovation & Experience */}
      <footer className="no-print border-t border-slate-800/80 bg-[#060911]">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <FejexLogo className="h-6 w-10" />
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs min-w-0">
              <span className="font-display font-semibold text-white whitespace-nowrap">
                {APP_PRODUCT_NAME}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-400 truncate">
                {FEJEX_BRAND_NAME}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Leitura fiel ao documento PDF anexado
          </p>
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        activeRecordId={activeRecordId}
        onSelectRecord={handleSelectRecord}
        onDeleteRecord={handleDeleteRecord}
      />
    </div>
  );
}
