import {escapeHtml, jsonLd} from './property-seo.js';

const questions = [
  [
    "tempo-venda",
    "Quanto tempo leva para vender ou alugar um imóvel?",
    "O prazo depende de preço, estado, localização e demanda do bairro. Na avaliação, a Iêda apresenta uma estimativa realista para o seu caso."
  ],
  [
    "valor-anuncio",
    "Como é definido o valor de anúncio do meu imóvel?",
    "Pela análise do mercado local, comparando imóveis semelhantes na região, e pela conversa sobre o seu objetivo."
  ],
  [
    "documentos-venda",
    "Quais documentos preciso para vender?",
    "Em geral, documentos pessoais, matrícula atualizada do imóvel, comprovantes de IPTU e certidões. A lista completa é conferida no atendimento."
  ],
  [
    "financiamento",
    "Vocês ajudam com financiamento bancário?",
    "Sim, com suporte durante todo o processo. A aprovação do crédito é decisão do banco."
  ],
  [
    "fgts-programas",
    "Posso usar FGTS ou programas habitacionais?",
    "Depende do seu enquadramento e do imóvel. Avaliamos cada caso na conversa inicial."
  ],
  [
    "visitas-atendimento",
    "Como funcionam as visitas e o atendimento?",
    "Com hora marcada, presencial ou por videochamada, direto com a Iêda."
  ],
  [
    "regioes-atendidas",
    "Quais regiões vocês atendem?",
    "Resende, Itatiaia (incluindo Penedo), Quatis e Porto Real."
  ],
  [
    "custo-anuncio",
    "Anunciar meu imóvel tem custo?",
    "Não. A divulgação do imóvel não tem cobrança antecipada. Os honorários de intermediação só são devidos quando o negócio se concretiza, conforme as condições previstas em contrato."
  ]
];

export function faqMarkup() {
  const rows = questions.map(([id, question, answer]) =>
    '<div class="bg-white rounded-2xl border border-sand-border shadow-card px-4">' +
    '<button type="button" class="min-h-[44px] flex items-center justify-between gap-3 text-left w-full font-heading font-bold text-moss py-3" data-faq="' + id +
    '" aria-expanded="false" aria-controls="faq-' + id + '">' + '<span>' + escapeHtml(question) + '</span><span class="faq-sign text-terracotta" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></span></button>' +
    '<p id="faq-' + id + '" hidden class="pb-4">' + escapeHtml('R. ' + answer) + '</p></div>').join('');
  const schema = {'@context':'https://schema.org','@type':'FAQPage',mainEntity:questions.map(([,name,text]) =>
    ({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text:'R. ' + text}}))};
  return rows + '<script type="application/ld+json">' + jsonLd(schema) + '</script>';
}
