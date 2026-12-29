import { db } from '../db/notebookDb';
import type { Attachment, Folder, Note, PaperStyle } from '../types/notebook';
import { formatDateSlug } from '../utils/formatters';
import {
  attachmentDataToBlob,
  blobToDataUrl,
  triggerBlobDownload,
} from './imagePipeline';

export interface SerializedAttachment {
  id: string;
  noteId: string;
  type: 'image' | 'file';
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  createdAt: number;
}

export interface BackupPayload {
  app: 'SoTayCaNhan';
  version: 1;
  exportedAt: string;
  folders: Folder[];
  notes: Note[];
  attachments: SerializedAttachment[];
}

export interface StorageSummary {
  folderCount: number;
  noteCount: number;
  attachmentCount: number;
  estimatedDbBytes: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
}

export type RestoreMode = 'merge' | 'replace';

export async function getStorageSummary(): Promise<StorageSummary> {
  const [folders, notes, attachments] = await Promise.all([
    db.folders.toArray(),
    db.notes.toArray(),
    db.attachments.toArray(),
  ]);

  let estimatedDbBytes = 0;
  for (const folder of folders) {
    estimatedDbBytes += JSON.stringify(folder).length * 2;
  }
  for (const note of notes) {
    estimatedDbBytes += JSON.stringify(note).length * 2;
  }
  for (const att of attachments) {
    if (att.data instanceof Blob) {
      estimatedDbBytes += att.data.size;
    } else if (typeof att.data === 'string') {
      estimatedDbBytes += att.data.length;
    } else {
      estimatedDbBytes += att.size || 0;
    }
  }

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') browserUsageBytes = est.usage;
      if (typeof est.quota === 'number') browserQuotaBytes = est.quota;
    }
  } catch {
    // Bỏ qua nếu trình duyệt hạn chế StorageManager API
  }

  return {
    folderCount: folders.length,
    noteCount: notes.length,
    attachmentCount: attachments.length,
    estimatedDbBytes,
    browserUsageBytes,
    browserQuotaBytes,
  };
}

/**
 * Xuất toàn bộ dữ liệu IndexedDB sang tệp `notehub-backup-YYYY-MM-DD.json`
 * (mã hóa Base64 cho từng attachment) có báo cáo tiến trình 0–100%.
 */
