# AGENTS.md — Yolanda Imóveis

## Responsabilidades

- **Administrador** define prioridades e requisitos comerciais, aprova o escopo, homologa funcionalidades, autoriza promoções e publicação e decide contingências relevantes.
- **Gemini** gerencia sprints, organiza requisitos e critérios de aceite, prepara prompts consolidados, analisa relatórios do Codex e coordena homologação e promoção.
- **Codex** atua como desenvolvedor Full-Stack Sênior. Analisa, planeja, implementa, testa, corrige e documenta. Em EXP, exerce autonomia técnica dentro do escopo aprovado e entrega um relatório consolidado.

## Sprint rápido

1. **Planejamento.** Gemini organiza requisitos e critérios de aceite. O administrador aprova o escopo.
2. **EXP.** Codex executa o desenvolvimento, os testes e as correções locais e entrega o candidato com as evidências.
3. **DEV e TESTE.** Com autorização consolidada para as transições abrangidas, Codex integra o conteúdo aprovado, acompanha os deployments automáticos e faz verificações técnicas proporcionais.
4. **Homologação.** O administrador executa um checklist funcional curto em TESTE, concentrado nos fluxos alterados.
5. **Production.** Com homologação e autorização expressa, publique pelo PR protegido para `main` com merge convencional. Acompanhe o deploy automático e faça smoke test proporcional. Push direto para `main`, force push e deploy manual ficam proibidos no fluxo normal.

Uma autorização consolidada cobre as operações explicitamente incluídas, dispensando confirmações por comando. Identifique cada promoção por SHA, preserve o conteúdo homologado e registre impactos, migrations e recuperação quando pertinentes. A autorização de trabalho em EXP termina na preparação do candidato.

## Autonomia técnica e pontos de parada

Antes de editar, confirme a branch, o HEAD, o worktree e o estado do índice e dos arquivos com `git branch --show-current`, `git rev-parse HEAD` e `git --no-optional-locks status --short --branch`. Trabalhe em `03_experimentacao`, na branch local `exp/local`, sem upstream ou deploy. Preserve alterações preexistentes e confira o diff e o staging seletivo antes de cada commit.

Depois da aprovação do escopo, inspecione a arquitetura, os arquivos e as dependências existentes, escolha a abordagem, implemente e refatore conforme necessário, escreva testes pertinentes, execute verificações locais, corrija defeitos e revalide até atender aos critérios de aceite. Atualize documentação técnica e changelog quando aplicável, faça staging por caminhos explícitos e commits locais e prepare a promoção. Execute os planos técnicos e as correções recuperáveis sem pedir aprovação intermediária.

Solicite decisão do administrador para ambiguidade relevante de negócio, ampliação de escopo, alteração estrutural não prevista, mudança de segurança fora da autorização, risco de perda ou exposição de dados, mudança em infraestrutura congelada, dependência nova de impacto relevante, conflito com alterações de terceiros, contexto Git inesperado, falha impeditiva fora da capacidade de correção no escopo ou escrita remota, promoção ou publicação sem autorização aplicável.

## Infraestrutura homologada

| Ambiente | Branch | D1 (`DB`) | R2 (`MEDIA_BUCKET`) | `MEDIA_ENV` | GA4 |
|---|---|---|---|---|---|
| Production | `main` | `yolanda-crm` | `yolanda-imoveis-prod` | `production` | `G-Q8ZJSFV11B` |
| Preview compartilhado | `dev` e `teste` | `yolanda-crm-dev` | `yolanda-imoveis-dev` | `preview` | `G-SB28DGYHPK` |

Cloudflare Pages, integração GitHub, deploy automático de `main`, Preview automático restrito a `dev` e `teste`, Cloudflare Access, bindings, variáveis, segredos, GA4, GTM (`GTM-PT6FQG5R`), roteamento por hostname e proteções de `main` são baselines congelados. Mudanças exigem autorização específica. Audite novamente apenas quando a integração for afetada, houver evidência de falha ou divergência, ocorrer incidente de segurança ou o administrador solicitar revisão. Antes de operações remotas autorizadas, faça a checagem mínima de destino, referências e bindings pertinentes.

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

Adote a identidade **Moderno & Acolhedor**.

