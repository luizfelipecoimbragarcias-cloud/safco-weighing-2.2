import { FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Box,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Power,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { TareItem, TareType } from '../types/romaneio';

interface TaraViewProps {
  tares: TareItem[];
  onSaveTares: (nextTares: TareItem[]) => void;
  onBack: () => void;
}

function formatKg(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 3,
  });
}

export function TaraView({ tares, onSaveTares, onBack }: TaraViewProps) {
  const [name, setName] = useState('');
  const [tareType, setTareType] = useState<TareType>('por_palete');
  const [weightInput, setWeightInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setName('');
    setTareType('por_palete');
    setWeightInput('');
    setEditingId(null);
    setErrorMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Informe o nome ou descrição da tara.');
      nameInputRef.current?.focus();
      return;
    }

    const rawWeight = weightInput.trim();
    const isValidDecimal = /^\d+([.,]\d+)?$/.test(rawWeight);
    const parsedWeight = isValidDecimal
      ? Number.parseFloat(rawWeight.replace(',', '.'))
      : Number.NaN;

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setErrorMessage('Informe um peso válido maior que zero (em kg).');
      return;
    }

    const roundedWeight = Math.round(parsedWeight * 1000) / 1000;

    if (editingId) {
      const updated = tares.map((item) =>
        item.id === editingId
          ? {
              ...item,
              name: trimmedName,
              type: tareType,
              weightKg: roundedWeight,
            }
          : item,
      );
      onSaveTares(updated);
      setStatusMessage(`Tara "${trimmedName}" atualizada com sucesso.`);
      resetForm();
      return;
    }

    const newItem: TareItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      type: tareType,
      weightKg: roundedWeight,
      active: true,
      createdAt: new Date().toLocaleDateString('pt-BR'),
    };

    onSaveTares([newItem, ...tares]);
    setStatusMessage(`Tara "${trimmedName}" cadastrada e ativada automaticamente.`);
    resetForm();
    nameInputRef.current?.focus();
  };

  const handleToggleActive = (item: TareItem) => {
    const nextActive = !item.active;
    const updated = tares.map((t) =>
      t.id === item.id ? { ...t, active: nextActive } : t,
    );
    onSaveTares(updated);
    setStatusMessage(
      nextActive
        ? `Tara "${item.name}" ativada para uso automático na pesagem.`
        : `Tara "${item.name}" desativada.`,
    );
  };

  const handleStartEdit = (item: TareItem) => {
    setEditingId(item.id);
    setName(item.name);
    setTareType(item.type);
    setWeightInput(String(item.weightKg).replace('.', ','));
    setErrorMessage(null);
    setStatusMessage(null);
    nameInputRef.current?.focus();
  };

  const handleDelete = (item: TareItem) => {
    const next = tares.filter((t) => t.id !== item.id);
    onSaveTares(next);
    if (editingId === item.id) {
      resetForm();
    }
    setStatusMessage(`Tara "${item.name}" removida.`);
  };

  const activeCount = tares.filter((t) => t.active).length;
  const inactiveCount = tares.length - activeCount;

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
            <Scale className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Módulo 1 · Recebimento da fruta
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Tara
            </h1>
            <p className="text-sm text-[#4A6154]">
              Cadastre e ative as taras por palete ou por quantidade de caixas. Todas
              as taras ativas são aplicadas automaticamente na pesagem de romaneio.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar às opções</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulário de Cadastro / Edição */}
        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#00421C]">
                {editingId ? 'Editar tara' : 'Cadastrar nova tara'}
              </h2>
              <p className="text-xs text-[#5C7366]">
                Defina como a tara será descontada automaticamente na pesagem.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                aria-label="Cancelar edição"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] px-2.5 py-1.5 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancelar</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#E61910]/25 bg-[#E61910]/5 px-3.5 py-2.5 text-xs text-[#B8140C]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E61910]" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="tare-name"
                className="block text-xs font-medium text-[#112218]"
              >
                Nome / Descrição da tara
              </label>
              <input
                ref={nameInputRef}
                id="tare-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={
                  tareType === 'por_palete'
                    ? 'Ex.: Palete PBR Madeira'
                    : 'Ex.: Caixa Plástica'
                }
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#112218]">
                Tipo de desconto
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F6F8F7] border border-[#DCE5DF]">
                <button
                  type="button"
                  onClick={() => setTareType('por_palete')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tareType === 'por_palete'
                      ? 'bg-[#005221] text-white shadow-sm'
                      : 'text-[#4A6154] hover:text-[#112218]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>Por palete</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTareType('por_caixa')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tareType === 'por_caixa'
                      ? 'bg-[#005221] text-white shadow-sm'
                      : 'text-[#4A6154] hover:text-[#112218]'
                  }`}
                >
                  <Box className="h-3.5 w-3.5 shrink-0" />
                  <span>Por caixas</span>
                </button>
              </div>
              <p className="text-xs text-[#5C7366]">
                {tareType === 'por_palete'
                  ? 'Quando ativa, desconta o peso fixo automaticamente em cada palete.'
                  : 'Quando ativa, multiplica o peso unitário pela quantidade de caixas e desconta apenas do valor final do romaneio.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tare-weight"
                className="block text-xs font-medium text-[#112218]"
              >
                {tareType === 'por_palete'
                  ? 'Peso do palete (kg)'
                  : 'Peso unitário de cada caixa (kg)'}
              </label>
              <div className="relative">
                <input
                  id="tare-weight"
                  type="text"
                  inputMode="decimal"
                  value={weightInput}
                  onChange={(e) => {
                    setWeightInput(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={tareType === 'por_palete' ? 'Ex.: 25' : 'Ex.: 1,8'}
                  className="w-full min-h-[46px] rounded-xl border border-[#CEDAD3] bg-white pl-4 pr-12 text-base font-mono tabular-nums font-semibold text-[#112218] placeholder:text-[#9AAEA3] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono font-medium text-[#5C7366]">
                  kg
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00421C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Salvar alterações' : 'Cadastrar tara'}</span>
            </button>
          </form>
        </div>

        {/* Lista de Taras Cadastradas */}
        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EEF2EF] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[#00421C]">
                Taras cadastradas
              </h2>
              <p className="text-xs text-[#5C7366]">
                Ative ou desative as taras que devem entrar automaticamente na pesagem.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#4A6154] font-mono tabular-nums">
              <span>{activeCount} {activeCount === 1 ? 'ativa' : 'ativas'}</span>
              <span aria-hidden="true">·</span>
              <span>{inactiveCount} {inactiveCount === 1 ? 'inativa' : 'inativas'}</span>
            </div>
          </div>

          {tares.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[#112218]">
                Nenhuma tara cadastrada ainda
              </p>
              <p className="text-xs text-[#5C7366] max-w-sm mx-auto">
                Cadastre ao lado as taras de paletes e caixas para aplicá-las
                automaticamente na pesagem de romaneio.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF2EF] bg-[#F6F8F7] text-xs font-medium text-[#5C7366]">
                    <th className="py-3 px-6">Descrição</th>
                    <th className="py-3 px-4">Desconto</th>
                    <th className="py-3 px-4 text-right">Peso unitário</th>
                    <th className="py-3 px-4">Situação</th>
                    <th className="py-3 px-6 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF] text-sm">
                  {tares.map((item) => (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        item.active
                          ? 'hover:bg-[#F6F8F7]/70'
                          : 'bg-[#F6F8F7]/50 text-[#7A8F82]'
                      }`}
                    >
                      <td className="py-3 px-6 font-medium">
                        <span
                          className={
                            item.active ? 'text-[#112218]' : 'text-[#7A8F82]'
                          }
                        >
                          {item.name}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4A6154]">
                        {item.type === 'por_palete'
                          ? 'Por palete'
                          : 'Por quantidade de caixas'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        <span
                          className={
                            item.active ? 'text-[#00421C]' : 'text-[#7A8F82]'
                          }
                        >
                          {formatKg(item.weightKg)} kg
                        </span>
                        <span className="font-normal text-xs text-[#5C7366]">
                          {item.type === 'por_palete' ? ' / palete' : ' / caixa'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          aria-pressed={item.active}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#005221] ${
                            item.active
                              ? 'border-[#005221]/25 bg-[#005221]/8 text-[#005221] hover:bg-[#005221]/14'
                              : 'border-[#CEDAD3] bg-white text-[#5C7366] hover:bg-[#F6F8F7] hover:text-[#112218]'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.active ? 'Ativa' : 'Desativada'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            aria-label={`Editar ${item.name}`}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#5C7366] hover:bg-[#005221]/10 hover:text-[#005221] transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            aria-label={`Excluir ${item.name}`}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-[#5C7366] hover:bg-[#E61910]/10 hover:text-[#E61910] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
