(() => {
    const element = id => document.getElementById(id);
    const period = element('crm-report-period');
    const status = element('crm-report-status');
    const target = element('crm-report-data');
    const title = element('crm-report-title');
    const refresh = element('crm-report-refresh');
    const pdf = element('crm-report-pdf');
    const expand = element('crm-report-expand');
    const expandLabel = element('crm-report-expand-label');
    const refreshLabel = element('crm-report-refresh-label');
    const print = element('crm-print');
    const glossary = element('crm-glossary');
    const glossaryToggle = element('crm-glossary-toggle');
    const format = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
    const percentFormat = new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
    const timeFormat = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
    const requests = new Map();
    const environmentInfo = element('crm-environment');
    const unverifiedVersions = environmentInfo.textContent.trim();
    let report, order='leads', responseFilter='all', returnFocus, nextRefresh=0, timer;
    const openSections=new Set();
    const reportSections=[
        ['behavior','2. COMPORTAMENTO & ORIGEM',journey],
        ['retention','3. RETENÇÃO & ENGAJAMENTO EDITORIAL',engagement],
        ['market','4. INTELIGÊNCIA DE MERCADO & OFERTA',demand],
        ['commercial','5. PORTFÓLIO & OPERAÇÃO COMERCIAL',commercial]
    ];

    const escape = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    const num = value => Number.isFinite(value) ? format.format(value) : 'N/D';
    const ratio = (part,whole) => Number.isFinite(part) && whole>0 ? part/whole : null;
    const percent = value => Number.isFinite(value) ? percentFormat.format(value) : 'N/D';
    const datetime = value => Number.isFinite(Date.parse(value)) ? timeFormat.format(new Date(value))+' (SP)' : 'N/D';
    const date = value => value?.split('-').reverse().join('/') ?? 'N/D';
    const text = value => value??'Não informado';
    const note = value => '<p class="crm-note">'+escape(value)+'</p>';
    function difference(value,previous) {
        if(!Number.isFinite(value)||!Number.isFinite(previous)) return null;
        if(value===previous) return 0;
        return ratio(value-previous,previous);
    }
    function change(value,previous) {
        const delta=difference(value,previous);
        return (delta>0?'+':'')+percent(delta);
    }
    const kpiPercent = new Intl.NumberFormat('pt-BR',{
        style:'percent',minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:'always'
    });
    function kpiVariation(value,previous,formatBase=num) {
        const delta=difference(value,previous);
        const trend=delta<0?'negative':delta>0?'positive':'';
        const arrow=trend?'<span aria-hidden="true">'+(delta<0?'▼':'▲')+'</span> ':'';
        const label=delta===null?'N/D':delta===0?'0,0%':kpiPercent.format(delta);
        const base=Number.isFinite(previous)?' ('+formatBase(previous)+')':'';
        return '<span class="web-executive-delta'+(trend?' web-executive-delta-'+trend:'')+
            '" title="Variação em relação ao período anterior. O valor anterior aparece entre parênteses.">'+
            arrow+label+base+'</span>';
    }
    const captions={
        loading:'Carregando indicadores.',
        valid:'Indicadores atualizados.',
        empty:'Nenhuma atividade registrada neste período.',
        partial:'Parte dos indicadores está indisponível.',
        expired:'Exibindo os últimos dados disponíveis.',
        ga4_error:'Indicadores do GA4 indisponíveis.',
        d1_error:'Indicadores do D1 indisponíveis.'
    };
    function describe(state,message) {
        status.dataset.state=state;
        status.textContent=message??captions[state];
    }
    const panel = (heading,html,classes='') =>
        '<section class="crm-panel web-panel '+classes+'"><h2>'+heading+'</h2>'+html+'</section>';
    function table(columns,rows,label,classes='',renderCell=escape) {
        if(!rows?.length) return note(rows?'Sem registros no período.':'Indicadores indisponíveis.');
        return '<table class="web-table '+classes+'" aria-label="'+escape(label)+'"><thead><tr>'+
            columns.map(column=>'<th scope="col">'+escape(column)+'</th>').join('')+'</tr></thead><tbody>'+
            rows.map(row=>'<tr>'+row.map((cell,i)=>'<td data-column="'+escape(columns[i])+'">'+renderCell(cell)+'</td>').join('')+'</tr>').join('')+
            '</tbody></table>';
    }
    function cards(items) {
        return '<dl class="crm-web-kpis web-kpis">'+items.map(([label,value,source,prior,unit])=>
            '<div><dt>'+escape(label)+'</dt><dd>'+num(value)+'</dd><small>'+escape(unit?unit+' · '+source:source)+'</small>'+
            (unit?'<small>Anterior '+num(prior)+' · '+escape(change(value,prior))+'</small>':'')+'</div>').join('')+'</dl>';
    }
    function chart(items) {
        const max=Math.max(1,...items.map(([,value])=>value??0));
        return '<ol class="crm-print-chart web-journey">'+items.map(([label,value,detail,display=num(value)])=>
            '<li><div><span>'+escape(label)+'</span><strong>'+escape(display)+'</strong></div>'+
            '<div class="crm-print-track" aria-hidden="true"><span style="width:'+((value??0)*100/max)+'%"></span></div>'+
            (detail?note(detail):'')+'</li>').join('')+'</ol>';
    }

    function summary(model,printing=false) {
        const {ga4,d1,demand,performance,dates,state}=model;
        const current=d1.metrics?.current.leads;
        const previous=d1.metrics?.previous.leads;
        const searches=ga4.events?.property_search;
        const previousSearches=ga4.previous?.property_search;
        const errors=ga4.events?.lead_error;
        const shortage=d1.stock?.Disponível<=2;
        const opportunity=demand?.find(row=>row.active===0 && row.noResults>0);
        const property=performance?.top.find(row=>row.review);
        const failure=d1.status==='indisponível'&&ga4.status==='indisponível'
            ? 'GA4 e D1 indisponíveis.' : captions[state];
        const growth=change(current,previous);
        const [label, reason, tone]=['ga4_error','d1_error'].includes(state) ? ['VERMELHO — Agir hoje',failure,'urgent'] :
            errors>0 ? ['VERMELHO — Agir hoje','Há erros registrados no envio de formulários (lead_error = '+num(errors)+').','urgent'] :
            state!=='valid' ? ['AMARELO — Atenção',captions[state],'warning'] :
            shortage ? ['AMARELO — Atenção','Estoque com até dois imóveis disponíveis.','warning'] :
            opportunity?.review ? ['AMARELO — Atenção','Buscas recorrentes sem resultado e sem oferta ativa.','warning'] :
            property ? ['AMARELO — Atenção','Há imóvel com visualizações e poucos contatos.','warning'] :
            ['VERDE — Saudável',errors===0 && previous>0 && current>previous ?
                'Leads confirmados cresceram '+growth+' no período sem falhas críticas de registro (lead_error = 0).' :
                'Sem alerta nos indicadores acompanhados.','healthy'];
        const movement='Leads confirmados no CRM '+num(current)+' ('+growth+
            ') e buscas efetivas '+num(searches)+' ('+change(searches,previousSearches)+') ante o período anterior.';
        const gap=opportunity ? profile(opportunity)+' registra '+num(opportunity.noResults)+' buscas sem resultado e 0 imóveis ativos.' :
            !demand || !d1.stock ? 'Dados insuficientes para confirmar uma lacuna entre busca e oferta.' :
            'Nenhum perfil com buscas sem resultado e 0 imóveis ativos foi identificado.';
        const limitation='Eventos GA4 medem interações agregadas por navegador e não comprovam um percurso individual ligado automaticamente aos leads D1.';
        return '<section class="crm-week-summary" aria-label="Visão executiva"><header class="web-executive-heading">'+
            '<div><p class="web-executive-eyebrow">1. VISÃO EXECUTIVA</p><h2>Resumo Executivo e Semáforo</h2></div>'+
            '<p class="web-executive-period">Comparado ao período anterior equivalente: '+date(dates.previousStart)+' a '+
            date(dates.previousEnd)+' (sem sobreposição)</p></header>'+
            '<div class="web-executive-card"><div class="web-executive-overview">'+
            '<div class="web-executive-signal web-executive-signal-'+tone+'"><p class="web-executive-signal-title">'+
            '<span class="web-executive-dot" aria-hidden="true"></span><strong>SEMÁFORO GERAL: '+label+'</strong></p>'+
            '<p>'+escape(reason)+'</p></div>'+
            '<div class="web-executive-scope"><p><strong>Escopo analítico:</strong> Leitura executiva para decisão diária. Não substitui a fila operacional do Meu Dia nem edita registros.</p>'+
            (printing?'':'<a class="web-read-link" href="#web-crm">Ver indicadores do CRM e SLA</a>')+'</div></div>'+
            '<div class="web-executive-reading"><h3>LEITURA EXECUTIVA EM 10 SEGUNDOS (3 FRASES)</h3><ol>'+
            '<li><strong>Mudança relevante:</strong> '+escape(movement)+'</li>'+
            '<li><strong>Principal oportunidade:</strong> '+escape(gap)+'</li>'+
            '<li><strong>Limitação de dados:</strong> '+escape(limitation)+'</li>'+
            '</ol></div></div></section>';
    }
    function indicators({ga4,d1}) {
        const {audience,previousAudience,events,previous}=ga4;
        const {current,previous:prior}=d1.metrics??{};
        const event=(label,key,contact=false)=>[label,events?.[key],previous?.[key],'GA4',contact];
        const items=[
            ['Usuários',audience?.users,previousAudience?.users,'GA4'],
            ['Sessões',audience?.sessions,previousAudience?.sessions,'GA4'],
            event('Buscas','property_search'),event('Imóveis vistos','property_view'),
            ['Leads confirmados',current?.leads,prior?.leads,'D1'],
            ['Captações',current?.capture,prior?.capture,'D1'],
            event('Compartilhamentos','property_share'),event('Leituras no Blog','blog_view'),
            event('Interações FAQ','faq_toggle'),event('Cliques WhatsApp','whatsapp_click',true)
        ];
        return '<section class="web-executive-indicators" aria-label="Indicadores do período"><dl class="web-executive-kpis">'+
            items.map(([label,value,prior,source,contact])=>{
                return '<div class="web-executive-kpi'+(contact?' web-executive-kpi-contact':'')+'"><dt>'+label+'</dt>'+
                    '<dd class="web-executive-value">'+num(value)+'</dd><dd class="web-executive-kpi-meta">'+
                    kpiVariation(value,prior)+
                    '<span class="web-executive-source">'+source+'</span></dd></div>';
            }).join('')+'</dl></section>';
    }
    function journey({ga4,d1},printing=false) {
        const sessions=ga4.audience?.sessions;
        const searches=ga4.events?.property_search;
        const views=ga4.events?.property_view;
        const clicks=ga4.events?.whatsapp_click;
        const leads=d1.metrics?.current.leads;
        const capture=d1.metrics?.current.capture;
        const errors=ga4.events?.lead_error;
        const shares=ga4.events?.property_share;
        const aggregate=ratio(leads,sessions);
        const prior=ratio(d1.metrics?.previous.leads,ga4.previousAudience?.sessions);
        const viewsPerSession=ratio(views,sessions);
        const journeyRows=[
            ['1. Sessões (GA4)',sessions,'Base de visitas'],
            ['2. Buscas (property_search)',searches,'Razão: '+percent(ratio(searches,sessions))+' vs. sessões'],
            ['3. Visualização de Imóvel (property_view)',views,'Intensidade: '+num(viewsPerSession)+' aberturas/sessão'],
            ['4. Clique WhatsApp (whatsapp_click)',clicks,'Razão: '+percent(ratio(clicks,views))+' vs. visualizações'],
            ['5. Leads Confirmados (D1)',leads,'Razão agregada: '+percent(aggregate)+' vs. sessões']
        ];
        const failureBadge=errors>0?'Erros detectados':errors===0?'Normal (0)':'Indisponível';
        const notes='<div class="web-behavior-note"><strong>Nota metodológica:</strong><ul>'+
            '<li>Os volumes são independentes. O gráfico não é um Sankey nem indica “% de abandono”.</li>'+
            '<li>Um envio bem-sucedido pode registrar um clique (whatsapp_click) e um lead no D1. Cada evento conta na sua própria métrica.</li>'+
            '</ul></div>';
        const left='<div class="web-panel web-behavior-card"><h3>Jornada de Volumes e Razões de Intensidade</h3>'+
            note('Volumes GA4 representam interações/eventos (não pessoas únicas). Acesso direto à ficha e contato sem busca são caminhos válidos.')+
            '<p><span class="web-executive-source">Razões não sequenciais</span></p>'+
            '<dl class="web-behavior-context"><div><dt><span>CONTEXTO DE ALCANCE (GA4)</span>Usuários Únicos no Período</dt>'+
            '<dd class="web-executive-value">'+num(ga4.audience?.users)+'</dd></div>'+
            '<div><dt><span>RAMO INDEPENDENTE (PROPRIETÁRIOS)</span>Captações (owner_lead / D1)</dt>'+
            '<dd class="web-executive-value">'+num(capture)+'</dd></div></dl>'+chart(journeyRows)+notes+'</div>';
        const right='<div class="web-behavior-side">'+
            '<div class="web-panel web-behavior-card"><p class="web-behavior-label">EFICIÊNCIA AGREGADA</p>'+
            '<h3>Razão Agregada Leads / Sessões</h3><p class="web-behavior-value"><strong class="web-executive-value">'+
            percent(aggregate)+'</strong>'+kpiVariation(aggregate,prior,percent)+'</p>'+
            note(num(leads)+' leads D1 ÷ '+num(sessions)+' sessões GA4 × 100')+
            '<p class="web-behavior-note"><strong>Rótulo obrigatório:</strong> Razão agregada (não representa taxa individual de sessão elegível atribuída). '+
            'Taxa por sessão elegível <strong>N/D</strong>.</p></div>'+
            '<div class="web-panel web-behavior-card"><div class="web-behavior-tagline"><h3 class="web-behavior-label">FALHAS DE REGISTRO (LEAD_ERROR)</h3>'+
            '<span class="web-executive-source'+(errors>0?' web-behavior-error':'')+'">'+failureBadge+'</span></div>'+
            '<p class="web-behavior-value"><strong class="web-executive-value">'+num(errors)+'</strong>'+kpiVariation(errors,ga4.previous?.lead_error)+'</p>'+
            note('Monitora erros técnicos na gravação de formulários públicos antes do redirecionamento.')+'</div>'+
            '<div class="web-panel web-behavior-card"><div class="web-behavior-tagline"><p class="web-behavior-label">INDICADOR LATERAL AO FUNIL</p>'+
            '<span class="web-executive-source">GA4</span></div><h3>Compartilhamentos (property_share)</h3>'+
            '<p class="web-behavior-value"><strong class="web-executive-value">'+num(shares)+'</strong>'+kpiVariation(shares,ga4.previous?.property_share)+'</p>'+
            note('Propagação orgânica de fichas entre familiares/cônjuges fora da sequência linear de conversão.')+'</div></div>';
        return '<section class="web-behavior" aria-label="Comportamento e origem"><header class="web-behavior-heading">'+
            '<p class="web-executive-eyebrow">2. COMPORTAMENTO &amp; ORIGEM</p><h2>Jornada do Cliente, Conversão e Aquisição</h2></header>'+
            '<div class="web-behavior-grid">'+left+right+'</div>'+acquisition(ga4,d1,printing)+'</section>';
    }
    function acquisition(ga4,d1,printing) {
        const channels=ga4.channels;
        const rows=channels ? [...channels].sort((a,b)=>
            (b[order]??-1)-(a[order]??-1) || (b.leads??-1)-(a.leads??-1) ||
            b.sessions-a.sessions || a.name.localeCompare(b.name,'pt-BR')
        ) : [];
        const orderControl=printing?'':'<div class="crm-report-toolbar web-sort"><label for="web-sort">Ordenar tabela:</label>'+
            '<select title="Ordenar tabela de aquisição por canal" class="crm-action" id="web-sort">'+
            [['leads','Leads Atribuídos'],['rate','Taxa (%)'],['sessions','Sessões']].map(([value,label])=>
                '<option value="'+value+'"'+(order===value?' selected':'')+'>'+label+'</option>').join('')+'</select></div>';
        const columns=['Canal de Sessão (GA4)','Source / Medium Principal','Sessões','Usuários*','Leads D1 Atrib.','Taxa Atrib.','Ganhos (D1)','Taxa Ganho'];
        const tableRows=rows.map(row=>[row.name+(row.unclassified?' · sem classificação':''),row.primarySource??'N/D',
            num(row.sessions),num(row.users),num(row.leads),percent(row.rate),num(row.wins),percent(row.winRate)]);
        tableRows.push(['Não atribuído (D1)','origem não persistida no D1','—','—',num(d1.metrics?.unattributed),'N/D','N/D','N/D']);
        const coverage=channels ? note('Sessões sem classificação: '+num(rows.reduce((sum,row)=>sum+(row.unclassified?row.sessions:0),0))) : '';
        return '<div class="web-panel web-behavior-card web-acquisition"><h3>Origem e Qualidade de Aquisição por Canal</h3>'+
            note('Dimensão de canal de sessão (sessionDefaultChannelGroup). Atenção: usuários por canal podem se repetir entre canais e não são somados como únicos.')+
            orderControl+(rows.length?chart(rows.map(row=>[row.name,row.sessions,null,num(row.sessions)+' sess. / '+num(row.users)+' usr.'])):
                note(channels?'Sem sessões no período.':'Canais GA4 indisponíveis.'))+coverage+
            table(columns,tableRows,'Origem e Qualidade de Aquisição por Canal','web-acquisition-table')+
            note('*Usuários por canal não são aditivos. Taxas e ganhos por canal ficam N/D sem atribuição persistida no D1.')+'</div>';
    }
    function editorialCard(title,body,source='') {
        return '<div class="web-panel web-retention-card"><div class="web-behavior-tagline"><h3>'+title+'</h3>'+
            (source?'<span class="web-executive-source">'+source+'</span>':'')+'</div>'+body+'</div>';
    }
    function editorialMetrics(items) {
        return '<dl class="web-retention-metrics">'+items.map(([label,value,hint])=>
            '<div><dt>'+escape(label)+'</dt><dd class="web-executive-value">'+escape(value)+'</dd>'+
            '<dd class="crm-note">'+escape(hint)+'</dd></div>').join('')+'</dl>';
    }
    function engagement({ga4,dates}) {
        const people=ga4.audience;
        const recurrence=editorialCard('Recorrência e Frequência',
            note('Métricas verificadas na GA4 Data API v1. Categorias não são presumidas mutuamente exclusivas no período.')+
            editorialMetrics([
                ['Novos Usuários (newUsers)',num(people?.newUsers),'Primeira visita no período'],
                ['% Novos (Denominador: totalUsers)',percent(ratio(people?.newUsers,people?.users)),'newUsers ÷ totalUsers'],
                ['Sessões por Usuário',num(ratio(people?.sessions,people?.users)),'sessions ÷ totalUsers'],
                ['Returning / 3+ Sessões','N/D','Distribuição não estimada pela média']
            ])+'<p class="web-behavior-note"><strong>Limite dos dados:</strong> Returning Users e a faixa 3+ sessões ficam N/D quando a consulta GA4 não fornece a distribuição exata. A média sessions/totalUsers não estima essa distribuição.</p>');
        const cohorts=ga4.cohorts;
        const cohortRows=cohorts?.map(row=>[date(row.start)+' a '+date(row.end),num(row.size),
            ...row.retention.map(value=>value==='Pendente'?value:percent(value))]);
        const cohort=editorialCard('Coorte de Retenção Semanal',
            note('Retenção = membros ativos da coorte na janela ÷ tamanho inicial × 100. Janelas semanais rotuladas W1 / W2 / W4 (não chamadas D7/D14/D30 sem dado diário exato).')+
            (cohorts==null?note('Consulta de coorte indisponível.'):cohorts.length===0?
                note('O período não contém uma semana de aquisição completa.'):
                table(['Semana de Aquisição','Coorte Inicial','W1 (Sem. 1)','W2 (Sem. 2)','W4 (Sem. 4)'],
                    cohortRows,'Coorte de Retenção Semanal','web-retention-table'))+
            note('Período consultado de '+date(dates.start)+' a '+date(dates.end)+
                '. Pendente indica que a semana de acompanhamento ainda não terminou. N/D indica ausência de dados verificáveis.'));
        const articles=ga4.articles;
        const blog=editorialCard('Engajamento por Artigo do Blog',
            note('Agrupado exclusivamente por slug/ID sanitizado (allowlist sem PII ou URL com parâmetros livres).')+
            (articles==null?note('Consulta por artigo indisponível.'):
                table(['Identificador do Artigo','blog_view','card_click','cta_click','blog_share'],articles.map(article=>
                    ['ART-'+article.id,num(article.blog_view),num(article.blog_card_click),
                        num(article.blog_cta_click),num(article.blog_share)]),'Engajamento por Artigo do Blog','web-retention-table'))+
            note('Cliques em CTA representam volume absoluto por artigo. Uma conversão só pode ser atribuída ao artigo quando o vínculo for demonstrável.'),'GA4');
        const originLabels={cta_final:'Final da página',blog:'Blog',faq:'FAQ',como_funciona:'Como Funciona',hero:'Destaque inicial'};
        const originRows=ga4.ctaOrigins?.filter(row=>Object.hasOwn(originLabels,row.origin)).map(row=>
            [originLabels[row.origin],num(row.count)]);
        const interactions=editorialCard('FAQ, Como Funciona e CTAs por Origem',
            '<h4>Cliques em CTA (cta_click por origem):</h4>'+
            (ga4.ctaOrigins==null?note('Distribuição por origem indisponível.'):
                table(['Origem','Cliques'],originRows,'Cliques em CTA por origem','web-retention-table'))+
            editorialMetrics([
                ['FAQ (faq_toggle)',num(ga4.events?.faq_toggle),'Expansões de perguntas'],
                ['Como Funciona (how_it_works_step)',num(ga4.events?.how_it_works_step),'Interações com etapas']
            ])+note('Esses eventos registram interações. Exposição e abandono não são inferidos.'));
        const testimonials=ga4.testimonials;
        const directions=testimonials?.directions;
        const testimonial=editorialCard('Seção Depoimentos',
            note(testimonials?.synthetic?'Dados sintéticos do EXP.':
                'Depoimentos indisponíveis. Homologação no ambiente alvo não verificada.')+
            editorialMetrics([
                ['Exposições (testimonial_view)',num(testimonials?.views),'Visualizações da seção'],
                ['Navegação (prev / next)',directions?num(directions.prev)+' / '+num(directions.next):'N/D',
                    'Interações para voltar ou avançar']
            ])+note('A leitura se limita a exposições e navegação, sem avaliações, nomes ou textos de autores.'));
        return '<section class="web-retention" aria-label="Retenção e engajamento editorial">'+
            '<header class="web-retention-heading"><p class="web-executive-eyebrow">3. RETENÇÃO &amp; ENGAJAMENTO EDITORIAL</p>'+
            '<h2>Recorrência, Coortes e Performance de Conteúdo</h2></header>'+
            '<div class="web-retention-grid">'+recurrence+cohort+blog+interactions+'</div>'+testimonial+'</section>';
    }
    const profile = row => [text(row.purpose),text(row.type),text(row.location),
        row.bedrooms===null?'Quartos não informados':row.bedrooms===0?'Todos os quartos':row.bedrooms+'+ quartos'].join(' · ');
    function portfolio({stock,stockFetchedAt}) {
        const available=stock?.Disponível;
        const low=Number.isFinite(available)&&available<=2;
        const availability=!Number.isFinite(available)?'Disponibilidade do estoque não verificada.':
            low?'Estoque baixo. '+num(available)+' disponíveis (≤ 2).':
            'Estoque disponível adequado ('+num(available)+' ativos > 2).';
        const statuses=['Disponível','Reservado','Vendido','Alugado','Inativo'];
        return '<div class="web-panel web-market-card"><div class="web-behavior-tagline">'+
            '<h3>Fotografia Atual do Portfólio</h3><span class="web-executive-source">D1 independente</span></div>'+
            '<p class="'+(low?'crm-error-box':'web-market-availability')+'"><strong>'+escape(availability)+'</strong></p>'+
            note('Estoque é fotografia atual no momento da consulta (não fluxo acumulado do período). Mantido ativo mesmo em indisponibilidade do GA4.')+
            note('Snapshot do estoque · '+datetime(stockFetchedAt))+
            '<dl class="web-market-stock">'+statuses.map(label=>'<div><dt>'+label+'</dt>'+
                '<dd class="web-executive-value">'+num(stock?.[label])+'</dd></div>').join('')+'</dl></div>';
    }
    function demandProfile(ga4,rows) {
        const searches=rows?.reduce((total,row)=>total+row.searches,0);
        const purposes={Comprar:'Comprar / Venda',Alugar:'Alugar / Locação',Todos:'Todos'};
        const dimensions=[
            ['Cidade / Bairro',row=>row.location],
            ['Tipo de Imóvel',row=>row.type],
            ['Finalidade (Normalizada)',row=>purposes[row.purpose]],
            ['Dormitórios',row=>row.bedrooms===0?'Todos os quartos':row.bedrooms===null?null:row.bedrooms+'+ quartos'],
            ['Faixa de Preço',()=>null]
        ];
        const breakdown=dimensions.map(([heading,field])=>{
            const counts=new Map();
            for(const row of rows??[]) {
                const key=text(field(row));
                counts.set(key,(counts.get(key)??0)+row.searches);
            }
            const categories=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
            return '<div><h4>'+heading+'</h4>'+(categories.length?
                '<dl>'+categories.map(([label,count])=>'<div><dt>'+escape(label)+'</dt><dd>'+num(count)+
                    ' · '+percent(ratio(count,searches))+'</dd></div>').join('')+'</dl>':
                note(rows?'Sem buscas no período.':'Dados indisponíveis.'))+'</div>';
        }).join('');
        return '<div class="web-panel web-market-card"><h3>Perfil da Demanda Buscada</h3>'+
            note('Base de property_search: '+num(ga4.events?.property_search)+' buscas no período. Penedo é distrito de Itatiaia e aparece em separado das buscas genéricas pela cidade. Comprar equivale a Venda, e Alugar a Locação.')+
            '<p><span class="web-executive-source">Diagnóstico property_filter: '+num(ga4.events?.property_filter)+
            ' interações (não somadas)</span></p>'+
            '<div class="web-market-profile">'+breakdown+'</div>'+
            note('Os percentuais usam '+num(searches)+' buscas do relatório por perfil. Cada busca aparece uma vez em cada dimensão, por isso os percentuais de dimensões diferentes não são aditivos. Faixa de preço não é coletada no evento canônico.')+'</div>';
    }
    function suppressedDemand(rows,metrics) {
        const known=rows?.reduce((total,row)=>total+row.known,0);
        const zero=Number.isFinite(known)&&known>0 ? rows.reduce((total,row)=>total+row.noResults,0) : null;
        const indicators=[
            ['Buscas sem resultado (result_count = 0)',num(zero),'Eventos canônicos · GA4'],
            ['Taxa sem resultado (base contagem conhecida)',percent(ratio(zero,known)),
                num(known)+' buscas com contagem conhecida'],
            ['Fórmula Score Demanda Reprimida (0–100)','50×min(sem_res/10,1) + 30×taxa + 20×zero_oferta',
                'Taxa em proporção. Zero_oferta vale 1 quando nenhuma oferta elegível está disponível.']
        ];
        const tableRows=rows?.map(row=>[profile(row),num(row.searches),num(row.known),
            num(row.known>0?row.noResults:null),percent(row.rate),num(row.active),num(row.score),
            [row.review?'Gatilho R2 (≥3/sem & 0 disp.)':'Monitorar',row.small?'Amostra pequena (<10)':null,
                row.known===0?'0 buscas com contagem conhecida':row.noResults<3?'Menos de 3 buscas sem resultado':null].filter(Boolean).join(' · ')]);
        return '<div class="web-panel web-market-card"><h3>Buscas sem Resultado e Demanda Reprimida</h3>'+
            note('Cruzamento de perfil GA4 com result_count = 0 (no_results) contra oferta elegível atual no D1.')+
            '<p class="web-behavior-note web-market-capture"><strong>CAPTAÇÃO DIRETA (D1) · '+num(metrics?.captureAll)+
            '</strong><span>Leads registrados na categoria Captação. Oportunidades inferidas aparecem na tabela de demanda reprimida.</span></p>'+
            '<dl class="web-market-indicators">'+indicators.map(([label,value,hint])=>'<div><dt>'+escape(label)+
                '</dt><dd>'+escape(value)+'</dd><dd class="crm-note">'+escape(hint)+'</dd></div>').join('')+'</dl>'+
            (known===0?note('0 buscas com contagem conhecida. Taxa e score indisponíveis.'):'')+
            table(['Perfil','Buscas','Contagem conhecida','Sem resultado','Taxa','Disponíveis','Score','Sinalização'],
                tableRows,'Demanda reprimida','web-market-table')+
            '<p class="web-behavior-note"><strong>Critérios da demanda reprimida:</strong> R2 sinaliza perfis com pelo menos 3 buscas sem resultado no período e 0 imóveis disponíveis elegíveis. Menos de 10 buscas indica amostra pequena. Score fica N/D quando faltam dados do perfil, da contagem de resultados ou da oferta.</p></div>';
    }
    function demand({ga4,demand,d1}) {
        return '<section class="web-market" aria-label="Inteligência de mercado e oferta"><header class="web-market-heading">'+
            '<p class="web-executive-eyebrow">4. INTELIGÊNCIA DE MERCADO &amp; OFERTA</p>'+
            '<h2>Perfil de Demanda, Demanda Reprimida e Estoque Atual</h2>'+
            note('Unidade canônica: property_search (property_filter separado como diagnóstico)')+'</header>'+
            portfolio(d1)+demandProfile(ga4,demand)+suppressedDemand(demand,d1.metrics)+'</section>';
    }
    const commercialPill = (label,tone='neutral') => ({label,tone});
    function commercialTable(columns,rows,label,classes='') {
        const renderCell=cell=>Array.isArray(cell)?cell.map(pill=>
            '<span class="web-commercial-pill web-commercial-pill-'+pill.tone+'">'+escape(pill.label)+'</span>').join(' '):escape(cell);
        if(!rows?.length) return table(columns,rows,label);
        return '<div class="web-commercial-scroll" tabindex="0" role="region" aria-label="'+escape(label)+'">'+
            table(columns,rows,label,'web-commercial-table '+classes,renderCell)+'</div>';
    }
    function commercialCards(items,classes='') {
        return '<dl class="web-commercial-metrics '+classes+'">'+items.map(([label,value,caption,alert])=>
            '<div'+(alert?' class="web-commercial-metric-alert"':'')+'><dt>'+escape(label)+'</dt>'+
            '<dd class="web-executive-value">'+escape(value)+'</dd>'+(caption?'<dd class="crm-note">'+escape(caption)+'</dd>':'')+'</div>').join('')+'</dl>';
    }
    const propertyRatioFormat = new Intl.NumberFormat('pt-BR',{
        style:'percent',minimumFractionDigits:2,maximumFractionDigits:2
    });
    const publicPropertyTitle = (title,code) => title?.trim() || code;
    function commercialHeader(title,subtitle,badge) {
        return '<div class="web-commercial-card-header"><div><h3>'+escape(title)+'</h3>'+note(subtitle)+
            '</div><span class="web-commercial-pill">'+escape(badge)+'</span></div>';
    }
    function efficiency({performance}) {
        const labels={Alta:'Alta (> mediana)',Média:'Média (= mediana)',Baixa:'Baixa (< mediana)'};
        const columns=['Código YTI','Imóvel (Título Público)','Status','Views (GA4)','Cliques WhatsApp','Leads D1 (Vínculo Atual)',
            'Razão Leads/Views','Classificação / Alerta'];
        const rows=performance?.top.slice(0,10).map(row=>{
            const flags=[];
            if(row.small) flags.push(commercialPill('Amostra pequena (<20 views)','warning'));
            if(row.level) flags.push(commercialPill(labels[row.level],row.level==='Alta'?'high':'neutral'));
            if(row.review) flags.push(commercialPill('Revisar (≥10v / ≤1L)','review'));
            return [row.code,publicPropertyTitle(row.titulo_publico,row.code),
                [commercialPill(row.status,row.status==='Reservado'?'warning':'neutral')],
                num(row.views_ga4),num(row.cliques_whatsapp),num(row.leads_d1),
                Number.isFinite(row.razao)?propertyRatioFormat.format(row.razao):'N/D',flags.length?flags:'N/D'];
        });
        const reviews=performance?.review??[];
        const banner=reviews.length?'<div class="web-commercial-alert">'+
            '<p><span class="web-commercial-pill web-commercial-pill-review">REVISAR ANÚNCIO (REGRA R2: ≥ 10 VIEWS E ≤ 1 LEAD)</span></p>'+
            '<ul>'+reviews.map(row=>'<li><strong>'+escape(row.code+' — '+publicPropertyTitle(row.title,row.code))+' ('+
                num(row.views)+' views · '+num(row.leads)+' leads D1)</strong></li>').join('')+'</ul>'+
            '<p>Possíveis causas para análise humana: verificar foto de capa, clareza de descrição/condomínio, aderência ao público buscado ou posicionamento comercial (sem inferir preço como fato).</p></div>':'';
        const excluded=performance?.unmatched && [...performance.unmatched,...performance.closed];
        const excludedLabel=excluded ? num(excluded.length)+(excluded.length===1?' imóvel':' imóveis')+
            (excluded.length?' ('+excluded.map(row=>row.code+' — '+(row.status??'Sem correspondência')).join(', ')+')':'') : 'N/D';
        return '<div class="web-panel web-commercial-card">'+commercialHeader(
            'Eficiência por Imóvel (Top 10) e Anúncios a Revisar',
            'Cruzamento por código estável YTI-####. Razão = Leads D1 vinculados atuais ÷ Views GA4 × 100.',
            'Classificação Alta/Média/Baixa (vs. mediana) restrita a imóveis com ≥ 20 views.')+
            banner+commercialTable(columns,rows,'Eficiência por Imóvel','web-commercial-efficiency')+
            '<div class="web-commercial-footer">'+note('*A razão agregada pode superar 100% (ex.: leads vindos direto via WhatsApp/indicação sem abertura de ficha no período) e não representa probabilidade individual. Vínculo refletido é o vínculo atual no D1.')+
            '<div><p><strong>Sem correspondência / Encerrados no período: '+escape(excludedLabel)+'.</strong></p>'+
            note('Encerrados são imóveis com atividade ou fechamento vinculado no período e status atual encerrado ou inativo.')+'</div></div></div>';
    }
    function operations({d1},printing) {
        const m=d1.metrics;
        const stock=m?.operation;
        const stageLabels={'Qualificação':'Em Atendimento','Proposta Enviada':'Proposta'};
        const selected=m?.latest?.filter(row=>printing || responseFilter==='all' ||
            row.firstContactMissing===(responseFilter==='pending'));
        const latest=selected?.map(row=>{
            const stage=row.stage==='Novo Lead' && row.firstContactMissing?'Novo (Sem 1º contato)':stageLabels[row.stage]??text(row.stage);
            const tone=row.stage==='Novo Lead' && row.firstContactMissing?'warning':row.stage==='Visita Agendada'?'high':'neutral';
            return [row.code??row.source??'Sem vínculo',text(row.type),[commercialPill(stage,tone)],date(row.day)];
        });
        return '<div class="web-panel web-commercial-card">'+(printing?'':'<span id="web-crm" tabindex="-1" class="web-section-anchor"></span>')+
            commercialHeader('Operação CRM Agregada',
                'Contagem distinta por ID (deleted_at IS NULL). Separa fluxo do período de estoque atual.',
                'Sem ranking de corretor (sem responsável persistido)')+
            commercialCards([
                ['Recebidos (Fluxo)',num(m?.leadsAll),'Fluxo no período'],
                ['Abertos (Estoque)',num(stock?.open),'Estoque atual'],
                ['Sem 1º Contato',num(stock?.withoutFirstContact),'Estoque atual',true],
                ['Pendentes Follow-up',num(stock?.pendingFollowup),'Estoque atual'],
                ['Ganhos / Perdidos',num(m?.closures.won)+' / '+num(m?.closures.lost),'Data real encerramento'],
                ['Captações (Fluxo)',num(m?.captureAll),'Proprietários no período']
            ],'web-commercial-operation-metrics')+
            '<div class="web-commercial-subheading"><h4>ÚLTIMOS LEADS RECEBIDOS (SOMENTE LEITURA • ZERO PII)</h4>'+
            note('Apenas código YTI, etapa e data. A resposta considera o primeiro contato registrado.')+
            (printing?'':'<div class="crm-report-toolbar"><label for="web-response-filter">Resposta:</label>'+
                '<select id="web-response-filter" title="Filtrar últimos leads por resposta" class="crm-action">'+
                [['all','Todos'],['pending','Aguardando resposta'],['responded','Respondidos']].map(([value,label])=>
                    '<option value="'+value+'"'+(responseFilter===value?' selected':'')+'>'+label+'</option>').join('')+
                '</select></div>')+'</div>'+
            commercialTable(['Imóvel / Origem','Tipo','Etapa Atual','Data de Criação'],latest,'Últimos leads recebidos','web-commercial-leads')+'</div>';
    }
    function responseSla({d1}) {
        const m=d1.metrics;
        const response=m?.response;
        const formatHours=value=>Number.isFinite(value)?num(value)+'h':'N/D';
        const buckets=[['< 24h (Rápido)',m?.sla.under24,'fast'],
            ['24–48h inclusive (Intermediário)',m?.sla.from24To48,'medium'],['> 48h (Crítico)',m?.sla.over48,'slow']];
        const bars='<ul class="web-sla-bars">'+buckets.map(([label,count,tone])=>{
            const share=ratio(count,response?.attended);
            return '<li><div><span>'+escape(label)+'</span><strong>'+num(count)+' ('+percent(share)+')</strong></div>'+
                '<div class="crm-print-track web-sla-'+tone+'" aria-hidden="true"><span style="width:'+((share??0)*100)+'%"></span></div></li>';
        }).join('')+'</ul>';
        return '<div class="web-panel web-commercial-card"><h3>Tempo de Resposta e SLA</h3>'+
            note('Coorte de leads criados no período. Tempo = first_contact_at - created_at em horas corridas (não usa clique WhatsApp).')+
            commercialCards([['Média',formatHours(response?.mean)],['Mediana',formatHours(response?.median)],
                ['Cobertura',response ? percent(ratio(response.attended,response.total))+' ('+num(response.attended)+'/'+num(response.total)+')':'N/D']],
                'web-commercial-response-metrics')+
            '<h4>Distribuição dos Leads Atendidos:</h4>'+bars+
            '<div class="web-commercial-subheading web-sla-pending"><h4>Pendentes Sem 1º Contato (Idade até agora):</h4></div>'+
            commercialCards([['Pendentes > 24h',num(m?.pendingFirstContact.over24),'',true],
                ['Pendentes > 48h / Desc.',num(m?.pendingFirstContact.over48)+' / '+num(m?m.sla.pending+m.sla.unknown:null)]],
                'web-commercial-pending-metrics')+
            '<p class="web-behavior-note">Regra de cálculo: Limites 24h e 48h exatos entram na faixa intermediária 24–48h. Registros sem first_contact_at válido ou negativos ficam marcados como Desconhecidos.</p></div>';
    }
    function commercial(model,printing=false) {
        return '<section class="web-commercial" aria-label="Portfólio e operação comercial"><header class="web-commercial-heading">'+
            '<p class="web-executive-eyebrow">5. PORTFÓLIO &amp; OPERAÇÃO COMERCIAL</p>'+
            '<h2>Eficiência dos Imóveis e Operação CRM Agregada</h2></header>'+efficiency(model)+
            '<div class="web-commercial-grid">'+operations(model,printing)+responseSla(model)+'</div></section>';
    }
    function metadata({version,environment,dates,ga4,d1,zone},state) {
        const display=environment??'Ambiente não identificado';
        const difference=ga4.timeZone&&ga4.timeZone!==zone?'<p class="web-notice">'+
            escape('Fuso da propriedade GA4 '+ga4.timeZone+' diverge de '+zone+'.')+'</p>':'';
        const versionOrUnknown=value=>escape(typeof value==='string'&&value.trim()?value:'não verificada');
        return '<p><strong>'+escape(display)+'</strong> · App '+versionOrUnknown(version)+(ga4.mock?' · GA4 sintético':'')+
            ' · GTM/Analytics '+versionOrUnknown(ga4.verifiedVersion)+'</p>'+
            '<p>'+date(dates.start)+' a '+date(dates.end)+' · Anterior '+date(dates.previousStart)+' a '+date(dates.previousEnd)+'</p>'+
            '<p>GA4 '+escape(datetime(ga4.fetchedAt))+' · D1 '+escape(datetime(d1.fetchedAt))+'</p>'+difference+
            (state?'<p>'+escape(captions[state])+'</p>':'');
    }
    const sectionsInView=()=>[...target.querySelectorAll('details[data-web-section]')];
    function updateExpand() {
        const sections=sectionsInView();
        const allOpen=sections.length===reportSections.length && sections.every(section=>section.open) && !glossary.hidden;
        expand.disabled=sections.length!==reportSections.length;
        expandLabel.textContent=allOpen?'Recolher tudo':'Expandir tudo';
        expand.setAttribute('aria-expanded',String(allOpen));
    }
    function setGlossary(open) {
        glossary.hidden=!open;
        glossaryToggle.setAttribute('aria-expanded',String(open));
    }
    function rememberSections() {
        for(const section of sectionsInView()){
            if(section.open)openSections.add(section.dataset.webSection);
            else openSections.delete(section.dataset.webSection);
        }
    }
    function render(model) {
        rememberSections();
        environmentInfo.innerHTML=metadata(model);
        target.innerHTML=summary(model)+indicators(model)+reportSections.map(([id,label,build])=>
            '<details class="web-report-section" data-web-section="'+id+'"'+(openSections.has(id)?' open':'')+
            '><summary title="Expandir ou recolher '+escape(label)+'">'+escape(label)+'</summary>'+build(model)+'</details>'
        ).join('');
        describe(model.state);
        pdf.disabled=model.status==='indisponível';
        updateExpand();
    }
    function updateRefresh() {
        clearTimeout(timer);
        const remaining=Math.max(0,Math.ceil((nextRefresh-Date.now())/1000));
        refresh.disabled=remaining>0||requests.has(period.value);
        refreshLabel.textContent=remaining?'Atualizar em '+remaining+' s':'Atualizar';
        if(remaining) timer=setTimeout(updateRefresh,1000);
    }

    window.loadCrmReport = (force=false) => {
        const selection=period.value;
        if(requests.has(selection)) return requests.get(selection);
        if(force && Date.now()<nextRefresh) return Promise.resolve();
        if(force) nextRefresh=Date.now()+60_000;
        if(report?.period!==Number(selection)) {
            report=null;
            rememberSections();
            target.innerHTML='';
            updateExpand();
            environmentInfo.textContent=unverifiedVersions;
            pdf.disabled=true;
        }
        describe('loading');
        target.setAttribute('aria-busy','true');
        const load=(async ()=>{
            try {
                const result=await api('/crm/analytics/overview?period='+encodeURIComponent(selection)+(force?'&refresh=1':''));
                if(period.value===selection) { report=result; render(result); }
            } catch {
                if(period.value===selection) {
                    if(report) {
                        report={...report,state:'expired'};
                        render(report);
                        describe('expired','Sem conexão com o servidor. Exibindo a última consulta desta aba.');
                    } else describe('d1_error','Conexão indisponível. Não foi possível consultar o GA4 e o D1.');
                }
            } finally {
                requests.delete(selection);
                if(period.value===selection) target.setAttribute('aria-busy','false');
                updateRefresh();
            }
        })();
        requests.set(selection,load);
        updateRefresh();
        return load;
    };
    period.addEventListener('change',()=>window.loadCrmReport());
    refresh.addEventListener('click',()=>window.loadCrmReport(true));
    target.addEventListener('change',event=>{
        if(!report)return;
        const {id,value}=event.target;
        if(id==='web-sort'&&['leads','rate','sessions'].includes(value)){
            order=value;
            target.querySelector('.web-acquisition').outerHTML=acquisition(report.ga4,report.d1,false);
        }else if(id==='web-response-filter'&&['all','pending','responded'].includes(value)){
            responseFilter=value;
            target.querySelector('.web-commercial-grid > .web-commercial-card').outerHTML=operations(report,false);
        }else return;
        element(id)?.focus({preventScroll:true});
    });
    target.addEventListener('toggle',updateExpand,true);
    target.addEventListener('click',event=>{
        if(event.target.closest('a[href="#web-crm"]')){
            const section=target.querySelector('[data-web-section="commercial"]');
            if(section)section.open=true;
        }
    });
    expand.addEventListener('click',()=>{
        const open=expand.getAttribute('aria-expanded')!=='true';
        for(const section of sectionsInView())section.open=open;
        setGlossary(open);
        updateExpand();
    });
    glossaryToggle.addEventListener('click',()=>{
        setGlossary(glossary.hidden);
        updateExpand();
    });

    function closePrint() {
        print.hidden=true;
        print.innerHTML='';
        element('app-shell').inert=false;
        returnFocus?.focus();
    }
    pdf.addEventListener('click',()=>{
        if(!report) return;
        returnFocus=document.activeElement;
        print.setAttribute('role','dialog');
        print.setAttribute('aria-modal','true');
        print.setAttribute('aria-labelledby','crm-print-title');
        print.innerHTML='<article class="crm-print-paper">'+
            '<header><span class="crm-print-brand">Yolanda Imóveis</span><h1 id="crm-print-title">Inteligência Web · Relatório completo</h1>'+
            metadata(report,report.state)+'</header>'+
            summary(report,true)+indicators(report)+journey(report,true)+engagement(report)+demand(report)+commercial(report,true)+
            '<section class="web-glossary web-print-glossary"><p class="web-executive-eyebrow">'+
            escape(element('crm-glossary-eyebrow').textContent)+'</p><h2>'+escape(glossaryToggle.textContent.trim())+'</h2>'+
            '<div class="web-glossary-grid">'+glossary.innerHTML+'</div></section>'+
            '<div class="crm-print-actions no-print"><button type="button" class="crm-action" id="crm-print-confirm" title="Imprimir ou salvar relatório em PDF">Imprimir / Salvar PDF</button>'+
            '<button type="button" class="crm-action" id="crm-print-close" title="Voltar à Inteligência Web">Voltar</button></div></article>';
        print.hidden=false;
        element('app-shell').inert=true;
        element('crm-print-confirm').onclick=()=>window.print();
        element('crm-print-close').onclick=closePrint;
        element('crm-print-confirm').focus();
    });
    print.addEventListener('keydown',event=>{
        if(event.key==='Escape') { event.preventDefault(); closePrint(); }
        if(event.key==='Tab') {
            const first=element('crm-print-confirm'),last=element('crm-print-close');
            if(event.shiftKey&&document.activeElement===first) { event.preventDefault(); last.focus(); }
            else if(!event.shiftKey&&document.activeElement===last) { event.preventDefault(); first.focus(); }
        }
    });
    for (const button of document.querySelectorAll('[data-crm-module]')) {
        button.addEventListener('click',()=>{
            switchMainTab(button.dataset.crmModule);
            if(button.dataset.crmModule==='inteligencia') title.focus();
        });
    }
    switchMainTab('dia');
})();
