        function closeModal(id) {
            document.getElementById(id).classList.add('hidden');
            if (id === 'new-crc-modal') setCrcTestimonial();
        }

        function refreshAll() {
            updateKPIs();
            renderFunnel();
            renderCrc();
            renderProps();
        }

        window.addEventListener('offline', () => {
            showReconnectToast('Sem conexão com a internet. Os dados serão sincronizados ao voltar.');
        });
        window.addEventListener('online', () => {
            showToast('Conexão restabelecida! Sincronizando...');
            loadAll();
        });

        let crmMenuDay = todayBR();
        window.setInterval(() => {
            const today = todayBR();
            if (today === crmMenuDay) return;
            crmMenuDay = today;
            updateCrmLeadMenuCounts(today);
        }, 60_000);

        window.onload = function() {
            lucide.createIcons();
            loadAll();
        };
