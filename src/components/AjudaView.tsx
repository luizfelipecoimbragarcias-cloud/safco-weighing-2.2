import {
  ArrowLeft,
  ArrowRight,
  ClipboardEdit,
  FileBarChart2,
  FolderPlus,
  HelpCircle,
  Layers,
  Printer,
  QrCode,
  Scale,
  Settings,
} from 'lucide-react';

interface AjudaViewProps {
  onOpenPesagem: () => void;
  onOpenPesagemManual: () => void;
  onOpenRelatorios: () => void;
  onOpenTara: () => void;
  onOpenCadastroProdutor: () => void;
  onOpenCadastroVariedade: () => void;
  onOpenConfiguracoes: () => void;
  onBack: () => void;
}

export function AjudaView({
  onOpenPesagem,
  onOpenPesagemManual,
  onOpenRelatorios,
  onOpenTara,
  onOpenCadastroProdutor,
  onOpenCadastroVariedade,
  onOpenConfiguracoes,
  onBack,
}: AjudaViewProps) {
  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#8FC7A8]/25 text-[#00421C] flex items-center justify-center shrink-0">
            <HelpCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              Módulo 1 · Recebimento da fruta
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Central de Ajuda — Como usar o sistema
            </h1>
            <p className="text-sm text-[#4A6154]">
              Guia completo com o passo a passo de cada etapa do recebimento,
              pesagem, emissão de etiquetas e relatórios em PDF.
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

      {/* Visão Geral do Fluxo Operacional */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#00421C]">
            Ordem recomendada de uso (Resumo rápido)
          </h2>
          <p className="text-xs text-[#5C7366]">
            Siga estas 4 etapas principais para operar o recebimento do início ao
            fim sem erros.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-1.5">
            <span className="font-mono text-xs font-bold text-[#0090DA]">
              PASSO 01
            </span>
            <h3 className="text-sm font-semibold text-[#00421C]">
              Cadastros e Taras
            </h3>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Cadastre produtores, variedades e ative as taras de paletes e
              caixas antes de iniciar.
            </p>
          </div>

          <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-1.5">
            <span className="font-mono text-xs font-bold text-[#0090DA]">
              PASSO 02
            </span>
            <h3 className="text-sm font-semibold text-[#00421C]">
              Pesagem do Romaneio
            </h3>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Use <strong>Pesagem de romaneio</strong> na balança (palete por
              palete) ou <strong>Pesagem manual</strong> para carga já pesada.
            </p>
          </div>

          <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-1.5">
            <span className="font-mono text-xs font-bold text-[#0090DA]">
              PASSO 03
            </span>
            <h3 className="text-sm font-semibold text-[#00421C]">
              Etiqueta 10×15 cm
            </h3>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Ao encerrar, imprima a etiqueta em pé com QR Code direto na
              impressora padrão do PC.
            </p>
          </div>

          <div className="rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] p-4 space-y-1.5">
            <span className="font-mono text-xs font-bold text-[#0090DA]">
              PASSO 04
            </span>
            <h3 className="text-sm font-semibold text-[#00421C]">
              Relatórios e PDF
            </h3>
            <p className="text-xs text-[#4A6154] leading-relaxed">
              Consulte romaneios finalizados, edite dados ou paletes esquecidos
              e baixe o PDF em 1 página.
            </p>
          </div>
        </div>
      </div>

      {/* Explicação Detalhada de Cada Etapa */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Etapa 1: Cadastros */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 1 · Módulo Cadastro
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Produtores e Variedades
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
                <FolderPlus className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                Acesse <strong className="text-[#112218]">Cadastro → Cadastro de produtor</strong> e informe o nome (e código opcional) de cada produtor.
              </li>
              <li>
                Acesse <strong className="text-[#112218]">Cadastro → Cadastro de variedade</strong> e registre as variedades de fruta recebidas.
              </li>
              <li>
                Na hora da pesagem, ao clicar no campo <strong className="text-[#112218]">Nome do produtor</strong>, uma barra de busca abre na hora — basta digitar a inicial ou parte do nome para selecionar rapidamente.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenCadastroProdutor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <span>Ir para Produtores</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenCadastroVariedade}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <span>Ir para Variedades</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Etapa 2: Tara */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 2 · Descontos
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Cadastro e Regras de Tara
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
                <Layers className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                Em <strong className="text-[#112218]">Recebimento → Tara</strong>, cadastre cada tara informando nome, peso em kg e o tipo:
                <strong className="text-[#112218]"> Por palete</strong> (descontada em cada palete) ou{' '}
                <strong className="text-[#112218]">Por quantidade de caixas</strong> (descontada no fechamento final).
              </li>
              <li>
                Ative ou desative as taras conforme o tipo de carga antes de iniciar a pesagem.
              </li>
              <li>
                <strong className="text-[#112218]">Regra de cálculo:</strong> as taras não reduzem o <em>Valor Bruto lançado</em>; cada tara aparece listada individualmente e é subtraída apenas para chegar ao <em>Valor Líquido Final</em>.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={onOpenTara}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <span>Abrir módulo Tara</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Etapa 3: Pesagem de romaneio (Balança) */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 3 · Balança
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Pesagem de romaneio
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
                <Scale className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                <strong className="text-[#112218]">Abertura:</strong> confira o Nº do romaneio (gerado automaticamente), informe Data da colheita, Quantidade de caixas, Produtor e Variedade e clique em <strong className="text-[#112218]">Começar pesagem</strong>.
              </li>
              <li>
                <strong className="text-[#112218]">Lançamento na balança:</strong> digite o peso de cada palete no visor digital e aperte <strong className="text-[#112218]">Enter</strong>. Os paletes aparecem na lista ao lado em ordem.
              </li>
              <li>
                <strong className="text-[#112218]">Controle de 14 paletes:</strong> ao lançar o 15º palete, o sistema exibe um alerta perguntando se deseja continuar ou excluir o #15. Ao encerrar com menos de 14 paletes, solicita confirmação.
              </li>
              <li>
                <strong className="text-[#112218]">Encerramento:</strong> clique em <strong className="text-[#112218]">Encerrar pesagem</strong> para enviar o romaneio aos Relatórios e abrir a etiqueta 10×15 cm.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={onOpenPesagem}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#005221] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00421C] cursor-pointer"
            >
              <span>Abrir Pesagem de romaneio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Etapa 4: Pesagem manual */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 4 · Lançamento Direto
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Pesagem manual de romaneio
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#F47900]/10 text-[#F47900] flex items-center justify-center shrink-0">
                <ClipboardEdit className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                Use esta opção quando a carga já chegar pesada e não for passar palete por palete na balança.
              </li>
              <li>
                Preencha Nº do romaneio, Data da colheita, <strong className="text-[#112218]">Quantidade de paletes</strong>, <strong className="text-[#112218]">Quantidade de caixas</strong>, Produtor, Variedade e o <strong className="text-[#112218]">Valor Líquido Final (kg)</strong>.
              </li>
              <li>
                O valor digitado é salvo de forma integral, <strong className="text-[#112218]">sem desconto de taras nem abatimentos</strong>.
              </li>
              <li>
                Na etiqueta 10×15 cm gerada ao final, sai impresso o aviso <strong className="text-[#112218]">"CAMINHÃO JÁ PESADO NO TRAJETO"</strong>.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={onOpenPesagemManual}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <span>Abrir Pesagem manual</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Etapa 5: Relatórios, Edição e PDF */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 5 · Histórico e Documentos
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Relatórios, Edição e PDF (1 Página)
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#0090DA]/10 text-[#0090DA] flex items-center justify-center shrink-0">
                <FileBarChart2 className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                Todos os romaneios finalizados ficam disponíveis em <strong className="text-[#112218]">Relatórios de romaneios</strong> com campo de busca por número, produtor, variedade ou operador.
              </li>
              <li>
                Clique em <strong className="text-[#112218]">Editar</strong> caso precise corrigir nome, variedade, data, caixas, adicionar algum palete esquecido ou atualizar taras.
              </li>
              <li>
                Clique em <strong className="text-[#112218]">PDF</strong> para baixar o comprovante completo em <strong className="text-[#112218]">1 única página A4</strong> (mostrando os descontos em cada palete e o desconto das caixas no resumo final), ou em <strong className="text-[#112218]">Baixar PDF geral</strong> para o consolidado.
              </li>
              <li>
                Clique em <strong className="text-[#112218]">Etiqueta</strong> para reimprimir a etiqueta 10×15 cm a qualquer momento.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={onOpenRelatorios}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <span>Ir para Relatórios</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Etapa 6: Etiqueta 10x15 cm e Configurações de QR Code */}
        <article className="bg-white border border-[#DCE5DF] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-[#0090DA]">
                  Etapa 6 · Impressão e QR Code
                </span>
                <h2 className="text-lg font-bold text-[#00421C]">
                  Etiqueta 10×15 cm e Configurações
                </h2>
              </div>
              <div className="h-10 w-10 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
                <Printer className="h-5 w-5" />
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#4A6154] leading-relaxed list-decimal pl-4">
              <li>
                Ao finalizar um romaneio, clique em <strong className="text-[#112218]">Imprimir etiqueta (10×15 cm)</strong> para enviar o layout vertical (em pé) direto à impressora padrão do computador, ou baixe a etiqueta em PDF.
              </li>
              <li>
                A etiqueta destaca o <strong className="text-[#112218]">Nº do Romaneio</strong>, <strong className="text-[#112218]">Produtor / Produto</strong>, <strong className="text-[#112218]">Variedade</strong> e <strong className="text-[#112218]">Peso Líquido</strong>, com o operador discreto no topo e um <strong className="text-[#112218]">QR Code</strong> com todos os paletes e descontos.
              </li>
              <li>
                Em <strong className="text-[#112218]">Configurações</strong> (no menu lateral), escolha o modo do QR Code:
                <span className="inline-flex items-center gap-1 font-medium text-[#112218] ml-1">
                  <QrCode className="h-3 w-3 text-[#0090DA]" /> Texto direto (PC local / Offline)
                </span>{' '}
                para leitura sem internet, ou <strong className="text-[#112218]">Link web</strong> informando o IP do PC na rede Wi-Fi ou a URL publicada para abrir a página visual completa no celular.
              </li>
            </ol>
          </div>

          <div className="pt-3 border-t border-[#EEF2EF]">
            <button
              type="button"
              onClick={onOpenConfiguracoes}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-3 py-2 text-xs font-semibold text-[#00421C] hover:bg-[#EBF2EE] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-[#005221]" />
              <span>Abrir Configurações</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
