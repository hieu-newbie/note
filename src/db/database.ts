import Dexie, { type EntityTable } from 'dexie';
import type { Attachment, Folder, Note } from '../types';
import { compressImageFile } from '../utils/imageCompression';

/**
 * Cơ sở dữ liệu IndexedDB cục bộ bằng Dexie.
 * Tách riêng bảng `attachments` chứa Blob/Base64 để truy vấn danh sách `notes` luôn nhẹ và nhanh.
 */
class SoTayDatabase extends Dexie {
  folders!: EntityTable<Folder, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  attachments!: EntityTable<Attachment, 'id'>;

  constructor() {
    super('SoTayCaNhanDB');

    this.version(1).stores({
      folders: 'id, name, createdAt, updatedAt',
      notes: 'id, folderId, title, isPinned, createdAt, updatedAt',
      attachments: 'id, noteId, type, createdAt',
    });
  }
}

export const db = new SoTayDatabase();

/** Xóa thư mục và chuyển an toàn các ghi chú bên trong về mục "Chưa phân loại" (vẫn còn trong Tất cả ghi chú) */
export async function deleteFolderSafely(folderId: string): Promise<void> {
  await db.transaction('rw', db.folders, db.notes, async () => {
    await db.notes
      .where('folderId')
      .equals(folderId)
      .modify({ folderId: null, updatedAt: Date.now() });
    await db.folders.delete(folderId);
  });
}

/** Xóa ghi chú cùng toàn bộ ảnh/tệp đính kèm thuộc ghi chú đó trong bảng attachments */
export async function deleteNoteWithAttachments(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.where('noteId').equals(noteId).delete();
    await db.notes.delete(noteId);
  });
}

/** Nén nhẹ và lưu ảnh mới vào bảng attachments, đồng thời gắn ID vào ghi chú */
export async function addImageToNote(
  noteId: string,
  file: File,
  options?: { asCover?: boolean }
): Promise<Attachment> {
  const compressed = await compressImageFile(file);

  const attachment: Attachment = {
    id: crypto.randomUUID(),
    noteId,
    type: 'image',
    name: compressed.name,
    mimeType: compressed.mimeType,
    size: compressed.size,
    data: compressed.blob,
    createdAt: Date.now(),
  };

  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.add(attachment);
    const note = await db.notes.get(noteId);
    if (note) {
      const nextImageIds = note.imageIds.includes(attachment.id)
        ? note.imageIds
        : [...note.imageIds, attachment.id];
      await db.notes.update(noteId, {
        imageIds: nextImageIds,
        coverImageId: options?.asCover
          ? attachment.id
          : note.coverImageId ?? attachment.id,
        updatedAt: Date.now(),
      });
    }
  });

  return attachment;
}

/** Lưu tệp tài liệu (.pdf, .docx) vào bảng attachments và gắn ID vào ghi chú */
export async function addFileAttachmentToNote(
  noteId: string,
  file: File
): Promise<Attachment> {
  const lowerName = file.name.toLowerCase();
  const isPdf =
    lowerName.endsWith('.pdf') || file.type === 'application/pdf';
  const isDocx =
    lowerName.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!isPdf && !isDocx) {
    throw new Error('Chỉ hỗ trợ đính kèm tệp định dạng .pdf hoặc .docx.');
  }

  const attachment: Attachment = {
    id: crypto.randomUUID(),
    noteId,
    type: 'file',
    name: file.name,
    mimeType: isPdf
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: file.size,
    data: file,
    createdAt: Date.now(),
  };

  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.add(attachment);
    const note = await db.notes.get(noteId);
    if (note) {
      const nextAttachmentIds = note.attachmentIds.includes(attachment.id)
        ? note.attachmentIds
        : [...note.attachmentIds, attachment.id];
      await db.notes.update(noteId, {
        attachmentIds: nextAttachmentIds,
        updatedAt: Date.now(),
      });
    }
  });

  return attachment;
}

/** Xóa tệp tài liệu đính kèm khỏi ghi chú và dọn khỏi bảng attachments */
export async function removeFileAttachmentFromNote(
  noteId: string,
  attachmentId: string
): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.delete(attachmentId);
    const note = await db.notes.get(noteId);
    if (note) {
      const nextAttachmentIds = note.attachmentIds.filter(
        (id) => id !== attachmentId
      );
      await db.notes.update(noteId, {
        attachmentIds: nextAttachmentIds,
        updatedAt: Date.now(),
      });
    }
  });
}

/** Xóa ảnh bìa hiện tại của ghi chú (không xóa ảnh nếu nó vẫn đang nằm trong nội dung ghi chú) */
export async function removeCoverImageFromNote(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    const note = await db.notes.get(noteId);
    if (!note || !note.coverImageId) return;

    const coverId = note.coverImageId;
    const isUsedInHtml = note.contentHtml.includes(coverId);

    if (!isUsedInHtml) {
      await db.attachments.delete(coverId);
      const nextImageIds = note.imageIds.filter((id) => id !== coverId);
      await db.notes.update(noteId, {
        imageIds: nextImageIds,
        coverImageId: null,
        updatedAt: Date.now(),
      });
    } else {
      await db.notes.update(noteId, {
        coverImageId: null,
        updatedAt: Date.now(),
      });
    }
  });
}

/** Xóa một ảnh khỏi ghi chú và dọn dẹp dữ liệu trong bảng attachments */
export async function removeImageFromNote(
  noteId: string,
  attachmentId: string
): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.delete(attachmentId);
    const note = await db.notes.get(noteId);
    if (note) {
      const nextImageIds = note.imageIds.filter((id) => id !== attachmentId);
      const nextCover =
        note.coverImageId === attachmentId
          ? nextImageIds[0] ?? null
          : note.coverImageId;
      await db.notes.update(noteId, {
        imageIds: nextImageIds,
        coverImageId: nextCover,
        updatedAt: Date.now(),
      });
    }
  });
}
