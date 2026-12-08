(() => {
    const byId=id=>document.getElementById(id);
    const view=byId('view-dia'), data=byId('crm-today-data'), status=byId('crm-today-status');
    const sheet=byId('meu-dia-sheet'), form=byId('meu-dia-sheet-form'), fields=byId('meu-dia-sheet-fields');
    const error=byId('meu-dia-sheet-error');
    const leadModal=byId('lead-detail-modal'), leadEditor=byId('new-lead-modal'), shell=byId('app-shell');
    const contactActions=byId('meu-dia-contact-actions');
    const whatsapp=contactActions.querySelector('a');
    const submit=form.querySelector('[type=submit]');
    const mobile=matchMedia('(max-width:1023px)');
    const cacheKey='yolanda-meu-dia-v2';
    const labels={
        atrasados:['Retornos atrasados','Exigem contato hoje'],abertos:['Leads em aberto','Em atendimento ativo'],
        novos:['Novos desde ontem','Últimas 24 horas'],visitas:['Visitas hoje','Agendadas no calendário']
    };
    const bRT=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
    const weekday=new Intl.DateTimeFormat('pt-BR',{weekday:'long',timeZone:'America/Sao_Paulo'});
    const clock=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
    const numbers=new Intl.NumberFormat('pt-BR');
    const countLabel=(count,singular,plural)=>count+' '+(count===1?singular:plural);
    const count=value=>Number.isFinite(value)?numbers.format(value):'—';
    const agendaEmpty='Sem visitas marcadas hoje. Use o dia para concluir os retornos acima e deixe uma visita agendada para amanhã.';
    const crmFirstName=name=>String(name??'').trim().split(/\s+/,1)[0];
    const nameAndProperty=row=>[row.name||row.id,row.propertyCode].filter(Boolean).join(' · ');
    let panel, selected, action, offline=false, loading, saving=false, gestureStart, queueFilter='all';
    let viewingLead=false;

    function remember(value) {
        const safe=row=>row&&Object.fromEntries(Object.entries(row).filter(([key])=>!['name','phone','propertyTitle'].includes(key)));
        const {acervo,...operational}=value;
        try {localStorage.setItem(cacheKey,JSON.stringify({...operational,fila:value.fila.map(safe),
            agenda:value.agenda.map(safe),proximaAcao:safe(value.proximaAcao)}));}
        catch { /* Armazenamento indisponível. */ }
    }
    function cached() {
        try { const value=JSON.parse(localStorage.getItem(cacheKey)); return Array.isArray(value?.fila)?value:null; }
        catch {return null;}
    }
    function node(tag,classes='',text) {
        const element=document.createElement(tag);
        if(classes)element.className=classes;
        if(text!=null)element.textContent=text;
        return element;
    }
    function card(block,title,classes='') {
        const element=node('section','meu-dia-card '+classes);
        element.dataset.diaBlock=block;
        element.append(node('h2','',title));
        return element;
    }
    function button(label,kind,id='',primary=false) {
        const element=node('button','crm-action'+(primary?' crm-action-primary':''),label);
        element.type='button';
        element.title=label;
        element.dataset.diaAction=kind;
        element.dataset.diaId=id;
        element.disabled=offline&&kind!=='queue-filter';
        return element;
    }
    const isVisit=row=>row.canRecordVisit??row.level===1;
    const priorityIcons={
        'registrar-visita':['clipboard-pen','ClipboardPen'],
        'registrar-retorno':['message-square-quote','MessageSquareQuote'],
        'abrir-lead':['book-user','BookUser']
    };
    function priorityButton(label,kind,id,primary) {
        const control=button(label,kind,id,primary);
        control.setAttribute('aria-label',label);
        const icons=window.lucide;
        const [name,icon]=priorityIcons[kind];
        const shape=icons?.[icon];
        if(!shape||!icons.createElement)return control;
        const glyph=icons.createElement(shape);
        glyph.classList.add('lucide','lucide-'+name);
        glyph.setAttribute('aria-hidden','true');
        control.prepend(glyph);
        return control;
    }

    function badges(row,includeType=true) {
        const list=node('span','meu-dia-badges');
        if(row.daysLate)list.append(node('small','meu-dia-tag meu-dia-late','Atrasado'));
        if(includeType){
            const label=isVisit(row)?'Visita pendente':row.level===2?'Sem 1º contato':'Follow-up';
            list.append(node('small','meu-dia-tag meu-dia-context',label));
        }
        return list;
    }
    function criterion(row,label) {
        const reason=row.level===1?'O compromisso registrado ainda está sem desfecho. Registrar o resultado orienta o próximo contato.':
            row.level===2?'O lead ainda aguarda o primeiro contato.':
            row.daysLate?'A data do retorno já passou.':'O contato requer acompanhamento no prazo registrado.';
        const paragraph=node('p','meu-dia-reason');
        paragraph.append(node('strong','',label+': '),document.createTextNode(reason));
        return paragraph;
    }
    function leadContext(row) {
        return [row.reason,row.propertyTitle].filter(Boolean).join(' • ');
    }
    function hero(first) {
        const element=card('critico','Comece por aqui','meu-dia-start');
        if(!first || first.level>4) {
            element.classList.add('meu-dia-start-empty');
            element.append(node('p','meu-dia-empty','Sem pendências críticas no momento. Consulte a fila e a agenda para planejar o dia.'));
            return element;
        }
        const top=node('div','meu-dia-hero-top');
        element.firstElementChild.textContent='COMECE POR AQUI • LEAD #1 EM PRIORIDADE';
        top.append(element.firstElementChild,badges(first));
        const body=node('div','meu-dia-hero-body');
        const detail=node('div','meu-dia-hero-detail');
        detail.append(node('h3','meu-dia-lead-title',nameAndProperty(first)),
            node('p','meu-dia-context-line',leadContext(first)),criterion(first,'Por que está aqui'));
        body.append(detail);
        if(!offline&&navigator.onLine){
            const actions=node('div');
            actions.dataset.diaPriorityActions='';
            actions.setAttribute('role','group');
            actions.setAttribute('aria-label','Ações do lead prioritário');
            const visitAvailable=isVisit(first);
            if(visitAvailable)actions.append(priorityButton('Registrar visita','registrar-visita',first.id,true));
            actions.append(priorityButton('Registrar retorno','registrar-retorno',first.id,!visitAvailable));
            actions.append(priorityButton('Abrir lead','abrir-lead',first.id));
            body.append(actions);
        }
        element.append(top,body);
        return element;
    }
    function indicators(summary) {
        const section=node('section','meu-dia-indicators');
        section.dataset.diaBlock='indicadores';
        section.setAttribute('aria-label','Dados rápidos');
        for(const [key,[label,caption]] of Object.entries(labels)){
            const item=button(label,'indicator',key);
            const alert=key==='atrasados'&&summary[key]>0;
            item.classList.add('meu-dia-indicator');
            item.classList.toggle('meu-dia-kpi-alert',alert);
            item.title='Abrir Funil de Vendas · '+label;
            const value=key==='novos'?(summary.novos24h??summary.novos):summary[key];
            item.replaceChildren(node('span','',label),node('strong',alert?'meu-dia-alert':'',count(value)),node('small','',caption));
            section.append(item);
        }
        return section;
    }
    function priorities(rows,limit) {
        const element=card('fila','Fila de prioridades com explicação');
        element.append(node('p','crm-note','Ordenada por risco de perda: 1º Visita sem desfecho – 2º Lead Aguardando qualificação – 3º Follow-up atrasado.'));
        const toolbar=node('div','meu-dia-filters');
        toolbar.setAttribute('role','group');
        toolbar.setAttribute('aria-label','Filtrar fila de prioridades');
        for(const [key,label] of [['all','Todos'],['visits','Visitas'],['returns','Retornos']]){
            const filter=button(label,'queue-filter',key);
            filter.setAttribute('aria-pressed',String(queueFilter===key));
            toolbar.append(filter);
        }
        const results=node('div','meu-dia-queue-results');
        results.setAttribute('aria-live','polite');
        element.append(toolbar,results);
        const visible=rows.map((row,index)=>({row,rank:index+1})).filter(({row})=>
            queueFilter==='all'||isVisit(row)===(queueFilter==='visits')).slice(0,limit);
        if(!visible.length){
            results.append(node('p','meu-dia-empty',queueFilter==='all'?'Tudo em dia na fila de prioridades.':
                queueFilter==='visits'?'Nenhuma visita nesta fila.':'Nenhum retorno nesta fila.'));
            return element;
        }
        const list=node('ol','meu-dia-list');
        for(const {row,rank} of visible){
            const entry=node('li','meu-dia-row');
            entry.dataset.diaId=row.id;
            const details=node('div','meu-dia-row-text');
            const heading=node('p','meu-dia-row-title');
            heading.append(node('span','meu-dia-order','#'+rank),node('strong','',nameAndProperty(row)),badges(row,false));
            details.append(heading,node('p','crm-note',leadContext(row)),criterion(row,'Critério'));
            entry.append(details);
            if(!offline&&navigator.onLine){
                const actions=node('div','meu-dia-row-actions');
                const visit=isVisit(row);
                actions.append(priorityButton(visit?'Registrar visita':'Retomar',visit?'registrar-visita':'registrar-retorno',row.id),
                    priorityButton('Abrir lead','abrir-lead',row.id));
                entry.append(actions);
            }
            list.append(entry);
        }
        results.append(list);
        return element;
    }
    function definitionList(items,classes) {
        const list=node('dl',classes);
        for(const [label,value] of items){
            const row=node('div');
            row.append(node('dt','',label),node('dd','',count(value)));
            list.append(row);
        }
        return list;
    }
    function agenda(visits,returns) {
        const element=card('agenda','Agenda de Visitas');
        const header=node('header','meu-dia-section-head');
        const heading=node('div');
        heading.append(element.firstElementChild,node('p','crm-note','Compromissos presenciais e retornos agendados para hoje'));
        header.append(heading,button('+ Agendar visita','agendar'));
        element.append(header);
        if(!visits.length)element.append(node('p','meu-dia-empty',agendaEmpty));
        const rows=[...visits,...returns];
        if(rows.length){
            const list=node('ul','meu-dia-list');
            for(const row of rows){
                const entry=node('li','meu-dia-row');
                const details=node('div','meu-dia-row-text');
                const visit=isVisit(row);
                details.append(node('small','crm-note','Sem horário cadastrado'),node('strong','',nameAndProperty(row)),badges(row));
                entry.append(details,button(visit?'Registrar visita':'Retomar',visit?'registrar-visita':'registrar-retorno',row.id));
                list.append(entry);
            }
            element.append(list);
        }
        return element;
    }
    function collectionCard(block,title,icon,latestLabel,value,latest,items) {
        const element=card(block,title,'meu-dia-collection');
        const header=node('header','meu-dia-section-head');
        const heading=node('div','meu-dia-collection-title');
        const mark=node('span','meu-dia-collection-icon');
        mark.setAttribute('aria-hidden','true');
        const glyph=node('i');
        glyph.dataset.lucide=icon;
        mark.append(glyph);
        heading.append(mark,element.firstElementChild);
        const manage=button('Gerenciar →','manage',block);
        manage.setAttribute('aria-label','Gerenciar '+title);
        header.append(heading,manage);
        element.append(header);
        const highlight=node('div','meu-dia-latest');
        highlight.append(node('h3','',latestLabel),node('p','',latest||'Nenhum registro disponível.'));
        const traffic=node('div','meu-dia-views');
        traffic.append(node('span','','Total de Visualizações'),node('strong','',count(value?.views??0)));
        element.append(traffic,definitionList(items,'meu-dia-totals'),highlight);
        return element;
    }
    function collection(model) {
        const section=node('section','meu-dia-portfolio');
        const header=node('header','meu-dia-portfolio-heading');
        const heading=node('div');
        heading.append(node('p','meu-dia-portfolio-kicker','ACERVO, CONTEÚDO & AUTORIDADE'),
            node('h2','','Desempenho de Imóveis, Blog e Depoimentos'));
        header.append(heading,node('p','crm-note','Métricas consolidadas do catálogo e do site público • últimos 7 dias para visualizações.'));
        const grid=node('div','meu-dia-portfolio-grid');
        const {properties,blog,testimonials}=model??{};
        const listing=properties?.latest;
        const quote=testimonials?.latest;
        grid.append(collectionCard('imoveis','Imóveis','house','ÚLTIMO IMÓVEL',properties,listing&&[listing.code,listing.title].filter(Boolean).join(' • '),
            [['Imóveis Publicados',properties?.published],['Imóveis Alugados',properties?.rented],
                ['Imóveis Vendidos',properties?.sold],['Imóveis Inativos',properties?.inactive]]),
            collectionCard('blog','Blog','file-text','ÚLTIMO ARTIGO',blog,blog?.latest?.title,
                [['Artigos Publicados',blog?.published],['Artigos em Rascunho',blog?.drafts],['Artigos Arquivados',blog?.archived]]),
            collectionCard('depoimentos','Depoimentos','message-square','ÚLTIMO DEPOIMENTO',testimonials,
                quote&&['“'+quote.excerpt+'”',quote.author].filter(Boolean).join(' · '),
                [['Depoimentos Publicados',testimonials?.published],['Depoimentos Arquivados (fora do carrossel)',testimonials?.archived]]));
        section.append(header,grid);
        return section;
    }
    function render() {
        if(!panel)return;
        const date=new Date(panel.today+'T12:00:00Z');
        const day=weekday.format(date);
        byId('crm-today-date').textContent=day[0].toUpperCase()+day.slice(1)+', '+panel.today.slice(8)+'/'+panel.today.slice(5,7)+' • Resende e Região';
        const {atrasados,novos,visitas}=panel.resumo;
        const first=panel.proximaAcao;
        const greeting=byId('crm-greeting')?.textContent.trim() || 'Olá';
        const focus=atrasados?'Hoje o foco é recuperar '+countLabel(atrasados,'retorno','retornos')+'.':
            first?.level===1?'Hoje o foco é registrar o desfecho da visita pendente.':
            first?.level===2?'Hoje o foco é fazer o primeiro contato.':
            visitas?'Hoje o foco é acompanhar '+countLabel(visitas,'visita','visitas')+'.':'Tudo em dia. Vamos organizar os próximos contatos?';
        byId('meu-dia-focus').textContent=greeting+'. '+focus;
        byId('meu-dia-summary').textContent=countLabel(atrasados,'follow-up atrasado','follow-ups atrasados')+', '+
            countLabel(novos,'novo lead','novos leads')+' desde ontem. '+
            (visitas?countLabel(visitas,'visita marcada','visitas marcadas')+' para hoje.':'Sem visitas marcadas: bom dia para retornos.');
        status.textContent=offline?'Modo offline · atualizado às '+clock.format(new Date(panel.geradoEm))+'. Gravações indisponíveis.':'';
        const work=node('div','meu-dia-work');
        const limit=mobile.matches?panel.limits.mobile:panel.limits.desktop;
        const returns=panel.fila.filter(row=>row.followupAt===panel.today&&!isVisit(row));
        work.append(priorities(panel.fila,limit),agenda(panel.agenda,returns));
        data.replaceChildren(hero(first),indicators(panel.resumo),work,collection(panel.acervo));
        window.lucide?.createIcons();
    }
    async function load() {
        if(loading||saving)return loading;
        if(!panel){
            const skeleton=node('div','meu-dia-skeleton');
            skeleton.setAttribute('aria-label','Carregando Meu Dia');
            data.replaceChildren(skeleton);
        }
        status.textContent='Atualizando Meu dia…';
        loading=(async()=>{
            try {
                panel=await api('/crm/meu-dia');
                updateCrmBlogMenuCount(panel.acervo?.blog?.published);
                offline=false;
                remember(panel);
                render();
            } catch(err) {
                updateCrmBlogMenuCount(0);
                const fallback=err.status?null:cached();
                if(fallback){panel=fallback;offline=true;render();}
                else {panel=null;data.replaceChildren();status.textContent=err.message||'Meu dia indisponível.';}
            } finally {loading=null;}
            return panel;
        })();
        return loading;
    }
    window.loadCrmToday=async()=>{
        if(loading)await loading;
        return load();
    };
    const dayOffset=n=>{
        const date=new Date(panel.today+'T12:00:00Z');
        date.setUTCDate(date.getUTCDate()+Number(n));
        return date.toISOString().slice(0,10);
    };
    function openSheet(kind,row) {
        if(!row||offline||!navigator.onLine||sheet.open)return;
        if(kind!=='registrar-retorno'&&kind!=='registrar-visita')return;
        action=kind;
        selected=row;
        sheet.classList.toggle('crm-overdue-card',Boolean(row.daysLate));
        error.textContent='';
        submit.hidden=false;
        submit.disabled=kind==='registrar-retorno';
        const phone=kind==='registrar-retorno'?normPhone(row.phone):'';
        contactActions.hidden=!/^55\d{10,11}$/.test(phone);
        whatsapp.removeAttribute('href');
        if(!contactActions.hidden){
            const name=crmFirstName(row.name);
            const subject=row.propertyCode?'sobre o imóvel '+row.propertyCode+'...':'para...';
            const greeting=name?'Olá '+name:'Olá';
            const message=greeting+', aqui é a Iêda, gostaria de retomar o contato '+subject;
            whatsapp.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
        }
        const title=kind==='registrar-retorno'?'Registrar retorno':'Registrar visita';
        byId('meu-dia-sheet-title').textContent=title;
        const options=kind==='registrar-retorno'?['falou com o cliente','sem resposta','agendou visita','desistiu']:
            ['concluida','desistiu'];
        const resultLabel=value=>value==='concluida'?'Concluída':value==='desistiu'?'Desistiu':value;
        const results=kind==='registrar-retorno'
            ?'<label>Resultado<select name="result" required title="Selecionar resultado do retorno"><option value="" selected></option>'+
                options.map(value=>'<option value="'+value+'">'+resultLabel(value)+'</option>').join('')+'</select></label>'
            :'<fieldset><legend>Resultado</legend>'+options.map(value=>
            '<label class="meu-dia-radio"><input required type="radio" name="result" title="'+escape(resultLabel(value))+'" value="'+value+'"'+
            (value==='concluida'?' checked':'')+'> '+
            resultLabel(value)+'</label>').join('')+'</fieldset>';
        const dates='<div id="meu-dia-date-fields"><label>Próximo follow-up<select name="shortcut" title="Selecionar prazo para o próximo retorno">'+
            '<option value="1">Amanhã</option><option value="3">Em 3 dias</option><option value="7">Em 1 semana</option>'+
            '<option value="custom">Escolher data</option></select></label><label>Data<input type="date" name="date" title="Escolher data do próximo retorno"></label></div>';
        fields.innerHTML=results+'<label>Observação<textarea name="note" title="Escrever observação do atendimento" maxlength="800" rows="2"></textarea></label>'+
            (kind==='registrar-visita'?'':dates);
        const values=form.elements;
        if(values.date){
            values.date.min=panel.today;
            values.date.value=dayOffset(1);
        }
        sheet.showModal();
    }
    async function openSchedule() {
        if(!navigator.onLine||sheet.open)return;
        if(!leads.length&&panel.resumo.abertos)await loadAll();
        if(sheet.open||view.classList.contains('hidden'))return;
        const candidates=leads.filter(lead=>lead.stage!=='Fechado'&&!lead.closeResult);
        if(!candidates.length){
            if(panel.resumo.abertos)showToast('Não foi possível carregar os leads. Tente novamente.');
            else{
                openNewLeadModal();
                const stage=byId('lead-stage');
                stage.value='Visita Agendada';
                stage.dispatchEvent(new Event('change'));
                byId('lead-followup-date').value=panel.today;
            }
            return;
        }
        action='agendar';
        selected=null;
        sheet.classList.remove('crm-overdue-card');
        error.textContent='';
        contactActions.hidden=true;
        whatsapp.removeAttribute('href');
        submit.hidden=false;
        submit.disabled=false;
        byId('meu-dia-sheet-title').textContent='Agendar visita';
        const leadLabel=node('label','','Lead');
        const choices=node('select');
        choices.name='lead';
        choices.title='Selecionar lead para a visita';
        choices.required=true;
        const placeholder=node('option','','Selecione o lead');
        placeholder.value='';
        choices.append(placeholder);
        for(const lead of candidates){
            const option=node('option','',[lead.name||lead.id,lead.propertyId].filter(Boolean).join(' · '));
            option.value=lead.id;
            choices.append(option);
        }
        leadLabel.append(choices);
        const dateLabel=node('label','','Data da visita');
        const date=node('input');
        date.type='date';
        date.name='date';
        date.title='Escolher data da visita';
        date.required=true;
        date.min=panel.today;
        date.value=panel.today;
        dateLabel.append(date);
        const noteLabel=node('label','','Observação');
        const note=node('textarea');
        note.name='note';
        note.title='Escrever observação da visita';
        note.maxLength=800;
        note.rows=2;
        noteLabel.append(note);
        fields.replaceChildren(leadLabel,dateLabel,noteLabel);
        sheet.showModal();
    }
    form.addEventListener('change',event=>{
        const values=form.elements;
        if(event.target.name==='result'){
            if(action==='registrar-retorno')submit.disabled=!event.target.value;
            const lost=event.target.value==='desistiu';
            values.note.required=lost;
            values.note.minLength=lost?3:0;
            if(values.date){
                byId('meu-dia-date-fields').hidden=lost;
                values.date.disabled=lost;
                if(!lost&&event.target.value){
                    const offset=panel.followupDays[event.target.value];
                    values.shortcut.value=values.shortcut.querySelector('option[value="'+offset+'"]')?String(offset):'custom';
                    values.date.value=dayOffset(offset);
                }
            }
        }
        if(event.target.name==='shortcut'){
            if(event.target.value==='custom')values.date.focus();
            else values.date.value=dayOffset(event.target.value);
        }
        if(event.target.name==='date'&&values.shortcut)values.shortcut.value='custom';
    });
    function closeSheet() {
        if(saving)return;
        if(matchMedia('(prefers-reduced-motion: reduce)').matches){sheet.close();return;}
        sheet.classList.add('meu-dia-exit');
        setTimeout(()=>{sheet.close();sheet.classList.remove('meu-dia-exit');},150);
    }
    sheet.querySelector('[data-meu-dia-close]').addEventListener('click',closeSheet);
    sheet.addEventListener('cancel',event=>{event.preventDefault();closeSheet();});
    form.addEventListener('submit',async event=>{
        event.preventDefault();
        if(saving||offline||!navigator.onLine){error.textContent='Reconecte-se antes de confirmar.';return;}
        const values=Object.fromEntries(new FormData(form));
        if(action==='registrar-retorno'&&!values.result)return;
        const scheduling=action==='agendar';
        const leadId=scheduling?values.lead:selected?.id;
        if(!leadId)return;
        const route=scheduling?'registrar-retorno':action;
        const result=scheduling?'agendou visita':values.result;
        const previous=panel;
        saving=true;
        submit.disabled=true;
        error.textContent='';
        try {
            panel=await api('/crm/meu-dia/'+encodeURIComponent(leadId)+'/'+route,{
                method:'POST',body:{result,note:values.note,date:values.date}
            });
            remember(panel);
            render();
            saving=false;
            closeSheet();
            loadAll();
        } catch(err){
            panel=previous;
            render();
            error.textContent=err.message||'A ação não foi salva. Tente novamente.';
        } finally {saving=false;submit.disabled=false;}
    });
    async function openPriorityLead(opener) {
        if(viewingLead)return;
        viewingLead=true;
        const id=opener.dataset.diaId;
        if(!leads.some(lead=>lead.id===id))await loadAll();
        if(view.classList.contains('hidden')||!leads.some(lead=>lead.id===id)){
            viewingLead=false;
            if(!view.classList.contains('hidden'))showToast('Lead indisponível. Atualize o Meu dia e tente novamente.');
            return;
        }
        openLeadDetail(id);
        shell.inert=true;
        leadModal.dataset.meuDiaContext='';
        leadModal.setAttribute('role','dialog');
        leadModal.setAttribute('aria-modal','true');
        leadModal.setAttribute('aria-label','Detalhes do lead');
        const close=leadModal.querySelector('[title="Fechar detalhes do lead"]');
        close?.focus();
        const observer=new MutationObserver(async ()=>{
            if(!leadModal.classList.contains('hidden')||!leadEditor.classList.contains('hidden'))return;
            observer.disconnect();
            shell.inert=false;
            delete leadModal.dataset.meuDiaContext;
            for(const attr of ['role','aria-modal','aria-label'])leadModal.removeAttribute(attr);
            viewingLead=false;
            if(view.classList.contains('hidden'))return;
            await window.loadCrmToday();
            const replacement=[...data.querySelectorAll('[data-dia-action="abrir-lead"]')]
                .find(button=>button.dataset.diaId===id);
            (replacement??data.querySelector('[data-dia-action="queue-filter"]'))?.focus({preventScroll:true});
        });
        for(const modal of [leadModal,leadEditor])observer.observe(modal,{attributes:true,attributeFilter:['class']});
    }
    document.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&viewingLead&&!leadModal.classList.contains('hidden')&&
            [leadEditor,byId('lead-close-modal')].every(modal=>modal.classList.contains('hidden'))){
            event.preventDefault();
            closeModal('lead-detail-modal');
        }
    });
    data.addEventListener('click',event=>{
        const target=event.target.closest('[data-dia-action]');
        if(!target||target.disabled||!panel)return;
        const {diaAction,diaId}=target.dataset;
        if(diaAction==='queue-filter'){
            queueFilter=diaId;
            render();
            data.querySelector('[data-dia-action="queue-filter"][aria-pressed="true"]').focus({preventScroll:true});
            return;
        }
        if(offline)return;
        if(diaAction==='abrir-lead')openPriorityLead(target);
        else if(diaAction==='manage'){
            switchMainTab(diaId==='depoimentos'?'crc':diaId);
            if(diaId==='depoimentos')setCrcFilter('Depoimento');
        }else if(diaAction==='agendar')openSchedule();
        else if(diaAction==='indicator'){
            switchMainTab('funil');
        }else{
            const row=[panel.proximaAcao,...panel.fila,...panel.agenda].find(row=>row?.id===diaId);
            openSheet(diaAction,row);
        }
    });
    mobile.addEventListener('change',render);
    window.addEventListener('online',()=>{if(!view.classList.contains('hidden'))load();});
    window.addEventListener('offline',()=>{if(!view.classList.contains('hidden'))load();});
    view.addEventListener('touchstart',event=>{
        gestureStart=window.scrollY===0&&!event.target.closest('[data-dia-action]')?event.touches[0].clientY:null;
    },{passive:true});
    view.addEventListener('touchend',event=>{
        if(gestureStart!=null&&event.changedTouches[0].clientY-gestureStart>75)load();
        gestureStart=null;
    },{passive:true});
    setInterval(()=>{if(panel&&!view.classList.contains('hidden')&&bRT.format(new Date())!==panel.today)load();},30_000);
})();
