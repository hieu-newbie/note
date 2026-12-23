import { useEffect, useState } from 'react';
import { db } from '../db/database';

/**
 * Tải ảnh xem trước từ bảng `attachments` trong IndexedDB theo ID
 * và tự động giải phóng ObjectURL khi component unmount.
 */
export function useAttachmentUrl(attachmentId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!attachmentId) {
      setUrl(null);
      return;
    }

    let active = true;
    let createdObjectUrl: string | null = null;

    db.attachments
      .get(attachmentId)
      .then((record) => {
        if (!active || !record) {
          if (active) setUrl(null);
          return;
        }
        if (typeof record.data === 'string') {
          setUrl(record.data);
        } else {
          createdObjectUrl = URL.createObjectURL(record.data);
          setUrl(createdObjectUrl);
        }
      })
      .catch(() => {
        if (active) setUrl(null);
      });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [attachmentId]);

  return url;
}
