        // ===== GERADOR DE CARD PARA REDES SOCIAIS (1080 × 1920) =====
        function loadCanvasImageSafe(src) {
            return new Promise(resolve => {
                if (!src) { resolve(null); return; }
                const img = new Image();
                const timer = setTimeout(() => resolve(null), 9000);
                img.onload = () => { clearTimeout(timer); resolve(img); };
                img.onerror = () => { clearTimeout(timer); resolve(null); };
                img.src = src;
            });
        }

        async function loadCleanSocialImage(rawUrl) {
            const clean = String(rawUrl || '').trim();
            const path = clean.match(/^\/api\/media\/file\/properties\/\d+\/[0-9a-f-]{36}\.(?:webp|jpg)$/i);
            return path ? loadCanvasImageSafe(path[0]) : null;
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

        function drawSocialCoverImage(ctx, img, x, y, w, h) {
            const imgRatio = img.width / img.height;
            const boxRatio = w / h;
            let drawW = w, drawH = h, offsetX = x, offsetY = y;
            if (imgRatio > boxRatio) {
                drawW = h * imgRatio;
                offsetX = x - (drawW - w) / 2;
            } else {
                drawH = w / imgRatio;
                offsetY = y - (drawH - h) / 2;
            }
            ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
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
                const FONT_SCALE = 1.15;
                const fs = px => Math.round(px * FONT_SCALE);

                const styles = getComputedStyle(document.documentElement);
                const token = name => styles.getPropertyValue('--' + name).trim();
                const color = name => token('color-' + name);
                const headingFont = token('font-heading');
                const bodyFont = token('font-body');
                const [photoImg, logoImg] = await Promise.all([
                    loadCleanSocialImage(p.photo_url),
                    loadCanvasImageSafe('/img/logo.png'),
                    document.fonts.load('800 44px ' + headingFont).catch(() => []),
                    document.fonts.load('600 24px ' + bodyFont).catch(() => []),
                    document.fonts.load('400 27px ' + bodyFont).catch(() => [])
                ]);
                const place = [p.neighborhood, p.city && [p.city, p.state || 'RJ'].join(' - ')].filter(Boolean).join(', ');
                const eyebrow = [p.type || 'Imóvel', place].filter(Boolean).join(' • ');
                const headerH = 82;

                ctx.fillStyle = color('sand');
                ctx.fillRect(0, 0, W, H);

                ctx.fillStyle = color('moss');
                ctx.fillRect(0, 0, W, headerH);

                if (logoImg) {
                    const maxLogoH = 68;
                    const scale = maxLogoH / logoImg.height;
                    const logoW = Math.min(96, logoImg.width * scale);
                    const logoH = logoImg.height * (logoW / logoImg.width);
                    ctx.drawImage(logoImg, 56, (headerH - logoH) / 2, logoW, logoH);
                }

                const textStartX = logoImg ? 168 : 56;
                ctx.fillStyle = color('white');
                ctx.font = `800 28px ${headingFont}`;
                ctx.fillText('Yolanda Transações Imobiliárias', textStartX, 35);

                ctx.fillStyle = color('sand-border');
                ctx.font = `600 20px ${bodyFont}`;
                ctx.fillText('Iêda Holanda • CRECI-RJ 112406 • Resende e Região', textStartX, 62);

                const imgX = 50, imgY = 108, imgW = W - 2 * imgX, imgH = 780;
                ctx.save();
                drawSocialRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
                ctx.clip();

                if (photoImg) {
                    drawSocialCoverImage(ctx, photoImg, imgX, imgY, imgW, imgH);
                } else {
                    const grad = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH);
                    grad.addColorStop(0, color('moss'));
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
                    ctx.textAlign = 'left';
                }
                ctx.restore();

                ctx.strokeStyle = color('sand-border');
                ctx.lineWidth = 3;
                drawSocialRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
                ctx.stroke();

                const isRental = p.purpose === 'Alugar';
                const finLabel = isRental ? 'LOCAÇÃO' : 'VENDA';
                ctx.font = `800 ${fs(22)}px ${headingFont}`;
                const finW = ctx.measureText(finLabel).width + 48;

                ctx.fillStyle = color('moss');
                drawSocialRoundedRect(ctx, imgX + 26, imgY + 26, finW, 50, 25);
                ctx.fill();
                ctx.fillStyle = color('white');
                ctx.fillText(finLabel, imgX + 50, imgY + 59);

                const codeLabel = String(p.code || 'YTI');
                ctx.font = `700 ${fs(22)}px ${headingFont}`;
                const codeW = ctx.measureText(codeLabel).width + 44;
                ctx.fillStyle = color('charcoal');
                drawSocialRoundedRect(ctx, imgX + imgW - codeW - 26, imgY + 26, codeW, 50, 16);
                ctx.fill();
                ctx.fillStyle = color('white');
                ctx.fillText(codeLabel, imgX + imgW - codeW - 4, imgY + 60);

                const badgeText = String(p.badge || '').trim();
                if (badgeText) {
                    ctx.font = `800 ${fs(21)}px ${headingFont}`;
                    const badgeStartX = imgX + 26 + finW + 14;
                    const maxBadgeW = (imgX + imgW - codeW - 40) - badgeStartX;

                    if (maxBadgeW > 80) {
                        let displayBadge = badgeText;
                        while (ctx.measureText(displayBadge).width + 44 > maxBadgeW && displayBadge.length > 3) {
                            displayBadge = displayBadge.slice(0, -1);
                        }
                        if (displayBadge !== badgeText) {
                            displayBadge = displayBadge.trim() + '…';
                        }

                        const badgeW = ctx.measureText(displayBadge).width + 44;
                        ctx.fillStyle = color('white');
                        drawSocialRoundedRect(ctx, badgeStartX, imgY + 26, badgeW, 50, 25);
                        ctx.fill();

                        ctx.fillStyle = color('moss');
                        ctx.fillText(displayBadge, badgeStartX + 22, imgY + 60);
                    }
                }

                const cardX = imgX, cardY = imgY + imgH + 24, cardW = imgW;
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
                const stickerY = 1680;
                const cardBottom = stickerY - 32;
                const cardH = cardBottom - cardY;
                const boxH = 118;
                const specsY = cardBottom - 36 - boxH;
                ctx.fillStyle = color('white');
                drawSocialRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
                ctx.fill();
                ctx.strokeStyle = color('sand-border');
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = color('terracotta-text');
                ctx.font = `700 ${fs(24)}px ${headingFont}`;
                ctx.fillText(eyebrow, cardX + 40, cardY + 48, cardW - 80);

                ctx.fillStyle = color('moss');
                ctx.font = titleFont;
                titleLines.forEach((line, idx) => {
                    ctx.fillText(line, cardX + 40, cardY + 100 + idx * titleLineH, cardW - 80);
                });

                ctx.fillStyle = color('charcoal');
                ctx.font = `800 ${fs(50)}px ${headingFont}`;
                ctx.fillText(formatBRL(p.price) + (isRental ? '/mês' : ''), cardX + 40, priceY, cardW - 80);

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

                    ctx.textAlign = 'center';
                    ctx.fillStyle = color('moss');
                    ctx.font = `800 ${fs(30)}px ${headingFont}`;
                    ctx.fillText(sp.val, bx + boxW / 2, specsY + 54, boxW - 24);

                    ctx.fillStyle = color('ink-muted');
                    ctx.font = `600 ${fs(20)}px ${bodyFont}`;
                    ctx.fillText(sp.lbl, bx + boxW / 2, specsY + 92);
                });
                ctx.textAlign = 'left';

                const stickerW = 360, stickerH = 72;
                ctx.fillStyle = color('terracotta');
                drawSocialRoundedRect(ctx, (W - stickerW) / 2, stickerY, stickerW, stickerH, stickerH / 2);
                ctx.fill();
                ctx.fillStyle = color('white');
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = '800 36px ' + headingFont;
                ctx.fillText('Mais detalhes  ↗', W / 2, stickerY + stickerH / 2);
                ctx.textBaseline = 'alphabetic';

                const footerY = H - 72;
                ctx.fillStyle = color('moss');
                ctx.fillRect(0, footerY, W, H - footerY);
                ctx.fillStyle = color('white');
                ctx.font = '700 23px ' + headingFont;
                ctx.fillText('WhatsApp: (24) 99904-0775 • yolandaimoveis.com.br', W / 2, footerY + 30);
                ctx.fillStyle = color('sand-border');
                ctx.font = '600 18px ' + bodyFont;
                ctx.fillText('CRECI-RJ 112406', W / 2, footerY + 56);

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
