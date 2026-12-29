import { db } from '../db/notebookDb';
import type {
  Attachment,
  Note,
  UnlockedNoteSession,
} from '../types/notebook';
import { decryptJson, encryptJson } from '../utils/crypto';
import { attachmentDataToBlob, blobToDataUrl } from './imagePipeline';
import {
  clearMemoryAttachmentsForNote,
  setMemoryAttachmentsForNote,
} from './memoryAttachmentStore';

interface SerializedEncryptedAttachment {
  id: string;
  noteId: string;
  type: 'image' | 'file';
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  createdAt: number;
}

export interface EncryptedNotePayload {
  v: 1;
  contentHtml: string;
  contentText: string;
  imageIds: string[];
  attachmentIds: string[];
  coverImageId: string | null;
  attachments: SerializedEncryptedAttachment[];
}

async function serializeAttachments(
  attachments: Attachment[]
): Promise<SerializedEncryptedAttachment[]> {
  const result: SerializedEncryptedAttachment[] = [];
  for (const att of attachments) {
    const blob = attachmentDataToBlob(att.data, att.mimeType);
    const dataBase64 = await blobToDataUrl(blob);
    result.push({
      id: att.id,
      noteId: att.noteId,
      type: att.type,
      name: att.name,
      mimeType: att.mimeType,
      size: att.size || blob.size,
      dataBase64,
      createdAt: att.createdAt,
    });
  }
  return result;
}

function hydrateAttachments(
  serialized: SerializedEncryptedAttachment[]
): Attachment[] {
  return serialized.map((item) => {
    const blob = attachmentDataToBlob(item.dataBase64, item.mimeType);
    return {
      id: item.id,
      noteId: item.noteId,
      type: item.type,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size || blob.size,
      data: blob,
      createdAt: item.createdAt,
    };
  });
}

/**
 * Mã hóa toàn bộ nội dung nhạy cảm (HTML, text, ảnh & tệp đính kèm) của ghi chú bằng AES-256-GCM,
 * lưu vào `encryptedData` + `iv` + `salt` và xóa sạch bản rõ khỏi IndexedDB.
 */
export async function encryptAndLockNote(
  noteId: string,
  password: string
): Promise<void> {
  const note = await db.notes.get(noteId);
  if (!note) {
    throw new Error('Không tìm thấy ghi chú để khóa.');
  }
  if (note.isLocked && note.encryptedData && note.iv && note.salt) {
    return;
  }

  const rawAttachments = await db.attachments
    .where('noteId')
    .equals(noteId)
    .toArray();
  const serializedAttachments = await serializeAttachments(rawAttachments);

  const payload: EncryptedNotePayload = {
    v: 1,
    contentHtml: note.contentHtml || '',
    contentText: note.contentText || '',
    imageIds: Array.isArray(note.imageIds) ? note.imageIds : [],
    attachmentIds: Array.isArray(note.attachmentIds) ? note.attachmentIds : [],
    coverImageId: note.coverImageId ?? null,
    attachments: serializedAttachments,
  };

  const envelope = await encryptJson(payload, password);

  await db.transaction('rw', db.notes, db.attachments, async () => {
    // Xóa bản rõ ảnh/tệp khỏi bảng attachments để không thể đọc trộm qua DevTools
    await db.attachments.where('noteId').equals(noteId).delete();
    await db.notes.update(noteId, {
      isLocked: true,
      encryptedData: envelope.encryptedData,
      iv: envelope.iv,
      salt: envelope.salt,
      contentHtml: '',
      contentText: '',
      imageIds: [],
      attachmentIds: [],
      coverImageId: null,
      updatedAt: Date.now(),
    });
  });

  clearMemoryAttachmentsForNote(noteId);
}

/**
 * Giải mã ghi chú bị khóa vào bộ nhớ RAM (React state + memoryAttachmentStore).
 * Không bao giờ ghi mật khẩu hoặc nội dung bản rõ xuống IndexedDB/localStorage.
 */
export async function unlockNoteInMemory(
  note: Note,
  password: string
): Promise<UnlockedNoteSession> {
  if (!note.isLocked || !note.encryptedData || !note.iv || !note.salt) {
    throw new Error('Ghi chú này không ở trạng thái mã hóa hợp lệ.');
  }

  const payload = await decryptJson<EncryptedNotePayload>(
    {
      encryptedData: note.encryptedData,
      iv: note.iv,
      salt: note.salt,
    },
    password
  );

  const hydratedAttachments = hydrateAttachments(
    Array.isArray(payload.attachments) ? payload.attachments : []
  );

  setMemoryAttachmentsForNote(note.id, hydratedAttachments);

  return {
    noteId: note.id,
    password,
    contentHtml: typeof payload.contentHtml === 'string' ? payload.contentHtml : '',
    contentText: typeof payload.contentText === 'string' ? payload.contentText : '',
    imageIds: Array.isArray(payload.imageIds) ? payload.imageIds : [],
    attachmentIds: Array.isArray(payload.attachmentIds)
      ? payload.attachmentIds
      : [],
    coverImageId:
      typeof payload.coverImageId === 'string' ? payload.coverImageId : null,
    attachments: hydratedAttachments,
  };
}

