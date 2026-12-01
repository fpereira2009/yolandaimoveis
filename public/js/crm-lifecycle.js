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

        window.onload = function() {
            lucide.createIcons();
            loadAll();
        };
