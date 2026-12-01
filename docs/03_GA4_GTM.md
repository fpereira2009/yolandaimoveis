# Analytics v9 — Yolanda 4.13.0

O script do site aguarda consentimento explícito para carregamento do GTM e emissão de eventos. A decisão fica no navegador. Os eventos editoriais têm payload fechado e dispensam dados de visitantes, mensagens, consultas digitadas, conteúdo de depoimentos e outros dados pessoais.

| Evento | Campos |
|---|---|
| `how_it_works_step` | `step_number` inteiro de 1 a 6, `direction` em `prev` ou `next`. Uma ocorrência por etapa e visita. |
| `faq_toggle` | `faq_id` entre `tempo-venda`, `valor-anuncio`, `documentos-venda`, `financiamento`, `fgts-programas`, `visitas-atendimento`, `regioes-atendidas` e `custo-anuncio`. Somente abertura. |
| `cta_click` | `origin` em `cta_final`, `como_funciona`, `faq` ou `blog`. Usado para CTAs que levam a outras páginas ou seções. |
| `blog_card_click` | `slug`, `position` inteiro positivo, `origin` em `home` ou `blog`. |
| `blog_view` | `slug` e `category` do artigo publicado. |
| `blog_cta_click` | `slug` do artigo publicado. |
| `blog_share` | `slug`, `channel` em `whatsapp` ou `copy_link`. |

O `whatsapp_click` aceita `card`, `modal`, `header`, `hero`, `services`, `broker`, `footer`, `floating_button`, `seo_header`, `seo_sidebar`, `seo_form`, `interest_form`, `owner_form`, `filters`, `como_funciona`, `faq`, `cta_final` e `blog`. Os eventos anteriores permanecem na allowlist. A configuração do container e das propriedades GA4 segue o fluxo de homologação.
