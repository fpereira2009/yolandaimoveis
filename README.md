# Yolanda Transações Imobiliárias

A plataforma digital da Yolanda Transações Imobiliárias reúne o site institucional, a vitrine de imóveis, as fichas individuais e o CRM usado pela equipe para administrar o portfólio, acompanhar leads e conduzir oportunidades comerciais. A plataforma também integra ferramentas de análise da navegação pública.

## Funcionalidades

| Área | Recursos |
|---|---|
| Site público | Informações institucionais, canais de contato e formulários de interesse em imóveis e de proprietários. |
| Vitrine | Pesquisa e filtros, detalhes e galeria de imóveis, fichas individuais e links de compartilhamento. |
| CRM | Gestão de clientes, leads e funil, acompanhamento de contatos, associação de imóveis a oportunidades, reservas e encerramento de negociações. |
| Imóveis e mídia | Cadastro, edição e controle de publicação, com galeria R2, foto de capa e suporte a JPEG, WebP e miniaturas. |
| SEO | URLs amigáveis, redirecionamentos, respostas 404, canonical, metadados sociais, JSON-LD, sitemap e robots.txt. As fichas usam descrição automática quando não há uma personalizada. |
| Analytics | Eventos da vitrine e de interação via dataLayer e Google Tag Manager, com roteamento para Google Analytics 4 conforme o hostname. |
| Segurança | Área administrativa protegida por Cloudflare Access, validação de JWT nas rotas privadas e separação de campos públicos e privados na API. |

## Arquitetura

O Cloudflare Pages hospeda o front-end em HTML, CSS e JavaScript Vanilla. As Pages Functions implementam rotas, APIs e renderização de fichas. O D1 usa SQLite para os dados relacionais, e o R2 armazena a mídia. O GitHub mantém o código e integra a publicação ao Pages.

```mermaid
flowchart LR
    GitHub --> Pages["Cloudflare Pages"]
    Visitante --> Pages
    Equipe --> Access["Cloudflare Access"]
    Access --> Pages
    Pages --> Functions["Pages Functions"]
    Functions --> D1["Cloudflare D1 / SQLite"]
    Functions --> R2["Cloudflare R2"]
    Pages --> GTM["Google Tag Manager no navegador"]
    GTM --> GA4["Google Analytics 4"]
```

## Ambientes

