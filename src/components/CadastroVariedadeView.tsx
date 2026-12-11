import { FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import { VarietyItem } from '../types/romaneio';

interface CadastroVariedadeViewProps {
  varieties: VarietyItem[];
  onSaveVarieties: (next: VarietyItem[]) => void;
  onBack: () => void;
}

export function CadastroVariedadeView({
  varieties,
  onSaveVarieties,
  onBack,
}: CadastroVariedadeViewProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setName('');
    setCode('');
    setNotes('');
    setEditingId(null);
    setErrorMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Informe o nome da variedade.');
      nameInputRef.current?.focus();
      return;
    }

    const duplicate = varieties.some(
      (item) =>
        item.id !== editingId &&
        item.name.toLowerCase() === trimmedName.toLowerCase(),
    );
    if (duplicate) {
      setErrorMessage('Já existe uma variedade cadastrada com este nome.');
      nameInputRef.current?.focus();
      return;
    }

    if (editingId) {
      const updated = varieties.map((item) =>
        item.id === editingId
          ? {
              ...item,
              name: trimmedName,
              code: code.trim(),
              notes: notes.trim(),
            }
          : item,
      );
      onSaveVarieties(updated);
      setStatusMessage(`Variedade "${trimmedName}" atualizada com sucesso.`);
      resetForm();
      return;
    }

    const newItem: VarietyItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      code: code.trim(),
      notes: notes.trim(),
      createdAt: new Date().toLocaleDateString('pt-BR'),
    };

    onSaveVarieties([newItem, ...varieties]);
    setStatusMessage(`Variedade "${trimmedName}" cadastrada com sucesso.`);
    resetForm();
    nameInputRef.current?.focus();
  };

  const handleStartEdit = (item: VarietyItem) => {
    setEditingId(item.id);
    setName(item.name);
    setCode(item.code);
    setNotes(item.notes);
    setErrorMessage(null);
    setStatusMessage(null);
    nameInputRef.current?.focus();
  };

  const handleDelete = (item: VarietyItem) => {
    onSaveVarieties(varieties.filter((v) => v.id !== item.id));
    if (editingId === item.id) {
      resetForm();
    }
    setStatusMessage(`Variedade "${item.name}" removida.`);
  };

  const filteredVarieties = varieties.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#F47900]/10 text-[#F47900] flex items-center justify-center shrink-0">
            <Sprout className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Módulo 2 · Cadastro
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Cadastro de variedade
            </h1>
            <p className="text-sm text-[#4A6154]">
              Cadastre as variedades de fruta disponíveis para seleção na pesagem de
              romaneio.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#112218] hover:bg-[#F6F8F7] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar aos cadastros</span>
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
        {/* Formulário */}
        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#00421C]">
                {editingId ? 'Editar variedade' : 'Nova variedade'}
              </h2>
              <p className="text-xs text-[#5C7366]">
                Cadastre os tipos de fruta recebidos para seleção no romaneio.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5DF] px-2.5 py-1.5 text-xs font-medium text-[#4A6154] hover:bg-[#F6F8F7] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancelar</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
                htmlFor="variety-name"
                className="block text-xs font-medium text-[#112218]"
              >
                Nome da variedade
              </label>
              <input
                ref={nameInputRef}
                id="variety-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Ex.: Mamão Formosa"
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="variety-code"
                className="block text-xs font-medium text-[#112218]"
              >
                Código (opcional)
              </label>
              <input
                id="variety-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ex.: VAR-01"
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm font-mono text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="variety-notes"
                className="block text-xs font-medium text-[#112218]"
              >
                Observação (opcional)
              </label>
              <input
                id="variety-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Linha Mais Papaya"
                className="w-full min-h-[44px] rounded-xl border border-[#CEDAD3] bg-white px-3.5 text-sm text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:outline-none focus:ring-2 focus:ring-[#005221]/15"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#005221] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00421C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47900] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>
                {editingId ? 'Salvar alterações' : 'Cadastrar variedade'}
              </span>
            </button>
          </form>
        </div>

        {/* Lista de Variedades */}
        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EEF2EF] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[#00421C]">
                Variedades cadastradas
              </h2>
              <p className="text-xs text-[#5C7366] font-mono tabular-nums">
                {varieties.length}{' '}
                {varieties.length === 1 ? 'variedade' : 'variedades'}
              </p>
            </div>

            {varieties.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C7366]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar variedade..."
                  className="w-full min-h-[36px] rounded-lg border border-[#CEDAD3] bg-[#F6F8F7] pl-8 pr-3 text-xs text-[#112218] placeholder:text-[#86998E] focus:border-[#005221] focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          {varieties.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[#112218]">
                Nenhuma variedade cadastrada
              </p>
              <p className="text-xs text-[#5C7366] max-w-sm mx-auto">
                Cadastre as variedades ao lado para selecioná-las na área de
                lançamento de palete.
              </p>
            </div>
          ) : filteredVarieties.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-[#5C7366]">
              Nenhuma variedade encontrada para "{searchQuery}".
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF2EF] bg-[#F6F8F7] text-xs font-medium text-[#5C7366]">
                    <th className="py-3 px-6">Variedade</th>
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Observação</th>
                    <th className="py-3 px-6 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF] text-sm">
                  {filteredVarieties.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F6F8F7]/70 transition-colors"
                    >
                      <td className="py-3 px-6 font-medium text-[#112218]">
                        {item.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#4A6154]">
                        {item.code || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5C7366]">
                        {item.notes || '—'}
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
