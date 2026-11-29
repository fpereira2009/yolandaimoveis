(() => {
    const byId=id=>document.getElementById(id);
    const view=byId('view-dia'), data=byId('crm-today-data'), status=byId('crm-today-status');
    const sheet=byId('meu-dia-sheet'), form=byId('meu-dia-sheet-form'), fields=byId('meu-dia-sheet-fields');
    const error=byId('meu-dia-sheet-error');
    const mobile=matchMedia('(max-width:1023px)');
    const compact=matchMedia('(max-width:599px)');
    const cacheKey='yolanda-meu-dia-v2';
    const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const labels={atrasados:'Retornos atrasados',abertos:'Leads em aberto',novos:'Novos desde ontem',visitas:'Visitas hoje'};
    const bRT=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
    const rowLabel=row=>escape(row.name||row.id);
    const property=row=>row.propertyCode?' · '+escape(row.propertyCode):'';
    const weekday=new Intl.DateTimeFormat('pt-BR',{weekday:'long',timeZone:'America/Sao_Paulo'});
    const countLabel=(count,singular,plural)=>count+' '+(count===1?singular:plural);
    const statusBadge=row=>row.daysLate?'Atrasado':row.level===2?'Novo':row.followupAt===panel.today?'Hoje':'Em aberto';
    const agendaEmpty='Sem visitas marcadas. Use o dia para os retornos acima e deixe uma visita agendada para amanhã.';
    let panel, selected, action, offline=false, loading, saving=false, gestureStart;

    function remember(value) {
        const safe=row=>row&&Object.fromEntries(Object.entries(row).filter(([key])=>!['name','phone','propertyTitle'].includes(key)));
        try {localStorage.setItem(cacheKey,JSON.stringify({...value,fila:value.fila.map(safe),agenda:value.agenda.map(safe),proximaAcao:safe(value.proximaAcao)}));}
        catch { /* Armazenamento indisponível. */ }
    }
    function cached() {
        try { const value=JSON.parse(localStorage.getItem(cacheKey)); return Array.isArray(value?.fila)?value:null; }
        catch {return null;}
    }
    function button(label,kind,id='',primary=false,link=false) {
        return '<button type="button" class="crm-action'+(primary?' crm-action-primary':'')+(link?' meu-dia-link':'')+'" data-dia-action="'+kind+
            '" data-dia-id="'+escape(id)+'"'+(offline?' disabled':'')+'>'+label+'</button>';
    }
    function queueItem(row,mode) {
        const type=row.level===1?'Visita':row.level===2?'Novo lead':'Follow-up';
        const content='<div class="meu-dia-row-text"><strong>'+rowLabel(row)+'</strong><span>'+type+property(row)+
            ' · '+escape(row.reason)+'</span></div>';
        const kind=row.level===1?'registrar-visita':'registrar-retorno';
        const label=row.level===1?'Registrar visita':'Retornar';
        return '<li class="meu-dia-row" data-dia-id="'+escape(row.id)+'">'+content+
            '<div class="meu-dia-row-actions"><small class="meu-dia-tag">'+statusBadge(row)+'</small>'+
            (mode?button(label,kind,row.id):'')+'</div></li>';
    }
    function list(rows,empty,mode) {
        return rows.length?'<ol class="meu-dia-list">'+rows.map(row=>queueItem(row,mode)).join('')+'</ol>':'<p>'+empty+'</p>';
    }
    function render() {
        if(!panel)return;
        const date=new Date(panel.today+'T12:00:00Z');
        const day=weekday.format(date);
        byId('crm-today-date').textContent=day[0].toUpperCase()+day.slice(1)+', '+panel.today.slice(8)+'/'+panel.today.slice(5,7)+' · Resende e Região';
        const {atrasados,novos,visitas}=panel.resumo;
        byId('meu-dia-focus').textContent='Olá, Iêda. '+(atrasados?'Hoje o foco é recuperar '+countLabel(atrasados,'retorno','retornos')+'.':
            visitas?'Hoje o foco é acompanhar '+countLabel(visitas,'visita','visitas')+'.':'Tudo em dia. Vamos organizar os próximos contatos?');
        byId('meu-dia-summary').textContent=countLabel(atrasados,'follow-up atrasado','follow-ups atrasados')+', '+
            countLabel(novos,'novo lead','novos leads')+' desde ontem. '+
            (visitas?countLabel(visitas,'visita marcada','visitas marcadas')+' para hoje.':'Sem visitas marcadas: bom dia para retornos.');
        const first=panel.proximaAcao;
        function insight(item){
            const capture=item.title==='Oportunidade de captação';
            const code=item.title==='Anúncio a revisar'?item.text.match(/^YTI-\d+/)?.[0]:null;
            return '<article><p><strong>'+(capture?'Captação':code?'Anúncio':'Estoque')+':</strong> '+escape(item.text)+'</p>'+
                (item.small?'<small class="meu-dia-tag">amostra pequena</small>':'')+
                button(capture?'Ver mensagem de captação':code?'Abrir anúncio':'Ver imóveis',
                    capture?'capture-message':code?'open-ad':'open-stock',code??'',false,true)+'</article>';
        }
        const time=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date(panel.geradoEm));
        status.textContent=offline?'Modo offline · atualizado às '+time+'. Gravações indisponíveis.':'';
        data.innerHTML='<section class="meu-dia-card meu-dia-start"><h2>Comece por aqui</h2>'+
            (first?'<h3>'+rowLabel(first)+property(first)+'</h3><p>'+escape(first.reason)+
                (first.propertyTitle?' · '+escape(first.propertyTitle):'')+'</p><div class="meu-dia-badges">'+
                '<small class="meu-dia-tag">'+statusBadge(first)+'</small>'+
                (first.level===1?'<small class="meu-dia-tag meu-dia-context">Visita pendente</small>':'')+
                '</div><div class="meu-dia-actions">'+
                (first.level===1?button('Registrar resultado da visita','registrar-visita',first.id,true):
                    first.phone?button('Chamar no WhatsApp','whatsapp',first.id,true):button('Registrar retorno','registrar-retorno',first.id,true))+
                (first.level===1||first.phone?button('Registrar retorno','registrar-retorno',first.id):'')+
                button('Reagendar','reagendar',first.id)+
                '</div>':'<p>Tudo em dia na fila de prioridades.</p>')+'</section>'+
            '<div class="meu-dia-indicators">'+Object.entries(labels).map(([key,label])=>'<button type="button" data-dia-action="indicator" data-dia-id="'+
            key+'"'+(offline?' disabled':'')+'><span>'+label+'</span><strong'+(key==='atrasados'&&atrasados?' class="meu-dia-alert"':'')+
            '>'+panel.resumo[key]+'</strong></button>').join('')+'</div>'+
            '<div class="meu-dia-work"><section class="meu-dia-card"><header class="meu-dia-section-head"><h2>Fila de prioridades</h2>'+
            button('Ver todos','indicator','abertos',false,true)+'</header>'+
            list(panel.fila.slice(0,mobile.matches?panel.limits.mobile:panel.limits.desktop),'Tudo em dia.','queue')+'</section>'+
            (panel.insights.length?'<section class="meu-dia-card meu-dia-insights"><h2>Insights do dia</h2>'+insight(panel.insights[0])+
                (panel.insights.length>1?(compact.matches?'<details><summary>Mais insights</summary>':'<div>')+
                    panel.insights.slice(1).map(insight).join('')+(compact.matches?'</details>':'</div>'):'')+
                '</section>':'')+'</div><section class="meu-dia-card"><h2>Agenda de hoje</h2>'+
            list(panel.agenda,agendaEmpty)+'</section>';
    }
    async function load() {
        if(loading||saving)return loading;
        if(!panel)data.innerHTML='<div class="meu-dia-skeleton" aria-label="Carregando Meu dia"></div>';
        status.textContent='Atualizando Meu dia…';
        loading=(async()=>{
            try {
                panel=await api('/crm/meu-dia');
                offline=false;
                remember(panel);
                render();
            } catch(err) {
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
        if(!row||offline||!navigator.onLine)return;
        action=kind;
        selected=row;
        error.textContent='';
        form.querySelector('[type=submit]').hidden=false;
        const title={'registrar-retorno':'Registrar retorno','registrar-visita':'Registrar resultado da visita',
            reagendar:'Reagendar',whatsapp:'Mensagem para WhatsApp'}[kind];
        byId('meu-dia-sheet-title').textContent=title;
        const options=kind==='registrar-retorno'?['falou com o cliente','sem resposta','agendou visita','desistiu']:
            kind==='registrar-visita'?['concluida','desistiu']:[];
        const results=options.length?'<fieldset><legend>Resultado</legend>'+options.map(value=>
            '<label class="meu-dia-radio"><input required type="radio" name="result" value="'+value+'"'+
            (kind==='registrar-visita'&&value==='concluida'?' checked':'')+'> '+(value==='concluida'?'Concluída':value)+'</label>').join('')+'</fieldset>':'';
        const dates='<div id="meu-dia-date-fields"><label>Próximo follow-up<select name="shortcut">'+
            '<option value="1">Amanhã</option><option value="3">Em 3 dias</option><option value="7">Em 1 semana</option>'+
            '<option value="custom">Escolher data</option></select></label><label>Data<input type="date" name="date" min="'+panel.today+'"></label></div>';
        fields.innerHTML=kind==='whatsapp'?'<label>Mensagem<textarea name="message" rows="4"></textarea></label>':
            results+(options.length?'<label>Observação<textarea name="note" maxlength="800" rows="2"></textarea></label>':'')+
            (kind==='registrar-visita'?'':dates);
        const values=form.elements;
        if(kind==='whatsapp'){
            values.message.value='Olá, '+row.name+'! Aqui é a Iêda, da Yolanda Imobiliária. Podemos conversar sobre seu interesse?';
        }else if(values.date){ values.date.value=dayOffset(1); }
        sheet.showModal();
    }
    function showCaptureMessage() {
        byId('meu-dia-sheet-title').textContent='Mensagem de captação';
        error.textContent='';
        fields.innerHTML='<p>Olá! Aqui é a Iêda, da Yolanda Imobiliária. Estamos buscando imóveis para clientes da região. Se você pensa em vender ou alugar seu imóvel, podemos conversar?</p>';
        form.querySelector('[type=submit]').hidden=true;
        sheet.showModal();
    }
    form.addEventListener('change',event=>{
        const values=form.elements;
        if(event.target.name==='result'){
            const lost=event.target.value==='desistiu';
            values.note.required=lost;
            values.note.minLength=lost?3:0;
            if(values.date){
                byId('meu-dia-date-fields').hidden=lost;
                values.date.disabled=lost;
                if(!lost){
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
        if(event.target.name==='date')values.shortcut.value='custom';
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
        if(action==='whatsapp'){
            window.open('https://wa.me/'+encodeURIComponent(selected.phone)+'?text='+encodeURIComponent(values.message),'_blank','noopener,noreferrer');
            closeSheet();
            return;
        }
        const submit=form.querySelector('[type=submit]');
        const previous=panel;
        saving=true;
        submit.disabled=true;
        error.textContent='';
        try {
            panel=await api('/crm/meu-dia/'+encodeURIComponent(selected.id)+'/'+action,{
                method:'POST',body:{result:values.result,note:values.note,date:values.date}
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
    data.addEventListener('click',event=>{
        const target=event.target.closest('[data-dia-action]');
        if(!target||!panel||offline)return;
        const {diaAction,diaId}=target.dataset;
        if(diaAction==='capture-message')showCaptureMessage();
        else if(diaAction==='open-ad'||diaAction==='open-stock'){
            switchMainTab('imoveis');
            if(diaAction==='open-ad')openEditProperty(diaId);
            else {
                byId('prop-search').value='';
                byId('prop-status-filter').value='Disponível';
                renderProps();
            }
        }else if(diaAction==='indicator'){
            switchMainTab('funil');
        }else openSheet(diaAction,panel.fila.find(row=>row.id===diaId));
    });
    mobile.addEventListener('change',render);
    compact.addEventListener('change',render);
    window.addEventListener('online',()=>{if(!view.classList.contains('hidden'))load();});
    window.addEventListener('offline',()=>{if(!view.classList.contains('hidden'))load();});
    view.addEventListener('touchstart',event=>{gestureStart=window.scrollY===0?event.touches[0].clientY:null;},{passive:true});
    view.addEventListener('touchend',event=>{
        if(gestureStart!=null&&event.changedTouches[0].clientY-gestureStart>75)load();
        gestureStart=null;
    },{passive:true});
    setInterval(()=>{if(panel&&!view.classList.contains('hidden')&&bRT.format(new Date())!==panel.today)load();},30_000);
})();
