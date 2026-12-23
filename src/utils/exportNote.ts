import DOMPurify from 'dompurify';
import html2pdf from 'html2pdf.js';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import { db } from '../db/database';
import type { Note } from '../types';
import { formatFullDateTime } from './format';

/** Tạo tên tệp xuất gọn gàng, giữ tiếng Việt không ký tự đặc biệt hệ thống */
function sanitizeFilename(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60);
  return cleaned || fallback;
}

/** Chuyển Blob hoặc chuỗi DataURL thành chuỗi DataURL để nhúng vào DOM xuất PDF */
function blobToDataUrl(data: Blob | string): Promise<string> {
  if (typeof data === 'string') return Promise.resolve(data);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh'));
    reader.readAsDataURL(data);
  });
}

/**
 * Chuyển đổi ảnh bất kỳ (kể cả WebP/SVG) sang PNG Uint8Array kèm kích thước thực
 * để Microsoft Word / WPS Office / Google Docs hiển thị ổn định tuyệt đối.
 */
async function loadImageForDocx(
  attachmentId: string,
  maxWidthPx = 560
): Promise<{
  bytes: Uint8Array;
  width: number;
  height: number;
} | null> {
  const record = await db.attachments.get(attachmentId);
  if (!record) return null;

  const dataUrl = await blobToDataUrl(record.data);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Không thể giải mã hình ảnh'));
    el.src = dataUrl;
  });

  const naturalWidth = img.naturalWidth || 800;
  const naturalHeight = img.naturalHeight || 450;
  const scale = naturalWidth > maxWidthPx ? maxWidthPx / naturalWidth : 1;
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = Math.min(naturalWidth, 1200);
  canvas.height = Math.round(
    (naturalHeight / naturalWidth) * canvas.width
  );

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!pngBlob) return null;

  const buffer = await pngBlob.arrayBuffer();
  return {
    bytes: new Uint8Array(buffer),
    width,
    height,
  };
}

/** Tải Blob về máy và giải phóng ObjectURL an toàn */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

/**
 * XUẤT GHI CHÚ RA PDF (.pdf)
 * Dùng html2pdf.js render trực tiếp font Be Vietnam Pro từ trình duyệt nên không vỡ dấu tiếng Việt,
 * đồng thời chèn CSS `break-inside: avoid` cho ảnh/bảng để không cắt ngang ảnh xấu.
 */
