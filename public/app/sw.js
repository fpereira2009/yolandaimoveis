// A instalação não cria um catálogo offline. O navegador mantém sua navegação
// e autenticação normais, inclusive redirecionamentos e renovação do Access.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
