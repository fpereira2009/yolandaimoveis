# Histórico de alterações

Todas as mudanças relevantes deste projeto são documentadas neste arquivo.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões segundo [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

Nenhuma alteração pendente registrada.

## [4.16.3] - 2026-12-11

- Destaca a miniatura arrastada em Terracota suave e o destino em Musgo suave. O destaque some ao soltar ou cancelar, preserva as dimensões dos cartões e respeita a preferência por movimento reduzido.

## [4.16.2] - 2026-12-10

- Alinha destaque, anterior, próximo e remover numa única linha, preservando a largura e as colunas da galeria. A própria miniatura continua disponível para arrastar com mouse ou toque.

## [4.16.1] - 2026-12-10

- Compacta os controles da galeria em botões de 44 × 44 px. A estrela indica a foto de destaque, e o ícone de arraste ou a própria miniatura permitem reordenar o álbum com mouse ou toque.

## [4.16.0] - 2026-12-10

- Numera as fotos da galeria, identifica as quatro que compõem o card do Instagram e permite ordenar por setas, destaque ou arraste.
- Salva a ordem e a capa em uma única transação de metadados. A galeria do CRM, a Vitrine, a ficha pública e o card usam a mesma ordem. A operação de ordenação preserva os objetos do R2 e dispensa migrations.
- Bloqueia a exportação de imóveis sem fotos e mantém a capa e a sequência do álbum ao exportar com até três miniaturas.

## [4.15.9] - 2026-12-10

- O botão «Enviar no WhatsApp» dos artigos abre o seletor de destinatário para compartilhar com terceiros e preenche a mensagem com o título e a URL canônica do artigo. O botão «Conversar sobre este tema» continua direcionado à corretora.

## [4.15.8] - 2026-12-08

### EXP · Prateleira

- Estabiliza a verificação de hover do filtro Comprar no Chromium aguardando a transição CSS e conferindo a cor final, a área de toque e a responsividade.

### EXP · Clientes, Inteligência Web e mídia

- Alinha os cinco filtros de relacionamento de Clientes em uma única faixa, com alvos de toque de pelo menos 44 × 44 px.
- Recolhe as seções secundárias da Inteligência Web por padrão e preserva os estados de ordenação e de resposta. A ação Expandir tudo fica sempre visível, as seções usam títulos em terracota e Exportar PDF abre diretamente o relatório completo.
- Remove a ação individual para imagens órfãs. A exclusão de imóveis e artigos limpa mídia sem referência ativa e preserva registros de limpeza quando necessário. O procedimento para TESTE e PRD está em `docs/sanitizacao-de-imagens-orfas.md`.

### Sprint 4.15.7 · Ações do Meu dia

- Remove Reagendar do card prioritário e da fila. Empilha as ações disponíveis à direita, com 8 px de intervalo, ícones Lucide e alvos de toque de pelo menos 44 × 44 px.
- O Funil e Clientes mostram «Chamar no WhatsApp» e oferecem ligação somente abaixo de 768 px.
- O filtro «Sem leads ativos» usa os mesmos vínculos do contador de Clientes. O formulário permite salvar Próxima ação em branco.
- Os rodapés dos cards do Funil e de Clientes alinham WhatsApp, telefone no mobile, ação principal e edição ou detalhes em uma linha. Os atalhos de contato usam ícones nos cards e mantêm os rótulos nos detalhes.

### Sprint 4.15.6 · Ícones e disponibilidade das ações do Meu dia

- Adiciona ícones locais aos botões de visita, retorno, reagendamento e detalhes do lead. A grade mantém os alvos de toque e fica mais compacta à direita no desktop.
- Oculta ações indisponíveis no card prioritário. Reagendar exige primeiro contato registrado, tanto no Meu dia quanto na API.
- A Fila de prioridades reutiliza os ícones do card e empilha Retomar e Abrir lead com 8 px de intervalo. Reagendar aparece abaixo quando houver primeiro contato registrado.

### Sprint 4.15.5 · Ações do lead prioritário

- Usa uma grade 2×2 exclusiva no card Comece por aqui. No desktop, as duas linhas mantêm as ações alinhadas na coluna do card.
- Usa «Registrar visita» no botão, na dica e no título do modal. O topo do Meu dia mantém a saudação, o resumo e a ação de sair no mobile.
- Valida o card servido pelo simulador local com os arquivos atualizados após reiniciar o Wrangler.

### Sprint 4.15.4 · Captação, Meu dia e carregamento de fontes

- Limita o detalhe do imóvel e a mensagem da captação a 500 caracteres no formulário e na API. O CRM mantém os textos completos no histórico e usa um resumo nos campos com limite de 200 caracteres.
- Destaca a última ocorrência nos cartões de Imóveis, Blog e Depoimentos com cor, borda e peso tipográfico, preservando os tamanhos de fonte.
- Corrige a saudação do WhatsApp em Registrar retorno, inclusive para leads sem nome informado.
- Carrega Google Fonts sem bloquear a inicialização do CRM e usa as fontes de fallback dos tokens quando a rede externa falha.
- Organiza as quatro ações do lead prioritário em grade 2×2 no mobile, encurta o botão para «Registrar visita» e remove o rótulo profissional duplicado do topo do Meu dia.

### Sprint 4.15.3 · Vitrine e Meu dia

- Após registrar interesse e encaminhar ao WhatsApp, a Vitrine fecha os detalhes do imóvel e volta à raiz.
- Meu dia mantém Retomar e Registrar retorno acessíveis ao toque e abre os detalhes do lead sobre a própria tela. O Acervo prioriza os indicadores, a fila atualiza o texto de qualificação e a agenda ocupa a coluna antes compartilhada com o resumo do funil.

### Sprint 4.15.2 · Contadores operacionais do menu

- O menu mostra retornos vencidos de leads ativos no Funil, clientes únicos com lead ativo no CRM, imóveis disponíveis ou reservados e artigos publicados fora do arquivo.
- A sidebar e a navegação inferior usam os mesmos contadores. Valores zerados ou indisponíveis ficam sem badge.
- Alinha os testes à vigência homologada dos Termos e valida a importação versionada dos tokens.
- Mede as linhas de texto dos CTAs da Prateleira sem contar o ícone decorativo e verifica se o rótulo cabe no botão.
- Executa os arquivos da suíte Node em série para evitar disputa entre instâncias Chromium. O teste de Imóveis mantém o timeout e isola a rede externa.

### Sprint 4.15.1 · Card exportado

- Alinha o texto terracota à tipografia dos detalhes da vitrine e usa os mesmos ícones para os atributos do imóvel. Exibe apenas os atributos informados, preservando zero vagas quando explícito.
- Simplifica o rodapé do JPEG 1080 × 1920, amplia a linha de contato e usa o ícone Lucide Send no selo «Mais detalhes».

### Sprint 4.15.0 · Meu Dia

- Remodela o Meu Dia em sete blocos e aplica a hierarquia visual do protótipo. A fila explica os critérios de prioridade e oferece os filtros Todos, Visitas e Retornos, preservando a numeração original.
- Separa a agenda de visitas do pulso do funil, reaproveita os fluxos de agendamento e retorno e exibe a contagem móvel de 24 horas no KPI de novos leads.
- Consolida imóveis, blog e depoimentos em três cartões com atalhos para os módulos de gestão. A revisão foi validada em EXP com dados sintéticos, sem migrations.

### Ajustes de layout 4.14.0 · 2026-12-06

- O card de Instagram volta a usar o logo oficial e amplia as faixas de cabeçalho e rodapé para melhorar a leitura.
- O card 1080 × 1920 para Instagram exibe a capa e até três fotos quadradas da galeria, com recorte proporcional e uma capa ampliada quando o imóvel tem apenas uma foto.
- A Inteligência Web omite identificadores internos de requisitos na tela, no glossário e nas exportações A4.
- O glossário de RF-19 e RF-20 apresenta quatro definições em acordeão acessível e mantém o conteúdo integral nas impressões A4 Resumo e Completo.
- A Seção 5 identifica a revisão dos assets do CRM, exibe o código YTI quando o título público está ausente e formata a razão Leads/Views com duas casas decimais.
- Portfólio e Operação Comercial reúne Top 10, alertas R2, estoque e fluxo de leads, últimos registros sem PII e indicadores de SLA em horas corridas.

- Inteligência de Mercado e Oferta separa fotografia do estoque, cinco dimensões de busca e demanda reprimida. Mantém o alerta independente do D1 e explicita R2, amostra e fórmula do score.

- Retenção e Engajamento Editorial reúne recorrência, coortes maturadas, volumes por artigo com ID sanitizado, CTAs por origem e depoimentos identificados como sintéticos quando aplicável.

- Comportamento e Origem reúne a jornada de volumes, a eficiência agregada e os indicadores laterais, com aquisição por canal, origem/mídia principal e classificação sem atribuição fictícia no D1.

- KPIs exibem a contagem do período anterior e sinalizam quedas com seta vermelha e altas com seta verde, inclusive no PDF A4.

- Visão Executiva com semáforo comentado, comparação de períodos, três frases de leitura e dez KPIs responsivos com fonte e variação.

- Painel com estados por fonte e prazo do cache, semáforo textual e versões exibidas somente com evidência. A razão agregada fica separada da atribuição por sessão.
- Aquisição explicita cobertura, coortes mostram janela e amostra e depoimentos sintéticos ficam identificados no EXP. Estoque tem carimbo próprio e o CRM destaca pendências de primeiro contato acima de 24 e 48 horas.
- Revisão das tabelas responsivas e da impressão A4. Recuperação por reversão local do commit, sem nova migration.

## [4.14.0] - 2026-12-04

- Atualiza a qualidade do logo estático e inclui suas variantes PNG e SVG em `public/img/`.

- Módulo de Inteligência Web em rolagem única. Compara períodos completos de 7, 30 ou 90 dias, separa conversões D1 de interações GA4 e apresenta aquisição, recorrência, demanda, eficiência, operação e SLA.
- Relatórios A4 em dois modos. A API autenticada retorna métricas agregadas e registros sem dados de contato. Cache GA4 de 30 minutos com a migration 0013 existente. EXP usa dados sintéticos e bloqueia consultas GA4.
- A atribuição de canal de leads depende de dados persistidos. O campo atual registra apenas Site, Painel ou CRC. Canais e origem/mídia mostram a atribuição como indisponível.
- Recuperação local por reversão do commit e reinício da instância EXP. Sem nova migration ou alteração externa.

## [4.13.20] - 2026-12-04

- Na vitrine, um artigo isolado conserva a largura de um cartão no notebook. A capa na leitura fica centralizada em 16:9 e limitada a 576 px de largura.
- A logo do Salvar Card 9:16 passa de 60 para 68 px de altura, dentro da faixa de 82 px.

## [4.13.19] - 2026-12-04

- O card 9:16 usa faixas institucionais compactas, foto de 980 × 780 px e até quatro linhas da descrição abaixo do preço. O selo Mais detalhes mantém uma área livre acima do rodapé.
- O cartão branco termina 32 px antes do selo, ancora os indicadores com 36 px de respiro inferior e permite até seis linhas de descrição.

## [4.13.18] - 2026-12-04

- Salvar Card exporta um JPEG vertical de 1080 × 1920 para Stories, com foto em recorte centralizado e espaço para o adesivo de link «Mais detalhes».
- Os botões de compartilhamento e contato dos artigos seguem os modelos Enviar pelo WhatsApp e Conversar diretamente com a Iêda da vitrine.

## [4.13.17] - 2026-12-04

- A leitura de artigos usa o botão Terracota do contato da vitrine e o padrão de «Quero começar» nos controles de compartilhamento.
- Os dois botões de WhatsApp do artigo exibem o ícone verde com balão e telefone em traço branco.

## [4.13.16] - 2026-12-04

- O editor do Blog inicia fechado e volta à lista após salvar ou publicar com sucesso. Erros preservam o formulário e o rascunho criado para carregar imagens mantém o editor aberto.

## [4.13.15] - 2026-12-04

- Separa o arquivo público em /blog/arquivo e padroniza o recorte das capas nas duas listagens.

## [4.13.14] - 2026-12-04

- Adiciona a migration 0017 e limita a fila do Blog a nove publicados ativos, com arquivamento automático, arquivamento manual e republicação no CRM.
- Adiciona arquivo público com pesquisa sem distinção de acentos, filtros e paginação. Artigos arquivados mantêm a URL e o sitemap.
- Inclui a origem arquivo na telemetria de cliques sem enviar termos de busca.

## [4.13.13] - 2026-12-04

- Padroniza o acesso à lista de artigos com o filtro Comprar e as setas do Blog com as de Depoimentos.

## [4.13.12] - 2026-12-04

- Restaura a saudação de Meu dia a partir do cabeçalho do CRM e renova as URLs dos scripts para carregar o editor visual atualizado.
- Adiciona aliases de leitura para as listagens privada e pública do Blog e verifica sintaxe e erros de inicialização do CRM.

## [4.13.11] - 2026-12-04

- Adiciona edição visual nativa ao corpo dos artigos, com comandos de formatação, colagem sanitizada e sincronização do Markdown e da prévia lateral.

## [4.13.10] - 2026-12-04

- Expande a prévia do editor de artigos até o fim da coluna em Areia no desktop, com rolagem interna e limite de 70% da altura da janela no mobile.

## [4.13.9] - 2026-12-04

- Separa o gerenciamento de fotos da inserção no texto e da escolha da capa, com barra de ferramentas em uma linha e bloco Detalhes Finais.
- Permite renomear, legendar e excluir fotos. A exclusão registra os arquivos como órfãos para limpeza manual e retorna o artigo a rascunho se a foto era sua capa publicada.

## [4.13.8] - 2026-12-03

- Confirma o salvamento de rascunhos antes do upload, mostra miniatura otimizada antes do envio, destaca a opção de vitrine e limita a altura da prévia do artigo.
- Numera linhas selecionadas em sequência e continua listas no editor de artigos.

- Move envio, capa e biblioteca de imagens dos artigos para um modal do CRM, preservando a edição ao fechar.

- Compacta o cabeçalho do CRM e reorganiza o editor de artigos. Destaca artigos na lista, concentra a exclusão no editor e oferece apenas imóveis disponíveis ou reservados para novos vínculos.

- Reduz levemente a tipografia do corpo dos artigos e centraliza as legendas cadastradas da capa e das imagens internas em itálico.

- Padroniza os filtros de categoria do blog com os estados dos filtros de imóveis e remove o sublinhado do link de retorno da listagem.

- Exibe somente o conteúdo textual dos cartões de Leia também na página do artigo, preservando as capas na vitrine e na listagem do blog.

## [4.13.7] - 2026-12-03

- Alinha filtros e coluna de leitura do blog público à vitrine. Reutiliza o cartão editorial em Leia também e habilita os cartões e o modal completo da vitrine nos imóveis relacionados.

## [4.13.6] — 2026-12-03

- Ações de detalhes dos imóveis com texto branco sobre Musgo no modal e na ficha SSR.
- Blog da vitrine com novo cabeçalho, carrossel e cards. A seção aparece a partir de um artigo publicado.

## [4.13.5] — 2026-12-03

- Filtros detalhados recolhidos por padrão, com finalidades e contador sempre visíveis.
- Botão flutuante circular de 56 px e balão branco sem monofone e rodapé compacto compartilhado pela vitrine e pelo blog.

## [4.13.4] — 2026-12-02

- Rótulos de Diferenciais, Depoimentos e Como funciona seguem a mesma estrutura e escala de Proprietários, em caixa alta e Terracota de alto contraste.
- Hero com três cards de credenciamento, cidades atendidas e atendimento presencial ou por videochamada, com ícones SVG locais e grade responsiva.
- FAQ centralizado com oito acordeões, chevrons e card de apoio por WhatsApp. CTA final em Musgo, com ações Terracota e Branca.

## [4.13.3] — 2026-12-02

- Vitrine com hero e textos revisados, filtros recolhíveis, chevrons compartilhados e WhatsApp flutuante só com ícone. Depoimentos com autoria na base e captação com textos atualizados. Paleta das páginas públicas e CRM vinculada aos tokens compartilhados. Sem migrations.

## [4.13.2] — 2026-12-02

- Tokens compartilhados de paleta, fontes, escalas, bordas, sombras e alvos de toque. Vitrine, CRM, páginas institucionais e SSR carregam os mesmos tokens. O CRM usa o Tailwind pré-compilado. Sem migrations.

## [4.13.1] — 2026-12-02

- Blog público com a escala tipográfica da vitrine e da ficha de imóvel, contêiner e respiros compartilhados, e controles com alvos de 44 px e contraste ajustado.

- Meu dia, Blog e Inteligência Web agora seguem a escala compacta de títulos, controles, formulários e tabelas do CRM. Os cartões usam espaçamento uniforme e os controles preservam a área de toque de 44 px. Sem migrations.

## [4.13.0] — 2026-12-01

- Layout do protótipo aplicado à listagem, ao artigo público e ao workspace de Blog do CRM, com abas, contadores, tabela responsiva e editor com validação e prévia ao vivo.

- FAQ com sinais de abertura e fechamento em Terracota. Páginas do blog com navegação e rodapé da vitrine, saudação da Iêda, compartilhamento no topo e imóveis relacionados com ficha direta.
- Editor de artigos do CRM com colagem formatada, ações separadas de rascunho e publicação, diálogo de upload, biblioteca, associação de imóveis e preenchimento automático dos campos SEO.
- O rodapé lista apenas as cidades da região de atuação, em uma frase, com Penedo identificado como distrito de Itatiaia.
- Contador SSR da carteira, mínimo de três depoimentos ou artigos na home, aviso no CRM e navegação da vitrine revisada.
- Diferenciais, etapas do atendimento, FAQ com FAQPage e CTA final. Os botões do CTA têm dimensões iguais e texto de 14 px, com Ver imóveis disponíveis em Terracota. No mobile, a prateleira Como Funciona mostra 1,15 bloco em cartões mais largos e baixos. Botões secundários seguem Limpar filtros. O FAQ tem sinais de expansão e ocupa 75% no desktop. As etapas usam blocos chevron com encaixe no desktop, espaço de 10 px no mobile e numeração em marca d’água Musgo atrás do texto. As prateleiras da vitrine ocultam a barra de rolagem e mantêm os gestos, setas e encaixe. Atendimento por WhatsApp com hora marcada.
- Consentimento explícito antes de carregar GTM ou empilhar analytics. Preferências locais versionadas, revogação e política de privacidade atualizada.
- Otimização de fotos compartilhada entre Imóveis e Blog, com WebP e fallback JPEG para o par completo.
- Blog editorial no CRM, categorias, Markdown seguro, mídia isolada em `blog/`, páginas SSR, API pública e sitemap.
- Contrato de analytics v9 com parâmetros validados e testes de privacidade.

### Referência visual

- Cores de superfície e borda: Areia `#F5F2EB`, Areia quente `#FCFBF8`, borda `#E5DFD3`, branco e tons opacos derivados. Musgo `#2C4A3E`, claro `#3B6152`, escuro `#1E352C` e suave `#EAF0ED`. Terracota `#C86D51`, hover `#B55C41` e suave `#F8EBE7`. Carvão `#232825`; WhatsApp `#25D366`.
- Tipografia: Plus Jakarta Sans em títulos e botões, Inter no corpo e metadados, Caveat exclusivamente no texto citado. Tamanho mínimo de 15 px no corpo e 12 px em texto secundário.
- Contêiner `max-w-7xl`; seções `py-12 sm:py-16 px-4 sm:px-6 lg:px-8`; âncoras com 5 rem; `space-y-6`; grades e lacunas de 4 a 8 unidades; carrosséis com 8 a 16 px; alvos de 44 px.
- Breakpoints Tailwind `sm` 640 px, `md` 768 px, `lg` 1024 px, `xl` 1280 px e `2xl` 1536 px. Ações de consentimento empilham abaixo de 600 px.
- Raios `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl` e `rounded-full`. Sombras `soft` (0 10px 30px -10px, Musgo 8%), `card` (0 4px 20px -2px, Musgo 7%), `float` (0 12px 28px, WhatsApp 34%) e sombras Tailwind padrão.
- Componentes: seção delimitada, rótulo/H2/subtítulo, cartão branco e bordado, CTA primário e secundário, controles de carrossel com encaixe, acordeão de abertura única e ícones Lucide locais.

### Dados e promoção

- O endpoint `GET /api/depoimentos` e a migration `0015_clients_depoimento.sql` já pertencem à 4.12.0.
- A migration incremental `0016_blog.sql` cria tabelas de artigos, categorias, imagens e registros de órfãos. A aplicação anterior continua compatível com as adições. Os objetos em `blog/` ficam no bucket configurado por ambiente, com registro de órfãos para remoção manual. A promoção e a aplicação em D1 remoto dependem de autorização própria.

- Mede a navegação horizontal estabilizada em depoimentos e nas filas de imóveis. Os eventos enviam direção validada e dispensam texto livre ou dados pessoais.

- Recolhe os campos de depoimento ao abrir a edição do cliente e concentra a limpeza na edição do cliente. O botão de edição alterna entre Incluir, Mostrar e Recolher depoimento. A tag Depoimento no site vem após a tag de atividade no cartão.
- Reposiciona os depoimentos entre Sobre e Anunciar, adota os controles do carrossel de imóveis e exibe um cartão completo e 15% do seguinte no mobile quando há mais de um depoimento. A partir de 768 px, exibe três cartões completos e 15% do quarto quando há mais de três depoimentos. O texto citado usa fonte manuscrita e fica à esquerda, com o nome à direita e o conjunto centralizado na vertical.

## [4.12.0] — 2026-11-30

- Adiciona ao CRM edição, autorização e filtro de depoimentos. A exclusão do cliente limpa o conteúdo e os campos de autorização.
- Exibe na home até 12 depoimentos autorizados com nome abreviado, navegação acessível e eventos sem conteúdo pessoal. A política de privacidade informa como solicitar a remoção.
- A migration incremental `0015_clients_depoimento.sql` vem após a `0014` e preserva clientes e vínculos existentes. Cadastros existentes começam sem autorização.
- Para recuperação após a aplicação da migration, o código anterior pode voltar a operar com as colunas adicionais presentes. Preserve a migration e os dados para eventual retomada.

## [4.11.10]

- Carrega o manifesto do CRM com credenciais e captura cedo a oferta de instalação do PWA.

## [4.11.9]

- Ajusta a proporção de Contato Feito, compacta Editar nos cartões de imóveis, padroniza o seletor de status e separa a variação do subtítulo na Jornada do Cliente.

## [4.11.8]

- Usa apenas ícones nos atalhos de contato do CRM, documenta os controles com títulos, mantém Mover Etapa e Contato Feito em linha única e posiciona Editar à direita nos cartões de clientes.

## [4.11.7]

- Restaura o padrão claro → Musgo dos botões, reforça o contraste em cards com follow-up atrasado e exibe Ligar somente no mobile.

## [4.11.6]

- Unifica a tipografia do CRM, exige seleção explícita do resultado de retorno e padroniza os atalhos de contato com inversão de cor ao pressionar e ligação disponível no smartphone.

## [4.11.5]

- Refina os modais de visita e retorno, os alertas e os controles do CRM. Usa primeiro nome na saudação, move Status no Funil / CRM para Meu dia e alinha os títulos da Jornada do Cliente.

## [4.11.4]

- Corrige o modo de redirecionamento e o timeout das chamadas OAuth2 e GA4 no Cloudflare Workers e acrescenta detalhes sanitizados às falhas de transporte.

## [4.11.3]

- Padroniza a troca JWT por token OAuth2 do GA4 e distingue recusas HTTP de falhas de rede com diagnóstico sanitizado.

## [4.11.2]

- Normaliza as credenciais do GA4, isola falhas de dimensões opcionais e exibe diagnóstico sanitizado de OAuth2 e dos relatórios nativos.

## [4.11.1]

- Ajusta a integração da Inteligência Web com OAuth2 e GA4 Data API v1beta, com aliases de eventos, cache D1, atualização forçada e fallback com diagnóstico sanitizado.
- Usa contatos agregados do D1 para avaliar a eficiência dos anúncios e reaproveita o cache semanal em Meu dia.

## [4.11.0]

- Consolida a Inteligência Web V3 da 4.10.0 com o Meu dia V2, incluindo a contagem de imóveis disponíveis e reservados e a restauração dos ícones do CRM.
- Meu dia V2 com prioridades determinísticas, agenda, insights, ações de atendimento e modo offline somente leitura.
- Migration incremental `0014_meu_dia_v2.sql` validada no D1 local. Leads históricos continuam com os novos campos vazios.

## [4.10.0]

- Inteligência Web com cartões de Vitrine e Captação no mobile e PDF A4 multipágina com listas completas e glossário expandido.

- Removidos os botões de cópia para WhatsApp e de mensagem de captação da Inteligência Web. O PDF A4 e os cartões informativos de captação continuam disponíveis.

- Inteligência Web V3 (Sprint A): Usuários, glossário no rodapé, selo de ambiente, amostras pequenas, perdas e taxas por evento, legendas Venda/Locação e Semáforo Geral.

- Inteligência Web em página única com resumo de três frases, semáforos, ações para hoje, dados do funil comercial e exportação agregada para PDF A4 e WhatsApp.

- Relatório de Inteligência Imobiliária em uma página A4, com KPIs por jornada, gráficos, tabelas e ações comerciais. Instalação PWA no rodapé de Meu dia quando elegível.

- Meu dia e relatórios com a identidade visual do Funil de Vendas, sidebar fixa no desktop e barra inferior rolável no mobile. O submenu Inteligência Web reúne as quatro páginas de performance da vitrine.
- Meu dia com agenda e indicadores do D1 e terminologia CRM na interface.
- App instalável com manifesto e service worker sem cache de dados ou tratamento de autenticação.
- Relatórios Visão, Funil, Demanda e Vitrine com períodos de 7, 30 e 90 dias e visualização executiva para PDF A4.
- Removidos importação e exportação CSV do CRM, resolvedores de imagens externas e referências legadas a planilhas no catálogo.
- Cache agregado GA4 por propriedade e intervalo, com migration incremental 0013 e atualização controlada.
- Ambiente Wrangler isolado para homologação com dados sintéticos em localhost.

## [4.9.0]

- Home com marco semântico de conteúdo principal e contraste reforçado. As filas fora da área visível têm layout adiado, e os controles medem a rolagem após o layout. A ficha SSR pré-carrega a foto principal adequada à largura de tela e usa a versão original ao ampliar.
- “Ver Detalhes” abre o modal acessível da vitrine no celular e no desktop. O link mantém a ficha SSR como destino para acessos diretos, nova aba e navegação sem JavaScript.
- Faixa de preço com máscara brasileira de milhar e conclusão pelo teclado móvel. O botão Limpar filtros fica no fim do painel.
- Vitrine agrupada por tipo, com contadores e filas horizontais. Selecionar um tipo mantém a grade padrão. A home inclui links de imóveis no HTML para navegação sem JavaScript.
- Acesso ao CRM no rodapé, abertura direta de fichas no celular e filtros por faixa de preço.
- Contraste de texto e botões, foco no modal e zoom na galeria da ficha.
- CSS local na ficha, scripts diferidos e priorização de imagens principais.

## [4.8.0]
### Added
- Página 404 e testes SEO.
- Descrição pública automática quando não houver texto personalizado.
- Migration 0012: novos slugs sem 0-quartos; URLs existentes preservadas e redirecionamento 301 após edição.
### Changed
- Metadados da home e schema de imóveis; suíte Node consolidada.
- COR-09: iconografia SVG para as características dos imóveis em cards, modal e ficha SSR, com rótulos acessíveis e preservação das regras da COR-08.
- COR-10: diretriz permanente Mobile First, cabeçalho de detalhes antes da galeria, compartilhamento abaixo à direita e características em uma única linha, com preservação dos controles, conteúdo comercial e acessibilidade.
### Fixed
- Singular/plural, atributos zero e breadcrumb; vagas de garagem permanecem explícitas inclusive quando zero.
- Descrições sem conteúdo visível usam o fallback compartilhado entre vitrine e ficha. Descrições personalizadas e o valor administrativo são preservados.
- COR-08: cards, modal, ficha SSR e SEO padronizam Área, Quarto(s), Banheiro(s) e Vaga(s), com formatação brasileira. Características desconhecidas ficam ocultas, substituindo “Consultar”. Área, quartos e banheiros com valor zero ficam ocultos e zero vagas continua explícito.
- COR-08 (RN-07): a descrição automática usa “Consulte Iêda Holanda” sem artigo nem vírgula, preservando as descrições personalizadas.
- COR-08: a vitrine normaliza respostas legadas e reaproveita o catálogo local compatível em falhas de rede. Contagens em texto são validadas antes da conversão para impedir arredondamento de frações.
- COR-08: respostas e snapshots incompatíveis são rejeitados. O cache só é atualizado após a renderização e falhas recuperam o catálogo válido sem renovar o timestamp. Strings com um único separador, 1–3 algarismos iniciais sem zero à esquerda e exatamente três algarismos finais são rejeitadas como ambíguas. Números JSON válidos e zero vagas continuam aceitos.
- O `BreadcrumbList` usa a origem canônica da ficha em Preview e produção. O diagnóstico autenticado acompanha a versão `4.8.0`.
- O modal renderiza formatação HTML legada com tags permitidas sem atributos e continua aceitando Markdown.
- A entidade de espaço não separável sem ponto e vírgula é reconhecida pelo fallback de descrições vazias.
- A migration 0012 foi aplicada em 26/11/2026 no D1 yolanda-crm-dev, compartilhado entre DEV e TESTE. Os seis slugs, os triggers e o índice único foram validados, a verificação de integridade referencial ficou sem violações e os nove testes de consulta em TESTE passaram. A atomicidade em caso de falha remota não foi testada. A produção permanece intocada.
- O gerador de sincronização de Preview aceita snapshots compatíveis com os schemas 0009 e 0012, exclui aliases de mídia, preserva slugs de origem e separa a contagem de imagens da de objetos R2. A cópia inclui miniaturas e compara SHA-256 entre origem e destino.

### Validação e recuperação
- No Pages Preview, verificar HTTP 404 real, `/app`, `/app/`, assets, home, fichas, CRM e Analytics. O arquivo `404.html` na raiz altera o fallback de SPA do Pages. O schema usa GoodRelations `LeaseOut` para locação e Open Graph reutiliza o logo.
- A migration 0012 preserva slugs existentes e mantém metragem para Comercial e Terreno. A validação histórica conferiu os dois triggers e o índice `uq_properties_slug`.
- Em falha futura de migration, mantenha a pausa nas escritas e consulte histórico, schema, slugs e integridade referencial. Se houver divergência, avalie restauração via D1 Time Travel sob aprovação específica, considerando as escritas posteriores ao ponto de retorno. Confira triggers e índice antes de liberar escritas.

## [4.7.9]
- Busca e filtros enviam finalidade, tipo, localização, quartos, indicador de busca, contagem de resultados e ausência de resultados com validação dos valores. O contexto é zerado nos demais eventos. O texto livre da busca fica fora do payload.
- Ajustado o carregamento do GTM na home e acrescentada regressão de Analytics.

## [4.7.8]
### Analytics e conversões
- Centralizados os eventos `property_view`, `whatsapp_click`, `lead_whatsapp`, `owner_lead`, `property_share`, `property_search`, `property_filter` e `lead_error`. `phone_click` estava previsto no módulo, sem link `tel:` identificado na vitrine à época.
- `property_code`, `property_name`, `property_type`, `property_city`, `property_neighborhood`, `property_price`, `property_purpose` e `contact_origin` compõem o contexto conforme o evento. Valores nulos limpam contexto anterior. Nomes de pessoas, telefones, mensagem, URL de saída e texto livre ficam fora de GA4.
- `lead_whatsapp` e `owner_lead` representam atendimentos registrados com HTTP 201, inclusive repetidos. Falhas e honeypot HTTP 200 ficam fora das conversões. `whatsapp_click` mede interação e `property_share` mede intenção de compartilhar.
- A nota original previa homologação de disparo único por ação no GTM, ausência de contexto residual em links institucionais, associação do contato no CRM, validação de falhas e uso do DebugView em desktop e dispositivos móveis. O plano de isolamento por hostname usava um destino GA4 por ambiente e excluía hosts desconhecidos. A revisão de publicação do container era uma etapa externa ao pacote.
- Evidência histórica: sintaxe e teste dedicado passaram. Naquele snapshot, as regressões antigas de SEO e WhatsApp também falhavam na base, por expectativa 404/503 e ausência do changelog. A proposta não foi homologada em navegador ou GTM nessa rodada.

## [4.7.7]

### Added
- Seleção de imagens HEIC/HEIF, além de JPEG, PNG e WebP, quando decodificáveis pelo navegador.
- Mensagem de erro para HEIC não suportado no navegador.

### Changed
- Geração local de JPEG 80%, lado maior até 1600 px, sem ampliação.
- Miniatura JPEG 80%, lado maior até 480 px.
- Endpoint multipart aceita JPEG ou WebP, com principal e miniatura no mesmo MIME.

### Fixed
- Remoção da dependência de WebP na conversão local de imagens.
- Persistência de extensão e Content-Type corretos em R2, sem migração D1.
- Compatibilidade de leitura de arquivos legados WebP preservada.

- O nome informado passou para o início da mensagem de interesse. O hotfix de upload não requeria migration.

## [4.7.6]
- Corrigida a referência ao container de Analytics na home.

## [4.7.5]
- Instrumentadas intenção de contato e visualização de imóveis na vitrine.

## [4.7.4]
- Corrigidas as tags do Google na página pública.

## [4.7.3]
- Adicionada a integração inicial do Google Analytics na home.

## [4.7.2]
- Substituído o carregamento externo do Lucide na home por renderer local com 16 ícones e atribuição de licença. Favicon e ícone Apple passaram a ser locais e o avatar público já otimizado foi reaproveitado.
- O aplicador verifica a base 4.7.1 e referências esperadas, recusa `main` e salva backup em pasta temporária. O escopo da entrega original era home e vitrine.
- O comparativo Lighthouse usa três execuções Mobile Navigation nas mesmas condições e mede a mediana. A referência 4.7.1 registrava Performance 78, FCP 1,6 s, LCP 3,0 s, TBT 620 ms e CLS 0,065. As metas originais de LCP próximo de 2,5 s e Performance de 90 dependiam de medição após deploy.

## [4.7.1]
- Compilação local de Tailwind para a home, Lucide adiado e imagens institucionais WebP responsivas. Tipografia, layout, rotas SSR e contratos de mídia foram preservados.
- As verificações de Preview cobriam CSS local, imagens e carregamento adiado, interações da vitrine e ausências de erros no console. Lighthouse compara FCP, LCP, TBT, CLS, transferência de imagem e bloqueio de renderização. INP real requer medição em campo.

## [4.7.0]

### Adicionado
- Variantes de fotos WebP principal até 1600 px, miniatura até 480 px.
- Persistência D1 de `thumb_key` e dimensões reais para `srcset` e CLS.
- Upload multipart validado no Worker, com compatibilidade binária legada.
- Chaves UUID imutáveis, Cache-Control explícito no R2 e autorização dos dois formatos pelo D1.
- Migração local R2->WebP com hash, HEAD, idempotência e geração offline de SQL CAS.
- Verificação de acervo após o update e limpeza adiada por sete dias com confirmação explícita.
- Patch SSR opcional, fail-closed, preservando o código SEO da branch de desenvolvimento atual.
- Testes locais de mídia e conversão, e ferramenta para baseline PageSpeed mobile.

### Compatibilidade
- Rotas de API atuais, bindings DB/MEDIA_BUCKET e políticas de autenticação.
- Paleta, tipografia, estrutura HTML, conteúdo de anúncios e fluxo de edição do CRM.

### Plano histórico de homologação
- Conferir contra o projeto atual 4.6.3 em dev/teste; o snapshot de API do pacote é 4.5.3.
- Aplicar migration 0011 apenas no Preview antes do deploy do novo código de mídia.
- Repetir testes no Cloudflare Preview e testar URLs SSR e imagem no smartphone.
- Compilar Tailwind e remover CDN somente em segundo PR com regressão visual aprovada.

- A proposta previa `srcset` no SSR, validação do acervo antes de trocar referências, preservação de URLs por aliases e limpeza de objetos antigos em janela posterior, com aprovação. O baseline PageSpeed e a compilação Tailwind eram etapas separadas.

## [4.6.2]
- Sitemap dinâmico disponibilizado em Preview e Production, com `X-Robots-Tag: noindex` em Preview. Fichas ativas passaram a ser indexáveis em Production. Imóveis ausentes preservaram HTTP 404 e `noindex`. Hotfix restrito às Functions, com migrations 0009 e 0010 como pré-requisitos de schema.
- Complemento de metadados para a listagem imobiliária e para a home.

## [4.6.1]
- Ajustes de textos e botões e inclusão de Kitnet no dropdown de tipo de imóvel.

## [4.6.0]

### Compatibilidade histórica

- `public/index.html`: todo o layout, textos institucionais, paleta, fontes e seção de Resende.
- `public/app/index.html` e `public/js/crm-properties.js`: hotfix do dropdown Tipo, seis opções e preservação de valores antigos.
- `public/js/vitrine-app.js`: cards com links existentes, modais, galeria e CTA WhatsApp.
- `functions/_shared/api/`: contratos de imóveis, leads, clientes, serialização, contatos e API de vitrine.
- `functions/_shared/access-auth.js` e `wrangler.toml`: Access/JWT e segregação de ambientes D1/R2.
- `migrations/0001_init.sql` ... `0009_public_url.sql`: histórico intacto.

### Atualizado ou adicionado

- `0010_seo_slug_4_6_0.sql`: coluna `slug` única, backfill e triggers; Comerciais e Terrenos usam m².
- SSR de detalhes mais completo, mantendo identidade visual, sem reconstruir home ou CRM.
- OG/canonical/JSON-LD e galeria R2 no HTML inicial.
- Páginas de imóvel com resposta 200/301/404/503, Preview noindex e robots.
- Sitemap dinâmico do Preview; links cards usam a API já existente da 4.5.5.
- Scripts offline de clonagem D1 Production (somente leitura) → Preview e transferência de fotos R2.
- Testes de regressão. Corrigido apenas o *teste* de hotfix que tinha regex incompatível com CRLF do Windows; arquivos funcionais do hotfix mantidos.

### Estado ao preparar a release

- Nenhuma aplicação remota de migrations, limpeza de Preview ou cópia de fotos foi executada.
- Antes da futura promoção para `main`, decidir a ativação do SSR e das regras de indexação em Production e aplicar migração correspondente no D1 de Production com plano de rollback.

- O ajuste visual trouxe o cartão compacto da 4.5.5 à ficha SSR, com galeria 16:9 e os IDs originais de formulário e compartilhamento. A vitrine preservou clique normal no modal com `pushState` e `href` canônico para abertura direta, nova aba e rastreamento.
- A revisão do sincronizador passou a selecionar registros ativos e imagens correspondentes, preservando IDs e validando vínculos no clone SQLite. O procedimento vigente está no README.

## [4.5.5]
- Base visual da vitrine e do modal preservada pela integração SSR. O dropdown de tipo de imóvel manteve o hotfix e o valor legado ao editar.

## [4.5.4]
- Revisado o destaque da home, com atualização da imagem, SEO e créditos.

## [4.5.0]
- O pacote das nove melhorias incorporou links diretos de anúncios, máscaras de telefone e valor, filtros e atalhos de telefone no CRC, vínculo de atendimentos ao imóvel, cache e carregamento de fotos, acessibilidade das ações e atualização dos textos legais. Os detalhes constam no grupo funcional registrado historicamente em 4.4.0.

## [4.5.3-hotfix-1] - 2026-11-22

### Fixed
- O campo **Tipo** no modal de **Novo Imóvel** e **Editar Imóvel** agora é um dropdown nativo (`select`), com as opções: Casa, Apartamento, Terreno, Comercial, Chácara/Sítio e Cobertura. O controle substitui o antigo `input` com `datalist`, preservando `id="prop-type"`, estilos, responsividade e o mesmo contrato de gravação.
- Ao editar imóvel antigo com tipo personalizado, o sistema preserva esse valor como opção temporária do dropdown, sem sobrescrever o cadastro. Ao abrir Novo Imóvel, a opção legada é removida e o tipo retorna para Casa.
- Atualizada somente a referência de cache do script `crm-properties.js` para `?v=4.5.3-hf1`.

### Compatibility
- Nenhuma alteração em banco D1, migrations, bindings R2, rotas da API, regras de leads, autenticação, fotos, valores monetários ou identidade visual.
- Correção destinada à homologação na branch `dev`, sem deploy remoto neste pacote. O pacote permanece na linha de versão 4.5.3.

## [4.5.3] - 2026-11-21

### Fixed
- O campo **Valor (R$)** do formulário de **Novo Imóvel** e **Editar Imóvel** (`prop-price`) passa a usar máscara monetária reativa com milhar brasileiro (por exemplo, `150.000`, `1.250.000`), sem centavos, com cursor estável durante digitação/edição e suporte a Backspace/Delete sobre pontos.
- Valores pré-carregados ao editar um imóvel são apresentados já formatados; na gravação de cadastro e edição, `prop-price` é convertido explicitamente para apenas dígitos (`1.250.000` → `1250000`) antes do POST/PATCH de `/api/properties`, mantendo a validação numérica no servidor e os prepared statements `.bind()`.
- O mesmo `input` é preservado, alterando apenas `type="number"` para `type="text"` com `inputmode="numeric"`, validação `pattern` e limite de comprimento necessários para permitir pontos de milhar; os estilos e a estrutura do formulário permanecem os mesmos.

### Compatibility
- Reutilizado `crm-input-masks.js`, sem novos endpoints, migrations, bindings, campos ou botões. Preservados autenticação Cloudflare Access, R2, D1, WhatsApp com textos da 4.5.1, filtros da 4.5.2, deep linking e vínculo Lead–Imóvel.
- Atualizados metadados do pacote e API, cache-busting dos scripts para `?v=4.5.3` e testes de regressão. Nenhuma mudança nas políticas e termos legais. Publicação remota não realizada.

## [4.5.2] - 2026-11-21

### Fixed
- Máscara telefônica reativa para todos os campos de telefone existentes dos formulários de Leads, Clientes CRC e contatos públicos: DDD + 8 dígitos `(24) 3333-4444` e DDD + 9 dígitos `(24) 99999-9999`. A máscara mantém o cursor lógico ao digitar no meio do número e permite Backspace/Delete sobre parênteses, espaços e hífen sem travar o campo.
- Na edição de Leads/Clientes ou ao criar atendimento a partir de um cliente CRC, números normalizados com DDI `55` são apresentados já mascarados sem remover por engano um DDD regional `55`.
- Formatação progressiva de valores inteiros em reais, como `150.000` e `1.250.000`, mantida em `lead-value`; o envio para a API retém somente os dígitos. O campo `crc-budget` permanece texto descritivo livre (`Até R$ ...`), sem alterar o contrato da API.

### Changed
- Painel do CRC organizado em duas linhas sem alterar o mecanismo de seleção: linha 1 com busca, **Todos / Compra / Venda / Aluguel / Follow-ups**; linha 2 com **Recentes / Ativos / Inativos Recentes (+30d) / Inativos Antigos (+1 ano) / Aniversariantes** (quatro botões de grupos).
- Removidos apenas os controles de intervalo de datas do próximo follow-up (`crc-followup-start`, `crc-followup-end` e **Limpar datas**) e a condição correspondente no front-end. O filtro rápido **Follow-ups** continua disponível na primeira linha.
- Botões de grupos do CRC usam duas colunas no celular e quatro no desktop. A troca de filtro altera somente as classes de ênfase e `aria-pressed`, preservando as classes responsivas de dimensionamento.
- Atualizados número de versão do pacote, diagnóstico de API e resultado de resolução de disputa para `4.5.2`, além do versionamento dos scripts (`?v=4.5.2`). Adicionados testes de regressão próprios para máscara, cursor, payload do lead e filtros.

### Compatibility
- **Nenhuma nova rota, migration, binding, mudança de regra comercial ou atualização jurídica nesta release.** A versão legal vigente continua sendo a revisão de 21/11/2026 (4.4.0).
- Mantidos WhatsApp com texto (4.5.1), deep linking, vínculo Lead–Imóvel, cache R2, validação JWT Cloudflare Access e segregação dos ambientes D1/R2. Os IDs removidos são exclusivamente os dois campos de data explicitamente excluídos do CRC.
- Testes locais concluídos; Preview/Production não publicados por este pacote. Homologação visual ainda necessária no Preview.

## [4.5.1] - 2026-11-21

### Changed
- Restaurados os textos originais dos botões de contato via WhatsApp na vitrine pública e no CRM, mantendo os ícones e os atributos de acessibilidade: "WhatsApp", "Falar diretamente no WhatsApp", "Falar com Iêda", "Enviar pelo WhatsApp", "Tenho Interesse", "Enviar e chamar no WhatsApp" e "Chamar no WhatsApp".
- No card do imóvel, "Tenho Interesse" volta a exibir seu rótulo ao lado do ícone, mas **mantém a correção de conversão**: abre diretamente o WhatsApp com código, título e link `?imovel=...`, sem abrir o modal. "Ver Detalhes" permanece independente.
- Botões de Leads e Clientes no CRC recuperam o texto, preservando o atalho de chamada telefônica `tel:` ao lado no mobile.
- Atualizados número da versão do pacote Node, metadados de API/diagnóstico e parâmetro de cache dos scripts `?v=4.5.1` para evitar o carregamento da interface anterior.

### Compatibility
- Todas as nove melhorias funcionais entregues na 4.4.0 são mantidas: deep linking, associação Lead–Imóvel, máscaras, filtros, tratamento R2 e controle de acesso.
- Nenhuma migration D1, binding do `wrangler.toml`, rota de API, política de autenticação Cloudflare Access, cor institucional ou texto legal foi modificado neste ajuste.
- Os documentos legais continuam identificando sua última revisão em 21/11/2026 (versão 4.4.0), pois **o conteúdo legal não foi revisado** na versão 4.5.1.
- Versão preparada para teste na branch `dev`. Publicação em Production não realizada.

## [4.4.0] - 2026-11-21

### Fixed — correção de autenticação e homologação
- Corrigida definitivamente a busca de chaves JWT Cloudflare Access: `fetch()` para `/cdn-cgi/access/certs` utiliza `redirect: 'manual'`, compatível com Cloudflare Workers, em vez de `redirect: 'error'` (não implementado pelo runtime).
- Respostas de redirecionamento (3xx) e respostas HTTP não bem-sucedidas permanecem bloqueadas; validação de assinatura RS256, emissor, AUD e expiração permanece obrigatória.
- Retirados códigos HTTP temporários de diagnóstico (`ACCESS_CONFIG_INVALID`, `ACCESS_VERIFICATION_UNAVAILABLE`) das respostas ao navegador e logs temporários `[preview-access]` / `[access-jwks]`. Mantidos eventos operacionais restritos a códigos fixos e status HTTP, sem dados sensíveis.
- Confirmado por verificação estática que D1/R2 Preview (`yolanda-crm-dev`, `yolanda-imoveis-dev`) continuam separados dos recursos Production (`yolanda-crm`, `yolanda-imoveis-prod`). Sem alteração de migrations ou bindings.
- Preparado checklist de promoção em `CHECKLIST-PRODUCAO-4.4.0.md`; nenhuma publicação ou alteração remota foi executada nesta consolidação.


### Added — experiência imobiliária pública / CRC
- Deep linking de anúncios por `?imovel=YTI-####` com `history.pushState`, sincronização `popstate` e abertura automática pelo catálogo público; URLs compartilhadas no WhatsApp levam ao imóvel exato.
- Máscaras reativas de telefone nos formulários de leads, CRC e contatos da vitrine pública, e de valor inteiro em leads, usando os próprios inputs e sanitização numérica antes da API.
- Filtros do CRC organizados em duas linhas, com intervalo de datas do próximo follow-up do cliente.
- Atalho telefônico `tel:` responsivo ao lado do WhatsApp nas fichas e cartões de leads/clientes.

### Fixed — conversão e automação
- O CTA “Tenho Interesse” dos cards abre diretamente a conversa da corretora com código, título e link do anúncio, sem abrir o modal.
- Formulário de interesse no detalhe mantém envio de `property_code`; o contato público cria atendimentos distintos para imóveis distintos sem sobrescrever outro lead em negociação; o vínculo usa `leads.property_id` existente no D1 e `bind()`.

### Changed — performance, acessibilidade e textos legais
- Cache HTTP `public, max-age=31536000, immutable` somente para fotos R2 de imóveis publicamente publicados; fotos não públicas mantêm `private, no-store`. **Atenção operacional**: clientes que já armazenaram uma foto pública podem mantê-la em cache após a despublicação; fotos sensíveis devem ser excluídas do R2 e nunca publicadas.
- Prefetch da capa e fotos vizinhas no carrossel, `fetchpriority="high"` na imagem principal, `decoding="async"` e `loading="lazy"` nos cards. Listagem já consulta galerias em lote (2 consultas, sem N+1).
- Ações WhatsApp icon-only com `aria-label`/`title`; layouts, cores e IDs originais preservados.
- Política de Privacidade e Termos vigentes em 21/11/2026: transparência sobre vínculo lead–imóvel, WhatsApp, URLs compartilháveis, cache e LGPD.
- Não foram modificados `wrangler.toml`, migrations D1 nem bindings Preview/Production.



### Security
- Removido o caminho de autenticação privilegiada por `DEV_BYPASS=1` das Pages Functions. Uma variável legada remanescente no painel não concede acesso à API.
- Centralizada e endurecida a verificação do JWT Cloudflare Access: assinatura RS256, algoritmo esperado, emissor, audience, expiração, `nbf`, `iat`, identidade por e-mail e cache JWKS separado por domínio de equipe.
- O middleware `/app/` agora exige token Access validado para os aliases Preview (`*.yolanda-site.pages.dev`) e para o domínio CRC, sem mudar o acesso público da vitrine de produção.
- Bloqueadas requisições de escrita com `Origin` divergente ou `Sec-Fetch-Site: cross-site`; adicionado limite de tamanho e validação de JSON na entrada.
- Endurecidas as verificações de MIME/magic bytes JPEG/WebP, integridade básica do container WebP, limite de 6 MB e validação das chaves de objeto.
- As fotos de imóveis não publicados requerem sessão administrativa válida, com resposta 404 para usuários não autenticados e cache privado para imagens internas.
- As URLs de imagem passam exclusivamente por `/api/media/file/...`, impedindo que uma configuração de domínio público no aplicativo contorne a autorização de leitura.
- Restringidos os identificadores de rota aos formatos `LD-*`, `CRC-*`, `YTI-*`; reforçada a validação de datas e o uso de identificadores SQL previamente definidos.
- Adicionados `Permissions-Policy` e diretrizes CSP seguras compatíveis com os scripts inline legados (`base-uri`, `object-src`, `frame-ancestors`).
- Removido da pasta pública o arquivo binário Windows não referenciado `Microsoft.Services.Store.winmd`. Sua presença não comprova comportamento malicioso.
- Sanitizadas as respostas HTTP de falhas internas; os detalhes ficam nos registros do Worker, não no JSON devolvido ao usuário.

### Refactored
- O roteador legado `/api/[[route]]` foi dividido em módulos internos de autenticação, validações, modelos/serialização, leads, clientes, imóveis, contatos públicos, exportação CSV e despacho de rotas.
- Preservado o endpoint dedicado de mídia `/api/media/[[path]]`, sem misturar upload binário com o CRUD JSON.
- As variantes de nomes `[[route]].js` e `%5B%5Broute%5D%5D.js` encaminham para o mesmo roteador, eliminando cópias divergentes.
- Extraídos os scripts do CRM em arquivos clássicos independentes e carregados na mesma ordem para manter IDs, eventos inline e variáveis compartilhadas.
- Extraído o script da vitrine do HTML para `/js/vitrine-app.js`, mantendo seu escopo original de função autoexecutável.
- Criadas fixtures de autenticação JWT assinada exclusivamente no processo de testes, sem backdoor de produção.

### Changed
- A versão da API de diagnóstico e dos metadados de resolução de disputa passa a `4.4.0`, mantendo a estrutura das respostas.
- Versão do pacote Node sincronizada com a release (`4.4.0`).
- O conteúdo estático do projeto passa a conter os scripts extraídos com cache-busting `?v=4.4.0`.
- As imagens de imóveis indisponíveis ou excluídos continuam visíveis aos usuários internos autenticados, mas não publicamente.

### Fixed
- Corrigido o acesso ao CRM nos aliases Preview quando o usuário já passou pelo Cloudflare Access, eliminando a antiga dependência do bypass.
- Corrigido o cache de chaves JWT para não reutilizar chaves de diferentes domínios de equipe.
- Impedida a aceitação de containers WebP incompletos ou com tamanho RIFF inconsistente.
- Evitada a publicação indevida de fotos de imóveis retirados do catálogo.

### Compatibility
- Não foram alterados os bindings do `wrangler.toml`, as oito migrations existentes nem os nomes das rotas de API.
- As regras de disputa e associação Lead ↔ Imóvel da versão 4.3.8 permanecem iguais nos ambientes Preview e Production.
- **Pré-requisito:** configurar `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` também no Preview antes de publicar; sem essas variáveis, o acesso administrativo falhará de forma segura (503).
- Não há nova migration para esta versão.

## [4.3.9]
- Hotfix de unificação das regras de negócio entre ambientes.

## [4.3.8] - 2026-11-21

### Changed
- Unificadas as regras de disputa de leads e a integração de mídia R2 entre Preview e Production, preservando os recursos separados de D1 e R2.

## [4.3.7] a [4.3.0]
- Iterações na proteção de imagens, ações de encerramento e movimentação de leads, resolução de disputas, associação de imóveis reservados e apresentação de cards de inclusão. A 4.3.1 retirou o fluxo de imagens legado e ajustou Markdown. A 4.3.0 introduziu o acervo próprio e a ferramenta de upload.

## [4.2.2]
- Modalidade de venda no cadastro de clientes, leads e captação, remoção do campo de perfil e classificação de clientes por grupos.

## [4.2.0]
- Ícones, logo e ajuste no filtro de cidades. As revisões subsequentes incorporaram compartilhamento por WhatsApp e exportação de cards de anúncios.
