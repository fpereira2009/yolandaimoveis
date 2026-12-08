        // 2. NAVIGATION BETWEEN MAIN TABS
        function switchMainTab(tab) {
            currentMainTab = tab;
            const report = tab === 'inteligencia';
            document.body.dataset.crmTab = tab;
            document.getElementById('view-analytics').classList.toggle('hidden', !report);
            for (const view of ['dia','funil','crc','imoveis','blog']) {
                document.getElementById('view-'+view).classList.toggle('hidden', view !== tab);
            }
            document.querySelectorAll('[data-crm-module]').forEach(button => {
                if (button.dataset.crmModule === tab) button.setAttribute('aria-current','page');
                else button.removeAttribute('aria-current');
            });

            const headerCta = document.getElementById('header-primary-cta');
            headerCta.title = tab === 'imoveis' ? 'Cadastrar novo imóvel' :
                tab === 'crc' ? 'Cadastrar novo cliente' : tab === 'blog' ? 'Criar novo artigo' : 'Criar novo lead';
            if (tab === 'blog') {
                headerCta.onclick = () => window.openNewBlog?.();
                headerCta.innerHTML = '<span>+ Novo Artigo</span>';
                window.loadCrmBlog?.();
            } else if (tab === 'imoveis') {
                headerCta.onclick = openNewPropertyModal;
                headerCta.innerHTML = `<i data-lucide="building-2" class="w-4 h-4"></i><span>Novo Imóvel</span>`;
            } else if (tab === 'crc') {
                headerCta.onclick = openNewCrcModal;
                headerCta.innerHTML = `<i data-lucide="user-plus" class="w-4 h-4"></i><span>Novo Cliente</span>`;
            } else {
                headerCta.onclick = openNewLeadModal;
                headerCta.innerHTML = `<i data-lucide="plus" class="w-4 h-4"></i><span>Novo Lead</span>`;
            }

            lucide.createIcons();
            if (report) window.loadCrmReport();
            if (tab === 'dia') window.loadCrmToday();
        }

        const closedMenuStages = new Set(['Fechado', 'Encerrado', 'Ganho', 'Perdido']);
        let blogMenuLoaded = false;

        function setCrmMenuCount(module, count) {
            const visible = Number.isSafeInteger(count) && count > 0;
            for (const badge of document.querySelectorAll('[data-crm-count="' + module + '"]')) {
                badge.textContent = visible ? String(count) : '';
                badge.hidden = !visible;
            }
        }

        function activeCrmLeads() {
            // As listas do CRM já excluem registros com deleted_at preenchido.
            return leads.filter(lead => !closedMenuStages.has(lead.stage) && !lead.closeResult && !lead.closedAt);
        }

        function crmClientIdsWithActiveLeads(active = activeCrmLeads()) {
            return new Set(active.map(lead => lead.clientId).filter(Boolean));
        }

        function updateCrmLeadMenuCounts(today = todayBR()) {
            const active = activeCrmLeads();
            const overdue = active.filter(lead => lead.followupAt && lead.followupAt < today);
            const clientsWithLeads = crmClientIdsWithActiveLeads(active);
            const activeClients = new Set(crcClients.filter(client => clientsWithLeads.has(client.id)).map(client => client.id));
            setCrmMenuCount('funil', overdue.length);
            setCrmMenuCount('crc', activeClients.size);
        }

        function updateCrmPropertyMenuCount() {
            setCrmMenuCount('imoveis', crmProps.filter(property => ['Disponível', 'Reservado'].includes(property.status)).length);
        }

        function updateCrmBlogMenuCount(count, fromBlog = false) {
            // O Meu Dia preenche o menu até que o editor carregue a sua própria lista.
            if (fromBlog) blogMenuLoaded = true;
            if (fromBlog || !blogMenuLoaded) setCrmMenuCount('blog', count);
        }

        // 3. KPI CALCULATIONS & CLICKABLE HANDLERS
        function getCommissionBreakdown() {
            const activeInterested = leads.filter(l => l.stage !== 'Fechado' && l.category !== 'Captação');
            let salesWeighted = 0;
            let rentalWeighted = 0;
            activeInterested.forEach(l => {
                const w = STAGE_WEIGHTS[l.stage] ?? 0.15;
                const v = Number(l.value) || 0;
                if (l.modality === 'Aluguel') rentalWeighted += v * 1.0 * w;
                else salesWeighted += v * 0.05 * w;
            });
            return { salesWeighted, rentalWeighted, total: salesWeighted + rentalWeighted };
        }

        function updateKPIs() {
            const active = leads.filter(l => l.stage !== 'Fechado');
            const followups = active.filter(l => l.followupStatus === 'Hoje' || l.followupStatus === 'Atrasado');
            const visits = leads.filter(l => l.stage === 'Visita Agendada');
            const proposals = leads.filter(l => l.closeResult !== 'Perdido' && (l.stage === 'Proposta Enviada' || l.stage === 'Documentação/Crédito'));
            const comm = getCommissionBreakdown();

            document.getElementById('kpi-active-leads').textContent = active.length;
            document.getElementById('kpi-followups').textContent = followups.length;
            document.getElementById('kpi-visits').textContent = visits.length;
            document.getElementById('kpi-proposals').textContent = proposals.length;
            document.getElementById('kpi-commission').textContent = formatBRL(comm.total);
            updateCrmLeadMenuCounts();
        }

        function clearFunnelSpecialFilter() {
            funnelFollowupOnly = false;
            document.getElementById('funnel-kpi-banner').classList.add('hidden');
            document.getElementById('kpi-card-followups').classList.remove('ring-2', 'ring-terracotta');
            renderFunnel();
        }

        function handleKpiClick(type) {
            switchMainTab('funil');
            if (type !== 'followups') {
                funnelFollowupOnly = false;
                document.getElementById('funnel-kpi-banner').classList.add('hidden');
                document.getElementById('kpi-card-followups').classList.remove('ring-2', 'ring-terracotta');
            }

            if (type === 'active') {
                document.getElementById('funnel-search').value = '';
                funnelCategoryFilter = 'Todas';
                setFunnelModality('Todos');
                if (selectedStage === 'Fechado') selectedStage = 'Novo Lead';
                renderFunnel();
            } else if (type === 'followups') {
                funnelFollowupOnly = !funnelFollowupOnly;
                document.getElementById('funnel-kpi-banner').classList.toggle('hidden', !funnelFollowupOnly);
                document.getElementById('kpi-card-followups').classList.toggle('ring-2', funnelFollowupOnly);
                document.getElementById('kpi-card-followups').classList.toggle('ring-terracotta', funnelFollowupOnly);
                if (funnelFollowupOnly) {
                    const firstDue = leads.find(l => l.stage !== 'Fechado' && (l.followupStatus === 'Atrasado' || l.followupStatus === 'Hoje'));
                    if (firstDue) selectedStage = firstDue.stage;
                }
                renderFunnel();
            } else if (type === 'visits') {
                selectedStage = 'Visita Agendada';
                renderFunnel();
            } else if (type === 'proposals') {
                const hasProp = leads.some(l => l.stage === 'Proposta Enviada');
                selectedStage = hasProp ? 'Proposta Enviada' : 'Documentação/Crédito';
                renderFunnel();
            } else if (type === 'commission') {
                const comm = getCommissionBreakdown();
                funnelCategoryFilter = 'Interessado';
                const hasDoc = leads.some(l => l.stage === 'Documentação/Crédito' && l.category !== 'Captação');
                selectedStage = hasDoc ? 'Documentação/Crédito' : 'Proposta Enviada';
                renderFunnel();
                showToast(`Comissão ponderada: ${formatBRL(comm.salesWeighted)} (vendas 5%) + ${formatBRL(comm.rentalWeighted)} (1º aluguel).`);
            }
        }
