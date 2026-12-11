        // ===== IMÓVEIS (código automático YTI-####) =====
        let crmProps = [];
        const PROP_STATUS = ['Disponível', 'Reservado', 'Vendido', 'Alugado', 'Inativo'];
        const normTxt = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        function renderProps() {
            updateCrmPropertyMenuCount();
            const q = normTxt(document.getElementById('prop-search').value);
            const st = document.getElementById('prop-status-filter').value;
            const list = crmProps.filter(p => (!st || p.status === st) &&
                (!q || normTxt([p.code, p.title, p.neighborhood, p.type, p.city].join(' ')).includes(q)));
            document.getElementById('prop-count').textContent = list.length + (list.length === 1 ? ' imóvel' : ' imóveis') + (list.length !== crmProps.length ? ' (de ' + crmProps.length + ')' : '');
            syncPropertyDatalist();
            document.getElementById('prop-grid').innerHTML = list.length ? list.map(p => {
                const activeLinkedLeads = leads.filter(l => l.stage !== 'Fechado' && l.closeResult !== 'Perdido' && l.category !== 'Captação' && l.propertyId === p.code);
                const negotiationBadge = activeLinkedLeads.length
                    ? `<span title="${esc(activeLinkedLeads.map(l => l.name).join(', '))}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-terracotta-soft text-terracotta border border-terracotta/25 text-[11px] font-bold"><i data-lucide="handshake" class="w-3 h-3"></i> Em negociação${activeLinkedLeads.length > 1 ? ' (' + activeLinkedLeads.length + ')' : ''}</span>`
                    : '';
                return `
                <article class="bg-white rounded-3xl border border-sand-border shadow-card overflow-hidden flex flex-col">
                    <div class="relative h-40 bg-sand">
                        ${p.photo_url ? `<img src="${esc(p.photo_url)}" loading="lazy" referrerpolicy="no-referrer" alt="" class="w-full h-full object-cover" onerror="this.style.display='none'">` : ''}
                        <span class="absolute top-2 left-2 text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/90 text-moss">${esc(p.code)}</span>
                        <span class="absolute top-2 right-2 text-[11px] font-bold px-2 py-0.5 rounded-md bg-moss text-white">${p.purpose === 'Alugar' ? 'Aluguel' : 'Venda'}</span>
                    </div>
                    <div class="p-4 space-y-1.5 flex-1">
                        ${negotiationBadge ? `<div class="flex flex-wrap items-center gap-1.5">${negotiationBadge}</div>` : ''}
                        <h4 class="font-heading font-bold text-moss text-sm leading-snug">${esc(p.title)}</h4>
                        <p class="text-xs text-charcoal/70">${esc(p.type)} • ${esc(p.neighborhood)} • ${esc(p.city)}</p>
                        <p class="font-heading font-extrabold text-terracotta">${formatBRL(p.price)}${p.purpose === 'Alugar' ? '/mês' : ''}</p>
                        <p class="text-[11px] text-charcoal/60">${p.bedrooms} qts • ${p.bathrooms} banh. • ${p.parking} vagas • ${p.area_m2} m²</p>
                    </div>
                    <div class="crm-property-actions p-3 border-t border-sand-border">
                        <select title="Alterar status do imóvel" onchange="changePropStatus('${esc(p.code)}', this.value)" class="crm-contrast-action crm-property-status">
                            ${PROP_STATUS.map(o => `<option${o === p.status ? ' selected' : ''}>${o}</option>`).join('')}
                        </select>
                        <button type="button" onclick="downloadPropertySocialCard('${esc(p.code)}', this)" title="${p.images?.length ? 'Baixar card para Instagram / Facebook' : 'Adicione uma foto para salvar o card'}" class="crm-contrast-action crm-property-save-card"${p.images?.length ? '' : ' disabled'}>
                            <i data-lucide="image-down" class="w-3.5 h-3.5"></i>
                            <span>Salvar Card</span>
                        </button>
                        <button type="button" title="Editar imóvel" aria-label="Editar imóvel" onclick="openEditProperty('${esc(p.code)}')" class="crm-contrast-action crm-icon-action"><i data-lucide="pencil" aria-hidden="true" class="w-4 h-4"></i></button>
                    </div>
                </article>`;
            }).join('')
                : '<p class="col-span-full text-center text-sm text-charcoal/60 py-10">Nenhum imóvel cadastrado ainda. Use "Novo Imóvel".</p>';
            if (window.lucide) lucide.createIcons();
        }

        // Texto formatado no editor é persistido como Markdown seguro no D1.
        function syncPropertyDescription() {
            const markdown = YolandaDescription.fromHtml(document.getElementById('prop-description-editor').innerHTML);
            document.getElementById('prop-description').value = markdown;
            const count = document.getElementById('prop-description-count');
            count.textContent = `${markdown.length} / 2000`;
            count.classList.toggle('text-red-700', markdown.length > 2000);
            return markdown;
        }
        function pastePropertyDescription(event) {
            event.preventDefault();
            const html = event.clipboardData?.getData('text/html');
            const text = event.clipboardData?.getData('text/plain') || '';
            const markdown = html ? YolandaDescription.fromHtml(html) : text;
            document.execCommand('insertHTML', false, YolandaDescription.toHtml(markdown));
            syncPropertyDescription();
        }
        function formatPropertyDescription(command) {
            document.getElementById('prop-description-editor').focus();
            document.execCommand(command, false, null);
            syncPropertyDescription();
        }

        // Fotos novas e persistidas compartilham a mesma ordem visual.
        let propGallery = [];
        let propNextLocalId = 0;
        let propSaving = false;
        let propReordering = false;

        const propertyGalleryIcons = {
            star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
            'chevron-left': '<path d="m15 18-6-6 6-6"/>',
            'chevron-right': '<path d="m9 18 6-6-6-6"/>',
            x: '<path d="m18 6-12 12M6 6l12 12"/>',
        };
        function propertyGalleryIcon(name) {
            return `<svg class="lucide lucide-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${propertyGalleryIcons[name]}</svg>`;
        }
        function propertyPhotoKey(item) { return (item.file ? 'new-' : 'saved-') + item.id; }
        function renderPropertyPhotoEditor(focus) {
            const box = document.getElementById('prop-gallery-editor');
            document.getElementById('prop-gallery-count').textContent = propGallery.length + ' de 10 fotos';
            box.innerHTML = propGallery.map((item, index) => {
                const position = index + 1;
                const badge = position === 1 ? '★ Destaque (Card 1/4)' : position <= 4 ? 'Card ' + position + '/4' : position;
                return `
                  <div class="crm-gallery-photo" data-photo-key="${propertyPhotoKey(item)}">
                    <img draggable="true" data-photo-drag src="${esc(item.preview || item.thumbUrl || item.url)}" alt="Foto ${position} do imóvel">
                    <span class="crm-gallery-badge${index === 0 ? ' is-cover' : ''}">${badge}</span>
                    <div class="crm-gallery-controls">
                      <button type="button" data-photo-action="cover" title="Definir como destaque (Card 1/4)" aria-label="Definir foto ${position} como destaque (Card 1/4)" aria-pressed="${index === 0}">${propertyGalleryIcon('star')}</button>
                      <button type="button" data-photo-action="previous" title="Mover foto ${position} para trás" aria-label="Mover foto ${position} para trás"${index === 0 ? ' disabled' : ''}>${propertyGalleryIcon('chevron-left')}</button>
                      <button type="button" data-photo-action="next" title="Mover foto ${position} para frente" aria-label="Mover foto ${position} para frente"${position === propGallery.length ? ' disabled' : ''}>${propertyGalleryIcon('chevron-right')}</button>
                      <button type="button" data-photo-action="remove" title="Remover foto ${position}" aria-label="Remover foto ${position}">${propertyGalleryIcon('x')}</button>
                    </div>
                  </div>`;
            }).join('');
            if (focus) {
                const card = box.querySelector('[data-photo-key="' + focus.key + '"]');
                const button = card?.querySelector('[data-photo-action="' + focus.action + '"]:not(:disabled)')
                    || card?.querySelector('[data-photo-action=cover]');
                button?.focus({preventScroll:true});
            }
        }

        function updateSavedPropertyGallery(code, images) {
            const property = crmProps.find(item => item.code === code);
            if (!property) return;
            property.images = images;
            property.photo_url = images[0]?.url || '';
            property.coverImageId = images[0]?.id ?? null;
            renderProps();
        }

        async function movePropertyPhoto(from, to, focus) {
            if (propSaving || propReordering || from < 0 || to < 0 || to >= propGallery.length || from === to) return;
            const previous = propGallery.slice();
            const draft = propGallery;
            const [item] = draft.splice(from, 1);
            draft.splice(to, 0, item);
            renderPropertyPhotoEditor(focus);
            const code = document.getElementById('prop-edit-id').value;
            if (!code || draft.some(photo => photo.file)) return;

            propReordering = true;
            try {
                const result = await api('/crm/properties/' + code + '/images/order', {
                    method:'PATCH', body:{image_ids:draft.map(photo => photo.id)}
                });
                updateSavedPropertyGallery(code, result.images);
                if (propGallery === draft) propGallery = result.images;
            } catch (error) {
                if (propGallery === draft) {
                    propGallery = previous;
                    renderPropertyPhotoEditor(focus);
                }
                showToast(error.message);
            } finally { propReordering = false; }
        }

        function bindPropertyGalleryControls() {
            const box = document.getElementById('prop-gallery-editor');
            const photoCard = element => {
                const card = element?.closest('[data-photo-key]');
                return box.contains(card ?? null) ? card : null;
            };
            const indexOf = key => propGallery.findIndex(item => propertyPhotoKey(item) === key);
            const dragSurface = element => element?.closest('[data-photo-drag]');
            box.onclick = event => {
                const button = event.target.closest('button[data-photo-action]');
                if (!button || propSaving || propReordering) return;
                const key = photoCard(button)?.dataset.photoKey;
                const from = indexOf(key);
                const action = button.dataset.photoAction;
                if (action === 'remove') {
                    const item = propGallery[from];
                    if (item?.file) {
                        URL.revokeObjectURL(item.preview);
                        propGallery.splice(from, 1);
                        renderPropertyPhotoEditor();
                    } else if (item) removePropertyImage(item.id);
                } else {
                    const to = action === 'cover' ? 0 : from + (action === 'previous' ? -1 : 1);
                    movePropertyPhoto(from, to, {key, action});
                }
            };
            let dragOrigin = null;
            let dropTarget = null;
            let dragPointer = null;

            function setDropTarget(card) {
                if (card === dragOrigin) card = null;
                if (card === dropTarget) return;
                dropTarget?.classList.remove('is-drop-target');
                dropTarget = card;
                dropTarget?.classList.add('is-drop-target');
            }
            function clearDrag() {
                dragOrigin?.classList.remove('is-dragging');
                dragOrigin = null;
                dragPointer = null;
                setDropTarget(null);
            }
            function startDrag(element) {
                if (dragOrigin || propSaving || propReordering || !dragSurface(element)) return false;
                dragOrigin = photoCard(element);
                if (!dragOrigin) return false;
                dragOrigin.classList.add('is-dragging');
                return true;
            }
            function finishDrag(element) {
                const from = indexOf(dragOrigin?.dataset.photoKey);
                const to = indexOf(photoCard(element)?.dataset.photoKey);
                clearDrag();
                movePropertyPhoto(from, to);
            }

            box.ondragstart = event => {
                if (!startDrag(event.target)) return event.preventDefault();
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', dragOrigin.dataset.photoKey);
            };
            box.ondragover = event => {
                if (!dragOrigin || dragPointer !== null) return;
                const card = photoCard(event.target);
                setDropTarget(card);
                if (card) event.preventDefault();
            };
            box.ondragleave = event => {
                if (dropTarget?.contains(event.target) && !dropTarget.contains(event.relatedTarget)) setDropTarget(null);
            };
            box.ondrop = event => {
                event.preventDefault();
                if (dragPointer === null) finishDrag(event.target);
            };
            box.ondragend = () => { if (dragPointer === null) clearDrag(); };

            box.onpointerdown = event => {
                if (event.pointerType === 'mouse' || !startDrag(event.target)) return;
                dragPointer = event.pointerId;
                box.setPointerCapture(event.pointerId);
            };
            box.onpointermove = event => {
                if (dragPointer === event.pointerId) {
                    setDropTarget(photoCard(document.elementFromPoint(event.clientX, event.clientY)));
                }
            };
            box.onpointerup = event => {
                if (dragPointer === event.pointerId) finishDrag(document.elementFromPoint(event.clientX, event.clientY));
            };
            box.onpointercancel = box.onlostpointercapture = event => {
                if (dragPointer === event.pointerId) clearDrag();
            };
        }
        function selectPropertyPhotos(event) {
            if (propSaving || propReordering) { event.target.value = ''; return; }
            const files = Array.from(event.target.files || []);
            event.target.value = '';
            const slots = 10 - propGallery.length;
            if (files.length > slots) showToast(`Limite de 10 fotos. Você pode adicionar mais ${slots}.`);
            for (const file of files.slice(0, slots)) {
                const mime = (file.type || '').toLowerCase();
                const extension = file.name.split('.').pop().toLowerCase();
                const accepted = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(mime)
                    || ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(extension);
                if (!accepted) { showToast('Use fotos JPG, PNG, WebP ou HEIC.'); continue; }
                propGallery.push({id:++propNextLocalId, file, preview:URL.createObjectURL(file)});
            }
            renderPropertyPhotoEditor();
        }
        function reconcilePropertyGallery(images) {
            const current = new Map(images.map(image => [image.id, image]));
            propGallery = propGallery.flatMap(item => {
                if (item.file) return [item];
                const saved = current.get(item.id);
                current.delete(item.id);
                return saved ? [saved] : [];
            }).concat([...current.values()]);
            renderPropertyPhotoEditor();
        }
        async function removePropertyImage(id) {
            const code = document.getElementById('prop-edit-id').value;
            if (!code || propSaving || propReordering || !confirm('Remover esta foto permanentemente do imóvel?')) return;
            const draft = propGallery;
            propReordering = true;
            try {
                const {images} = await api('/media/properties/' + code + '/images/' + id, {method:'DELETE'});
                updateSavedPropertyGallery(code, images);
                if (propGallery === draft) reconcilePropertyGallery(images);
                showToast('Foto removida.');
            } catch (error) { showToast(error.message); }
            finally { propReordering = false; }
        }
        async function optimizePropertyPhoto(file) {
            const {optimizeImage} = await import('./image-optimizer.js?v=4.13.0');
            return optimizeImage(file);
        }
        async function sendPropertyImage(code, optimized) {
            const form = new FormData();
            const extension = optimized.full.blob.type === 'image/webp' ? 'webp' : 'jpg';
            form.append('main', optimized.full.blob, 'full.' + extension);
            form.append('thumb', optimized.thumb.blob, 'thumb.' + extension);
            form.append('width', String(optimized.full.width));
            form.append('height', String(optimized.full.height));
            form.append('thumbWidth', String(optimized.thumb.width));
            form.append('thumbHeight', String(optimized.thumb.height));
            const resp = await fetch('/api/media/properties/' + encodeURIComponent(code) + '/images', {
                method:'PUT', credentials:'same-origin', headers:{'Accept':'application/json'}, body:form
            });
            const result = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(result.error || `Falha no upload (HTTP ${resp.status}).`);
            return result.item;
        }

        // Preserva tipos personalizados já existentes no banco ao editar um imóvel.
        // No cadastro, o dropdown mostra apenas as opções oficiais do sistema.
        function setPropertyType(value) {
            const field = document.getElementById('prop-type');
            const type = String(value || 'Casa').trim() || 'Casa';
            if (field.querySelectorAll) {
                field.querySelectorAll('option[data-legacy-type]').forEach(option => option.remove());
            }
            if (field.options && !Array.from(field.options).some(option => option.value === type)) {
                const option = document.createElement('option');
                option.value = type;
                option.textContent = type;
                option.dataset.legacyType = 'true';
                field.appendChild(option);
            }
            field.value = type;
        }

        function fillPropForm(p) {
            for (const item of propGallery) if (item.file) URL.revokeObjectURL(item.preview);
            propGallery = (p?.images || []).slice();
            document.getElementById('prop-files').value = '';
            bindPropertyGalleryControls();
            renderPropertyPhotoEditor();
            const set = (id, v) => document.getElementById(id).value = v;
            set('prop-edit-id', p ? p.code : '');
            set('prop-title', p ? p.title : ''); set('prop-purpose', p ? p.purpose : 'Comprar');
            setPropertyType(p ? p.type : 'Casa'); set('prop-price', p ? window.YolandaMasks.formatMoney(p.price) : '');
            set('prop-status', p ? p.status : 'Disponível'); set('prop-neighborhood', p ? p.neighborhood : '');
            set('prop-city', p ? p.city : 'Resende - RJ'); set('prop-area', p ? p.area_m2 : '');
            set('prop-bedrooms', p ? p.bedrooms : ''); set('prop-bathrooms', p ? p.bathrooms : '');
            set('prop-parking', p ? p.parking : '');
            set('prop-badge', p ? p.badge : ''); set('prop-description', p ? p.description : '');
            document.getElementById('prop-description-editor').innerHTML = YolandaDescription.toHtml(p ? p.description : '');
            syncPropertyDescription();
            document.getElementById('prop-modal-title').textContent = p ? 'Editar ' + p.code : 'Novo Imóvel';
            document.getElementById('prop-code-note').classList.toggle('hidden', !!p);
            document.getElementById('prop-delete-btn').classList.toggle('hidden', !p);
            document.getElementById('property-modal').classList.remove('hidden');
            lucide.createIcons();
        }
        function openNewPropertyModal() { fillPropForm(null); }
        function openEditProperty(code) { const p = crmProps.find(x => x.code === code); if (p) fillPropForm(p); }

        async function handleSaveProperty(event) {
            event.preventDefault();
            if (propSaving || propReordering) return;
            const g = id => document.getElementById(id).value;
            const markdown = syncPropertyDescription();
            if (markdown.length > 2000) { showToast('A descrição pode ter até 2.000 caracteres.'); return; }
            const body = {
                title: g('prop-title'), purpose: g('prop-purpose'), type: g('prop-type'), price: window.YolandaMasks.digitsOnly(g('prop-price')),
                status: g('prop-status'), neighborhood: g('prop-neighborhood'), city: g('prop-city'), area_m2: g('prop-area'),
                bedrooms: g('prop-bedrooms'), bathrooms: g('prop-bathrooms'), parking: g('prop-parking'),
                badge: g('prop-badge'), description: markdown
            };
            const editId = g('prop-edit-id');
            const button = document.getElementById('prop-save-btn');
            const oldLabel = button.textContent;
            let saved;
            const draft = propGallery;
            const pendingPhotos = draft.filter(item => item.file);
            propSaving = true; button.disabled = true; document.getElementById('prop-files').disabled = true;
            try {
                if (!editId) saved = await api('/properties', {method:'POST', body});
                else if (!pendingPhotos.length && draft.length) {
                    saved = await api('/crm/properties/' + editId, {
                        method:'PUT', body:{...body,image_ids:draft.map(item => item.id)}
                    });
                } else saved = await api('/properties/' + editId, {method:'PATCH', body});
                if (propGallery === draft) document.getElementById('prop-edit-id').value = saved.code;
                for (const [index, pending] of pendingPhotos.entries()) {
                    button.textContent = `Otimizando e enviando foto ${index + 1} / ${pendingPhotos.length}…`;
                    const blob = await optimizePropertyPhoto(pending.file);
                    draft[draft.indexOf(pending)] = await sendPropertyImage(saved.code, blob);
                    URL.revokeObjectURL(pending.preview);
                }
                if (pendingPhotos.length) {
                    const ordered = await api('/crm/properties/' + saved.code + '/images/order', {
                        method:'PATCH', body:{image_ids:draft.map(item => item.id)}
                    });
                    saved.images = ordered.images;
                    saved.photo_url = ordered.images[0]?.url || '';
                    saved.coverImageId = ordered.images[0]?.id ?? null;
                }
                upsertBy(crmProps, saved, 'code');
                renderProps();
                if (propGallery !== draft) return;
                closeModal('property-modal');
                showToast(editId ? `${saved.code} atualizado!` : `Imóvel cadastrado com o código ${saved.code}!`);
            } catch (e) {
                if (saved?.code) {
                    try {
                        const {images} = await api('/media/properties/' + saved.code + '/images');
                        upsertBy(crmProps, saved, 'code');
                        updateSavedPropertyGallery(saved.code, images);
                        if (propGallery === draft) reconcilePropertyGallery(images);
                    } catch (refreshError) { console.error(refreshError); }
                    showToast('Dados salvos, mas a galeria não foi concluída. ' + e.message + ' Reabra ou tente salvar novamente.');
                } else showToast(e.message);
            } finally {
                propSaving = false; button.disabled = false; button.textContent = oldLabel;
                document.getElementById('prop-files').disabled = false;
            }
        }
        function upsertBy(list, item, key) { const i = list.findIndex(x => x[key] === item[key]); if (i >= 0) list[i] = item; else list.unshift(item); }

        async function changePropStatus(code, status) {
            try { upsertBy(crmProps, await api('/properties/' + code, { method: 'PATCH', body: { status } }), 'code'); showToast(`${code}: ${status}`); renderProps(); }
            catch (e) { showToast(e.message); renderProps(); }
        }

        async function deleteProperty() {
            const code = document.getElementById('prop-edit-id').value;
            if (!code || !confirm(`Excluir ${code}? Ele sai do site imediatamente.`)) return;
            try { await api('/properties/' + code, { method: 'DELETE' }); crmProps = crmProps.filter(p => p.code !== code); closeModal('property-modal'); renderProps(); showToast(code + ' excluído.'); }
            catch (e) { showToast(e.message); }
        }

