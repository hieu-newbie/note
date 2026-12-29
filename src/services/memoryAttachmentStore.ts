import type { Attachment } from '../types/notebook';

/**
 * Kho lưu trữ tạm trên RAM cho ảnh & tệp đính kèm của các ghi chú ĐANG ĐƯỢC MỞ KHÓA.
 * Tuyệt đối không ghi dữ liệu chưa mã hóa ra IndexedDB hay localStorage.
 * Tự động giải phóng sạch khi người dùng bấm "Khóa ngay", chuyển ghi chú (nếu bật auto-lock), hoặc tải lại trang (F5).
 */
const memoryAttachments = new Map<string, Attachment>();

export function setMemoryAttachmentsForNote(
  noteId: string,
  attachments: Attachment[]
): void {
  clearMemoryAttachmentsForNote(noteId);
  for (const att of attachments) {
    memoryAttachments.set(att.id, att);
  }
}

export function upsertMemoryAttachment(attachment: Attachment): void {
  memoryAttachments.set(attachment.id, attachment);
}

export function removeMemoryAttachment(attachmentId: string): void {
  memoryAttachments.delete(attachmentId);
}

export function getMemoryAttachment(attachmentId: string): Attachment | undefined {
  return memoryAttachments.get(attachmentId);
}

export function clearMemoryAttachmentsForNote(noteId: string): void {
  for (const [id, att] of memoryAttachments.entries()) {
    if (att.noteId === noteId) {
      memoryAttachments.delete(id);
    }
  }
}

export function clearAllMemoryAttachments(): void {
  memoryAttachments.clear();
}
