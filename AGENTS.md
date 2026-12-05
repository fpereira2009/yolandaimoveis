# AGENTS.md — Yolanda Imóveis

## Responsabilidades

- **Administrador** define prioridades e requisitos comerciais, aprova o escopo, homologa funcionalidades em cada etapa, autoriza promoções e publicação, encerra a PR de Production e decide contingências relevantes.
- **Gemini** gerencia sprints, organiza requisitos e critérios de aceite, prepara prompts consolidados, analisa relatórios do Codex e coordena homologação e promoção.
- **Codex** atua como desenvolvedor Full-Stack Sênior. Desenvolve **exclusivamente em EXP**: analisa, planeja, implementa, testa, corrige e documenta com autonomia técnica dentro do escopo aprovado e entrega um relatório consolidado. Fora de EXP, só executa as promoções autorizadas pelo administrador conforme o fluxo abaixo.

## Fluxo de sprint

1. **Planejamento.** Gemini organiza requisitos e critérios de aceite. O administrador aprova o escopo.
2. **EXP.** Codex executa o desenvolvimento, os testes e as correções locais e entrega o candidato com as evidências. A autorização de trabalho em EXP termina na preparação do candidato.
3. **Promoção para DEV.** Com aprovação do administrador, Codex integra em `dev` o conteúdo do candidato, acompanha o deploy automático e faz verificações técnicas proporcionais. O administrador homologa em DEV. Sem homologação, não há avanço.
4. **Promoção para TESTE.** Com nova aprovação, Codex integra em `teste` o conteúdo homologado em DEV, acompanha o deploy automático e faz verificações técnicas proporcionais. O administrador executa um checklist funcional curto, concentrado nos fluxos alterados, e homologa em TESTE. Sem homologação, não há avanço.
5. **Production.** Exige, cumulativamente, homologação em TESTE, autorização expressa do administrador e PR aberta pelo Codex para `main`. **O encerramento da PR (merge convencional) é exclusivo do administrador.** Após o merge, Codex acompanha o deploy automático e faz smoke test proporcional. Push direto para `main`, force push, deploy manual e merge da PR pelo Codex ficam proibidos.

Regras do fluxo:

- As etapas são sequenciais e não podem ser puladas. Cada etapa exige aprovação e homologação próprias do administrador.
- Uma autorização cobre somente as operações explicitamente incluídas e dispensa confirmações por comando dentro desse limite. Autorização de DEV ou TESTE nunca cobre Production.
- A integração em `dev` e `teste` e a abertura da PR são escritas remotas autorizadas pela etapa correspondente. A branch `exp/local` continua sem upstream. Para integrar, Codex usa uma branch temporária de promoção criada a partir dos SHAs aprovados, sem alterar o conteúdo homologado.
- `dev` e `teste` compartilham D1 e R2 de Preview. Não integre novo conteúdo em `dev` enquanto houver homologação em aberto em `teste`.
- Identifique cada promoção por SHA e preserve o conteúdo homologado. Registre o SHA homologado em TESTE e o SHA do merge em `main`. O SHA de homologação é a referência de conteúdo e o SHA do merge é a referência de release.
- Registre impactos, migrations e plano de recuperação quando pertinentes.

## Autonomia técnica e pontos de parada

Antes de editar, confirme a branch, o HEAD, o worktree e o estado do índice e dos arquivos com `git branch --show-current`, `git rev-parse HEAD` e `git --no-optional-locks status --short --branch`. Trabalhe em `03_experimentacao`, na branch local `exp/local`, sem upstream ou deploy. Preserve alterações preexistentes e confira o diff e o staging seletivo antes de cada commit.

Depois da aprovação do escopo, inspecione a arquitetura, os arquivos e as dependências existentes, escolha a abordagem, implemente e refatore dentro do escopo aprovado, escreva testes pertinentes, execute verificações locais, corrija defeitos e revalide até atender aos critérios de aceite. Atualize o changelog, faça staging por caminhos explícitos e commits locais e prepare a promoção. Execute os planos técnicos e as correções recuperáveis sem pedir aprovação intermediária.

Refatoração livre é a que mantém contratos, estrutura de arquivos, rotas, esquema de dados e comportamento externo. Qualquer mudança que altere esses itens é alteração estrutural e exige decisão do administrador.

Solicite decisão do administrador para ambiguidade relevante de negócio, ampliação de escopo, alteração estrutural não prevista, mudança de segurança fora da autorização, risco de perda ou exposição de dados, mudança em infraestrutura congelada, dependência nova de impacto relevante, conflito com alterações de terceiros, contexto Git inesperado, falha impeditiva fora da capacidade de correção no escopo, ou escrita remota, promoção ou publicação sem autorização aplicável.

