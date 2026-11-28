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
