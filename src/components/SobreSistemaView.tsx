import {
  ArrowLeft,
  ExternalLink,
  Info,
  Instagram,
  MessageCircle,
  Quote,
  User,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface SobreSistemaViewProps {
  onBack: () => void;
}

const WHATSAPP_URL = 'https://wa.me/5527998301628';
const INSTAGRAM_URL =
  'https://www.instagram.com/felipecgarcias_?evlk=MWI0eDZjYWVuM2U4ag%3D%3D&utm_source=qr';

export function SobreSistemaView({ onBack }: SobreSistemaViewProps) {
  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#DCE5DF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#005221]/8 text-[#005221] flex items-center justify-center shrink-0">
            <Info className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0090DA]">
              SAFCO WEIGHING · Institucional
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#00421C]">
              Sobre o Sistema
            </h1>
            <p className="text-sm text-[#4A6154]">
              Informações de desenvolvimento, suporte direto e mensagem
              institucional.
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

      {/* Card Principal: Autoria, Contatos Clicáveis e Mensagem */}
      <div className="max-w-3xl bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8 space-y-6">
          {/* Desenvolvedor */}
          <div className="flex items-center gap-4 pb-6 border-b border-[#EEF2EF]">
            <div className="h-12 w-12 rounded-xl bg-[#00421C] text-white flex items-center justify-center shrink-0">
              <User className="h-6 w-6 text-[#F47900]" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5C7366]">
                Sistema desenvolvido por
              </p>
              <h2 className="text-xl font-bold tracking-tight text-[#00421C]">
                FELIPE GARCIAS
              </h2>
            </div>
          </div>

          {/* Contatos Clicáveis */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C7366]">
              Canais de contato direto
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] hover:border-[#005221] hover:bg-[#005221]/5 p-4 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-[#005221] text-white flex items-center justify-center shrink-0">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#5C7366]">
                      WhatsApp
                    </span>
                    <span className="block font-mono tabular-nums text-sm font-bold text-[#00421C] truncate">
                      (27) 99830-1628
                    </span>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-[#5C7366] group-hover:text-[#005221] shrink-0" />
              </a>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-[#DCE5DF] bg-[#F6F8F7] hover:border-[#F47900] hover:bg-[#F47900]/5 p-4 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-[#F47900] text-white flex items-center justify-center shrink-0">
                    <Instagram className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#5C7366]">
                      Instagram
                    </span>
                    <span className="block text-sm font-bold text-[#00421C] truncate">
                      @felipecgarcias_
                    </span>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-[#5C7366] group-hover:text-[#F47900] shrink-0" />
              </a>
            </div>
          </div>

          {/* Frase Inspiracional */}
          <blockquote className="rounded-xl border border-[#DCE5DF] border-l-4 border-l-[#005221] bg-[#F6F8F7] p-5 sm:p-6 space-y-3">
            <Quote className="h-5 w-5 text-[#F47900]" />
            <p className="text-sm sm:text-base font-medium text-[#112218] leading-relaxed">
              &ldquo;Faça sempre o seu melhor, mesmo quando ninguém estiver
              olhando. A dedicação que você demonstra no silêncio é o que
              constrói grandes resultados. Continue fazendo a sua parte, pois
              tudo dará certo no tempo certo!&rdquo;
            </p>
          </blockquote>

          {/* Marcas */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#EEF2EF]">
            <div className="flex items-center gap-5">
              <BrandLogo variant="safco" className="h-10 w-auto" />
              <BrandLogo variant="papaya" className="h-10 w-auto" />
            </div>
            <span className="text-xs text-[#5C7366]">
              SAFCO WEIGHING · South American Fruit Company
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full flex">
          <div className="w-2/5 bg-[#005221]" />
          <div className="w-1/5 bg-[#0090DA]" />
          <div className="w-1/5 bg-[#F47900]" />
          <div className="w-1/5 bg-[#E61910]" />
        </div>
      </div>
    </section>
  );
}