## Infraestrutura homologada

| Ambiente | Branch | D1 (`DB`) | R2 (`MEDIA_BUCKET`) | `MEDIA_ENV` | GA4 |
|---|---|---|---|---|---|
| Production | `main` | `yolanda-crm` | `yolanda-imoveis-prod` | `production` | `G-Q8ZJSFV11B` |
| Preview compartilhado | `dev` e `teste` | `yolanda-crm-dev` | `yolanda-imoveis-dev` | `preview` | `G-SB28DGYHPK` |

Cloudflare Pages, integração GitHub, deploy automático de `main`, Preview automático restrito a `dev` e `teste`, Cloudflare Access, bindings, variáveis, segredos, GA4, GTM (`GTM-PT6FQG5R`), roteamento por hostname e proteções de `main` são baselines congelados. Mudanças exigem autorização específica. Audite novamente apenas quando a integração for afetada, houver evidência de falha ou divergência, ocorrer incidente de segurança ou o administrador solicitar revisão. A checagem mínima de destino, referências e bindings antes de operação remota autorizada é verificação operacional e não constitui nova auditoria dos baselines.

## Segurança, dados e contratos

- Em EXP, use somente dados sintéticos e, quando necessário, emulação explicitamente local com persistência isolada para D1 e R2. Preserve o isolamento Preview/Production. Uma cópia de dados de Production para Preview exige autorização específica.
- Preserve Access, validação de JWT e controles de rotas privadas. Valide payloads e origens, mantenha limites de requisição e reutilize os guards existentes quando aplicável. Respeite permissões do sandbox e do ambiente.
- Mantenha dados pessoais fora de GA4, testes e relatórios. Preserve o `.gitignore` e mantenha credenciais, JWTs, cookies, segredos, configurações locais sensíveis, dependências instaladas, caches e backups fora do versionamento.
- Preserve contratos de API, regras comerciais homologadas, integridade referencial e registros existentes. Use SQL parametrizado e atomicidade D1, inclusive `env.DB.batch()` quando a mesma operação modifica leads e imóveis. Valide efeitos do contato público no CRM e preveja compensação para falhas entre D1 e R2.
- Preserve migrations históricas e crie apenas migrations incrementais quando autorizadas. Valide em SQLite local e documente ordem, compatibilidade e recuperação. Migrations remotas, restore, rollback destrutivo e intervenção direta em Production exigem autorização específica.
- Preserve URLs, 301 de slugs antigos, 404 reais, canonical, sitemap, robots.txt, JSON-LD e `noindex` de Preview. Preserve descrições personalizadas, use a automática quando ausente e diferencie zero de valor nulo. Preserve contratos GTM/GA4 e evite eventos duplicados.
- Preserve identidade visual, conteúdo institucional, responsividade e acessibilidade. Priorize Mobile First e valide as larguras afetadas, incluindo desktop. Nas alterações de interface pública, diferencie evidências de viewport em desktop de testes em navegador ou dispositivo móvel real.

## Diretrizes de Identidade Visual e Layout UI/UX — Obrigatória para Telas e Relatórios

### Estética e paleta oficial

Adote a identidade **Moderno & Acolhedor**, que transmite bem-estar, arquitetura contemporânea e proximidade.

| Estilo da marca | Cor primária (60%) | Cor secundária (30%) | Cor de destaque / CTA (10%) | Sensação transmitida |
|---|---|---|---|---|
| Moderno & Acolhedor | Areia / Cloud Dancer `#F5F2EB` | Verde Musgo / Sálvia `#2C4A3E` | Terracota Suave `#C86D51` | Bem-estar, arquitetura contemporânea e proximidade |

- **Areia `#F5F2EB` (60%).** Fundo principal da página. O Branco `#FFFFFF` fica reservado às superfícies de cartões, com borda sutil e cantos `rounded-2xl` ou `rounded-3xl`.
- **Verde Musgo `#2C4A3E` (30%).** Cor estrutural, usada na sidebar desktop e nos títulos principais.
- **Terracota `#C86D51` (10%).** Destaque e CTA: prioridade e alerta em bordas laterais de `4px`, selos suaves e números críticos.
- **Carvão `#232825`.** Neutro de apoio para o texto principal.
- **WhatsApp `#25D366`.** Canal único de atendimento. Ações de ligação telefônica são proibidas.

