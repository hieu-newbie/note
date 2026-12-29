import Dexie, { type EntityTable } from 'dexie';
import type { Attachment, Folder, Note } from '../types/notebook';
import { compressImageFile } from '../services/imagePipeline';

/**
 * Cơ sở dữ liệu IndexedDB cục bộ `SoTayCaNhanDB`.
 * Tách 3 bảng độc lập (`folders`, `notes`, `attachments`) để danh sách ghi chú luôn nhẹ và phản hồi tức thì.
 */
class SoTayCaNhanDatabase extends Dexie {
  folders!: EntityTable<Folder, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  attachments!: EntityTable<Attachment, 'id'>;

  constructor() {
    super('SoTayCaNhanDB');

    this.version(1).stores({
      folders: 'id, name, icon, color, createdAt, updatedAt',
      notes: 'id, folderId, title, isPinned, createdAt, updatedAt',
      attachments: 'id, noteId, type, name, mimeType, size, createdAt',
    });

    // Nâng cấp an toàn lên v2: bổ sung chỉ mục *tags & deletedAt, bảo toàn 100% dữ liệu cũ
    this.version(2)
      .stores({
        folders: 'id, name, icon, color, createdAt, updatedAt',
        notes:
          'id, folderId, title, isPinned, deletedAt, *tags, createdAt, updatedAt',
        attachments: 'id, noteId, type, name, mimeType, size, createdAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('notes')
          .toCollection()
          .modify((record: Record<string, unknown>) => {
            if (!Array.isArray(record.tags)) {
              record.tags = [];
            }
            if (typeof record.deletedAt !== 'number') {
              record.deletedAt = null;
            }
          });
      });

    // Nâng cấp an toàn lên v3: hỗ trợ khóa & mã hóa cục bộ (isLocked, encryptedData, iv, salt)
    this.version(3)
      .stores({
        folders: 'id, name, icon, color, createdAt, updatedAt',
        notes:
          'id, folderId, title, isPinned, deletedAt, isLocked, *tags, createdAt, updatedAt',
        attachments: 'id, noteId, type, name, mimeType, size, createdAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('notes')
          .toCollection()
          .modify((record: Record<string, unknown>) => {
            if (typeof record.isLocked !== 'boolean') {
              record.isLocked = false;
            }
          });
      });
  }
}

export const db = new SoTayCaNhanDatabase();

/** Xóa thư mục an toàn: giữ nguyên toàn bộ ghi chú bên trong ở mục "Tất cả ghi chú" (folderId = null) */
export async function deleteFolderSafely(folderId: string): Promise<void> {
  await db.transaction('rw', db.folders, db.notes, async () => {
    await db.notes
      .where('folderId')
      .equals(folderId)
      .modify({ folderId: null, updatedAt: Date.now() });
    await db.folders.delete(folderId);
  });
}

/** Xóa mềm ghi chú: chuyển vào Thùng rác (gán deletedAt) mà vẫn giữ nguyên ảnh/tệp để có thể khôi phục */
export async function softDeleteNote(noteId: string): Promise<void> {
  const now = Date.now();
  await db.notes.update(noteId, {
    deletedAt: now,
    isPinned: false,
    updatedAt: now,
  });
}

/** Khôi phục ghi chú từ Thùng rác về lại danh sách ghi chú hoạt động */
export async function restoreNoteFromTrash(noteId: string): Promise<void> {
  await db.notes.update(noteId, {
    deletedAt: null,
    updatedAt: Date.now(),
  });
}

/** Dọn sạch toàn bộ ghi chú trong Thùng rác cùng ảnh & tệp đính kèm liên quan */
export async function emptyTrash(): Promise<number> {
  return db.transaction('rw', db.notes, db.attachments, async () => {
    const trashedNotes = await db.notes
      .filter((note) => typeof note.deletedAt === 'number')
      .toArray();
    if (trashedNotes.length === 0) return 0;

    const trashedIds = trashedNotes.map((n) => n.id);
    await db.attachments.where('noteId').anyOf(trashedIds).delete();
    await db.notes.bulkDelete(trashedIds);
    return trashedIds.length;
  });
}

/** Xóa vĩnh viễn ghi chú cùng toàn bộ ảnh và tệp đính kèm liên kết trong bảng attachments */
export async function deleteNoteWithAttachments(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.where('noteId').equals(noteId).delete();
    await db.notes.delete(noteId);
  });
}

/** Nén ảnh tối ưu và lưu vào `attachments`, đồng thời cập nhật danh sách ảnh / ảnh bìa của ghi chú */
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
    if (!note) return;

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
  });

  return attachment;
}

/** Xóa ảnh khỏi ghi chú và dọn dẹp khỏi bảng attachments */
export async function removeImageFromNote(
  noteId: string,
  attachmentId: string
): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.delete(attachmentId);
    const note = await db.notes.get(noteId);
    if (!note) return;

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
  });
}

/** Gỡ ảnh bìa hiện tại (chỉ xóa khỏi bảng attachments nếu ảnh đó không nằm trong thân bài viết) */
export async function removeCoverImageFromNote(noteId: string): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    const note = await db.notes.get(noteId);
    if (!note || !note.coverImageId) return;

    const coverId = note.coverImageId;
    const isReferencedInBody = note.contentHtml.includes(coverId);

    if (!isReferencedInBody) {
      await db.attachments.delete(coverId);
      await db.notes.update(noteId, {
        imageIds: note.imageIds.filter((id) => id !== coverId),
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

/** Đính kèm tệp tài liệu (.pdf hoặc .docx) vào ghi chú */
export async function addFileAttachmentToNote(
  noteId: string,
  file: File
): Promise<Attachment> {
  const lower = file.name.toLowerCase();
  const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
  const isDocx =
    lower.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!isPdf && !isDocx) {
    throw new Error('Chỉ hỗ trợ đính kèm tài liệu định dạng .pdf hoặc .docx.');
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
    if (!note) return;

    const nextIds = note.attachmentIds.includes(attachment.id)
      ? note.attachmentIds
      : [...note.attachmentIds, attachment.id];

    await db.notes.update(noteId, {
      attachmentIds: nextIds,
      updatedAt: Date.now(),
    });
  });

  return attachment;
}

/** Xóa tệp tài liệu đính kèm khỏi ghi chú và IndexedDB */
export async function removeFileAttachmentFromNote(
  noteId: string,
  attachmentId: string
): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.delete(attachmentId);
    const note = await db.notes.get(noteId);
    if (!note) return;

    await db.notes.update(noteId, {
      attachmentIds: note.attachmentIds.filter((id) => id !== attachmentId),
      updatedAt: Date.now(),
    });
  });
}