| Ambiente | Branch | Finalidade e acesso |
|---|---|---|
| EXP | `exp/local` | Experimentação local com dados sintéticos. |
| DEV | `dev` | Integração técnica em [DEV](https://dev.yolanda-site.pages.dev/). |
| TESTE | `teste` | Homologação funcional em [TESTE](https://teste.yolanda-site.pages.dev/). |
| PRD | `main` | Operação comercial no [site oficial](https://yolandaimoveis.com.br/), também acessível pelo [domínio www](https://www.yolandaimoveis.com.br/), e no [CRM](https://crc.yolandaimoveis.com.br/app/). |

DEV e TESTE compartilham D1 e R2 de Preview. Production usa banco e bucket próprios. O acesso a Preview e ao CRM segue as políticas do Cloudflare Access.

## Estrutura do repositório

| Caminho | Responsabilidade |
|---|---|
| [public/](public/) | Páginas, CRM no navegador, JavaScript, CSS e arquivos estáticos. |
| [functions/](functions/) | Middleware, rotas, APIs e módulos compartilhados das Pages Functions. |
| [migrations/](migrations/) | Sequência oficial de migrations incrementais do D1. |
| [tests/](tests/) | Suítes e fixtures locais. |
| [tools/](tools/) | Ferramentas auxiliares de mídia, dados e manutenção. |
| [performance/](performance/) | Documentação e recursos de otimização. |
| [wrangler.toml](wrangler.toml) | Configuração do Pages e bindings por ambiente. |

## Desenvolvimento

Use Git, Node.js 22 ou superior, npm e Python 3 para as verificações que o utilizam. O Wrangler é uma dependência de desenvolvimento do projeto. Trabalhe em EXP com fixtures sintéticas. Se precisar executar serviços locais, use emulação explícita e persistência isolada.

```sh
npm ci
npm test
python -B -m unittest discover -s tests -p "test_*.py"
```

O primeiro comando instala as dependências do lockfile. Os demais executam a suíte Node e os testes Python disponíveis no diretório de testes.

### Homologação local do CRM 4.11.10

Após `npm ci`, execute `node tools/exp-410.mjs` em EXP e abra `http://localhost:8788/app/`. O comando usa o Wrangler em loopback, aplica as migrations até 0013 e semeia dados fictícios em `.wrangler/exp-410`. Reexecute o comando após editar a aplicação. A autenticação simulada existe somente nessa cópia local e a configuração versionada de Access permanece a mesma.

A demonstração GA4 vem ativa no simulador. Para testar a degradação sem Analytics, defina `EXP_GA4_DEMO=0` no `.dev.vars` ignorado e reinicie. O simulador lê apenas essa opção do arquivo. As credenciais reais não são necessárias para o aceite em localhost.

Em uma promoção futura autorizada, configure `GA4_PROPERTY_ID` (ID numérico da propriedade), `GA4_CLIENT_EMAIL` e `GA4_PRIVATE_KEY` (PKCS#8 PEM) como secrets do ambiente correspondente. A conta de serviço precisa de leitura somente na propriedade do ambiente. Se os secrets estiverem ausentes, o painel mantém os KPIs D1 e indica que o GA4 ainda não foi configurado. O cache tem TTL de 20 minutos e atualização manual limitada a uma consulta a cada cinco minutos por propriedade e intervalo.

Use a sidebar no desktop ou a barra inferior rolável no mobile para acessar Meu dia, Funil de Vendas, Clientes / CRM, Imóveis e Inteligência Web. A página Inteligência Web reúne desempenho da vitrine, resultado comercial e ações para hoje. Use **Exportar PDF** e **Imprimir / Salvar PDF** para gerar o relatório completo em A4, com paginação automática e glossário expandido. A lista de leads usa códigos no PDF para preservar a privacidade. O tempo até a primeira nota no D1 é uma referência de atendimento, e a agenda usa a data de follow-up e o estágio de visita existentes no D1.

A release consolida a Inteligência Web V3 da 4.10.0 e o Meu dia V2 da 4.11.0. Em Meu dia, a fila segue a prioridade definida no servidor, as ações registram retornos e resultados de visitas e o insight Estoque mostra imóveis disponíveis e reservados. A homologação local aplica as migrations `0013_analytics_cache.sql` e `0014_meu_dia_v2.sql` exclusivamente no D1 emulado.

Na 4.11.1, a Inteligência Web consulta a GA4 Data API v1beta com uma conta de serviço com acesso de leitura à propriedade. O runtime recebe `GA4_PROPERTY_ID` (ID numérico da propriedade), `GA4_CLIENT_EMAIL` e `GA4_PRIVATE_KEY` (PEM PKCS#8). As dimensões personalizadas de imóvel e filtros dependem do registro na propriedade GA4. O cache usa a tabela existente `analytics_cache`, com duração padrão de 6 horas, ajustável por `GA4_CACHE_TTL_SECONDS`. **Atualizar** força nova consulta. Meu dia reutiliza o cache semanal e mantém os indicadores D1 em caso de indisponibilidade do GA4. O emulador local usa dados sintéticos e preserva o isolamento das credenciais.

Na 4.11.2, o conector aceita o ID numérico com ou sem o prefixo `properties/`, remove aspas externas acidentais e normaliza quebras de linha da chave PEM. Consultas de dimensões personalizadas são independentes dos indicadores nativos. O banner informa o código técnico sanitizado quando a autenticação OAuth2 ou uma consulta principal falha.

Os relatórios dependem das dimensões de evento disponíveis na propriedade GA4, incluindo `property_code`, `property_purpose`, `filter_purpose`, `filter_type`, `filter_location`, `filter_bedrooms` e `no_results`. O contrato da vitrine mantém texto livre de busca fora da coleta. Quando uma dimensão não estiver disponível, o painel indica indisponibilidade parcial.

Na 4.11.3, a troca JWT por token OAuth2 usa formulário explícito e margem de 30 segundos no relógio. O diagnóstico distingue recusas HTTP de falhas de rede e retorna apenas códigos e resumos predefinidos.

Na 4.11.4, o OAuth2 e o GA4 usam cancelamento por `AbortController` e recusam redirecionamentos sem reenviar credenciais. O banner exibe somente trechos de erro reconhecidos e predefinidos.

Na 4.11.5, Meu dia reúne os indicadores do funil dos últimos sete dias e oferece atalhos de ligação e WhatsApp no registro de retorno. A Inteligência Web mantém os seis títulos da Jornada do Cliente em linha única.

Na 4.11.6, Meu dia e Inteligência Web seguem a escala tipográfica dos cards do CRM. Registrar retorno abre com o resultado em branco e mantém o atalho de ligação ativo somente até 767 px.

Na 4.11.7, os botões de ação usam fundo claro em repouso e Musgo ao interagir. Cards atrasados recebem um fundo mais escuro nos botões claros. WhatsApp mantém a pílula verde e Ligar é oculto a partir de 768 px.

Na 4.11.8, os atalhos de contato do CRM usam ícones com nomes acessíveis. Os controles têm títulos explicativos, e as ações Mover Etapa e Contato Feito permanecem em linha única.

Na 4.11.9, Contato Feito ocupa o espaço livre no rodapé dos cartões de cliente. Os cartões de imóvel usam edição por ícone e controle de status com a mesma borda dos botões. A Jornada do Cliente mostra a variação em uma linha separada do subtítulo.

Na 4.11.10, o CRM solicita o manifesto PWA com as credenciais da sessão e captura a oferta de instalação desde o cabeçalho. O botão Instalar App em Meu dia aparece quando o navegador oferece a instalação.

## Governança e segurança

O desenvolvimento ocorre com autonomia técnica em EXP dentro do escopo aprovado. O administrador autoriza as promoções para DEV e TESTE, realiza a homologação funcional e autoriza a publicação em Production. O trabalho preserva a infraestrutura homologada, a identidade visual e a abordagem Mobile First. Consulte [AGENTS.md](AGENTS.md) para as regras operacionais.

Mantenha a autenticação nas rotas privadas e o isolamento dos dados entre ambientes. Restrinja a API pública aos campos necessários para a vitrine e preserve dados pessoais fora dos eventos de Analytics. Credenciais, segredos e dados comerciais devem permanecer fora do repositório e de evidências públicas.

## Documentação e manutenção

- [README.md](README.md) apresenta a plataforma e sua organização permanente.
- [AGENTS.md](AGENTS.md) define responsabilidades, regras de desenvolvimento e controles de publicação.
- [CHANGELOG.md](CHANGELOG.md) registra mudanças por versão.
- [migrations/](migrations/) mantém o histórico incremental do schema.
- Os guias técnicos na raiz e em [performance/](performance/) documentam decisões, implementação e procedimentos específicos.

O README.md é a documentação institucional permanente do projeto. Use os guias técnicos, relatórios operacionais e o changelog para atualizações, relatórios de sprint, correções pontuais e resultados temporários de testes. Qualquer alteração do README exige autorização expressa e específica do administrador.

### Sincronização autorizada do Preview

O gerador `tools/gerar_sync_preview.py` usa exports SQL locais e valida a substituição em um clone SQLite em memória. A origem deve corresponder à sequência contínua 0001–0009 ou 0001–0012. O destino deve corresponder à 0001–0012. O gerador exige um diretório de saída novo ou vazio. Preserve exports, manifestos e SQL fora do Git.

#### Preparação e ordem das operações

1. Obtenha autorização específica para copiar dados e mídia e para escrever em Preview. Confirme o ID de `yolanda-crm-dev` e os bindings no ambiente autorizado. DEV e TESTE compartilham o D1 de Preview conforme o registro da 0012, portanto a reposição afeta ambos. Coordene uma janela sem escritas e registre o ponto de recuperação D1 e a correspondência dos objetos R2 atuais.
2. Confirme que o export de origem contém exatamente um cliente ativo e ao menos um lead e um imóvel ativos. Forneça ao gerador `--permitir-um-cliente` e as contagens explícitas em `--esperar-imoveis-ativos`, `--esperar-leads-ativos` e `--esperar-fotos`. O gerador publica o SQL por último, depois de validar o clone e os manifestos.
3. Confira o resumo de contagens e os dois manifestos. No passo autorizado de cópia, use `tools/copiar_r2_prod_para_preview.ps1` com `r2_prod_manifest.csv` e `-ConfirmarCopiaPreview`. O auxiliar baixa e valida todos os objetos antes do primeiro upload, escreve apenas em `yolanda-imoveis-dev` e relê cada cópia para conferir SHA-256. Trate qualquer falha como impedimento para aplicar o SQL.
4. Após verificar a cópia, confira novamente o destino. Aplique o SQL somente no D1 `yolanda-crm-dev` e apenas sob autorização. Os avisos no SQL identificam o destino pretendido. O próprio SQL não comprova a identidade da base em que será executado.
5. Confira contagens, pares de ID e slug, índice de slugs, histórico de migrations, integridade referencial, galeria e miniaturas. Libere escritas após a validação.

#### Manifesto R2 e aliases

O CSV usa `object_key,content_type,size_bytes,variant`, com uma linha por objeto. `variant` vale `principal` ou `miniatura`. `size_bytes` é obrigatório no principal. O campo da miniatura fica vazio porque o D1 não registra seu tamanho em bytes. A cópia valida sua assinatura JPEG/WebP, seu limite de tamanho e o SHA-256 dos bytes no destino contra os bytes baixados da origem. Uma foto pode representar dois objetos. As contagens de registros e objetos aparecem separadamente no resumo.

`image_url_aliases` é reconhecida e verificada junto às FKs, mas seus registros não são copiados. O clone confirma a remoção em cascata dos aliases antigos de Preview quando as imagens são repostas, inclusive quando um ID é reutilizado. Os manifestos incluem somente objetos atuais e não incluem a chave antiga do alias. URLs legadas podem retornar HTTP 404 em Preview após o refresh, mesmo se os objetos antigos continuarem no bucket.

#### Recuperação

- Uma falha durante a cópia pode deixar objetos gravados em Preview. Mantenha o D1 sem aplicar, compare o inventário com as cópias verificadas, restaure objetos substituídos se necessário e revise a retomada antes de executar de novo. O auxiliar não exclui objetos dos buckets.
- Uma falha durante a aplicação do SQL exige manter a janela de manutenção, interromper novas tentativas e comparar contagens, FKs, slugs e histórico com a evidência anterior. Se o estado divergir, submeta a recuperação do D1 de Preview e a reconciliação dos objetos R2 a aprovação específica.
- D1 e R2 podem ficar em estados diferentes após uma interrupção. O teste no clone valida o resultado local do SQL e não comprova atomicidade remota. Restaure e valide ambos os lados antes de liberar DEV e TESTE.
