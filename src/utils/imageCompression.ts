/**
 * Nén nhẹ hình ảnh trên trình duyệt trước khi lưu vào IndexedDB:
 * - Giữ nguyên SVG và GIF (để không mất vector hoặc ảnh động).
 * - Thu nhỏ ảnh có chiều ngang > 1600px (giữ nguyên tỉ lệ).
 * - Xuất ra WebP/JPEG với chất lượng 0.82 để tiết kiệm dung lượng và tải mượt hơn.
 * - Luôn giải phóng ObjectURL ngay sau khi đọc ảnh xong để tránh rò rỉ bộ nhớ.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1600,
  quality = 0.82
): Promise<{ blob: Blob; mimeType: string; name: string; size: number }> {
  const skipTypes = ['image/svg+xml', 'image/gif'];
  if (skipTypes.includes(file.type)) {
    return {
      blob: file,
      mimeType: file.type,
      name: file.name || 'hinh-anh',
      size: file.size,
    };
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
      element.src = objectUrl;
    });

    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    // Nếu ảnh đã nhỏ (< 250KB) và chiều ngang <= maxWidth thì giữ nguyên bản gốc
    if (naturalWidth <= maxWidth && file.size <= 250 * 1024) {
      return {
        blob: file,
        mimeType: file.type || 'image/jpeg',
        name: file.name || 'hinh-anh.jpg',
        size: file.size,
      };
    }

    const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        blob: file,
        mimeType: file.type || 'image/jpeg',
        name: file.name || 'hinh-anh.jpg',
        size: file.size,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const outputMime =
      file.type === 'image/png' ? 'image/webp' : 'image/jpeg';

    const compressedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), outputMime, quality);
    });

    // Nếu nén không nhỏ hơn bản gốc và không cần thu kích thước thì giữ bản gốc
    if (
      !compressedBlob ||
      (scale === 1 && compressedBlob.size >= file.size)
    ) {
      return {
        blob: file,
        mimeType: file.type || 'image/jpeg',
        name: file.name || 'hinh-anh.jpg',
        size: file.size,
      };
    }

    return {
      blob: compressedBlob,
      mimeType: compressedBlob.type || outputMime,
      name: file.name || `anh-${Date.now()}.jpg`,
      size: compressedBlob.size,
    };
  } finally {
    // Luôn giải phóng ObjectURL tạm thời
    URL.revokeObjectURL(objectUrl);
  }
}
