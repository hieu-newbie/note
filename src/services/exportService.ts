import { db } from '../db/notebookDb';
import type { ImageSize, Note } from '../types/notebook';
import { formatFullDateTime, sanitizeFileName } from '../utils/formatters';
import {
  attachmentDataToBlob,
  blobToDataUrl,
  convertBlobToPngBytes,
  triggerBlobDownload,
} from './imagePipeline';
import { getMemoryAttachment } from './memoryAttachmentStore';

interface TextRunStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  highlightColor?: string;
}

function cssColorToHex(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3) {
      return hex
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toUpperCase();
    }
    if (hex.length === 6) return hex.toUpperCase();
  }
  const rgbMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
    return `${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  return undefined;
}

async function resolveAttachmentDataUrl(
  attachmentId: string
): Promise<string | null> {
  const record =
    getMemoryAttachment(attachmentId) ?? (await db.attachments.get(attachmentId));
  if (!record) return null;
  const blob = attachmentDataToBlob(record.data, record.mimeType);
  return blobToDataUrl(blob);
}

/**
 * Xuất ghi chú sang tệp PDF bằng `html2pdf.js`:
 * - Chờ `document.fonts.ready` để giữ chuẩn font tiếng Việt có dấu.
 * - Nạp đầy đủ ảnh bìa và ảnh nội tuyến từ IndexedDB.
 * - Áp dụng `break-inside: avoid` cho ảnh, bảng và trích dẫn để không bị cắt ngang trang.
 */
export async function exportNoteToPdf(note: Note): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(
    note.contentHtml || '<p></p>',
    'text/html'
  );

  // Chuyển đổi các custom node NotebookImage thành thẻ <figure> chứa data URL từ IndexedDB
  const imageNodes = Array.from(
    parsedDoc.body.querySelectorAll<HTMLElement>('[data-type="notebook-image"]')
  );

  for (const node of imageNodes) {
    const attId = node.getAttribute('data-attachment-id');
    const size = (node.getAttribute('data-size') as ImageSize) || 'md';
    const caption = node.getAttribute('data-caption') || '';
    if (!attId) {
      node.remove();
      continue;
    }

    const dataUrl = await resolveAttachmentDataUrl(attId);
    if (!dataUrl) {
      node.remove();
      continue;
    }

    const figure = parsedDoc.createElement('figure');
    const maxWidth =
      size === 'sm' ? '45%' : size === 'md' ? '76%' : '100%';
    figure.setAttribute(
      'style',
      `margin: 14px auto; text-align: center; break-inside: avoid; page-break-inside: avoid; max-width: ${maxWidth};`
    );

    const img = parsedDoc.createElement('img');
    img.src = dataUrl;
    img.alt = caption || 'Hình ảnh trong ghi chú';
    img.setAttribute(
      'style',
      'max-width: 100%; height: auto; border-radius: 10px; display: block; margin: 0 auto;'
    );
    figure.appendChild(img);

    if (caption.trim()) {
      const figcaption = parsedDoc.createElement('figcaption');
      figcaption.textContent = caption;
      figcaption.setAttribute(
        'style',
        'margin-top: 6px; font-size: 12px; color: #57534e; font-style: italic;'
      );
      figure.appendChild(figcaption);
    }

    node.replaceWith(figure);
  }

  // Biến đổi checklist Tiptap thành ký hiệu ☑ / ☐ rõ nét khi in PDF
  const taskItems = Array.from(
    parsedDoc.body.querySelectorAll<HTMLElement>('li[data-type="taskItem"]')
  );
  for (const item of taskItems) {
    const checked = item.getAttribute('data-checked') === 'true';
    const textDiv = item.querySelector('div');
    const textContent = textDiv ? textDiv.innerHTML : item.textContent || '';
    const wrapper = parsedDoc.createElement('div');
    wrapper.setAttribute(
      'style',
      `display: flex; align-items: flex-start; gap: 8px; margin-bottom: 6px; break-inside: avoid; ${
        checked ? 'color: #78716c; text-decoration: line-through;' : ''
      }`
    );
    wrapper.innerHTML = `<span style="font-size: 15px; line-height: 1.5; flex-shrink: 0;">${
      checked ? '☑' : '☐'
    }</span><div style="flex: 1;">${textContent}</div>`;
    item.innerHTML = '';
    item.setAttribute('style', 'list-style: none; margin: 0; padding: 0;');
    item.appendChild(wrapper);
  }

  // Chống cắt ngang bảng và trích dẫn
  parsedDoc.body
    .querySelectorAll<HTMLElement>('table, tr, blockquote')
    .forEach((el) => {
      el.style.breakInside = 'avoid';
      el.style.pageBreakInside = 'avoid';
    });

  let coverHtml = '';
  if (note.coverImageId) {
    const coverDataUrl = await resolveAttachmentDataUrl(note.coverImageId);
    if (coverDataUrl) {
      coverHtml = `<div style="margin-bottom: 18px; break-inside: avoid; page-break-inside: avoid;">
        <img src="${coverDataUrl}" alt="Ảnh bìa" style="width: 100%; max-height: 240px; object-fit: cover; border-radius: 12px; display: block;" />
      </div>`;
    }
  }

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = '760px';
  host.style.background = '#ffffff';
  host.style.color = '#1c1917';
  host.style.fontFamily = '"Be Vietnam Pro", system-ui, sans-serif';
  host.style.padding = '28px 34px';
  host.style.lineHeight = '1.75';
  host.style.fontSize = '14px';

  const safeTitle = note.title.trim() || 'Ghi chú chưa có tiêu đề';
  host.innerHTML = `
    <style>
      .pdf-root * { box-sizing: border-box; font-family: "Be Vietnam Pro", system-ui, sans-serif; }
      .pdf-root h1 { font-size: 24px; font-weight: 700; margin: 16px 0 8px; line-height: 1.3; color: #1c1917; }
      .pdf-root h2 { font-size: 19px; font-weight: 700; margin: 14px 0 6px; line-height: 1.35; color: #1c1917; }
      .pdf-root h3 { font-size: 16px; font-weight: 600; margin: 12px 0 6px; line-height: 1.4; color: #292524; }
      .pdf-root p { margin: 0 0 8px; }
      .pdf-root ul { padding-left: 22px; margin: 6px 0 10px; list-style: disc; }
      .pdf-root ul[data-type="taskList"] { padding-left: 0; list-style: none; }
      .pdf-root ol { padding-left: 22px; margin: 6px 0 10px; list-style: decimal; }
      .pdf-root blockquote { border-left: 4px solid #4f46e5; background: #eef2ff; padding: 10px 14px; border-radius: 0 8px 8px 0; margin: 12px 0; font-style: italic; break-inside: avoid; }
      .pdf-root pre { background: #18181b; color: #f4f4f5; padding: 12px 14px; border-radius: 10px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12.5px; line-height: 1.6; overflow-x: auto; white-space: pre-wrap; margin: 12px 0; break-inside: avoid; }
      .pdf-root code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
      .pdf-root table { width: 100%; border-collapse: collapse; margin: 14px 0; break-inside: avoid; }
      .pdf-root th, .pdf-root td { border: 1px solid #d6d3d1; padding: 8px 10px; text-align: left; vertical-align: top; }
      .pdf-root th { background: #f5f5f4; font-weight: 600; }
      .pdf-root hr { border: none; border-top: 1px solid #d6d3d1; margin: 16px 0; }
      .pdf-root mark { padding: 1px 4px; border-radius: 3px; }
      .pdf-root figure, .pdf-root img { break-inside: avoid; page-break-inside: avoid; }
    </style>
    <div class="pdf-root">
      ${coverHtml}
      <div style="border-bottom: 1px solid #e7e5e4; padding-bottom: 12px; margin-bottom: 18px;">
        <h1 style="margin: 0 0 6px; font-size: 26px; font-weight: 800; color: #1c1917;">${escapeHtml(safeTitle)}</h1>
        <div style="font-size: 12px; color: #78716c;">Sổ Tay Cá Nhân • Cập nhật: ${formatFullDateTime(note.updatedAt)}</div>
      </div>
      <div>${parsedDoc.body.innerHTML}</div>
    </div>
  `;

  document.body.appendChild(host);

  try {
    // Chờ tất cả hình ảnh tải xong trong DOM ảo trước khi chụp PDF
    const imgs = Array.from(host.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete ||
          new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
      )
    );

    const html2pdfModule = await import('html2pdf.js');
    const html2pdf = html2pdfModule.default;
    const filename = `${sanitizeFileName(note.title)}.pdf`;

    const pdfOptions = {
      margin: [12, 12, 14, 12] as [number, number, number, number],
      filename,
      image: { type: 'jpeg' as const, quality: 0.94 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation: 'portrait' as const,
      },
      pagebreak: {
        mode: ['css', 'legacy'],
        avoid: ['figure', 'img', 'table', 'tr', 'blockquote'],
      },
    };

    await html2pdf().set(pdfOptions).from(host).save();
  } finally {
    document.body.removeChild(host);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Xuất ghi chú sang tệp Word (.docx) chuẩn bằng thư viện `docx`:
 * - Bảo toàn tiêu đề, định dạng chữ, căn lề, checklist ☑/☐, bảng, trích dẫn, đường kẻ ngang.
 * - Tự động chuyển đổi mọi ảnh (WebP, SVG, JPEG, GIF) sang PNG qua <canvas> trước khi đưa vào ImageRun.
 */
export async function exportNoteToDocx(note: Note): Promise<void> {
  const docx = await import('docx');
  const {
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
    WidthType,
  } = docx;

  type DocxChild = InstanceType<typeof Paragraph> | InstanceType<typeof Table>;

  const FONT_FAMILY = 'Be Vietnam Pro';

  const mapAlignment = (el: HTMLElement) => {
    const align = (
      el.style.textAlign ||
      el.getAttribute('align') ||
      ''
    ).toLowerCase();
    if (align === 'center') return AlignmentType.CENTER;
    if (align === 'right') return AlignmentType.RIGHT;
    if (align === 'justify') return AlignmentType.JUSTIFIED;
    return AlignmentType.LEFT;
  };

  const collectTextRuns = (
    node: Node,
    style: TextRunStyle = {}
  ): InstanceType<typeof TextRun>[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent ?? '';
      if (!value) return [];
      return [
        new TextRun({
          text: value,
          font: FONT_FAMILY,
          bold: style.bold,
          italics: style.italics,
          underline: style.underline ? {} : undefined,
          strike: style.strike,
          color: style.color,
          shading: style.highlightColor
            ? {
                type: ShadingType.CLEAR,
                fill: style.highlightColor,
              }
            : undefined,
        }),
      ];
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return [];
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') {
      return [new TextRun({ break: 1, font: FONT_FAMILY })];
    }

    const nextStyle: TextRunStyle = { ...style };
    if (tag === 'strong' || tag === 'b') nextStyle.bold = true;
    if (tag === 'em' || tag === 'i') nextStyle.italics = true;
    if (tag === 'u') nextStyle.underline = true;
    if (tag === 's' || tag === 'del' || tag === 'strike') nextStyle.strike = true;

    const inlineColor = cssColorToHex(el.style.color);
    if (inlineColor) nextStyle.color = inlineColor;

    if (tag === 'mark') {
      nextStyle.highlightColor =
        cssColorToHex(el.style.backgroundColor) ||
        cssColorToHex(el.getAttribute('data-color')) ||
        'FEF08A';
    } else if (el.style.backgroundColor) {
      const bgHex = cssColorToHex(el.style.backgroundColor);
      if (bgHex) nextStyle.highlightColor = bgHex;
    }

    const runs: InstanceType<typeof TextRun>[] = [];
    el.childNodes.forEach((child) => {
      runs.push(...collectTextRuns(child, nextStyle));
    });
    return runs;
  };

  const buildImageParagraphs = async (
    attachmentId: string,
    size: ImageSize,
    caption?: string
  ): Promise<InstanceType<typeof Paragraph>[]> => {
    const record =
      getMemoryAttachment(attachmentId) ??
      (await db.attachments.get(attachmentId));
    if (!record) return [];

    try {
      const blob = attachmentDataToBlob(record.data, record.mimeType);
      const { bytes, width, height } = await convertBlobToPngBytes(blob);
      const maxDocxWidth =
        size === 'sm' ? 240 : size === 'md' ? 420 : 560;
      const ratio = width > maxDocxWidth ? maxDocxWidth / width : 1;
      const targetW = Math.max(40, Math.round(width * ratio));
      const targetH = Math.max(40, Math.round(height * ratio));

      const output: InstanceType<typeof Paragraph>[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 140, after: caption ? 60 : 140 },
          children: [
            new ImageRun({
              type: 'png',
              data: bytes,
              transformation: {
                width: targetW,
                height: targetH,
              },
            }),
          ],
        }),
      ];

      if (caption?.trim()) {
        output.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: caption.trim(),
                font: FONT_FAMILY,
                italics: true,
                size: 19,
                color: '666666',
              }),
            ],
          })
        );
      }

      return output;
    } catch {
      return [];
    }
  };

  const children: DocxChild[] = [];

  // Ảnh bìa ở đầu tài liệu Word (nếu có)
  if (note.coverImageId) {
    const coverParas = await buildImageParagraphs(note.coverImageId, 'full');
    children.push(...coverParas);
  }

  // Tiêu đề chính và thời gian cập nhật
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: note.title.trim() || 'Ghi chú chưa có tiêu đề',
          font: FONT_FAMILY,
          bold: true,
          size: 36,
          color: '1C1917',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 220 },
      border: {
        bottom: {
          color: 'D6D3D1',
          space: 6,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      children: [
        new TextRun({
          text: `Sổ Tay Cá Nhân • Cập nhật: ${formatFullDateTime(note.updatedAt)}`,
          font: FONT_FAMILY,
          size: 18,
          color: '78716C',
        }),
      ],
    })
  );

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(
    note.contentHtml || '<p></p>',
    'text/html'
  );

  const convertBlockElement = async (el: HTMLElement): Promise<DocxChild[]> => {
    const tag = el.tagName.toLowerCase();

    if (el.getAttribute('data-type') === 'notebook-image') {
      const attId = el.getAttribute('data-attachment-id');
      const size = (el.getAttribute('data-size') as ImageSize) || 'md';
      const caption = el.getAttribute('data-caption') || '';
      if (!attId) return [];
      return buildImageParagraphs(attId, size, caption);
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level =
        tag === 'h1'
          ? HeadingLevel.HEADING_1
          : tag === 'h2'
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      const runs = collectTextRuns(el, { bold: true });
      return [
        new Paragraph({
          heading: level,
          alignment: mapAlignment(el),
          spacing: { before: 200, after: 90 },
          children: runs.length
            ? runs
            : [new TextRun({ text: '', font: FONT_FAMILY })],
        }),
      ];
    }

    if (tag === 'p') {
      const runs = collectTextRuns(el);
      return [
        new Paragraph({
          alignment: mapAlignment(el),
          spacing: { after: 110 },
          children: runs.length
            ? runs
            : [new TextRun({ text: '', font: FONT_FAMILY })],
        }),
      ];
    }

    if (tag === 'hr') {
      return [
        new Paragraph({
          spacing: { before: 140, after: 140 },
          border: {
            bottom: {
              color: 'D6D3D1',
              space: 4,
              style: BorderStyle.SINGLE,
              size: 8,
            },
          },
        }),
      ];
    }

    if (tag === 'pre') {
      const codeText = (el.textContent ?? '').replace(/\r\n/g, '\n');
      const lines = codeText.split('\n');
      return [
        new Paragraph({
          spacing: { before: 120, after: 140 },
          shading: {
            type: ShadingType.CLEAR,
            fill: 'F4F4F5',
          },
          border: {
            left: {
              color: '52525B',
              space: 8,
              style: BorderStyle.SINGLE,
              size: 12,
            },
          },
          children: lines.flatMap((line, idx) => [
            ...(idx > 0 ? [new TextRun({ break: 1, font: 'Consolas', size: 19 })] : []),
            new TextRun({
              text: line,
              font: 'Consolas',
              size: 19,
              color: '18181B',
            }),
          ]),
        }),
      ];
    }

    if (tag === 'blockquote') {
      const quoteRuns = collectTextRuns(el, { italics: true, color: '44403C' });
      return [
        new Paragraph({
          indent: { left: 320 },
          spacing: { before: 120, after: 140 },
          shading: {
            type: ShadingType.CLEAR,
            fill: 'F5F3FF',
          },
          border: {
            left: {
              color: '4F46E5',
              space: 10,
              style: BorderStyle.SINGLE,
              size: 18,
            },
          },
          children: quoteRuns.length
            ? quoteRuns
            : [new TextRun({ text: '', font: FONT_FAMILY })],
        }),
      ];
    }

    if (tag === 'ul' && el.getAttribute('data-type') === 'taskList') {
      const items = Array.from(el.children).filter(
        (c): c is HTMLElement => c.tagName.toLowerCase() === 'li'
      );
      return items.map((li) => {
        const checked = li.getAttribute('data-checked') === 'true';
        const contentHost = li.querySelector('div') ?? li;
        const innerRuns = collectTextRuns(contentHost, {
          strike: checked,
          color: checked ? '78716C' : undefined,
        });
        return new Paragraph({
          spacing: { after: 80 },
          indent: { left: 220 },
          children: [
            new TextRun({
              text: checked ? '☑  ' : '☐  ',
              font: FONT_FAMILY,
              bold: true,
              color: checked ? '4F46E5' : '57534E',
            }),
            ...innerRuns,
          ],
        });
      });
    }

    if (tag === 'ul' || tag === 'ol') {
      const isOrdered = tag === 'ol';
      const items = Array.from(el.children).filter(
        (c): c is HTMLElement => c.tagName.toLowerCase() === 'li'
      );
      return items.map((li, idx) => {
        const runs = collectTextRuns(li);
        return new Paragraph({
          spacing: { after: 75 },
          indent: { left: 320, hanging: 180 },
          children: [
            new TextRun({
              text: isOrdered ? `${idx + 1}. ` : '• ',
              font: FONT_FAMILY,
              bold: isOrdered,
            }),
            ...runs,
          ],
        });
      });
    }

    if (tag === 'table') {
      const trNodes = Array.from(el.querySelectorAll('tr'));
      if (trNodes.length === 0) return [];
      const rows = trNodes.map((tr) => {
        const cellNodes = Array.from(tr.children).filter(
          (c): c is HTMLElement =>
            c.tagName.toLowerCase() === 'td' || c.tagName.toLowerCase() === 'th'
        );
        const cells = cellNodes.map((cell) => {
          const isHeader = cell.tagName.toLowerCase() === 'th';
          const runs = collectTextRuns(cell, { bold: isHeader });
          return new TableCell({
            shading: isHeader
              ? { type: ShadingType.CLEAR, fill: 'F5F5F4' }
              : undefined,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: runs.length
                  ? runs
                  : [new TextRun({ text: '', font: FONT_FAMILY })],
              }),
            ],
          });
        });
        return new TableRow({ children: cells });
      });

      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        }),
        new Paragraph({ spacing: { after: 120 } }),
      ];
    }

    // Fallback cho phần tử chứa khác
    const nested: DocxChild[] = [];
    for (const child of Array.from(el.children)) {
      nested.push(...(await convertBlockElement(child as HTMLElement)));
    }
    if (nested.length > 0) return nested;

    const fallbackRuns = collectTextRuns(el);
    if (fallbackRuns.length === 0) return [];
    return [new Paragraph({ spacing: { after: 100 }, children: fallbackRuns })];
  };

  for (const child of Array.from(parsedDoc.body.children)) {
    const blocks = await convertBlockElement(child as HTMLElement);
    children.push(...blocks);
  }

  const doc = new Document({
    creator: 'Sổ Tay Cá Nhân',
    title: note.title.trim() || 'Ghi chú chưa có tiêu đề',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${sanitizeFileName(note.title)}.docx`);
}
