import { useEffect, useState } from 'react';
import { db } from '../db/notebookDb';
import { attachmentDataToBlob } from '../services/imagePipeline';
import { getMemoryAttachment } from '../services/memoryAttachmentStore';

/**
 * Tải Blob/Base64 từ RAM (với ghi chú đang mở khóa) hoặc từ bảng `attachments` và tạo Object URL an toàn.
 * Luôn giải phóng bộ nhớ bằng `URL.revokeObjectURL` khi unmount hoặc thay đổi ID.
 */
export function useObjectUrl(attachmentId: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(attachmentId));
  const [missing, setMissing] = useState<boolean>(false);

  useEffect(() => {
    if (!attachmentId) {
      setUrl(null);
      setLoading(false);
      setMissing(false);
      return;
    }

    let cancelled = false;
    let activeUrl: string | null = null;
    setLoading(true);
    setMissing(false);

    const memRecord = getMemoryAttachment(attachmentId);
    const recordPromise = memRecord
      ? Promise.resolve(memRecord)
      : db.attachments.get(attachmentId);

    recordPromise
      .then((record) => {
        if (cancelled) return;
        if (!record) {
          setUrl(null);
          setMissing(true);
          setLoading(false);
          return;
        }
        const blob = attachmentDataToBlob(record.data, record.mimeType);
        activeUrl = URL.createObjectURL(blob);
        setUrl(activeUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setUrl(null);
          setMissing(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [attachmentId]);

  return { url, loading, missing };
}
