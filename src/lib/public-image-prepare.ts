const maxImageChars = 680000;

export async function preparePublicImage(file: File, maxEdge: number, preserveAlpha = false): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, or WebP image up to 10 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    let scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const wantsAlpha = preserveAlpha && (file.type === 'image/png' || file.type === 'image/webp');

    for (let attempt = 0; attempt < 4; attempt++) {
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare this photo.');
      if (!wantsAlpha) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of [0.86, 0.78, 0.7, 0.6, 0.5]) {
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp;base64,') && webp.length <= maxImageChars) return webp;
        if (!wantsAlpha) {
          const jpeg = canvas.toDataURL('image/jpeg', quality);
          if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= maxImageChars) return jpeg;
        }
      }
      if (wantsAlpha) {
        const png = canvas.toDataURL('image/png');
        if (png.startsWith('data:image/png;base64,') && png.length <= maxImageChars) return png;
      }
      scale *= 0.75;
    }
    throw new Error('This photo is too large to publish. Choose a smaller image.');
  } finally {
    bitmap.close();
  }
}