export async function exportNoteToPdf(note: Note): Promise<void> {
  const titleText = note.title.trim() || 'Ghi chú chưa có tiêu đề';
  const filename = `${sanitizeFilename(titleText, 'ghi-chu')}.pdf`;

  // Chuẩn bị container tạm ngoài màn hình theo khổ A4 nền trắng
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = '720px';
  wrapper.style.backgroundColor = '#ffffff';
  wrapper.style.color = '#1c1917';
  wrapper.style.fontFamily = '"Be Vietnam Pro", Arial, sans-serif';
  wrapper.style.fontSize = '13.5px';
  wrapper.style.lineHeight = '1.7';
  wrapper.style.padding = '8px 4px';

  // Style cục bộ giúp bảng, checklist, trích dẫn và ảnh không bị cắt ngang trang
  const styleTag = document.createElement('style');
  styleTag.textContent = `
    .pdf-export-root h1 { font-size: 22px; font-weight: 700; margin: 16px 0 8px; page-break-after: avoid; }
    .pdf-export-root h2 { font-size: 18px; font-weight: 700; margin: 14px 0 6px; page-break-after: avoid; }
    .pdf-export-root h3 { font-size: 15px; font-weight: 600; margin: 12px 0 6px; page-break-after: avoid; }
    .pdf-export-root p { margin: 0 0 8px; }
    .pdf-export-root ul:not([data-type="taskList"]) { padding-left: 22px; margin: 0 0 10px; list-style-type: disc; }
    .pdf-export-root ol { padding-left: 22px; margin: 0 0 10px; list-style-type: decimal; }
    .pdf-export-root ul[data-type="taskList"] { list-style: none; padding-left: 4px; margin: 0 0 10px; }
    .pdf-export-root ul[data-type="taskList"] li { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 5px; }
    .pdf-export-root blockquote { border-left: 3px solid #4f46e5; padding: 6px 12px; margin: 10px 0; background: #f5f5f4; font-style: italic; page-break-inside: avoid; }
    .pdf-export-root hr { border: none; border-top: 1px solid #d6d3d1; margin: 14px 0; }
    .pdf-export-root table { width: 100%; border-collapse: collapse; margin: 12px 0; page-break-inside: avoid; }
    .pdf-export-root th, .pdf-export-root td { border: 1px solid #d6d3d1; padding: 6px 8px; text-align: left; vertical-align: top; }
    .pdf-export-root th { background: #f5f5f4; font-weight: 600; }
    .pdf-export-root .pdf-figure { margin: 14px auto; text-align: center; page-break-inside: avoid; break-inside: avoid; }
    .pdf-export-root .pdf-figure img { max-width: 100%; max-height: 460px; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto; }
    .pdf-export-root .pdf-caption { font-size: 11.5px; color: #57534e; font-style: italic; margin-top: 6px; }
  `;

  const root = document.createElement('div');
  root.className = 'pdf-export-root';

  // Ảnh bìa nếu có
  if (note.coverImageId) {
    const coverRecord = await db.attachments.get(note.coverImageId);
    if (coverRecord) {
      const coverDataUrl = await blobToDataUrl(coverRecord.data);
      const coverBox = document.createElement('div');
      coverBox.className = 'pdf-figure';
      coverBox.style.marginTop = '0';
      const img = document.createElement('img');
      img.src = coverDataUrl;
      img.style.width = '100%';
      img.style.maxHeight = '220px';
      img.style.objectFit = 'cover';
      coverBox.appendChild(img);
      root.appendChild(coverBox);
    }
  }

  // Tiêu đề & ngày cập nhật
  const titleEl = document.createElement('h1');
  titleEl.textContent = titleText;
  titleEl.style.fontSize = '24px';
  titleEl.style.marginTop = '0';
  titleEl.style.marginBottom = '4px';
  root.appendChild(titleEl);

  const metaEl = document.createElement('p');
  metaEl.textContent = `Cập nhật: ${formatFullDateTime(note.updatedAt)}`;
  metaEl.style.fontSize = '11.5px';
  metaEl.style.color = '#78716c';
  metaEl.style.marginBottom = '16px';
  metaEl.style.paddingBottom = '10px';
  metaEl.style.borderBottom = '1px solid #e7e5e4';
  root.appendChild(metaEl);

  // Làm sạch HTML bằng DOMPurify trước khi đưa vào DOM xuất PDF
  const bodyContainer = document.createElement('div');
  bodyContainer.innerHTML = DOMPurify.sanitize(note.contentHtml || '', {
    ADD_TAGS: ['figure', 'input'],
    ADD_ATTR: [
      'data-notebook-image',
      'data-attachment-id',
      'data-size',
      'data-caption',
      'data-type',
      'data-checked',
      'type',
      'checked',
      'style',
      'colspan',
      'rowspan',
    ],
  });

  // Biến các checkbox checklist thành ký hiệu rõ nét khi in PDF
  bodyContainer
    .querySelectorAll('ul[data-type="taskList"] li')
    .forEach((li) => {
      const checked = li.getAttribute('data-checked') === 'true';
      const label = li.querySelector('label');
      if (label) {
        label.textContent = checked ? '☑' : '☐';
        (label as HTMLElement).style.fontSize = '14px';
        (label as HTMLElement).style.color = checked ? '#4f46e5' : '#78716c';
      }
    });

  // Nạp dữ liệu thật cho tất cả ảnh nhúng trong ghi chú
  const figureNodes = Array.from(
    bodyContainer.querySelectorAll('figure[data-notebook-image="true"]')
  );
  for (const fig of figureNodes) {
    const attachmentId = fig.getAttribute('data-attachment-id');
    const size = fig.getAttribute('data-size') || 'md';
    const caption = fig.getAttribute('data-caption') || '';
    if (!attachmentId) {
      fig.remove();
      continue;
    }

    const record = await db.attachments.get(attachmentId);
    if (!record) {
      fig.remove();
      continue;
    }

    const dataUrl = await blobToDataUrl(record.data);
    const replacement = document.createElement('div');
    replacement.className = 'pdf-figure';
    replacement.style.maxWidth =
      size === 'sm' ? '260px' : size === 'md' ? '500px' : '100%';

    const img = document.createElement('img');
    img.src = dataUrl;
    replacement.appendChild(img);

    if (caption.trim()) {
      const cap = document.createElement('div');
      cap.className = 'pdf-caption';
      cap.textContent = caption;
      replacement.appendChild(cap);
    }

    fig.replaceWith(replacement);
  }

  root.appendChild(bodyContainer);
  wrapper.appendChild(styleTag);
  wrapper.appendChild(root);
  document.body.appendChild(wrapper);

  try {
    // Đợi toàn bộ font và ảnh nạp xong trước khi chụp trang PDF
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const imgs = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete ||
          new Promise<void>((res) => {
            img.onload = () => res();
            img.onerror = () => res();
          })
      )
    );

    const pdfOptions = {
      margin: [14, 14, 14, 14],
      filename,
      image: { type: 'jpeg' as const, quality: 0.92 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation: 'portrait' as const,
      },
      pagebreak: {
        mode: ['avoid-all', 'css', 'legacy'],
      },
    };

    await html2pdf()
      .set(pdfOptions as never)
      .from(root)
      .save();
  } finally {
    document.body.removeChild(wrapper);
  }
}