/**
 * Lưu thay đổi của một ghi chú đang mở khóa bằng cách mã hóa lại toàn bộ nội dung nhạy cảm
 * vào `encryptedData` (giữ bản rõ luôn trống trong IndexedDB).
 */
export async function saveUnlockedNoteEncrypted(
  session: UnlockedNoteSession,
  metaChanges?: Partial<
    Pick<Note, 'title' | 'folderId' | 'isPinned' | 'paperStyle' | 'tags'>
  >
): Promise<void> {
  const serializedAttachments = await serializeAttachments(session.attachments);

  const payload: EncryptedNotePayload = {
    v: 1,
    contentHtml: session.contentHtml,
    contentText: session.contentText,
    imageIds: session.imageIds,
    attachmentIds: session.attachmentIds,
    coverImageId: session.coverImageId,
    attachments: serializedAttachments,
  };

  const envelope = await encryptJson(payload, session.password);

  await db.notes.update(session.noteId, {
    ...(metaChanges ?? {}),
    isLocked: true,
    encryptedData: envelope.encryptedData,
    iv: envelope.iv,
    salt: envelope.salt,
    contentHtml: '',
    contentText: '',
    imageIds: [],
    attachmentIds: [],
    coverImageId: null,
    updatedAt: Date.now(),
  });
}

/**
 * Gỡ khóa vĩnh viễn cho một ghi chú đã được mở khóa: khôi phục bản rõ và ảnh/tệp về IndexedDB.
 */
export async function permanentlyRemoveNoteLock(
  session: UnlockedNoteSession
): Promise<void> {
  await db.transaction('rw', db.notes, db.attachments, async () => {
    await db.attachments.where('noteId').equals(session.noteId).delete();
    if (session.attachments.length > 0) {
      await db.attachments.bulkPut(session.attachments);
    }
    await db.notes.update(session.noteId, {
      isLocked: false,
      encryptedData: undefined,
      iv: undefined,
      salt: undefined,
      contentHtml: session.contentHtml,
      contentText: session.contentText,
      imageIds: session.imageIds,
      attachmentIds: session.attachmentIds,
      coverImageId: session.coverImageId,
      updatedAt: Date.now(),
    });
  });

  clearMemoryAttachmentsForNote(session.noteId);
}

/** Kiểm tra mật khẩu nhập vào có khớp với các ghi chú đã khóa hiện có hay không */
export async function verifyExistingLockPassword(
  password: string
): Promise<boolean> {
  const sampleLocked = await db.notes
    .filter(
      (n) =>
        Boolean(n.isLocked) &&
        Boolean(n.encryptedData) &&
        Boolean(n.iv) &&
        Boolean(n.salt)
    )
    .first();

  if (!sampleLocked) return true;

  try {
    await decryptJson<EncryptedNotePayload>(
      {
        encryptedData: sampleLocked.encryptedData!,
        iv: sampleLocked.iv!,
        salt: sampleLocked.salt!,
      },
      password
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Đổi mật khẩu khóa: yêu cầu mật khẩu cũ để giải mã toàn bộ ghi chú đang khóa,
 * sau đó mã hóa lại tất cả bằng mật khẩu mới (mỗi ghi chú nhận salt & iv ngẫu nhiên mới) trong 1 transaction nguyên tử.
 */
export async function changeLockPasswordForAllNotes(
  oldPassword: string,
  newPassword: string
): Promise<number> {
  const lockedNotes = await db.notes
    .filter(
      (n) =>
        Boolean(n.isLocked) &&
        Boolean(n.encryptedData) &&
        Boolean(n.iv) &&
        Boolean(n.salt)
    )
    .toArray();

  if (lockedNotes.length === 0) {
    throw new Error('Hiện chưa có ghi chú nào đang được khóa để đổi mật khẩu.');
  }

  // Bước 1: Giải mã toàn bộ trước — nếu sai mật khẩu cũ ở bất kỳ ghi chú nào sẽ dừng ngay trước khi ghi DB
  const reEncryptedEntries: Array<{
    id: string;
    encryptedData: string;
    iv: string;
    salt: string;
  }> = [];

  for (const note of lockedNotes) {
    let payload: EncryptedNotePayload;
    try {
      payload = await decryptJson<EncryptedNotePayload>(
        {
          encryptedData: note.encryptedData!,
          iv: note.iv!,
          salt: note.salt!,
        },
        oldPassword
      );
    } catch {
      throw new Error(
        'Mật khẩu cũ không chính xác hoặc không khớp với ghi chú đang khóa.'
      );
    }

    const nextEnvelope = await encryptJson(payload, newPassword);
    reEncryptedEntries.push({
      id: note.id,
      encryptedData: nextEnvelope.encryptedData,
      iv: nextEnvelope.iv,
      salt: nextEnvelope.salt,
    });
  }

  // Bước 2: Ghi đồng loạt trong 1 transaction duy nhất
  const now = Date.now();
  await db.transaction('rw', db.notes, async () => {
    for (const entry of reEncryptedEntries) {
      await db.notes.update(entry.id, {
        isLocked: true,
        encryptedData: entry.encryptedData,
        iv: entry.iv,
        salt: entry.salt,
        updatedAt: now,
      });
    }
  });

  return reEncryptedEntries.length;
}
