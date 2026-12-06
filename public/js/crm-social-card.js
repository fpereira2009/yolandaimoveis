        // ===== GERADOR DE CARD PARA REDES SOCIAIS (1080 × 1920) =====
        function loadCanvasImageSafe(src) {
            return new Promise(resolve => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                const timer = setTimeout(() => resolve(null), 9000);
                img.onload = () => { clearTimeout(timer); resolve(img); };
                img.onerror = () => { clearTimeout(timer); resolve(null); };
                img.src = src;
            });
        }

        async function loadSocialPhotos(property) {
            const album = Array.isArray(property.images) ? property.images : [];
            const urls = [property.photo_url, ...album.map(image => image.url)]
                .map(url => String(url ?? '').trim())
                .filter(url => /^\/api\/media\/file\/properties\/\d+\/[0-9a-f-]{36}\.(?:webp|jpg)$/i.test(url));
            const photos = await Promise.all([...new Set(urls)].slice(0, 4).map(loadCanvasImageSafe));
            return photos.filter(Boolean);
        }

        function drawSocialRoundedRect(ctx, x, y, w, h, r) {
            const radius = Math.min(r, w / 2, h / 2);
            ctx.beginPath();
            ctx.moveTo(x + radius, y);
            ctx.arcTo(x + w, y, x + w, y + h, radius);
            ctx.arcTo(x + w, y + h, x, y + h, radius);
            ctx.arcTo(x, y + h, x, y, radius);
            ctx.arcTo(x, y, x + w, y, radius);
            ctx.closePath();
        }

        function drawSocialLogo(ctx, image, x, y, size, colors) {
            if (image) {
                const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
                const w = image.naturalWidth * scale;
                const h = image.naturalHeight * scale;
                ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
                return;
            }

            ctx.save();
            ctx.translate(x, y);
            ctx.scale(size / 100, size / 100);
            ctx.fillStyle = colors('moss');
            ctx.beginPath();
            ctx.arc(50, 50, 44, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = colors('social-card-terracotta');
            ctx.fill(new Path2D('M29 39 L50 24 L70 38 L66 39 L50 27.5 L32.5 40 Z'));
            for (const left of [46, 50.7]) {
                ctx.fillRect(left, 36, 3.4, 3.4);
                ctx.fillRect(left, 40.5, 3.4, 3.4);
            }
            ctx.fillStyle = colors('sand-warm');
            ctx.fill(new Path2D(
                'M20 41 C34 39 39 48 45 58 L42 62 C34 51 30 42 20 42 Z '+
                'M25 72 C35 75 41 66 49 56 C57 45 65 39 77 40 C78 40 78 41 76 41 C64 42 59 47 52 56 C43 68 38 77 25 73 Z '+
                'M65.5 47 L65.5 70 Q65.5 73 69 73 L69 74 L58 74 L58 73 Q61.5 73 61.5 70 L61.5 52 L60.8 51 Z'
            ));
            ctx.restore();
        }

        function drawSocialCoverImage(ctx, img, x, y, w, h, radius) {
            const imgRatio = img.naturalWidth / img.naturalHeight;
            const boxRatio = w / h;
            let drawW = w, drawH = h, offsetX = x, offsetY = y;
            if (imgRatio > boxRatio) {
                drawW = h * imgRatio;
                offsetX = x - (drawW - w) / 2;
            } else {
                drawH = w / imgRatio;
                offsetY = y - (drawH - h) / 2;
            }
            ctx.save();
            drawSocialRoundedRect(ctx, x, y, w, h, radius);
            ctx.clip();
            ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
            ctx.restore();
        }

        function wrapSocialText(ctx, text, maxWidth, maxLines) {
            const words = String(text || '').split(/\s+/).filter(Boolean);
            const lines = [];
            let current = '';

            for (let i = 0; i < words.length; i++) {
                const test = current ? current + ' ' + words[i] : words[i];
                if (ctx.measureText(test).width <= maxWidth) {
                    current = test;
                } else {
                    if (current) lines.push(current);
                    current = words[i];
                    if (lines.length === maxLines) break;
                }
            }
            if (current && lines.length < maxLines) lines.push(current);
            const overflow = words.join(' ') !== lines.join(' ');
            return lines.map((line, index) => {
                const truncate = ctx.measureText(line).width > maxWidth || (overflow && index === lines.length - 1);
                if (!truncate) return line;
                const characters = Array.from(line);
                while (characters.length && ctx.measureText(characters.join('') + '…').width > maxWidth) characters.pop();
                return characters.join('').trimEnd() + '…';
            });
        }

        async function downloadPropertySocialCard(code, btnEl) {
            const p = crmProps.find(item => item.code === code);
            if (!p) return;

            if (btnEl) {
                btnEl.disabled = true;
                btnEl.classList.add('opacity-60');
            }
            showToast(`Gerando card ${p.code} para redes sociais...`);

            try {
                const W = 1080;
                const H = 1920;
                const canvas = document.createElement('canvas');
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingQuality = 'high';
                const FONT_SCALE = 1.15;
                const fs = px => Math.round(px * FONT_SCALE);

                const styles = getComputedStyle(document.documentElement);
                const token = name => styles.getPropertyValue('--' + name).trim();
                const color = name => token('color-' + name);
                const headingFont = token('font-heading');
                const bodyFont = token('font-body');
                const [photos, logo] = await Promise.all([
                    loadSocialPhotos(p),
                    loadCanvasImageSafe('/img/logo.png'),
                    document.fonts.load('800 34px ' + headingFont).catch(() => []),
                    document.fonts.load('700 24px ' + headingFont).catch(() => []),
                    document.fonts.load('600 22px ' + bodyFont).catch(() => []),
                    document.fonts.load('400 27px ' + bodyFont).catch(() => [])
                ]);
                const [photoImg, ...thumbnails] = photos;
                const city = String(p.city ?? '').trim();
                const location = city && (/\s*[-–]\s*[A-Z]{2}$/i.test(city) ? city : city + ' - ' + (p.state || 'RJ'));
                const place = [p.neighborhood, location].filter(Boolean).join(', ');
                const eyebrow = [p.type || 'Imóvel', place].filter(Boolean).join(' • ');
                const brand = color('social-card-green');
                const headerH = 140, footerH = 124;
                const footerY = H - footerH;
                const stickerW = 360, stickerH = 68;
                const stickerY = footerY - 28 - stickerH;
                const cardBottom = stickerY - 30;
                const cardH = 748;
                const cardY = cardBottom - cardH;

                ctx.fillStyle = color('sand');
                ctx.fillRect(0, 0, W, H);

                ctx.fillStyle = brand;
                ctx.fillRect(0, 0, W, headerH);

                const logoSize = 76;
                drawSocialLogo(ctx, logo, 50, (headerH - logoSize) / 2, logoSize, color);

                const textStartX = 150;
                ctx.textBaseline = 'middle';
                ctx.fillStyle = color('white');
                ctx.font = `800 34px ${headingFont}`;
                ctx.fillText('Yolanda Transações Imobiliárias', textStartX, headerH / 2 - 16);

                ctx.fillStyle = color('sand-border');
                ctx.font = `600 22px ${bodyFont}`;
                ctx.fillText('Iêda Holanda • CRECI-RJ 112406 • Resende e Região', textStartX, headerH / 2 + 18);
                ctx.textBaseline = 'alphabetic';

                const imgX = 50, imgY = headerH + 24, imgW = W - 2 * imgX;
                const mediaHeight = cardY - imgY - 24;
                const tileGap = 16, rowGap = 18;
                const tileSide = (imgW - 2 * tileGap) / 3;
                const imgH = mediaHeight - (thumbnails.length ? tileSide + rowGap : 0);

                if (photoImg) {
                    drawSocialCoverImage(ctx, photoImg, imgX, imgY, imgW, imgH, 32);
                } else {
                    ctx.save();
                    drawSocialRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
                    ctx.clip();
                    const grad = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH);
                    grad.addColorStop(0, brand);
                    grad.addColorStop(1, color('moss-dark'));
                    ctx.fillStyle = grad;
                    ctx.fillRect(imgX, imgY, imgW, imgH);

                    ctx.textAlign = 'center';
                    ctx.fillStyle = color('sand');
                    ctx.font = '700 30px ' + headingFont;
                    ctx.fillText('Yolanda Transações Imobiliárias', W / 2, imgY + imgH / 2 - 10);
                    ctx.fillStyle = color('sand-border');
                    ctx.font = '600 22px ' + bodyFont;
                    ctx.fillText(eyebrow, W / 2, imgY + imgH / 2 + 28, imgW - 80);
                    ctx.restore();
                }

                ctx.strokeStyle = color('sand-border');
                ctx.lineWidth = 3;
                drawSocialRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
                ctx.stroke();

                const isRental = p.purpose === 'Alugar';
                const finLabel = isRental ? 'ALUGUEL' : 'VENDA';
                ctx.font = `800 ${fs(22)}px ${headingFont}`;
                const finW = ctx.measureText(finLabel).width + 48;

                ctx.fillStyle = brand;
                drawSocialRoundedRect(ctx, imgX + 26, imgY + 26, finW, 50, 25);
                ctx.fill();
                ctx.fillStyle = color('white');
                ctx.fillText(finLabel, imgX + 50, imgY + 59);

                const codeLabel = String(p.code || 'YTI');
                ctx.font = `700 ${fs(22)}px ${headingFont}`;
                const codeW = ctx.measureText(codeLabel).width + 44;
                ctx.fillStyle = color('charcoal');
                drawSocialRoundedRect(ctx, imgX + imgW - codeW - 26, imgY + 26, codeW, 50, 25);
                ctx.fill();
                ctx.fillStyle = color('white');
                ctx.fillText(codeLabel, imgX + imgW - codeW - 4, imgY + 60);

                if (thumbnails.length) {
                    const rowWidth = thumbnails.length * tileSide + (thumbnails.length - 1) * tileGap;
                    const rowX = (W - rowWidth) / 2;
                    const rowY = imgY + imgH + rowGap;
                    thumbnails.forEach((image, index) => {
                        drawSocialCoverImage(ctx, image, rowX + index * (tileSide + tileGap), rowY, tileSide, tileSide, 24);
                    });
                }

                const cardX = imgX, cardW = imgW;
                const contentWidth = cardW - 80;
                const titleFont = '800 ' + fs(38) + 'px ' + headingFont;
                const titleLineH = fs(46);
                ctx.font = titleFont;
                const titleLines = wrapSocialText(ctx, p.title || 'Imóvel Selecionado', contentWidth, 2);
                const priceY = cardY + 124 + titleLines.length * titleLineH;

                const description = document.createElement('template');
                description.innerHTML = YolandaDescription.toHtml(p.description, {legacyHtml:true})
                    .replace(/<br>|<\/(?:p|div|li|h4)>/g, ' ');
                const descriptionFont = '400 27px ' + bodyFont;
                const descriptionLineH = 40;
                const descriptionY = priceY + 52;
                ctx.font = descriptionFont;
                const descriptionLines = wrapSocialText(ctx, description.content.textContent, contentWidth, 6);
                const boxH = 118;
                const specsY = cardBottom - 36 - boxH;
                ctx.fillStyle = color('white');
                drawSocialRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
                ctx.fill();
                ctx.strokeStyle = color('sand-border');
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = color('terracotta-text');
                ctx.font = `italic 700 ${fs(24)}px Georgia, serif`;
                ctx.fillText(eyebrow, cardX + 40, cardY + 48, cardW - 80);

                ctx.fillStyle = color('charcoal');
                ctx.font = titleFont;
                titleLines.forEach((line, idx) => {
                    ctx.fillText(line, cardX + 40, cardY + 100 + idx * titleLineH, cardW - 80);
                });

                ctx.fillStyle = brand;
                ctx.font = `800 ${fs(50)}px ${headingFont}`;
                ctx.fillText(formatBRL(p.price) + (isRental ? '/mês' : ''), cardX + 40, priceY, cardW - 80);

                ctx.fillStyle = color('charcoal');
                ctx.font = descriptionFont;
                descriptionLines.forEach((line, index) => {
                    ctx.fillText(line, cardX + 40, descriptionY + index * descriptionLineH);
                });
                const boxGap = 18;
                const boxW = (cardW - 80 - boxGap * 3) / 4;
                const specs = [
                    { val: `${p.area_m2 || '-'} m²`, lbl: 'Área Total' },
                    { val: String(p.bedrooms || 0), lbl: 'Quartos' },
                    { val: String(p.bathrooms || 0), lbl: 'Banheiros' },
                    { val: String(p.parking || 0), lbl: 'Vagas' }
                ];

                specs.forEach((sp, idx) => {
                    const bx = cardX + 40 + idx * (boxW + boxGap);
                    ctx.fillStyle = color('sand');
                    drawSocialRoundedRect(ctx, bx, specsY, boxW, boxH, 20);
                    ctx.fill();
                    ctx.strokeStyle = color('sand-border');
                    ctx.stroke();

                    ctx.textAlign = 'center';
                    ctx.fillStyle = color('moss');
                    ctx.font = `800 ${fs(30)}px ${headingFont}`;
                    ctx.fillText(sp.val, bx + boxW / 2, specsY + 54, boxW - 24);

                    ctx.fillStyle = color('ink-muted');
                    ctx.font = `600 ${fs(20)}px ${bodyFont}`;
                    ctx.fillText(sp.lbl, bx + boxW / 2, specsY + 92);
                });
                ctx.textAlign = 'left';

                ctx.save();
                ctx.shadowColor = color('moss-ambient');
                ctx.shadowBlur = 20;
                ctx.shadowOffsetY = 8;
                ctx.fillStyle = color('social-card-terracotta');
                drawSocialRoundedRect(ctx, (W - stickerW) / 2, stickerY, stickerW, stickerH, stickerH / 2);
                ctx.fill();
                ctx.restore();
                ctx.fillStyle = color('white');
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = '800 36px ' + headingFont;
                ctx.fillText('Mais detalhes ↗', W / 2, stickerY + stickerH / 2);
                ctx.fillStyle = brand;
                ctx.fillRect(0, footerY, W, footerH);
                ctx.fillStyle = color('white');
                ctx.font = '700 24px ' + headingFont;
                ctx.fillText('WhatsApp: (24) 99904-0775 • yolandaimoveis.com.br', W / 2, footerY + footerH / 2 - 18);
                ctx.fillStyle = color('sand-border');
                ctx.font = '600 20px ' + bodyFont;
                ctx.fillText('CRECI-RJ 112406', W / 2, footerY + footerH / 2 + 18);

                const fileName = `card-${String(p.code || 'imovel').replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`;
                const link = document.createElement('a');
                link.download = fileName;
                link.href = canvas.toDataURL('image/jpeg', 0.95);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                showToast(`Card ${fileName} salvo com sucesso!`);
            } catch (err) {
                showToast('Não foi possível gerar a imagem deste imóvel.');
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.classList.remove('opacity-60');
                }
            }
        }
