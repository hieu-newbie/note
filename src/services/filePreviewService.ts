import DOMPurify from 'dompurify';
import mammoth from 'mammoth';

export interface PdfValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Kiểm tra chữ ký tiêu chuẩn `%PDF-` trong 1024 byte đầu của tệp PDF
 * để phát hiện sớm tệp bị hỏng hoặc sai định dạng trước khi nhúng <iframe>.
 */
export async function validatePdfBlob(blob: Blob): Promise<PdfValidationResult> {
  if (!blob || blob.size < 8) {
    return {
      valid: false,
      reason: 'Tệp PDF rỗng hoặc dung lượng quá nhỏ, có thể đã bị hỏng.',
    };
  }

  try {
    const slice = blob.slice(0, Math.min(1024, blob.size));
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let headerText = '';
    for (let i = 0; i < bytes.length; i += 1) {
      headerText += String.fromCharCode(bytes[i]);
    }
    if (!headerText.includes('%PDF-')) {
      return {
        valid: false,
        reason:
          'Không tìm thấy chữ ký hợp lệ (%PDF-). Tệp này không phải PDF chuẩn hoặc đã bị lỗi cấu trúc.',
      };
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      reason: 'Không thể đọc dữ liệu nhị phân của tệp PDF.',
    };
  }
}

/**
 * Chuyển đổi tệp .docx sang HTML bằng Mammoth và làm sạch bắt buộc qua DOMPurify.sanitize.
 */
export async function convertDocxToSafeHtml(blob: Blob): Promise<string> {
  if (!blob || blob.size < 4) {
    throw new Error('Tệp Word (.docx) rỗng hoặc đã bị hỏng.');
  }

  const arrayBuffer = await blob.arrayBuffer();
  const header = new Uint8Array(arrayBuffer.slice(0, 4));
  const isZipHeader =
    header[0] === 0x50 &&
    header[1] === 0x4b &&
    (header[2] === 0x03 || header[2] === 0x05 || header[2] === 0x07);

  if (!isZipHeader) {
    throw new Error(
      'Tệp không đúng cấu trúc gói tài liệu Word (.docx) hoặc đã bị lỗi.'
    );
  }

  try {
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const cleanHtml = DOMPurify.sanitize(result.value || '', {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });
    return cleanHtml;
  } catch (err) {
    const detail =
      err instanceof Error ? err.message : 'Lỗi giải mã nội dung Word.';
    throw new Error(`Không thể đọc tệp .docx này (${detail}).`);
  }
}
