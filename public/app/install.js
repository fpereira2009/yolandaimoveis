(() => {
    const standalone = matchMedia('(display-mode: standalone)');
    let installPrompt;
    let button;

    function updateButton() {
        if (button) button.hidden = standalone.matches || !installPrompt;
    }

    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        installPrompt = event;
        updateButton();
    });

    window.addEventListener('appinstalled', () => {
        installPrompt = null;
        updateButton();
    });
    standalone.addEventListener('change', updateButton);

    function connectButton() {
        button = document.getElementById('crm-install');
        updateButton();
        button?.addEventListener('click', async () => {
            const prompt = installPrompt;
            installPrompt = null;
            updateButton();
            try {
                await prompt?.prompt();
            } catch {
                // The browser may withdraw the install prompt before the click.
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', connectButton, {once:true});
    } else {
        connectButton();
    }

    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('/app/sw.js', {scope:'/app/'}).catch(() => {});
    }
})();
