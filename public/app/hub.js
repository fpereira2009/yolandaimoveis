(() => {
    const install = document.getElementById('crm-install');
    const standalone = matchMedia('(display-mode: standalone)');
    let installPrompt;
    const updateInstall = () => { install.hidden = standalone.matches || !installPrompt; };
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        installPrompt = event;
        updateInstall();
    });
    window.addEventListener('appinstalled', () => { installPrompt = null; updateInstall(); });
    standalone.addEventListener('change',updateInstall);
    install.addEventListener('click', async () => {
        const prompt = installPrompt;
        installPrompt = null;
        updateInstall();
        await prompt?.prompt();
    });
    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'}).catch(()=>{});
    }

    const period = document.getElementById('crm-report-period');
    const status = document.getElementById('crm-report-status');
    const data = document.getElementById('crm-report-data');
    const title = document.getElementById('crm-report-title');
    const refresh = document.getElementById('crm-report-refresh');
    const pdf = document.getElementById('crm-report-pdf');
    const print = document.getElementById('crm-print');
    const shareTitle = 'Compartilhamento por WhatsApp';
    const shareDescription = 'Mede a divulgação orgânica de imóveis fora da sequência de conversão.';
    const format = new Intl.NumberFormat('pt-BR');
    function environmentLabel(hostname, status) {
        if (['localhost','127.0.0.1','[::1]'].includes(hostname)) {
            return status==='demo'?'Dados sintéticos · EXP':'Ambiente EXP';
        }
        if (/^(?:[a-f0-9]+\.)?dev\.yolanda-site\.pages\.dev$/.test(hostname)) return 'Ambiente DEV';
        if (/^(?:[a-f0-9]+\.)?teste\.yolanda-site\.pages\.dev$/.test(hostname)) return 'Ambiente TESTE';
        return '';
    }
    const states = {
        demo:'Demonstração GA4 · dados sintéticos.',
        not_configured:'GA4 ainda não configurado. Os indicadores do CRM estão disponíveis.',
        partial:'Parte dos relatórios do GA4 está indisponível.',
        stale:'Exibindo a última consulta disponível do GA4.',
        unavailable:'GA4 indisponível. Os indicadores do CRM estão disponíveis.',
        ok:'Dados D1 + GA4.'
    };
    const steps = [['property_search','Pesquisa'],['property_view','Detalhe do imóvel'],
        ['whatsapp_click','Clique WhatsApp'],['lead_whatsapp','Contato registrado']];
    let report, requestId = 0, returnFocus;
    const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const num = value => Number.isFinite(value) ? format.format(value) : '—';
    const metric = (source,key) => source ? (source[key] ?? 0) : null;
    const mini = (rows, firstOverdue=false) => '<div class="crm-mini-grid">'+rows.map(([name,value,detail],i)=>
        '<div'+(i===0&&firstOverdue?' class="crm-overdue"':'')+'><span>'+escape(name)+'</span><strong>'+num(value)+'</strong>'+
        (detail?'<small>'+escape(detail)+'</small>':'')+'</div>').join('')+'</div>';
    const list = items => items?.length ? '<ul>'+items.map(html=>'<li>'+html+'</li>').join('')+'</ul>' : '<p>'+ (items?'Sem registros.':'Indicador indisponível.')+'</p>';
    function rank(rows, key) {
        if (!rows) return null;
        const totals=new Map();
        for(const row of rows) if(row[key] && row[key]!=='(not set)')totals.set(row[key],(totals.get(row[key])??0)+row.count);
        return [...totals].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),'pt-BR'));
    }
