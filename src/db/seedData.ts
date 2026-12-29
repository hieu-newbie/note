import { db } from './notebookDb';

let seedPromise: Promise<void> | null = null;

/**
 * Ảnh bìa minh họa nghệ thuật dạng SVG Blob lưu cục bộ trong `attachments`,
 * giúp Lưới thẻ (Card Grid) và Thư viện ảnh sinh động ngay từ lần mở đầu tiên.
 */
function buildArtisticCoverBlob(): Blob {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="48%" stop-color="#3730a3"/>
      <stop offset="100%" stop-color="#0f766e"/>
    </linearGradient>
    <radialGradient id="sunGlow" cx="76%" cy="26%" r="36%">
      <stop offset="0%" stop-color="#fde68a" stop-opacity="0.95"/>
      <stop offset="50%" stop-color="#f59e0b" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ridgeA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0d9488" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#115e59" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="ridgeB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#134e4a" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#042f2e" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect width="960" height="540" fill="url(#sky)"/>
  <rect width="960" height="540" fill="url(#sunGlow)"/>
  <circle cx="728" cy="142" r="56" fill="#fef3c7" opacity="0.92"/>
  <path d="M0 370 Q190 250 410 335 T960 285 L960 540 L0 540 Z" fill="url(#ridgeA)"/>
  <path d="M0 430 Q260 325 560 400 T960 360 L960 540 L0 540 Z" fill="url(#ridgeB)"/>
  <g fill="#ffffff" opacity="0.78">
    <circle cx="156" cy="96" r="2.4"/>
    <circle cx="264" cy="132" r="1.8"/>
    <circle cx="388" cy="78" r="2.6"/>
    <circle cx="512" cy="118" r="2"/>
    <circle cx="852" cy="92" r="2.2"/>
    <circle cx="445" cy="196" r="1.6"/>
  </g>
</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

/**
 * Tự động khởi tạo 2 thư mục mẫu & 2 ghi chú mẫu khi mở ứng dụng lần đầu.
 * Sử dụng singleton promise kết hợp kiểm tra lại trong transaction để tuyệt đối chống trùng khi React StrictMode chạy 2 lần.
 */
export function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedInternal().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function seedInternal(): Promise<void> {
  const [folderCount, noteCount] = await Promise.all([
    db.folders.count(),
    db.notes.count(),
  ]);

  if (folderCount > 0 || noteCount > 0) return;

  const now = Date.now();
  const workFolderId = 'folder-work-ideas';
  const journalFolderId = 'folder-journal-memories';
  const welcomeNoteId = 'note-welcome-guide';
  const journalNoteId = 'note-morning-journal';
  const sampleCoverId = 'attachment-sample-cover-svg';
  const coverBlob = buildArtisticCoverBlob();

  await db.transaction('rw', db.folders, db.notes, db.attachments, async () => {
    const [existingFolders, existingNotes] = await Promise.all([
      db.folders.count(),
      db.notes.count(),
    ]);
    if (existingFolders > 0 || existingNotes > 0) return;

    await db.folders.bulkAdd([
      {
        id: workFolderId,
        name: 'Công việc & Ý tưởng',
        icon: '💡',
        color: '#4f46e5',
        createdAt: now - 3600_000 * 6,
        updatedAt: now - 3600_000 * 6,
      },
      {
        id: journalFolderId,
        name: 'Nhật ký & Kỷ niệm',
        icon: '🌿',
        color: '#0d9488',
        createdAt: now - 3600_000 * 4,
        updatedAt: now - 3600_000 * 4,
      },
    ]);

    await db.attachments.add({
      id: sampleCoverId,
      noteId: journalNoteId,
      type: 'image',
      name: 'nhat-ky-som-mai.svg',
      mimeType: 'image/svg+xml',
      size: coverBlob.size,
      data: coverBlob,
      createdAt: now - 3600_000 * 2,
    });

    await db.notes.bulkAdd([
      {
        id: welcomeNoteId,
        folderId: workFolderId,
        title: 'Chào mừng đến với Sổ Tay Cá Nhân',
        contentHtml:
          '<p>Đây là không gian ghi chú Rich-Text, lưu trữ hình ảnh và tài liệu cá nhân <strong>hoạt động 100% ngoại tuyến (offline-first)</strong> ngay trên trình duyệt bằng IndexedDB.</p>' +
          '<h2>Những điểm nổi bật bạn có thể thử ngay</h2>' +
          '<ul data-type="taskList">' +
          '<li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Soạn thảo Rich-Text đầy đủ tiêu đề, tô sáng, bảng và tự động lưu sau 800ms</p></div></li>' +
          '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Chuyển đổi 3 nền giấy (Trơn, Kẻ ngang, Lưới chấm) hoặc dán ảnh trực tiếp bằng Ctrl+V</p></div></li>' +
          '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Đính kèm tệp .pdf / .docx để xem trước ngay trong ứng dụng hoặc xuất ghi chú ra PDF/Word</p></div></li>' +
          '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Sao lưu toàn bộ sổ tay sang tệp .json và cài đặt PWA chạy độc lập không cần mạng</p></div></li>' +
          '</ul>' +
          '<blockquote>Mọi ghi chú, hình ảnh và tài liệu của bạn chỉ nằm trên thiết bị này — không gửi lên bất kỳ máy chủ nào bên ngoài.</blockquote>',
        contentText:
          'Đây là không gian ghi chú Rich-Text, lưu trữ hình ảnh và tài liệu cá nhân hoạt động 100% ngoại tuyến (offline-first) ngay trên trình duyệt bằng IndexedDB. Những điểm nổi bật bạn có thể thử ngay: Soạn thảo Rich-Text đầy đủ tiêu đề, tô sáng, bảng và tự động lưu sau 800ms. Chuyển đổi 3 nền giấy Trơn, Kẻ ngang, Lưới chấm hoặc dán ảnh trực tiếp bằng Ctrl+V. Đính kèm tệp pdf / docx và xuất ra PDF/Word.',
        imageIds: [],
        attachmentIds: [],
        coverImageId: null,
        paperStyle: 'dot',
        isPinned: true,
        tags: ['hướng-dẫn', 'offline'],
        deletedAt: null,
        createdAt: now - 3600_000 * 5,
        updatedAt: now - 1200_000,
      },
      {
        id: journalNoteId,
        folderId: journalFolderId,
        title: 'Sáng cuối tuần & danh sách kỷ niệm',
        contentHtml:
          '<p>Dành một buổi sáng thật chậm bên tách cà phê ấm, ghi lại những khoảnh khắc nhỏ nhưng đáng nhớ nhất trong tuần này.</p>' +
          '<h3>Ghi chép ngắn</h3>' +
          '<ul>' +
          '<li>Đi dạo dưới hàng cây sớm và chụp vài bức ảnh ánh nắng đầu ngày.</li>' +
          '<li>Đọc xong 2 chương sách mới và lưu vài đoạn trích dẫn yêu thích.</li>' +
          '<li>Lên kế hoạch cho chuyến đi ngắn vào cuối tháng.</li>' +
          '</ul>' +
          '<table><tbody><tr><th><p>Thời điểm</p></th><th><p>Hoạt động</p></th><th><p>Cảm nhận</p></th></tr><tr><td><p>07:30</p></td><td><p>Pha cà phê phin &amp; mở sổ tay</p></td><td><p>Nhẹ nhàng, tập trung</p></td></tr><tr><td><p>09:00</p></td><td><p>Dạo công viên &amp; chụp ảnh</p></td><td><p>Nhiều năng lượng mới</p></td></tr></tbody></table>',
        contentText:
          'Dành một buổi sáng thật chậm bên tách cà phê ấm, ghi lại những khoảnh khắc nhỏ nhưng đáng nhớ nhất trong tuần này. Đi dạo dưới hàng cây sớm và chụp vài bức ảnh ánh nắng đầu ngày. Đọc xong 2 chương sách mới và lưu vài đoạn trích dẫn yêu thích.',
        imageIds: [sampleCoverId],
        attachmentIds: [],
        coverImageId: sampleCoverId,
        paperStyle: 'lined',
        isPinned: false,
        tags: ['nhật-ký', 'cuối-tuần'],
        deletedAt: null,
        createdAt: now - 3600_000 * 2,
        updatedAt: now - 2400_000,
      },
    ]);
  });
}