export async function exportBackupJson(
  onProgress?: (percent: number, label: string) => void
): Promise<{ filename: string; counts: { folders: number; notes: number; attachments: number } }> {
  onProgress?.(8, 'Đang đọc thư mục và ghi chú...');
  const [folders, notes, attachments] = await Promise.all([
    db.folders.toArray(),
    db.notes.toArray(),
    db.attachments.toArray(),
  ]);

  const serializedAttachments: SerializedAttachment[] = [];
  const total = attachments.length;

  for (let i = 0; i < total; i += 1) {
    const att = attachments[i];
    const blob = attachmentDataToBlob(att.data, att.mimeType);
    const dataBase64 = await blobToDataUrl(blob);
    serializedAttachments.push({
      id: att.id,
      noteId: att.noteId,
      type: att.type,
      name: att.name,
      mimeType: att.mimeType,
      size: att.size || blob.size,
      dataBase64,
      createdAt: att.createdAt,
    });
    const pct = 15 + Math.round(((i + 1) / Math.max(1, total)) * 70);
    onProgress?.(pct, `Đang mã hóa tệp đính kèm (${i + 1}/${total})...`);
  }

  onProgress?.(90, 'Đang đóng gói tệp sao lưu JSON...');
  const payload: BackupPayload = {
    app: 'SoTayCaNhan',
    version: 1,
    exportedAt: new Date().toISOString(),
    folders,
    notes,
    attachments: serializedAttachments,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const filename = `notehub-backup-${formatDateSlug()}.json`;

  triggerBlobDownload(blob, filename);
  onProgress?.(100, 'Hoàn tất xuất bản sao lưu!');

  return {
    filename,
    counts: {
      folders: folders.length,
      notes: notes.length,
      attachments: serializedAttachments.length,
    },
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isValidPaperStyle(v: unknown): v is PaperStyle {
  return v === 'plain' || v === 'lined' || v === 'dot';
}

/**
 * Kiểm tra cấu trúc chặt chẽ tệp sao lưu .json trước khi cho phép người dùng khôi phục.
 */
export async function parseAndValidateBackupFile(
  file: File
): Promise<BackupPayload> {
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Vui lòng chọn đúng tệp sao lưu có đuôi .json.');
  }

  let parsed: unknown;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Tệp JSON không hợp lệ hoặc bị lỗi cú pháp.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Cấu trúc tệp sao lưu không hợp lệ.');
  }

  if (
    !Array.isArray(parsed.folders) ||
    !Array.isArray(parsed.notes) ||
    !Array.isArray(parsed.attachments)
  ) {
    throw new Error(
      'Tệp sao lưu thiếu một trong các bảng bắt buộc (folders, notes, attachments).'
    );
  }

  const folders: Folder[] = parsed.folders.map((item, idx) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.name !== 'string'
    ) {
      throw new Error(`Dữ liệu thư mục ở vị trí #${idx + 1} không hợp lệ.`);
    }
    const now = Date.now();
    return {
      id: item.id,
      name: item.name,
      icon: typeof item.icon === 'string' && item.icon ? item.icon : '📓',
      color: typeof item.color === 'string' && item.color ? item.color : '#4f46e5',
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
    };
  });

  const notes: Note[] = parsed.notes.map((item, idx) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.title !== 'string' ||
      typeof item.contentHtml !== 'string'
    ) {
      throw new Error(`Dữ liệu ghi chú ở vị trí #${idx + 1} không hợp lệ.`);
    }

    const isLocked = Boolean(item.isLocked);
    const encryptedData =
      typeof item.encryptedData === 'string' && item.encryptedData
        ? item.encryptedData
        : undefined;
    const iv =
      typeof item.iv === 'string' && item.iv ? item.iv : undefined;
    const salt =
      typeof item.salt === 'string' && item.salt ? item.salt : undefined;

    if (isLocked && (!encryptedData || !iv || !salt)) {
      throw new Error(
        `Ghi chú đang khóa "${item.title || `#${idx + 1}`}" thiếu dữ liệu mã hóa (encryptedData / iv / salt).`
      );
    }

    const now = Date.now();
    return {
      id: item.id,
      folderId: typeof item.folderId === 'string' ? item.folderId : null,
      title: item.title,
      contentHtml: isLocked ? '' : item.contentHtml,
      contentText: isLocked
        ? ''
        : typeof item.contentText === 'string'
          ? item.contentText
          : '',
      imageIds: isLocked
        ? []
        : Array.isArray(item.imageIds)
          ? item.imageIds.filter((x): x is string => typeof x === 'string')
          : [],
      attachmentIds: isLocked
        ? []
        : Array.isArray(item.attachmentIds)
          ? item.attachmentIds.filter((x): x is string => typeof x === 'string')
          : [],
      coverImageId: isLocked
        ? null
        : typeof item.coverImageId === 'string'
          ? item.coverImageId
          : null,
      paperStyle: isValidPaperStyle(item.paperStyle) ? item.paperStyle : 'plain',
      isPinned: Boolean(item.isPinned),
      tags: Array.isArray(item.tags)
        ? item.tags
            .filter((x): x is string => typeof x === 'string')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      deletedAt: typeof item.deletedAt === 'number' ? item.deletedAt : null,
      isLocked,
      ...(isLocked ? { encryptedData, iv, salt } : {}),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
    };
  });

  const attachments: SerializedAttachment[] = parsed.attachments.map(
    (item, idx) => {
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim()) {
        throw new Error(`Dữ liệu tệp đính kèm ở vị trí #${idx + 1} không hợp lệ.`);
      }
      const rawData =
        typeof item.dataBase64 === 'string'
          ? item.dataBase64
          : typeof item.data === 'string'
            ? item.data
            : null;
      if (
        typeof item.noteId !== 'string' ||
        (item.type !== 'image' && item.type !== 'file') ||
        typeof item.name !== 'string' ||
        !rawData
      ) {
        throw new Error(
          `Tệp đính kèm "${String(item.name || idx + 1)}" thiếu dữ liệu hoặc sai định dạng.`
        );
      }

      return {
        id: item.id,
        noteId: item.noteId,
        type: item.type,
        name: item.name,
        mimeType:
          typeof item.mimeType === 'string' && item.mimeType
            ? item.mimeType
            : 'application/octet-stream',
        size: typeof item.size === 'number' ? item.size : 0,
        dataBase64: rawData,
        createdAt:
          typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      };
    }
  );

  return {
    app: 'SoTayCaNhan',
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? parsed.exportedAt
        : new Date().toISOString(),
    folders,
    notes,
    attachments,
  };
}

/**
 * Khôi phục dữ liệu từ bản sao lưu đã xác thực theo chế độ:
 * - `merge`: Gộp thêm / cập nhật theo ID, không xóa dữ liệu hiện tại.
 * - `replace`: Xóa trắng IndexedDB rồi nạp lại (chỉ gọi khi người dùng đã tích xác nhận).
 */
export async function restoreBackupData(
  payload: BackupPayload,
  mode: RestoreMode,
  onProgress?: (percent: number, label: string) => void
): Promise<void> {
  onProgress?.(10, 'Đang giải mã ảnh và tệp đính kèm...');
  const restoredAttachments: Attachment[] = [];
  const total = payload.attachments.length;

  for (let i = 0; i < total; i += 1) {
    const item = payload.attachments[i];
    const blob = attachmentDataToBlob(item.dataBase64, item.mimeType);
    restoredAttachments.push({
      id: item.id,
      noteId: item.noteId,
      type: item.type,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size || blob.size,
      data: blob,
      createdAt: item.createdAt,
    });
    const pct = 15 + Math.round(((i + 1) / Math.max(1, total)) * 55);
    onProgress?.(pct, `Đang giải mã tệp (${i + 1}/${total})...`);
  }

  onProgress?.(78, 'Đang ghi dữ liệu vào IndexedDB...');
  await db.transaction('rw', db.folders, db.notes, db.attachments, async () => {
    if (mode === 'replace') {
      await Promise.all([
        db.folders.clear(),
        db.notes.clear(),
        db.attachments.clear(),
      ]);
    }
    if (payload.folders.length > 0) {
      await db.folders.bulkPut(payload.folders);
    }
    if (payload.notes.length > 0) {
      await db.notes.bulkPut(payload.notes);
    }
    if (restoredAttachments.length > 0) {
      await db.attachments.bulkPut(restoredAttachments);
    }
  });

  onProgress?.(100, 'Khôi phục dữ liệu hoàn tất!');
}