﻿    const filled = value => value && value !== 'Todos' && value !== '(not set)';
    const percent = (value, base) => base > 0 && Number.isFinite(value) ? num(Math.round(100*value/base))+'%' : '—';
    const delta = (value, prior) => prior > 0 && Number.isFinite(value)
        ? ((value-prior)>=0?'+':'')+Math.round(100*(value-prior)/prior)+'%' : '—';
    const minutes = value => !Number.isFinite(value) ? '—' : value >= 1440 ? num(Math.floor(value/1440))+' d'
        : value >= 60 ? num(Math.floor(value/60))+' h '+num(Math.floor(value%60))+' min' : num(Math.round(value))+' min';
    const positive = rows => rows?.filter(row=>row.count>0) ?? [];
    function journey(ga) {
        return [
            ['Usuários',ga?.audience?.visitors,'Pessoas únicas',ga?.previousAudience?.visitors],
            ['Sessões',ga?.audience?.sessions,'Visitas ao site',ga?.previousAudience?.sessions],
            ['Buscas',metric(ga?.events,'property_search'),'Filtros aplicados',metric(ga?.previous,'property_search')],
            ['Imóveis vistos',metric(ga?.events,'property_view'),'Fichas abertas',metric(ga?.previous,'property_view')],
            ['Contatos registrados',metric(ga?.events,'lead_whatsapp'),'Leads confirmados',metric(ga?.previous,'lead_whatsapp')],
            ['Captações',metric(ga?.events,'owner_lead'),'Proprietários',metric(ga?.previous,'owner_lead')]
        ];
    }
    function listingRows(ga) {
        const contacts = ga?.propertyContacts && new Map(ga.propertyContacts.map(row=>[row.code,row.count]));
        return ga?.properties?.map(row=>{
            const leads = contacts ? contacts.get(row.code) ?? 0 : null;
            return {...row,leads,small:row.count<20,review:leads!==null && row.count>=20 && leads/row.count<=.05};
        }) ?? null;
    }
    const profile = row => [
        filled(row.purpose)?row.purpose:null,filled(row.type)?row.type:null,
        filled(row.location)?row.location:null,Number(row.bedrooms)>0?row.bedrooms+'+ quartos':null
    ].filter(Boolean).join(' · ') || 'Perfil sem filtros identificados';
    function dashboard(report) {
        const ga = report.ga4 && (report.ga4Status!=='demo' && report.crm.propertyContacts
            ? {...report.ga4,propertyContacts:report.crm.propertyContacts} : report.ga4);
        const pending = report.crm.pending ?? [];
        const commercial = report.crm.commercial ?? {};
        const listings = listingRows(ga);
        const reviews = positive(listings).filter(row=>row.review);
        const gaps = positive(ga?.noResults).map(row=>({...row,small:row.count<10}));
        const recurrent = gaps.filter(row=>row.count>=2 && row.activeListings===0);
        const contacts = metric(ga?.events,'lead_whatsapp');
        const previous = metric(ga?.previous,'lead_whatsapp');
        const change = contacts!=null && previous!=null ? contacts-previous : null;
        return {ga,pending,commercial,listings,reviews,gaps,recurrent,summary:[
            contacts===null ? 'Contatos registrados indisponíveis para o período.' :
                num(contacts)+' contatos registrados'+(change===null?'': ' ('+(change>0?'+':'')+num(change)+' vs. período anterior)')+'.',
            listings===null || ga?.propertyContacts==null ? 'Dados de revisão de anúncios indisponíveis.' : num(reviews.length)+' anúncio(s) com muitas visualizações e baixa taxa de contato.',
            ga?.noResults==null ? 'Dados de captação indisponíveis.' : num(recurrent.length)+' perfil(is) com buscas recorrentes e sem oferta ativa.'
        ]};
    }
    const signals = {healthy:'Saudável',warning:'Atenção',urgent:'Agir hoje'};
    const colors = {healthy:'Verde',warning:'Amarelo',urgent:'Vermelho'};
    const signal = (urgent, warning) => urgent?'urgent':warning?'warning':'healthy';
    const badge = (state,general=false) => '<span class="crm-signal crm-signal-'+state+'">'+
        (general?colors[state]+' · ':'')+signals[state]+'</span>';
    function blockStates(model, split='') {
        const {ga,pending,commercial,listings,reviews,gaps,recurrent}=model;
        const contacts=metric(ga?.events,'lead_whatsapp'), previous=metric(ga?.previous,'lead_whatsapp');
        const errors=metric(ga?.events,'lead_error');
        const actionableGaps=recurrent.filter(row=>!row.small).length;
        return {
            today:signal(pending.length>=3,pending.length>0||reviews.length>0||gaps.length>0),
            journey:signal(contacts===0&&previous>0,contacts===null||previous===null||contacts<previous),
            funnel:signal(errors>=3,errors>0||!(split?ga?.segmented?.[split]:ga?.events)),
            commercial:signal(commercial.newCount>=3,commercial.newCount>0||!commercial.responseSample),
            demand:signal(actionableGaps>=3,!ga?.demand?.length||recurrent.length>0),
            listings:signal(reviews.length>=3,reviews.length>0||!listings||!ga?.propertyContacts),
            capture:signal(actionableGaps>=3,recurrent.length>0||ga?.noResults==null)
        };
    }
    const generalState = states => signal(Object.values(states).includes('urgent'),Object.values(states).includes('warning'));
    const panel = (heading,state,html,wide=false) => '<section class="crm-panel'+(wide?' crm-wide':'')+
        ' bg-white p-3.5 rounded-2xl border border-sand-border shadow-card space-y-3"><header><h2 class="font-heading font-extrabold text-moss">'+
        heading+'</h2>'+ (state?badge(state):'') +'</header>'+html+'</section>';
    const empty = message => '<p class="crm-note">'+message+'</p>';
    function chart(rows, conversion=false) {
        if (!rows?.length) return empty(rows?'Sem registros no período.':'Indicador indisponível.');
        const max = Math.max(1,...rows.map(([,value])=>value));
        return '<ol class="crm-print-chart">'+rows.map(([label,value],index)=>
            '<li'+(conversion && index===rows.length-1?' class="crm-print-final"':'')+'><div><span>'+escape(label)+
            '</span><strong>'+num(value)+(conversion && index?' · '+percent(value,rows[index-1][1])+' por evento':'')+
            '</strong></div><div class="crm-print-track" aria-hidden="true"><span style="width:'+100*value/max+
            '%"></span></div></li>').join('')+'</ol>';
    }
    function table(columns, rows, label='') {
        if (!rows?.length) return empty(rows?'Sem registros no período.':'Indicador indisponível.');
        return '<div class="crm-table-wrap"><table'+(label?' aria-label="'+escape(label)+'"':'')+'><thead><tr>'+
            columns.map(column=>'<th scope="col">'+column+'</th>').join('')+
            '</tr></thead><tbody>'+rows.map(({cells,highlight,small})=>'<tr'+(highlight?' class="crm-print-attention"':'')+'>'+
            cells.map((cell,index)=>'<td>'+escape(cell)+(index===0&&small?smallBadge:'')+'</td>').join('')+
            '</tr>').join('')+'</tbody></table></div>';
    }
    const demandRows = ga => ga?.demand?.map(row=>({...row,location:filled(row.location)?row.location:null}));
    const demandTop = (rows,key) => rank(rows,key)?.find(([label])=>filled(label))?.[0] ?? '—';
    const funnelRows = events => events ? steps.map(([key,label])=>[label,metric(events,key)]) : null;
    const listingCells = row => [row.code,[row.type,row.neighborhood].filter(Boolean).join(' · ') || '—',
        num(row.count),num(row.leads),percent(row.leads,row.count)];
    const gapCells = row => [profile(row),num(row.count),num(row.activeListings)];
    const smallBadge = '<span class="crm-small-sample">amostra pequena</span>';
    const listingAction = row => row.small?'Aguardar mais visualizações':row.review?'Revisar anúncio':'Acompanhar';
    const gapAction = row => row.small?'Aguardar mais buscas':row.activeListings===0?'Captar imóveis':
        row.activeListings>0?'Verificar oferta e filtros':'Validar perfil';
    const listingColumns = ['Código','Imóvel','Views','Contatos','Taxa','Ação'];
    const captureColumns = ['Perfil buscado','Buscas sem resultado','Imóveis ativos','Ação'];
    const listingTableRows = rows => rows?.map(row=>({
        cells:[...listingCells(row),listingAction(row)],small:row.small,highlight:row.review
    }));
    const captureTableRows = rows => rows?.map(row=>({cells:[...gapCells(row),gapAction(row)],small:row.small}));
    function responsiveTable(columns, rows, label, listings=false) {
        const desktop=table(columns,rows,label);
        if(!rows?.length)return desktop;
        const cards=rows.map(({cells,small,highlight})=>{
            const start=listings?2:1;
            return '<li class="crm-insight-card"><div class="crm-insight-card-title"><strong>'+escape(cells[0])+'</strong>'+
                (small?smallBadge:highlight?'<span class="crm-signal crm-signal-warning">Revisar anúncio</span>':'')+'</div>'+
                (listings?'<p>'+escape(cells[1])+'</p>':'')+'<dl>'+cells.slice(start,-1).map((value,index)=>
                    '<div><dt>'+escape(columns[start+index])+'</dt><dd>'+escape(value)+'</dd></div>').join('')+
                '</dl><p class="crm-note">'+escape(cells.at(-1))+'</p></li>';
        });
        return '<div class="crm-insights-table">'+desktop+'</div><ul class="crm-insight-cards" aria-label="'+escape(label)+'">'+cards.join('')+'</ul>';
    }
    const purposeLegend = '<p class="crm-note crm-purpose-legend">Comprar (Venda) × Alugar (Locação)</p>';
    const funnelNote = '<p class="crm-note">Taxas por evento. Nem toda ficha aberta vem de uma busca: há acessos diretos e pela vitrine inicial.</p>';
    function funnelLoss(events) {
        const clicks=metric(events,'whatsapp_click'), contacts=metric(events,'lead_whatsapp');
        const difference=clicks!=null && contacts!=null ? Math.max(0,clicks-contacts) : null;
        return num(clicks)+' cliques no WhatsApp → '+num(contacts)+' contatos registrados'+
            (difference===null?'':' · '+num(difference)+' cliques sem registro confirmado (diferença agregada)');
    }
    const endToEnd = events => 'Ponta a ponta: '+percent(metric(events,'lead_whatsapp'),metric(events,'property_search'))+' por evento';
    const errorLine = ga => {
        const errors=metric(ga?.events,'lead_error');
        return '<p'+(errors>0?' class="crm-funnel-error"':'')+'>Erros de contato: '+num(errors)+'</p>';
    };
    const journeyCards = (ga, withDelta=false) => journey(ga).map(([label,value,caption,prior])=>
        '<div><span>'+label+'</span><strong>'+num(value)+'</strong><small>'+caption+
        (withDelta?' · Δ '+delta(value,prior):'')+'</small></div>').join('');