- Use Areia `#F5F2EB` como fundo principal da página. O Branco `#FFFFFF` fica reservado às superfícies de cartões, com borda sutil e cantos `rounded-2xl` ou `rounded-3xl`.
- Use Musgo Profundo `#2C4A3E` como cor estrutural, na sidebar desktop e nos títulos principais.
- Use Carvão `#232825` no texto principal. Garanta contraste WCAG de pelo menos **4,5:1** também no texto secundário em relação ao fundo.
- Use Terracota `#C86D51` para sinalizar prioridade e alerta em bordas laterais de `4px`, selos suaves e números críticos. Para texto, use um tom terracota escuro que mantenha contraste de pelo menos **4,5:1**.
- Use WhatsApp `#25D366` como canal único de atendimento. Ações de ligação telefônica são proibidas.

### Tipografia e hierarquia

- Use `Plus Jakarta Sans` nos títulos, KPIs e botões, com pesos 600, 700 ou 800.
- Use `Inter` no corpo, nas tabelas e nos metadados, com pesos 400, 500, 600 ou 700. Use pelo menos `15px` no corpo e `12px` no texto secundário.
- Use rótulos de seção em caixa alta, com tamanho reduzido e espaçamento amplo entre letras (`tracking-wider`).

### Regras estruturais de layout

- **Cabeçalho de página.** Renderize o título dinâmico e a frase-resumo diretamente sobre o fundo Areia. Dispense o cartão branco usado apenas para repetir o nome da tela.
- **Cartão de foco ou ação principal.** Destaque-o com uma borda lateral Terracota de `4px` ou uma superfície Musgo Profundo. Inclua pílulas de contexto. A partir de `600px`, disponha os botões lado a lado com largura ajustada ao conteúdo. Abaixo de `600px`, empilhe os botões em largura total (`w-full`).
- **Listas.** Dentro de cartões como Fila de Prioridades e Insights, separe os itens com divisores horizontais finos e alinhe o selo e o botão compacto à direita. Cartões aninhados por item são proibidos.
- **Grades de KPIs.** Exiba os indicadores em uma única linha de quatro ou seis colunas no desktop. No mobile, use duas colunas, em grade 2×2 para quatro indicadores e com uma terceira linha para seis.
- **Tabelas responsivas.** Abaixo de `768px`, apresente tabelas densas como cartões empilhados e mantenha as palavras inteiras.
- **Acessibilidade mobile.** Use alvos de toque de pelo menos `44 × 44px` com `8px` de folga entre eles. Mantenha a barra inferior fixa, com pelo menos `56px` mais `env(safe-area-inset-bottom)`, e respeite `prefers-reduced-motion`.

## Testes proporcionais

Faça testes do escopo e a regressão básica adequada. Para interface, valide responsividade e comportamento. Para CRM, regras e atomicidade. Para SEO, rotas, metadados e indexação. Para performance, compare antes e depois. Para Analytics, confira eventos, parâmetros e privacidade. Para mídia, confira upload, formatos e exibição. Para banco, valide migrations, integridade e compatibilidade. Para segurança, exercite os controles diretamente afetados.

Use as suítes existentes, por exemplo `npm test` para regressão Node quando pertinente e `python -B -m unittest discover -s tests -p "test_*.py"` para performance quando aplicável. Evidências de componentes intactos podem ser reutilizadas com indicação de que são históricas. Relate somente como atuais os testes executados no sprint.

## Documentação protegida e relatório

O README.md é documentação institucional permanente. Reescrita, atualização após release, registro de versão ou relatório, mudança incidental ou inclusão em commit dependem de autorização expressa e específica do administrador. A GOV-01 concede uma exceção para este sprint. Antes de concluir, confira o diff do README. Se tiver introduzido alteração sem autorização, retire apenas sua própria mudança e preserve as de terceiros.

O AGENTS.md também é protegido. Mudanças de governança exigem autorização expressa, separada dos sprints funcionais. Use versionamento semântico e altere a versão somente com aprovação. Em releases, mantenha versão, changelog e diagnóstico da API alinhados.

Entregue um relatório final com objetivo, alterações, arquivos, testes e resultados, SHAs locais, riscos e pendências, checklist funcional relevante e parecer de prontidão para promoção. Consolide as evidências em vez de emitir relatórios intermediários repetitivos.
