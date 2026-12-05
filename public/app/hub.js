(() => {
    const element = id => document.getElementById(id);
    const period = element('crm-report-period');
    const status = element('crm-report-status');
    const target = element('crm-report-data');
    const title = element('crm-report-title');
    const refresh = element('crm-report-refresh');
    const pdf = element('crm-report-pdf');
    const print = element('crm-print');
    const format = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
    const percentFormat = new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
    const timeFormat = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
    const requests = new Map();
    let report, order='leads', returnFocus, nextRefresh=0, timer;

    const escape = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    const num = value => Number.isFinite(value) ? format.format(value) : 'N/D';
    const ratio = (part,whole) => Number.isFinite(part) && whole>0 ? part/whole : null;
    const percent = value => Number.isFinite(value) ? percentFormat.format(value) : 'N/D';
    const datetime = value => value ? timeFormat.format(new Date(value))+' (SP)' : 'N/D';
    const date = value => value?.split('-').reverse().join('/') ?? 'N/D';
    const text = value => value??'Não informado';
    const note = value => '<p class="crm-note">'+escape(value)+'</p>';
    function change(value,previous) {
        if(!Number.isFinite(value)||!Number.isFinite(previous)) return 'N/D';
        if(value===previous) return 'Sem variação';
        if(previous===0) return 'Novo ↑';
        const difference=(value-previous)/previous;
        return (difference>0?'↑ +':'↓ ')+percent(difference);
    }
    const captions={
        'carregando':'Carregando indicadores.',
        'válido':'Indicadores atualizados.',
        'vazio':'Nenhuma atividade registrada neste período.',
        'parcial':'Parte dos indicadores está indisponível.',
        'desatualizado':'Exibindo os últimos dados disponíveis.',
        'indisponível':'Indicadores indisponíveis.'
    };
    function describe(state,message) {
        status.dataset.state=state;
        status.textContent=message??captions[state];
    }
    const panel = (heading,html,classes='') =>
        '<section class="crm-panel web-panel '+classes+'"><h2>'+heading+'</h2>'+html+'</section>';
    function table(columns,rows,label) {
        if(!rows?.length) return note(rows?'Sem registros no período.':'Indicadores indisponíveis.');
        return '<table class="web-table" aria-label="'+escape(label)+'"><thead><tr>'+
            columns.map(column=>'<th scope="col">'+escape(column)+'</th>').join('')+'</tr></thead><tbody>'+
            rows.map(row=>'<tr>'+row.map((cell,i)=>'<td data-column="'+escape(columns[i])+'">'+escape(cell)+'</td>').join('')+'</tr>').join('')+
            '</tbody></table>';
    }
    function cards(items) {
        return '<dl class="crm-web-kpis web-kpis">'+items.map(([label,value,source,prior,unit])=>
            '<div><dt>'+escape(label)+'</dt><dd>'+num(value)+'</dd><small>'+escape(unit?unit+' · '+source:source)+'</small>'+
            (unit?'<small>Anterior '+num(prior)+' · '+escape(change(value,prior))+'</small>':'')+'</div>').join('')+'</dl>';
    }
    function chart(items) {
        const max=Math.max(1,...items.map(([,value])=>value??0));
        return '<ol class="crm-print-chart web-journey">'+items.map(([label,value,base])=>
            '<li><div><span>'+escape(label)+'</span><strong>'+num(value)+'</strong></div>'+
            '<div class="crm-print-track" aria-hidden="true"><span style="width:'+((value??0)*100/max)+'%"></span></div>'+
            (base!==undefined?note('Intensidade em relação à etapa anterior '+percent(ratio(value,base))):'')+'</li>').join('')+'</ol>';
    }

    function summary(model) {
        const {ga4,d1,demand,performance}=model;
        const latest=d1.metrics?.current.leads??null;
        const prior=d1.metrics?.previous.leads??null;
        const error=ga4.events?.lead_error;
        const shortage=d1.stock?.Disponível<=2;
        const opportunity=demand?.find(row=>row.review);
        const property=performance?.top.find(row=>row.review);
        const reason=error>0 ? ['Vermelho','Há erros registrados no envio de formulários.','urgent'] :
            shortage ? ['Amarelo','Estoque com até dois imóveis disponíveis.','warning'] :
            opportunity ? ['Amarelo','Buscas recorrentes sem resultado e sem oferta ativa.','warning'] :
            property ? ['Amarelo','Há imóvel com visualizações e poucos contatos.','warning'] :
            model.status!=='válido' ? ['Amarelo',captions[model.status],'warning'] :
            ['Verde','Sem alerta nos indicadores acompanhados.','healthy'];
        const limitation=ga4.status==='desatualizado'?'O GA4 usa a última consulta válida.'
            : ga4.status!=='válido'?'A leitura do GA4 está incompleta.'
            : d1.status!=='válido'?'A leitura do D1 está incompleta.'
            : 'Os leads do site não têm canal GA4 persistido.';
        return '<section class="crm-week-summary"><header><h2>Resumo executivo</h2><p class="crm-signal crm-signal-'+reason[2]+'">'+
            reason[0]+'</p></header><p>'+escape(reason[1])+'</p><ul><li>'+
            escape(latest===null?'Volume de leads do site indisponível.':num(latest)+' leads do site no período · '+change(latest,prior)+'.')+
            '</li><li>'+escape(opportunity?'Priorizar captação em '+text(opportunity.location)+'.':
                property?'Revisar o anúncio '+property.code+'.':'Nenhuma oportunidade prioritária identificada.')+
            '</li><li>'+escape(limitation)+'</li></ul></section>';
    }
    function indicators({ga4,d1}) {
        const {audience,previousAudience,events,previous}=ga4;
        const {current,previous:prior}=d1.metrics??{};
        const item=(label,key,unit)=>[label,events?.[key],'GA4',previous?.[key],unit];
        return panel('Indicadores do período',cards([
            ['Usuários',audience?.users,'GA4',previousAudience?.users,'pessoas'],
            ['Sessões',audience?.sessions,'GA4',previousAudience?.sessions,'visitas'],
            item('Buscas','property_search','eventos'),item('Aberturas de imóveis','property_view','eventos'),
            item('Cliques no WhatsApp','whatsapp_click','cliques'),
            ['Leads do site',current?.leads,'D1',prior?.leads,'registros'],
            ['Captações do site',current?.capture,'D1 · inclui-se em leads',prior?.capture,'registros'],
            item('Compartilhamentos','property_share','eventos'),item('Aberturas do Blog','blog_view','eventos'),
            item('Expansões de FAQ','faq_toggle','eventos')
        ]));
    }
    function journey({ga4,d1}) {
        const sessions=ga4.audience?.sessions??null;
        const searches=ga4.events?.property_search??null;
        const views=ga4.events?.property_view??null;
        const clicks=ga4.events?.whatsapp_click??null;
        const leads=d1.metrics?.current.leads??null;
        const capture=d1.metrics?.current.capture??null;
        const errors=ga4.events?.lead_error;
        return panel('Jornada e conversão',
            '<div class="web-journey-grid"><div>'+note(num(ga4.audience?.users)+' usuários no período · GA4')+
            chart([['Sessões',sessions],['Buscas',searches,sessions],['Visualizações de imóveis',views,searches],
                ['Cliques no WhatsApp',clicks,views],['Leads do site',leads,clicks]])+
            '<p><strong>Razão agregada de leads D1 por sessões GA4 '+percent(ratio(leads,sessions))+
            '</strong></p>'+note('Os eventos são independentes. Aberturas diretas de imóveis e contatos sem busca integram a jornada.')+
            '</div><aside>'+cards([['Captações do site',capture,'D1 · ramo independente'],['Formulários de proprietários',ga4.events?.owner_lead,'GA4'],
                ['Compartilhamentos de imóveis',ga4.events?.property_share,'GA4']])+
            '<p'+(errors>0?' class="crm-error-box"':'')+'><strong>Erros de formulário · GA4</strong> '+num(errors)+'</p></aside></div>');
    }
    function trafficEntries(rows) {
        if(!rows) return null;
        const key=order==='rate'?'rate':'leads';
        return [...rows].sort((a,b)=>(b[key]??-1)-(a[key]??-1)||b.sessions-a.sessions||a.name.localeCompare(b.name,'pt-BR'))
            .map(row=>[row.name,num(row.sessions),num(row.users),num(row.leads),percent(row.rate)]);
    }
    function acquisition({ga4,d1},printing=false) {
        const cols=['Canal','Sessões','Usuários','Leads atribuídos','Razão'];
        const metrics=d1.metrics;
        return panel('Aquisição',
            (printing?'':'<div class="crm-report-toolbar web-sort"><label for="web-sort">Ordenar por</label>'+
            '<select title="Ordenar aquisição por leads ou razão" class="crm-action" id="web-sort"><option value="leads"'+
            (order==='leads'?' selected':'')+'>Leads atribuídos</option><option value="rate"'+(order==='rate'?' selected':'')+
            '>Razão de leads por sessão</option></select></div>')+
            '<h3>Canais de sessão</h3>'+table(cols,trafficEntries(ga4.channels),'Canais de sessão')+
            '<h3>Origem e mídia da sessão</h3>'+table(['Origem / mídia',...cols.slice(1)],trafficEntries(ga4.sources),'Origem e mídia da sessão')+
            note('Usuários podem aparecer em canais diferentes. Os totais únicos do período vêm do GA4.')+
            '<h3>Origem persistida no D1</h3>'+
            table(['Origem do CRM','Leads no período'],metrics&&Object.entries(metrics.origins).map(([key,count])=>[key,num(count)]),'Origem CRM')+
            note('Leads do site sem canal GA4 atribuído · '+num(metrics?.unattributed)));
    }
    function engagement({ga4}) {
        const people=ga4.audience;
        const contents=[
            ['Blog · cartões', 'blog_card_click'],['Blog · aberturas','blog_view'],['Blog · ações','blog_cta_click'],
            ['Blog · compartilhamentos','blog_share'],['FAQ · expansões','faq_toggle'],['Como Funciona · etapas','how_it_works_step'],
            ['CTAs · cliques','cta_click'],['Depoimentos · visualizações','testimonial_view'],['Depoimentos · navegações','testimonial_nav']
        ];
        return panel('Recorrência e conteúdo',
            cards([['Novos usuários',people?.newUsers,'GA4'],['Sessões por usuário',ratio(people?.sessions,people?.users),'Sessões ÷ usuários totais']])+
            '<p>Novos entre usuários totais <strong>'+percent(ratio(people?.newUsers,people?.users))+
            '</strong> · Usuários recorrentes N/D · Usuários com 3+ sessões N/D</p>'+
            '<h3>Coortes semanais de primeira sessão</h3>'+table(['Semana de origem','W1','W2','W4'],
                ga4.cohorts?.map(row=>[date(row.start)+' a '+date(row.end),...row.retention.map(value=>typeof value==='string'?value:percent(value))]),
                'Coortes semanais')+note('W1, W2 e W4 indicam semanas após a primeira sessão. Apenas janelas maduras entram no cálculo.')+
            '<h3>Interações com conteúdo</h3>'+table(['Interação','Eventos GA4'],
                ga4.events&&contents.map(([name,key])=>[name,num(ga4.events[key])]),'Eventos de conteúdo'));
    }
    const profile = row => [text(row.purpose),text(row.type),text(row.location),
        row.bedrooms===null?'Quartos não informados':row.bedrooms===0?'Todos os quartos':row.bedrooms+'+ quartos'].join(' · ');
    function demand({ga4,demand,d1},brief=false) {
        const known=demand?.reduce((total,row)=>total+row.known,0);
        const zero=demand?.reduce((total,row)=>total+row.noResults,0);
        const stock=d1.stock;
        return panel('Demanda, estoque e captação',
            cards([['Buscas',ga4.events?.property_search,'GA4'],['Aplicações de filtro',ga4.events?.property_filter,'GA4 · diagnóstico'],
                ['Buscas sem resultado',zero,'GA4'],['Captações registradas',d1.metrics?.captureAll,'D1 · todas as origens']])+
            '<p>Buscas sem resultado sobre buscas com contagem conhecida <strong>'+percent(ratio(zero,known))+'</strong> ('+
            num(known)+' buscas com resultado conhecido)</p>'+
            '<h3>Estoque atual</h3>'+table(['Status','Imóveis'],stock&&Object.entries(stock).map(([key,value])=>[key,num(value)]),'Estoque atual')+
            (stock?.Disponível<=2?'<p class="crm-error-box"><strong>Estoque baixo.</strong> Há '+num(stock.Disponível)+' imóveis disponíveis.</p>':'')+
            '<h3>Demanda reprimida por perfil</h3>'+table(['Perfil','Buscas','Sem resultado','Taxa','Disponíveis','Score','Sinalização'],
                demand?.slice(0,brief?4:undefined).map(row=>[profile(row),num(row.searches),num(row.noResults),percent(row.rate),
                    num(row.active),num(row.score),[row.small?'Amostra pequena':null,row.review?'R2 · captar':null].filter(Boolean).join(' · ')||'Acompanhar']),
                'Demanda reprimida'));
    }
    function efficiency({performance,d1},brief=false) {
        const cols=['Código','Aberturas','Leads','Eficiência','Sinalização'];
        const cells=row=>[row.code,num(row.views),num(row.leads),percent(row.rate),
            [row.level,row.small?'Amostra pequena':null,row.review?'R2 · revisar':null].filter(Boolean).join(' · ')||'N/D'];
        return panel('Eficiência dos imóveis',
            table(cols,performance?.top.slice(0,brief?4:10).map(cells),'Imóveis ativos')+
            note('Mediana dos imóveis com pelo menos 20 aberturas '+percent(performance?.median)+
                ' · Leads do site sem imóvel vinculado '+num(d1.metrics?.noProperty))+
            (brief?'':'<h3>Imóveis encerrados ou inativos</h3>'+table(cols,performance?.closed.map(cells),'Imóveis encerrados')+
            '<h3>Códigos sem correspondência no estoque</h3>'+table(cols,performance?.unmatched.map(cells),'Códigos sem correspondência')));
    }
    function operations({d1},brief=false) {
        const m=d1.metrics;
        return panel('Operação CRM e SLA',
            cards([['Leads recebidos',m?.leadsAll,'Fluxo · D1'],['Ganhos',m?.closures.won,'Data de fechamento · D1'],
                ['Perdidos',m?.closures.lost,'Data de fechamento · D1'],['Encerramentos sem desfecho',m?.closures.unknown,'Data de fechamento · D1']])+
            '<h3>Estoque de leads por etapa</h3>'+table(['Etapa','Leads'],m?.stages.map(row=>[row.stage,num(row.count)]),'Estoque de leads')+
            '<h3>Tempo corrido até o primeiro contato</h3>'+table(['Faixa de SLA','Leads'],m&&[
                ['Menos de 24 h',num(m.sla.under24)],['24–48 h (inclusive)',num(m.sla.from24To48)],['Mais de 48 h',num(m.sla.over48)],
                ['Pendentes',num(m.sla.pending)],['Desconhecidos',num(m.sla.unknown)]
            ],'SLA de primeiro contato')+
            (brief?'':'<h3>Últimos leads recebidos</h3>'+table(['Código','Entrada','Imóvel','Etapa'],
                m?.latest.map(row=>[row.id,date(row.day),row.code??'Sem vínculo',text(row.stage)]),'Últimos leads')));
    }
    function metadata({version,environment,dates,ga4,d1,zone}) {
        const display=environment??'Ambiente não identificado';
        const difference=ga4.timeZone&&ga4.timeZone!==zone?' · Fuso da propriedade GA4 '+ga4.timeZone+' diverge de '+zone+'.':'';
        return '<p><strong>'+escape(display)+'</strong> · App '+escape(version)+(ga4.mock?' · GA4 sintético':'')+'</p>'+
            '<p>'+date(dates.start)+' a '+date(dates.end)+' · Anterior '+date(dates.previousStart)+' a '+date(dates.previousEnd)+'</p>'+
            '<p>GA4 '+escape(datetime(ga4.fetchedAt))+' · D1 '+escape(datetime(d1.fetchedAt))+escape(difference)+'</p>';
    }
    function render(model) {
        element('crm-environment').innerHTML=metadata(model);
        target.innerHTML=summary(model)+indicators(model)+journey(model)+acquisition(model)+engagement(model)+
            demand(model)+efficiency(model)+operations(model);
        describe(model.status);
        pdf.disabled=model.status==='indisponível';
    }
    function updateRefresh() {
        clearTimeout(timer);
        const remaining=Math.max(0,Math.ceil((nextRefresh-Date.now())/1000));
        refresh.disabled=remaining>0||requests.has(period.value);
        refresh.textContent=remaining?'Atualizar em '+remaining+' s':'Atualizar';
        if(remaining) timer=setTimeout(updateRefresh,1000);
    }

    window.loadCrmReport = (force=false) => {
        const selection=period.value;
        if(requests.has(selection)) return requests.get(selection);
        if(force && Date.now()<nextRefresh) return Promise.resolve();
        if(force) nextRefresh=Date.now()+60_000;
        if(report?.period!==Number(selection)) {
            report=null;
            target.innerHTML='';
            element('crm-environment').innerHTML='';
            pdf.disabled=true;
        }
        describe('carregando');
        target.setAttribute('aria-busy','true');
        const load=(async ()=>{
            try {
                const result=await api('/crm/analytics/overview?period='+encodeURIComponent(selection)+(force?'&refresh=1':''));
                if(period.value===selection) { report=result; render(result); }
            } catch {
                if(period.value===selection) {
                    if(report) describe('desatualizado','Sem conexão com o servidor. Exibindo a última consulta desta aba.');
                    else describe('indisponível');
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
        if(event.target.id==='web-sort'&&report) {
            order=event.target.value;
            render(report);
            element('web-sort')?.focus();
        }
    });

    function closePrint() {
        print.hidden=true;
        print.innerHTML='';
        element('app-shell').inert=false;
        returnFocus?.focus();
    }
    pdf.addEventListener('click',()=>{
        if(!report) return;
        const brief=element('crm-print-mode').value==='summary';
        returnFocus=document.activeElement;
        print.setAttribute('role','dialog');
        print.setAttribute('aria-modal','true');
        print.setAttribute('aria-labelledby','crm-print-title');
        print.innerHTML='<article class="crm-print-paper'+(brief?' web-print-brief':'')+'">'+
            '<header><span class="crm-print-brand">Yolanda Imóveis</span><h1 id="crm-print-title">Inteligência Web · '+
            (brief?'Resumo':'Relatório completo')+'</h1>'+metadata(report)+'</header>'+
            summary(report)+indicators(report)+journey(report)+
            (brief?'<div class="web-print-page"></div>':acquisition(report,true)+engagement(report))+
            demand(report,brief)+efficiency(report,brief)+(brief?'':operations(report))+
            '<section class="web-print-glossary"><h2>Glossário dos indicadores</h2><dl class="crm-glossary">'+
            element('crm-glossary').innerHTML+'</dl></section>'+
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