﻿    const detailPercent = (value,base) => base>0 && Number.isFinite(value)
        ? new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(value/base) : '—';
    const todayButton = (kind,id,content) => '<button type="button" class="crm-today-card crm-today-link" data-web-action="'+kind+
        '" data-web-value="'+escape(id)+'">'+content+'</button>';
    function todayList(model, printing=false) {
        const group = (label,rows,render,fallback) => {
            const visible=printing?rows:rows.slice(0,3);
            return '<section><h3>'+label+' ('+num(visible.length)+')</h3>'+
                (visible.length?'<ul>'+visible.map(row=>'<li>'+render(row)+'</li>').join('')+'</ul>':empty(fallback))+'</section>';
        };
        const item = printing ? (kind,id,content)=>'<div class="crm-today-card">'+content+'</div>' : todayButton;
        const eligible = positive(model.listings).filter(row=>row.review || (row.small && row.leads!==null && row.leads/row.count<=.05));
        return '<div class="crm-today-lists">'+group('Leads a retornar',model.pending,row=>item('lead',row.id,
            '<strong>'+escape(printing?row.id:row.name)+'</strong><span>'+escape([row.code,row.neighborhood].filter(Boolean).join(' · ') ||
            (printing?'Imóvel sem código vinculado':row.interest || 'Interesse não informado'))+'</span><small>Entrada há '+minutes(row.elapsedMinutes)+'</small>'),
            'Nenhum lead a retornar.')+
            group('Anúncios a revisar',eligible,row=>item('property',row.code,
                '<span class="crm-today-card-title"><strong>'+escape(row.code)+'</strong>'+
                (row.small?smallBadge:'<span class="crm-signal crm-signal-warning">Revisar anúncio</span>')+'</span>'+
                '<span>'+num(row.count)+' views · '+num(row.leads)+(row.leads===1?' contato':' contatos')+
                ' ('+detailPercent(row.leads,row.count)+' por evento)</span>'+(row.small?'<small>Aguardar mais visualizações.</small>':'')),
                model.listings && model.ga?.propertyContacts?'Nenhum anúncio sinalizado.':'Dados de revisão indisponíveis.')+
            group('Perfis a captar',model.gaps,row=>'<div class="crm-today-card"><strong>'+escape(profile(row))+'</strong>'+
                (row.small?smallBadge:'')+'<span>'+num(row.count)+' buscas sem resultado</span><small>'+gapAction(row)+'</small></div>',
                model.ga?.noResults?'Nenhum perfil com buscas sem resultado.':'Dados de captação indisponíveis.')+'</div>';
    }
    function renderFunnelPanel(model) {
        const split = document.getElementById('crm-web-purpose').value;
        const ev = split?model.ga?.segmented?.[split]:model.ga?.events;
        const clicks=metric(ev,'whatsapp_click'), contacts=metric(ev,'lead_whatsapp');
        const loss=clicks!=null && contacts!=null ? Math.max(0,clicks-contacts) : null;
        const errors=metric(model.ga?.events,'lead_error');
        const labels=['1. Pesquisa (property_search)','2. Detalhe do imóvel (property_view)',
            '3. Clique WhatsApp (intenção)','4. Contato registrado no CRM'];
        const rows=funnelRows(ev)?.map(([,count],index)=>[labels[index],count]);
        document.getElementById('crm-web-funnel-data').innerHTML = chart(rows,true)+
            '<div class="crm-funnel-comparison"><strong>'+num(clicks)+' cliques WhatsApp → '+num(contacts)+' registrados</strong>'+
            '<span>'+num(loss)+' cliques sem registro confirmado no CRM <small>(diferença agregada)</small></span></div>'+
            '<p><strong>'+escape(endToEnd(ev))+'</strong></p>'+
            (errors>0?'<div class="crm-error-box">'+errorLine(model.ga)+'<span class="crm-signal crm-signal-urgent">ALERTA CRÍTICO</span></div>':'')+
            '<div class="crm-method"><strong>Nota metodológica (A5)</strong>'+funnelNote+'</div>';
        const blocks = blockStates(model,split);
        document.getElementById('crm-web-funnel-status').innerHTML = badge(blocks.funnel);
        document.getElementById('crm-web-general').innerHTML = 'Semáforo Geral: '+badge(generalState(blocks),true);
    }
    function renderReport() {
        const model = dashboard(report);
        const {ga,commercial,listings,gaps,summary} = model;
        const blocks = blockStates(model);
        const demand = demandRows(ga);
        const totals = new Map(rank(demand,'purpose'));
        const sale=totals.get('Comprar')??0, rent=totals.get('Alugar')??0;
        data.innerHTML = '<section class="crm-week-summary"><header><div><h2>Resumo da Semana · Leitura em 10s</h2>'+
            '<p>Semáforo geral definido pelo pior estado entre os blocos abaixo</p></div>'+
            '<p id="crm-web-general" aria-live="polite"></p></header>'+list(summary.map(escape))+'</section>'+
            panel('Para hoje',blocks.today,todayList(model),true)+
            panel('Jornada do Cliente',blocks.journey,'<div class="crm-print-kpis crm-web-kpis">'+journeyCards(ga,true)+'</div>'+
                '<p class="crm-note">Δ compara períodos consecutivos de mesma duração. Sem base de comparação, aparece “—”.</p>',true)+
            '<div class="crm-conversion-grid">'+
            panel('Funil de Conversão &amp; Perdas',null,'<span id="crm-web-funnel-status"></span><div class="crm-report-toolbar">'+
                '<label for="crm-web-purpose">Finalidade</label><select class="crm-action" id="crm-web-purpose"><option value="">Todos</option>'+
                '<option value="Comprar">Venda</option><option value="Alugar">Locação</option></select></div>'+
                '<div id="crm-web-funnel-data" class="crm-funnel-data"></div>')+
            '<div class="crm-conversion-side"><aside class="crm-share-panel bg-white p-3.5 rounded-2xl border border-sand-border shadow-card">'+
                '<h2>'+shareTitle+'</h2><p class="crm-note">Fora do funil linear</p>'+
                '<div><small>Evento property_share</small><strong class="crm-share-count">'+
                num(metric(ga?.events,'property_share'))+'</strong></div><p class="crm-note">'+shareDescription+'</p></aside>'+
            panel('Status no Funil / CRM',blocks.commercial,'<div class="crm-status-grid">'+
                mini([['Novo',commercial.newCount],['Retornado',commercial.returned],['Visita',commercial.visits],['Proposta',commercial.proposals]])+'</div>'+
                '<p>Tempo médio até a primeira nota: <strong>'+minutes(commercial.responseMinutes)+'</strong> · '+num(commercial.responseSample)+' registro(s)</p>'+
                '<p class="crm-note">Cartões de origem Site, pelo status atual. Retornado inclui Qualificação ou primeira nota registrada.</p>')+'</div></div>'+
            '<div class="crm-insights-grid">'+
            panel('Demanda Imobiliária',blocks.demand,purposeLegend+
                chart(rank(demand,'location')?.slice(0,5))+'<p>Tipo '+escape(demandTop(demand,'type'))+' · Quartos '+
                escape(demandTop(demand,'bedrooms'))+'</p><p>Venda '+percent(sale,sale+rent)+' · Locação '+percent(rent,sale+rent)+'</p>')+
            panel('Eficiência da Vitrine &amp; Captação',badgeState(blocks.listings,blocks.capture),purposeLegend+
                responsiveTable(listingColumns,listingTableRows(listings),'Anúncios da vitrine',true)+
                '<p class="crm-note">Revisão sugerida a partir de 20 views e taxa de contato de até 5%.</p>'+
                '<h3>Oportunidades de Captação</h3>'+
                responsiveTable(captureColumns,captureTableRows(ga?.noResults==null?null:gaps),'Perfis de captação'))+'</div>';
        const funnelStatus = document.getElementById('crm-web-funnel-status');
        funnelStatus.closest('section').querySelector('header').append(funnelStatus);
        renderFunnelPanel(model);
    }
    const badgeState = (...states) => signal(states.includes('urgent'),states.includes('warning'));
    window.loadCrmReport = async (force=false) => {
        const ownId=++requestId;
        status.textContent='Carregando indicadores…';
        report=null;
        data.replaceChildren();
        refresh.disabled=pdf.disabled=true;
        try {
            const result=await api('/crm/analytics/overview?period='+encodeURIComponent(period.value)+(force?'&refresh=1':''));
            if(ownId!==requestId||currentMainTab!=='inteligencia')return;
            report=result;
            status.textContent=['demo','ok'].includes(report.ga4Status)?'':states[report.ga4Status]??states.unavailable;
            if(report.ga4Diagnostic){
                const {stage,httpStatus,code,oauthError,exceptionName,exceptionMessage}=report.ga4Diagnostic;
                const http=Number.isInteger(httpStatus)?(stage==='oauth'?'OAUTH HTTP ':'HTTP ')+httpStatus:null;
                const exception=[exceptionName,exceptionMessage].filter(Boolean).join(': ');
                const label=[http,oauthError??code,exception].filter(Boolean).join(' · ');
                status.textContent='GA4 indisponível ('+label+'). '+
                    (report.ga4Status==='stale'?states.stale:'Os dados disponíveis do CRM foram mantidos.');
            }
            if(report.ga4Status==='not_configured'){
                const missing=report.ga4Configuration?.missing??[];
                const invalid=report.ga4Configuration?.invalid??[];
                if(missing.length)status.textContent+=' Variáveis ausentes: '+missing.join(', ')+'.';
                if(invalid.length)status.textContent+=' Configuração inválida: '+invalid.join(', ')+'.';
            }
            const environment=document.getElementById('crm-environment');
            environment.textContent=environmentLabel(window.location?.hostname,report.ga4Status);
            environment.hidden=!environment.textContent;
            renderReport();
            pdf.disabled=false;
        } catch {
            if(ownId===requestId)status.textContent='Não foi possível carregar os indicadores.';
        } finally { if(ownId===requestId)refresh.disabled=false; }
    };
    period.addEventListener('change',()=>window.loadCrmReport());
    refresh.addEventListener('click',()=>window.loadCrmReport(true));
    data.addEventListener('change',event=>{
        if(report && event.target.id==='crm-web-purpose')renderFunnelPanel(dashboard(report));
    });
    data.addEventListener('click',event=>{
        const button=event.target.closest('[data-web-action]');
        if(!button||!report)return;
        const {webAction,webValue}=button.dataset;
        if(webAction==='lead'){
            switchMainTab('funil');
            openLeadDetail(webValue);
        }
        if(webAction==='property'){
            switchMainTab('imoveis');
            openEditProperty(webValue);
        }
    });
    function closePrint() {
        print.hidden=true;
        document.getElementById('app-shell').inert=false;
        returnFocus?.focus();
    }
    function executiveReport(report) {
        const model=dashboard(report);
        const {ga,listings,gaps,summary,commercial}=model;
        const demand=demandRows(ga);
        const purposes=new Map(rank(demand,'purpose'));
        const sale=purposes.get('Comprar')??0, rent=purposes.get('Alugar')??0;
        const environment=environmentLabel(window.location?.hostname,report.ga4Status);
        const date=value=>escape(value.split('-').reverse().join('/'));
        const section=(heading,html)=>'<section><h2>'+heading+'</h2>'+html+'</section>';
        const source=states[report.ga4Status]??states.unavailable;
        return '<article class="crm-print-paper"><header><span class="crm-print-brand">Yolanda Imobiliária</span>'+
            (environment?'<span class="crm-print-badge">'+escape(environment)+'</span>':'')+
            '<h1 id="crm-print-title">Relatório de Inteligência Imobiliária</h1><p>'+date(report.start)+' a '+date(report.end)+' · '+source+'</p></header>'+
            section('Resumo da Semana',list(summary.map(escape))+'<p>Semáforo Geral '+badge(generalState(blockStates(model)),true)+'</p>')+
            section('Para hoje',todayList(model,true))+
            section('Jornada do Cliente','<div class="crm-print-kpis">'+journeyCards(ga,true)+'</div>')+
            section('Funil de Conversão &amp; Perdas',chart(funnelRows(ga?.events),true)+
                '<p class="crm-print-profile">'+escape(funnelLoss(ga?.events))+'</p>'+
                '<p><strong>'+escape(endToEnd(ga?.events))+'</strong></p>'+
                '<p><strong>Nota metodológica (A5)</strong></p>'+funnelNote+errorLine(ga)+
                '<p class="crm-note">Cliques em telefone e origem de tráfego: coleta futura.</p>')+
            section(shareTitle,'<p class="crm-note">Fora do funil linear</p><p>Evento property_share · '+
                num(metric(ga?.events,'property_share'))+'</p><p>'+shareDescription+'</p>')+
            section('Status no Funil / CRM',mini([['Novo',commercial.newCount],['Retornado',commercial.returned],
                ['Visita',commercial.visits],['Proposta',commercial.proposals]])+
                '<p>Tempo médio até a primeira nota: '+minutes(commercial.responseMinutes)+' · '+num(commercial.responseSample)+' registro(s)</p>'+
                '<p class="crm-note">Cartões de origem Site, pelo status atual. Retornado inclui Qualificação ou primeira nota registrada.</p>')+
            section('Demanda Imobiliária',chart(rank(demand,'location'))+
                '<p class="crm-print-profile">Tipo '+escape(demandTop(demand,'type'))+' · Quartos '+escape(demandTop(demand,'bedrooms'))+
                ' · Venda '+percent(sale,sale+rent)+' · Locação '+percent(rent,sale+rent)+'</p>'+purposeLegend)+
            section('Eficiência da Vitrine',purposeLegend+responsiveTable(listingColumns,listingTableRows(listings),'Anúncios da vitrine',true))+
            section('Oportunidades de Captação',purposeLegend+responsiveTable(captureColumns,
                captureTableRows(ga?.noResults==null?null:gaps),'Perfis de captação'))+
            '<section><details open><summary><strong>Glossário dos Indicadores</strong></summary><dl class="crm-glossary">'+
            document.getElementById('crm-glossary').innerHTML+'</dl></details></section>'+
            '<div class="crm-print-actions no-print"><button type="button" class="crm-action" id="crm-print-confirm">Imprimir / Salvar PDF</button> '+
            '<button type="button" class="crm-action" id="crm-print-close">Voltar</button></div></article>';
    }
    pdf.addEventListener('click',()=>{
        if(!report)return;
        returnFocus=document.activeElement;
        print.setAttribute('role','dialog');
        print.setAttribute('aria-modal','true');
        print.setAttribute('aria-labelledby','crm-print-title');
        print.innerHTML=executiveReport(report);
        print.hidden=false;
        document.getElementById('app-shell').inert=true;
        const confirm=document.getElementById('crm-print-confirm');
        confirm.onclick=()=>window.print();
        document.getElementById('crm-print-close').onclick=closePrint;
        confirm.focus();
    });
    print.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();closePrint();}
    });
    for (const button of document.querySelectorAll('[data-crm-module]')) {
        button.addEventListener('click', () => {
            switchMainTab(button.dataset.crmModule);
            if (button.dataset.crmModule === 'inteligencia') title.focus();
        });
    }
    switchMainTab('dia');
})();