/* ============================================================================
 * XUẤT GHI CHÚ RA WORD (.docx) — Hỗ trợ đầy đủ chữ tiếng Việt, định dạng & ảnh
 * ========================================================================== */

interface InlineStyleState {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  highlight?: boolean;
}

function parseHexColor(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 6) return hex.toUpperCase();
    if (hex.length === 3) {
      return hex
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toUpperCase();
    }
  }
  const rgbMatch = trimmed.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/i);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, '0');
    return `${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase();
  }
  return undefined;
}

function parseAlignment(
  el: HTMLElement
): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  const align = el.style?.textAlign?.toLowerCase();
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return undefined;
}

function extractInlineRuns(
  node: ChildNode,
  inherited: InlineStyleState = {}
): TextRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (!text) return [];
    return [
      new TextRun({
        text,
        font: 'Arial',
        bold: inherited.bold,
        italics: inherited.italics,
        underline: inherited.underline
          ? { type: UnderlineType.SINGLE }
          : undefined,
        strike: inherited.strike,
        color: inherited.color,
        highlight: inherited.highlight ? 'yellow' : undefined,
      }),
    ];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') {
    return [new TextRun({ break: 1 })];
  }

  const nextStyle: InlineStyleState = { ...inherited };
  if (tag === 'strong' || tag === 'b') nextStyle.bold = true;
  if (tag === 'em' || tag === 'i') nextStyle.italics = true;
  if (tag === 'u') nextStyle.underline = true;
  if (tag === 's' || tag === 'del' || tag === 'strike') nextStyle.strike = true;
  if (tag === 'mark') nextStyle.highlight = true;

  const parsedColor = parseHexColor(el.style?.color);
  if (parsedColor) nextStyle.color = parsedColor;

  const runs: TextRun[] = [];
  for (const child of Array.from(el.childNodes)) {
    runs.push(...extractInlineRuns(child, nextStyle));
  }
  return runs;
}

export async function exportNoteToDocx(note: Note): Promise<void> {
  const titleText = note.title.trim() || 'Ghi chú chưa có tiêu đề';
  const filename = `${sanitizeFilename(titleText, 'ghi-chu')}.docx`;

  const children: (Paragraph | Table)[] = [];

  // Ảnh bìa nếu có
  if (note.coverImageId) {
    const coverImg = await loadImageForDocx(note.coverImageId, 580);
    if (coverImg) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new ImageRun({
              type: 'png',
              data: coverImg.bytes,
              transformation: {
                width: coverImg.width,
                height: coverImg.height,
              },
            }),
          ],
        })
      );
    }
  }

  // Tiêu đề & dòng thời gian
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: titleText,
          font: 'Arial',
          bold: true,
          size: 40,
          color: '1C1917',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 240 },
      border: {
        bottom: {
          color: 'E7E5E4',
          space: 6,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      children: [
        new TextRun({
          text: `Cập nhật: ${formatFullDateTime(note.updatedAt)}`,
          font: 'Arial',
          size: 20,
          color: '78716C',
        }),
      ],
    })
  );

  // Phân tích nội dung HTML ghi chú
  const safeHtml = DOMPurify.sanitize(note.contentHtml || '', {
    ADD_TAGS: ['figure'],
    ADD_ATTR: [
      'data-notebook-image',
      'data-attachment-id',
      'data-size',
      'data-caption',
      'data-type',
      'data-checked',
      'style',
    ],
  });
  const docHtml = new DOMParser().parseFromString(safeHtml, 'text/html');

  const processElement = async (el: HTMLElement): Promise<void> => {
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level =
        tag === 'h1'
          ? HeadingLevel.HEADING_1
          : tag === 'h2'
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      children.push(
        new Paragraph({
          heading: level,
          alignment: parseAlignment(el),
          spacing: { before: 200, after: 100 },
          children: extractInlineRuns(el, { bold: true }),
        })
      );
      return;
    }

    if (tag === 'p') {
      const runs = extractInlineRuns(el);
      children.push(
        new Paragraph({
          alignment: parseAlignment(el),
          spacing: { after: 120 },
          children:
            runs.length > 0 ? runs : [new TextRun({ text: '', font: 'Arial' })],
        })
      );
      return;
    }

    if (tag === 'hr') {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: {
            bottom: {
              color: 'D6D3D1',
              space: 4,
              style: BorderStyle.SINGLE,
              size: 6,
            },
          },
        })
      );
      return;
    }

    if (tag === 'blockquote') {
      const runs = extractInlineRuns(el, { italics: true, color: '57534E' });
      children.push(
        new Paragraph({
          indent: { left: 420 },
          spacing: { before: 120, after: 140 },
          border: {
            left: {
              color: '4F46E5',
              space: 10,
              style: BorderStyle.SINGLE,
              size: 18,
            },
          },
          children: runs,
        })
      );
      return;
    }

    if (tag === 'ul' && el.getAttribute('data-type') === 'taskList') {
      const items = Array.from(el.children).filter(
        (c) => c.tagName.toLowerCase() === 'li'
      ) as HTMLElement[];
      for (const li of items) {
        const checked = li.getAttribute('data-checked') === 'true';
        const contentDiv = (li.querySelector('div') as HTMLElement) || li;
        const runs = extractInlineRuns(contentDiv, { strike: checked });
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: checked ? '☑ ' : '☐ ',
                font: 'Arial',
                bold: true,
                color: checked ? '4F46E5' : '78716C',
              }),
              ...runs,
            ],
          })
        );
      }
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children).filter(
        (c) => c.tagName.toLowerCase() === 'li'
      ) as HTMLElement[];
      items.forEach((li, index) => {
        const prefix = tag === 'ol' ? `${index + 1}. ` : '• ';
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 80 },
            children: [
              new TextRun({ text: prefix, font: 'Arial', bold: true }),
              ...extractInlineRuns(li),
            ],
          })
        );
      });
      return;
    }

    if (tag === 'table') {
      const trNodes = Array.from(el.querySelectorAll('tr'));
      if (trNodes.length === 0) return;

      const tableRows = trNodes.map((tr) => {
        const cellNodes = Array.from(tr.children).filter(
          (c) =>
            c.tagName.toLowerCase() === 'td' ||
            c.tagName.toLowerCase() === 'th'
        ) as HTMLElement[];

        return new TableRow({
          children: cellNodes.map((cell) => {
            const isHeader = cell.tagName.toLowerCase() === 'th';
            return new TableCell({
              shading: isHeader
                ? {
                    type: ShadingType.CLEAR,
                    fill: 'F5F5F4',
                  }
                : undefined,
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: extractInlineRuns(cell, { bold: isHeader }),
                }),
              ],
            });
          }),
        });
      });

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        }),
        new Paragraph({ spacing: { after: 120 } })
      );
      return;
    }

    if (
      tag === 'figure' &&
      el.getAttribute('data-notebook-image') === 'true'
    ) {
      const attachmentId = el.getAttribute('data-attachment-id');
      const size = el.getAttribute('data-size') || 'md';
      const caption = el.getAttribute('data-caption') || '';
      if (!attachmentId) return;

      const maxWidth = size === 'sm' ? 240 : size === 'md' ? 440 : 580;
      const imgData = await loadImageForDocx(attachmentId, maxWidth);
      if (!imgData) return;

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 140, after: caption.trim() ? 60 : 160 },
          children: [
            new ImageRun({
              type: 'png',
              data: imgData.bytes,
              transformation: {
                width: imgData.width,
                height: imgData.height,
              },
            }),
          ],
        })
      );

      if (caption.trim()) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: caption.trim(),
                font: 'Arial',
                italics: true,
                size: 20,
                color: '57534E',
              }),
            ],
          })
        );
      }
      return;
    }

    // Fallback cho các thẻ bọc khác
    for (const child of Array.from(el.children)) {
      await processElement(child as HTMLElement);
    }
  };

  for (const child of Array.from(docHtml.body.children)) {
    await processElement(child as HTMLElement);
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerBlobDownload(blob, filename);
}
