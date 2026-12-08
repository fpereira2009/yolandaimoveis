# Sanitização de imagens órfãs em TESTE e PRD

Execute somente após homologação da exclusão em EXP e DEV, homologação em TESTE para avanço a PRD e autorização específica por ambiente. Este procedimento foi preparado em EXP e não consulta nem modifica recursos remotos.

## Inventário e aprovação

1. Confirme o ambiente, os bindings e o SHA homologado. TESTE usa o D1 e o R2 Preview compartilhados com DEV. PRD usa os bindings Production. Faça inventários e registros separados, sem reaproveitar uma lista do outro ambiente.
2. Registre um bookmark de Time Travel do D1 e preserve uma cópia recuperável dos objetos candidatos do R2, com chave, tamanho, ETag e horário. Confirme o acesso às cópias antes de abrir janela de escrita. Suspenda mudanças de mídia nos ambientes que compartilham os bindings durante a conferência final e a execução.
3. Em modo somente leitura, compare um inventário paginado de R2 com `property_images` (original e miniatura) de imóveis não excluídos, `image_url_aliases` de galerias ativas, URLs em `properties.photo_url` e `blog_post_images` de todos os artigos existentes. Verifique também chaves citadas em `blog_posts.corpo_md` e `corpo_html`, inclusive em rascunhos e arquivados. Use `blog_orphan_images` como fila de candidatos, nunca como prova de que uma chave está livre.
4. Restrinja o conjunto aos prefixos e formatos geridos pela aplicação e separe objetos recentes ou com origem duvidosa para revisão. Classifique referências cruzadas, aliases, miniaturas e pendências de exclusão. Registre a lista exata, o volume e o responsável pela aprovação. O ensaio deve emitir somente o inventário e as diferenças.

## Execução e conferência

1. Comece por TESTE, em lotes pequenos e somente com a lista aprovada. Antes de cada exclusão, confira novamente as referências ativas e a ETag. Preserve qualquer item que tenha mudado ou que ainda seja usado. Mantenha intactas as imagens de outros módulos e os objetos fora da lista.
2. Registre resultado por chave. Uma exclusão parcial do R2 pode ser repetida. Remova uma linha de `blog_orphan_images` somente depois de confirmar a ausência do original e da miniatura ou encaminhe a linha para revisão. Preserve registros com referências ou com falha. Pare ao detectar erro de inventário, mudança de ETag ou perda de imagem ativa.
3. Verifique as galerias e capas de uma amostra de imóveis ativos, artigos publicados, arquivados e rascunhos. Confira as URLs com aliases, a ausência dos objetos aprovados, `PRAGMA quick_check`, `PRAGMA foreign_key_check` e os registros de exceção.
4. Repita o inventário e a aprovação para PRD após o aceite de TESTE. Em caso de incidente, interrompa novos lotes e compare as imagens afetadas com a cópia preservada. Qualquer recuperação em D1 ou R2 exige autorização própria.

A validação local cobre remoção de originais e miniaturas, proteção de referências compartilhadas e retry. O inventário e a exclusão em TESTE e PRD ficam pendentes da homologação e da autorização.
