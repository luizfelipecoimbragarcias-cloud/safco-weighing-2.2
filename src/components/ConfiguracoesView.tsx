import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Globe,
  HardDrive,
  QrCode,
  RotateCcw,
  Save,
  Settings,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  getSavedQrBaseUrl,
  isLocalEnvironment,
  QrMode,
  resolveEffectiveQrMode,
  saveQrBaseUrl,
  saveQrMode,
} from '../utils/romaneioQr';
import {
  applyPcBackupToStorage,
  buildPcBackupPayload,
  downloadPcBackupFile,
  parseAndValidateBackupPayload,
  syncAllStorageKeysToMirror,
} from '../utils/storageVault';

interface ConfiguracoesViewProps {
  onBackupRestored?: () => void;
  onBack: () => void;
}

export function ConfiguracoesView({
  onBackupRestored,
  onBack,
}: ConfiguracoesViewProps) {
  const [qrMode, setQrMode] = useState<QrMode>(() => resolveEffectiveQrMode());
  const [customBaseUrl, setCustomBaseUrl] = useState<string>(() =>
    getSavedQrBaseUrl(),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLocalHost = isLocalEnvironment();

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveQrMode(qrMode);
    saveQrBaseUrl(customBaseUrl);
    setStatusMessage(
      'Configurações do QR Code e etiqueta salvas com sucesso.',
    );
  };

  const handleReset = () => {
    saveQrMode(null);
    saveQrBaseUrl('');
    setCustomBaseUrl('');
    setQrMode(resolveEffectiveQrMode());
    setStatusMessage('Configurações restauradas para o padrão do ambiente.');
  };

  const handleExportPcBackup = () => {
    setBackupError(null);
    syncAllStorageKeysToMirror();
    const payload = buildPcBackupPayload();
    downloadPcBackupFile(payload);
    setStatusMessage(
      `Backup salvo no computador (${Object.keys(payload.data).length} conjuntos de dados exportados).`,
    );
  };

  const handleRestoreFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupPayload(text);
      if (!parsed.ok) {
        setBackupError(parsed.error);
        return;
      }
      applyPcBackupToStorage(parsed.payload);
      setBackupError(null);
      setStatusMessage(
        `Backup restaurado no navegador (${parsed.restoredKeysCount} conjuntos de dados carregados).`,
      );
      onBackupRestored?.();
    } catch {
      setBackupError('Falha ao ler o arquivo de backup selecionado.');
    }
  };

  const normalizedPreviewBase = customBaseUrl.trim()
    ? (/^https?:\/\//i.test(customBaseUrl.trim())
        ? customBaseUrl.trim()
        : `http://${customBaseUrl.trim()}`
      )
        .split('?')[0]
        .split('#')[0]
        .replace(/\/+$/, '')
    : `${window.location.origin}${window.location.pathname}`.replace(/\/+$/, '');

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
            <Settings className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Sistema · Preferências operacionais
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Configurações
            </h1>
            <p className="text-sm text-[#4A6154]">
              Configure o formato do QR Code impresso nas etiquetas 10×15 cm e o
              endereço de rede para leitura em celulares.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar à Tela Inicial</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#005221]/25 bg-[#005221]/5 px-4 py-3 text-sm text-[#00421C]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#005221] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Formulário de Configuração do QR Code */}
      <form
        onSubmit={handleSave}
        className="max-w-3xl bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-start gap-3 pb-4 border-b border-[#EEF2EF]">
          <QrCode className="h-5 w-5 text-[#005221] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#00421C]">
              QR Code da Etiqueta (10×15 cm)
            </h2>
            <p className="text-xs text-[#5C7366]">
              Escolha como os dados do romaneio (pesos de cada palete,
              descontos, bruto e líquido) serão lidos ao escanear a etiqueta.
            </p>
          </div>
        </div>

        {/* Opções de Formato */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => {
              setQrMode('text');
              if (statusMessage) setStatusMessage(null);
            }}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer space-y-2 ${
              qrMode === 'text'
                ? 'border-[#005221] bg-[#005221]/5 ring-2 ring-[#005221]/15'
                : 'border-[#DCE5DF] bg-white hover:bg-[#F6F8F7]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#00421C]">
                Texto direto (PC local / Offline)
              </span>
              <WifiOff
                className={`h-4 w-4 shrink-0 ${
                  qrMode === 'text' ? 'text-[#005221]' : 'text-[#86998E]'
                }`}
              />
            </div>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Grava todos os pesos e descontos diretamente dentro do QR Code.
              Qualquer pessoa lê sem depender de internet ou rede.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setQrMode('url');
              if (statusMessage) setStatusMessage(null);
            }}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer space-y-2 ${
              qrMode === 'url'
                ? 'border-[#005221] bg-[#005221]/5 ring-2 ring-[#005221]/15'
                : 'border-[#DCE5DF] bg-white hover:bg-[#F6F8F7]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#00421C]">
                Link web (Tela visual completa)
              </span>
              <Globe
                className={`h-4 w-4 shrink-0 ${
                  qrMode === 'url' ? 'text-[#0090DA]' : 'text-[#86998E]'
                }`}
              />
            </div>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Ao escanear com a câmera do celular, abre a página visual completa
              com tabela de paletes, taras e botão de PDF.
            </p>
          </button>
        </div>

        {/* Endereço base para modo Link */}
        {qrMode === 'url' && (
          <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-5 space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="config-qr-base-url"
                className="block text-xs font-semibold text-[#00421C]"
              >
                Endereço do link (IP do PC na rede Wi-Fi ou URL publicada)
              </label>
              <p className="text-xs text-[#5C7366] leading-relaxed">
                Para ler em celulares na mesma rede Wi-Fi do PC local, informe o
                IP do PC (ex.:{' '}
                <code className="font-mono text-[#112218]">
                  http://192.168.1.50:3000
                </code>
                ). Para ler de qualquer lugar pela internet, informe a URL
                publicada do sistema. Se deixar em branco, usa o endereço atual
                do navegador.
              </p>
            </div>

            <input
              id="config-qr-base-url"
              type="text"
              value={customBaseUrl}
              onChange={(e) => {
                setCustomBaseUrl(e.target.value);
                if (statusMessage) setStatusMessage(null);
              }}
              placeholder="Ex.: http://192.168.1.50:3000 ou https://..."
              className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
            />

            {isLocalHost && !customBaseUrl.trim() && (
              <p className="text-xs text-[#B8140C]">
                Atenção: o navegador está aberto em localhost. Preencha o IP do
                PC na rede local ou a URL pública para que outros celulares
                consigam abrir o link.
              </p>
            )}

            <div className="pt-1 text-[11px] text-[#5C7366] font-mono break-all">
              Exemplo de link gerado: {normalizedPreviewBase}/?r=...
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2EF]">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar padrão</span>
          </button>

          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00421C] px-6 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Save className="h-4 w-4 text-[#F47900]" />
            <span>Salvar configurações</span>
          </button>
        </div>
      </form>

      {/* Cópia de Segurança no PC e Proteção Contra Perda de Dados */}
      <div className="max-w-3xl bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3 pb-4 border-b border-[#EEF2EF]">
          <HardDrive className="h-5 w-5 text-[#005221] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#00421C]">
              Cópia de segurança (PC e Navegador)
            </h2>
            <p className="text-xs text-[#5C7366] leading-relaxed">
              Todos os romaneios, descartes, taras, cadastros, contas e
              rascunhos em digitação são gravados automaticamente no navegador
              (localStorage + cópia espelho em IndexedDB) mesmo ao atualizar ou
              fechar a página. Use os botões abaixo para salvar ou restaurar um
              arquivo no computador.
            </p>
          </div>
        </div>

        {backupError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#E61910]/30 bg-[#E61910]/6 px-4 py-3 text-xs text-[#B8140C]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
            <span>{backupError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportPcBackup}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#005221] hover:bg-[#00421C] px-5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#F47900]" />
            <span>Salvar backup no PC (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white hover:bg-[#F6F8F7] px-5 py-2 text-xs sm:text-sm font-semibold text-[#112218] cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#0090DA]" />
            <span>Restaurar backup do PC (.json)</span>
          </button>
        </div>
      </div>
    </section>
  );
}