##### Fonte única de design tokens (`public/css/tokens.css` e `tailwind.config.js`)
- `public/css/tokens.css` é a fonte única de verdade visual compartilhada entre o Site Público (`/`, `/imoveis/{slug}`, `/blog`, `/blog/{slug}` e páginas institucionais) e o CRM (`/app/`, `hub.css` e `editorial.css`).
- Todo novo componente, tela ou template SSR deve consumir as variáveis semânticas de `tokens.css` (`--color-*`, `--font-*`, `--text-vitrine-*` ou `--text-crm-*`, `--radius-*`, `--shadow-*`, `--touch-target-min`) e as classes compiladas a partir de `tailwind.config.js` em `public/css/tailwind.min.css`.
- É proibido declarar configurações `tailwind.config` inline duplicadas, valores hexadecimais soltos ou escalas tipográficas fora dos dois perfis oficiais definidos em `tokens.css`. Ao adicionar novas classes utilitárias Tailwind, recompilar `public/css/tailwind.min.css` pelo script em `performance/`.

### Tipografia e hierarquia

- Use `Plus Jakarta Sans` nos títulos, KPIs e botões, com pesos 600, 700 ou 800.
- Use `Inter` no corpo, nas tabelas e nos metadados, com pesos 400, 500, 600 ou 700. Use pelo menos `15px` no corpo e `12px` no texto secundário.
- Use rótulos de seção em caixa alta, com tamanho reduzido e espaçamento amplo entre letras (`tracking-wider`).

### Regras estruturais de layout

- **Cabeçalho de página.** Renderize o título dinâmico e a frase-resumo diretamente sobre o fundo Areia. Dispense o cartão branco usado apenas para repetir o nome da tela.
- **Cartão de foco ou ação principal.** Destaque-o com uma borda lateral Terracota de `4px` ou uma superfície Musgo Profundo. Inclua pílulas de contexto. A partir de `600px`, disponha os botões lado a lado com largura ajustada ao conteúdo. Abaixo de `600px`, empilhe os botões em largura total (`w-full`).
- **Listas.** Dentro de cartões como Fila de Prioridades e Insights, separe os itens com divisores horizontais finos e alinhe o selo e o botão compacto à direita. O botão compacto mantém a área de toque mínima de `44 × 44px` no mobile. Cartões aninhados por item são proibidos.
- **Grades de KPIs.** Exiba os indicadores em uma única linha de quatro ou seis colunas no desktop. No mobile, use duas colunas, em grade 2×2 para quatro indicadores e com uma terceira linha para seis.
- **Tabelas responsivas.** Abaixo de `768px`, apresente tabelas densas como cartões empilhados e mantenha as palavras inteiras.
- **Acessibilidade mobile.** Use alvos de toque de pelo menos `44 × 44px` com `8px` de folga entre eles. Mantenha a barra inferior fixa, com pelo menos `56px` mais `env(safe-area-inset-bottom)`, e respeite `prefers-reduced-motion`.

## Testes proporcionais

Faça testes do escopo e a regressão básica adequada. Para interface, valide responsividade e comportamento. Para CRM, regras e atomicidade. Para SEO, rotas, metadados e indexação. Para performance, compare antes e depois. Para Analytics, confira eventos, parâmetros e privacidade. Para mídia, confira upload, formatos e exibição. Para banco, valide migrations, integridade e compatibilidade. Para segurança, exercite os controles diretamente afetados.

Use as suítes existentes, por exemplo `npm test` para regressão Node quando pertinente e `python -B -m unittest discover -s tests -p "test_*.py"` para performance quando aplicável. Evidências de componentes intactos podem ser reutilizadas com indicação de que são históricas. Relate somente como atuais os testes executados no sprint.

## Documentação protegida, changelog e relatório

**README.md e AGENTS.md são imutáveis.** Nenhum agente altera, reescreve, atualiza, formata ou inclui esses arquivos em commit, em nenhuma circunstância ou sprint. Não existem exceções por sprint. Antes de concluir, confira o diff e o staging: se algum dos dois arquivos aparecer alterado, reverta a mudança. Se houver necessidade de mudança de governança ou de documentação institucional, o agente registra a proposta no relatório e o administrador a aplica por conta própria, fora do fluxo dos agentes.

**CHANGELOG.md** é o único registro de mudanças que o Codex atualiza, a cada sprint com alterações entregues, sem necessidade de autorização específica. Registre ali versão, data, alterações, impactos, migrations e recuperação quando pertinentes. Não registre mudanças em README.md ou AGENTS.md.

Use versionamento semântico. A versão do produto só muda com aprovação do administrador. Em releases aprovados, mantenha versão, changelog e diagnóstico da API alinhados.

Entregue um relatório final com objetivo, alterações, arquivos, testes e resultados, SHAs locais, riscos e pendências, checklist funcional relevante e parecer de prontidão para promoção. Consolide as evidências em vez de emitir relatórios intermediários repetitivos.
