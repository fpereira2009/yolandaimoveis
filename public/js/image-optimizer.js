const types = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const extension = /\.(?:jpe?g|png|webp|hei[cf])$/i;

export async function optimizeImage(file) {
  if (!types.has(file.type) && !((!file.type || file.type === 'application/octet-stream') && extension.test(file.name))) {
    throw new Error('Selecione uma imagem JPEG, PNG, WebP ou HEIC.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Não foi possível abrir a imagem. Se for HEIC, exporte como JPG.'));
      element.src = url;
    });
    const {naturalWidth: width, naturalHeight: height} = image;
    if (!width || !height || width * height > 60_000_000) throw new Error('Imagem inválida ou acima de 60 MP.');

    function draw(maxSide) {
      const ratio = Math.min(1, maxSide / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      const context = canvas.getContext('2d', {alpha: false});
      if (!context) throw new Error('Canvas indisponível.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    }

    const canvases = [draw(1600), draw(480)];
    function encode(canvas, type) {
      return new Promise((resolve, reject) => canvas.toBlob(blob => {
        if (blob?.type !== type) reject(new Error('O navegador não conseguiu gerar ' + type + '.'));
        else resolve({blob, width: canvas.width, height: canvas.height});
      }, type, 0.80));
    }
    const pair = type => Promise.all(canvases.map(canvas => encode(canvas, type)));
    let images;
    try {
      images = await pair('image/webp');
    } catch {
      images = await pair('image/jpeg');
    }
    const [full, thumb] = images;
    if (full.blob.size > 6 * 1024 * 1024 || thumb.blob.size > 2 * 1024 * 1024) {
      throw new Error('Foto muito grande após otimização.');
    }
    return {full, thumb};
  } finally {
    URL.revokeObjectURL(url);
  }
}
