import { db } from '../db/database';
import type { Attachment, Folder, Note } from '../types';
import { triggerBlobDownload } from './exportNote';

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

export interface StorageStats {
  folderCount: number;
  noteCount: number;
  attachmentCount: number;
  appBytes: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
}

function blobToBase64DataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể mã hóa tệp sang Base64'));
    reader.readAsDataURL(blob);
  });
}

function base64DataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length !== 2) {
    throw new Error('Dữ liệu Base64 trong tệp sao lưu không hợp lệ.');
  }
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime || 'application/octet-stream';
  const binaryString = atob(parts[1]);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/** Ước tính dung lượng đang dùng trên thiết bị (IndexedDB + quota trình duyệt) */
export async function estimateStorageUsage(): Promise<StorageStats> {
  const [folders, notes, attachments] = await Promise.all([
    db.folders.toArray(),
    db.notes.toArray(),
    db.attachments.toArray(),
  ]);

  let appBytes = 0;
  for (const folder of folders) {
    appBytes += new Blob([JSON.stringify(folder)]).size;
  }
  for (const note of notes) {
    appBytes += new Blob([JSON.stringify(note)]).size;
  }
  for (const att of attachments) {
    if (typeof att.data === 'string') {
      appBytes += att.data.length;
    } else if (att.data instanceof Blob) {
      appBytes += att.data.size;
    } else {
      appBytes += att.size || 0;
    }
  }

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  if (navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserUsageBytes = est.usage ?? null;
      browserQuotaBytes = est.quota ?? null;
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ
    }
  }

  return {
    folderCount: folders.length,
    noteCount: notes.length,
    attachmentCount: attachments.length,
    appBytes,
    browserUsageBytes,
    browserQuotaBytes,
  };
}

/**
 * Đóng gói toàn bộ thư mục, ghi chú, ảnh và tệp đính kèm (mã hóa Base64)
 * thành 1 tệp `notehub-backup-YYYY-MM-DD.json` có cập nhật tiến trình.
 */
export async function exportFullBackupJson(
  onProgress?: (percent: number, status: string) => void
): Promise<string> {
  onProgress?.(5, 'Đang đọc thư mục và ghi chú từ IndexedDB...');

  const [folders, notes, attachments] = await Promise.all([
    db.folders.toArray(),
    db.notes.toArray(),
    db.attachments.toArray(),
  ]);

  const serializedAttachments: SerializedAttachment[] = [];
  const totalAtt = attachments.length;

  for (let i = 0; i < totalAtt; i += 1) {
    const att = attachments[i];
    const percent = Math.round(10 + ((i + 1) / Math.max(1, totalAtt)) * 75);
    onProgress?.(
      percent,
      `Đang đóng gói ảnh & tệp đính kèm (${i + 1}/${totalAtt})...`
    );

    const dataBase64 =
      typeof att.data === 'string'
        ? att.data
        : await blobToBase64DataUrl(att.data);

    serializedAttachments.push({
      id: att.id,
      noteId: att.noteId,
      type: att.type,
      name: att.name,
      mimeType: att.mimeType,
      size: att.size,
      dataBase64,
      createdAt: att.createdAt,
    });
  }

  onProgress?.(92, 'Đang tạo tệp sao lưu JSON...');

  const payload: BackupPayload = {
    app: 'SoTayCaNhan',
    version: 1,
    exportedAt: new Date().toISOString(),
    folders,
    notes,
    attachments: serializedAttachments,
  };

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const filename = `notehub-backup-${yyyy}-${mm}-${dd}.json`;

  const jsonBlob = new Blob([JSON.stringify(payload)], {
    type: 'application/json;charset=utf-8',
  });
  triggerBlobDownload(jsonBlob, filename);

  onProgress?.(100, 'Xuất tệp sao lưu thành công!');
  return filename;
}

/** Kiểm tra chặt chẽ cấu trúc tệp sao lưu .json trước khi cho phép nhập */
export async function validateBackupFile(file: File): Promise<BackupPayload> {
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error('Vui lòng chọn tệp có định dạng .json.');
  }

  let parsed: unknown;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Tệp JSON bị hỏng hoặc không đúng cú pháp JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Cấu trúc tệp sao lưu không hợp lệ.');
  }

  const candidate = parsed as Partial<BackupPayload>;
  if (
    candidate.app !== 'SoTayCaNhan' ||
    candidate.version !== 1 ||
    !Array.isArray(candidate.folders) ||
    !Array.isArray(candidate.notes) ||
    !Array.isArray(candidate.attachments)
  ) {
    throw new Error(
      'Tệp JSON này không phải tệp sao lưu hợp lệ của Sổ Tay Cá Nhân.'
    );
  }

  for (const folder of candidate.folders) {
    if (!folder || typeof folder.id !== 'string' || typeof folder.name !== 'string') {
      throw new Error('Dữ liệu thư mục trong tệp sao lưu bị thiếu trường bắt buộc.');
    }
  }

  for (const note of candidate.notes) {
    if (!note || typeof note.id !== 'string' || typeof note.title !== 'string') {
      throw new Error('Dữ liệu ghi chú trong tệp sao lưu bị thiếu trường bắt buộc.');
    }
  }

  for (const att of candidate.attachments) {
    if (
      !att ||
      typeof att.id !== 'string' ||
      typeof att.noteId !== 'string' ||
      typeof att.dataBase64 !== 'string'
    ) {
      throw new Error('Dữ liệu ảnh/tệp đính kèm trong tệp sao lưu bị hỏng.');
    }
  }

  return candidate as BackupPayload;
}

/**
 * Nhập dữ liệu sao lưu vào IndexedDB theo 2 chế độ:
 * - `merge`: Gộp thêm (không xóa dữ liệu hiện có trên máy).
 * - `replace`: Ghi đè toàn bộ (chỉ gọi sau khi người dùng đã xác nhận cảnh báo).
 */
export async function importBackupData(
  payload: BackupPayload,
  mode: 'merge' | 'replace',
  onProgress?: (percent: number, status: string) => void
): Promise<void> {
  const restoredAttachments: Attachment[] = [];
  const totalAtt = payload.attachments.length;

  for (let i = 0; i < totalAtt; i += 1) {
    const item = payload.attachments[i];
    const percent = Math.round(10 + ((i + 1) / Math.max(1, totalAtt)) * 70);
    onProgress?.(
      percent,
      `Đang giải mã ảnh & tệp đính kèm (${i + 1}/${totalAtt})...`
    );

    const blob = base64DataUrlToBlob(item.dataBase64, item.mimeType);
    restoredAttachments.push({
      id: item.id,
      noteId: item.noteId,
      type: item.type === 'file' ? 'file' : 'image',
      name: item.name,
      mimeType: item.mimeType,
      size: item.size || blob.size,
      data: blob,
      createdAt: item.createdAt || Date.now(),
    });
  }

  onProgress?.(88, 'Đang ghi dữ liệu vào IndexedDB...');

  await db.transaction('rw', db.folders, db.notes, db.attachments, async () => {
    if (mode === 'replace') {
      await db.attachments.clear();
      await db.notes.clear();
      await db.folders.clear();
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
