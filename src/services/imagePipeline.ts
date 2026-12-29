const MAX_IMAGE_WIDTH = 1600;
const COMPRESSION_QUALITY = 0.82;

export interface CompressedImageResult {
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
}

/** Chuyển đổi Blob hoặc chuỗi Base64/DataURL trong IndexedDB thành Blob chuẩn */
export function attachmentDataToBlob(
  data: Blob | string,
  mimeType = 'application/octet-stream'
): Blob {
  if (data instanceof Blob) {
    return data.type ? data : new Blob([data], { type: mimeType });
  }

  let base64 = data;
  let resolvedMime = mimeType;
  if (data.startsWith('data:')) {
    const commaIdx = data.indexOf(',');
    if (commaIdx !== -1) {
      const header = data.slice(5, commaIdx);
      const mimePart = header.split(';')[0];
      if (mimePart) resolvedMime = mimePart;
      base64 = data.slice(commaIdx + 1);
    }
  }

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: resolvedMime });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc dữ liệu tệp sang chuỗi Base64.'));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('Lỗi đọc dữ liệu tệp.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể giải mã hình ảnh.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Nén ảnh lớn trước khi lưu vào IndexedDB:
 * - Giữ nguyên định dạng SVG và GIF động.
 * - Giới hạn chiều ngang tối đa 1600px, nén WebP (hoặc JPEG fallback) chất lượng 0.82.
 */
export async function compressImageFile(
  file: File
): Promise<CompressedImageResult> {
  const mime = (file.type || '').toLowerCase();
  const lowerName = file.name.toLowerCase();

  // Giữ nguyên SVG và GIF
  if (
    mime === 'image/svg+xml' ||
    mime === 'image/gif' ||
    lowerName.endsWith('.svg') ||
    lowerName.endsWith('.gif')
  ) {
    return {
      blob: file,
      name: file.name,
      mimeType: mime || (lowerName.endsWith('.svg') ? 'image/svg+xml' : 'image/gif'),
      size: file.size,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;

    if (!naturalW || !naturalH) {
      return {
        blob: file,
        name: file.name,
        mimeType: mime || 'image/jpeg',
        size: file.size,
      };
    }

    const scale = naturalW > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / naturalW : 1;
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        blob: file,
        name: file.name,
        mimeType: mime || 'image/jpeg',
        size: file.size,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Ưu tiên WebP 0.82, fallback sang JPEG 0.82 nếu trình duyệt không hỗ trợ xuất WebP
    let outputBlob = await canvasToBlob(canvas, 'image/webp', COMPRESSION_QUALITY);
    let outputMime = 'image/webp';
    let ext = '.webp';

    if (!outputBlob || outputBlob.type !== 'image/webp') {
      outputBlob = await canvasToBlob(canvas, 'image/jpeg', COMPRESSION_QUALITY);
      outputMime = 'image/jpeg';
      ext = '.jpg';
    }

    if (!outputBlob) {
      return {
        blob: file,
        name: file.name,
        mimeType: mime || 'image/jpeg',
        size: file.size,
      };
    }

    // Nếu không cần thu nhỏ kích thước và file nén không nhẹ hơn file gốc, giữ file gốc
    if (scale === 1 && outputBlob.size >= file.size) {
      return {
        blob: file,
        name: file.name,
        mimeType: mime || outputMime,
        size: file.size,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'hinh-anh';
    return {
      blob: outputBlob,
      name: `${baseName}${ext}`,
      mimeType: outputMime,
      size: outputBlob.size,
    };
  } catch {
    return {
      blob: file,
      name: file.name,
      mimeType: mime || 'image/jpeg',
      size: file.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Chuyển đổi mọi định dạng ảnh (bao gồm WebP, SVG, JPEG, GIF) sang PNG qua <canvas>
 * để tương thích tuyệt đối với ImageRun của thư viện `docx`.
 */
export async function convertBlobToPngBytes(
  blob: Blob,
  maxWidth = 1200
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const rawW = img.naturalWidth || img.width || 800;
    const rawH = img.naturalHeight || img.height || 450;
    const scale = rawW > maxWidth ? maxWidth / rawW : 1;
    const width = Math.max(1, Math.round(rawW * scale));
    const height = Math.max(1, Math.round(rawH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ Canvas 2D để chuyển đổi ảnh.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    if (!pngBlob) {
      throw new Error('Không thể xuất ảnh PNG từ Canvas.');
    }
    const arrayBuffer = await pngBlob.arrayBuffer();
    return {
      bytes: new Uint8Array(arrayBuffer),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Tải xuống một Blob và luôn giải phóng Object URL sau khi kích hoạt */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
