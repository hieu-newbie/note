import { db } from './database';

let seedPromise: Promise<void> | null = null;

/**
 * Tạo một ảnh bìa minh họa dạng SVG Blob nhẹ để lưu vào bảng `attachments`
 * giúp chế độ xem Lưới thẻ (Card Grid) hiển thị đẹp ngay từ lần mở đầu tiên.
 */
function createSampleCoverBlob(): Blob {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f766e"/>
        <stop offset="50%" stop-color="#14b8a6"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#bg)"/>
    <circle cx="630" cy="115" r="72" fill="#fef3c7" opacity="0.85"/>
    <path d="M0 320 Q180 210 370 290 T800 250 L800 450 L0 450 Z" fill="#115e59" opacity="0.65"/>
    <path d="M0 365 Q240 280 480 345 T800 320 L800 450 L0 450 Z" fill="#134e4a" opacity="0.88"/>
    <text x="48" y="405" fill="#ffffff" font-family="system-ui, sans-serif" font-size="24" font-weight="600" opacity="0.92">Khoảnh khắc cuối tuần • Sổ Tay Cá Nhân</text>
  </svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

/**
 * Khởi tạo 2 thư mục mẫu và 2 ghi chú mẫu khi người dùng mở ứng dụng lần đầu.
 * Dùng singleton promise để tránh tạo trùng lặp khi React StrictMode chạy 2 lần ở chế độ dev.
 */
export function ensureInitialData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [folderCount, noteCount] = await Promise.all([
    db.folders.count(),
    db.notes.count(),
  ]);

  if (folderCount > 0 || noteCount > 0) {
    return;
  }

  const now = Date.now();
  const folderWorkId = 'folder-sample-work';
  const folderJournalId = 'folder-sample-journal';
  const noteWelcomeId = 'note-sample-welcome';
  const notePhotoId = 'note-sample-photo';
  const sampleImageId = 'attachment-sample-cover';

  await db.transaction('rw', db.folders, db.notes, db.attachments, async () => {
    // Kiểm tra lại trong transaction để đảm bảo tuyệt đối không bị trùng
    const currentFolders = await db.folders.count();
    const currentNotes = await db.notes.count();
    if (currentFolders > 0 || currentNotes > 0) return;

    await db.folders.bulkAdd([
      {
        id: folderWorkId,
        name: 'Công việc & Ý tưởng',
        icon: '💡',
        color: '#6366f1',
        createdAt: now - 3600_000 * 5,
        updatedAt: now - 3600_000 * 5,
      },
      {
        id: folderJournalId,
        name: 'Nhật ký & Kỷ niệm',
        icon: '🌿',
        color: '#14b8a6',
        createdAt: now - 3600_000 * 3,
        updatedAt: now - 3600_000 * 3,
      },
    ]);

    await db.attachments.add({
      id: sampleImageId,
      noteId: notePhotoId,
      type: 'image',
      name: 'anh-bia-cuoi-tuan.svg',
      mimeType: 'image/svg+xml',
      size: 740,
      data: createSampleCoverBlob(),
      createdAt: now - 3600_000 * 2,
    });

    await db.notes.bulkAdd([
      {
        id: noteWelcomeId,
        folderId: folderWorkId,
        title: 'Chào mừng đến với Sổ Tay Cá Nhân',
        contentHtml:
          '<p>Đây là không gian ghi chú và lưu trữ ảnh <strong>hoạt động hoàn toàn ngoại tuyến (offline-first)</strong> ngay trên trình duyệt của bạn.</p>' +
          '<h3>Những điều bạn có thể thử ngay:</h3>' +
          '<ul>' +
          '<li>Tạo thư mục mới với biểu tượng và màu nhãn riêng ở thanh bên trái.</li>' +
          '<li>Chuyển đổi giữa chế độ xem <strong>Danh sách</strong> và <strong>Lưới thẻ</strong> để ngắm ảnh xem trước.</li>' +
          '<li>Thay đổi <strong>Chế độ Sáng / Tối</strong> cùng 4 tông màu nhấn ở góc thanh bên.</li>' +
          '<li>Nhấn <strong>F5</strong> tải lại trang: mọi dữ liệu đều được lưu an toàn trong IndexedDB.</li>' +
          '</ul>' +
          '<blockquote>Mẹo nhỏ: Hãy ghim những ghi chú quan trọng để truy cập nhanh trong mục Yêu thích (Ghim).</blockquote>',
        contentText:
          'Đây là không gian ghi chú và lưu trữ ảnh hoạt động hoàn toàn ngoại tuyến (offline-first) ngay trên trình duyệt của bạn. Những điều bạn có thể thử ngay: Tạo thư mục mới với biểu tượng và màu nhãn riêng ở thanh bên trái. Chuyển đổi giữa chế độ xem Danh sách và Lưới thẻ để ngắm ảnh xem trước. Thay đổi Chế độ Sáng / Tối cùng 4 tông màu nhấn ở góc thanh bên. Nhấn F5 tải lại trang: mọi dữ liệu đều được lưu an toàn trong IndexedDB.',
        imageIds: [],
        attachmentIds: [],
        coverImageId: null,
        isPinned: true,
        createdAt: now - 3600_000 * 4,
        updatedAt: now - 1800_000,
      },
      {
        id: notePhotoId,
        folderId: folderJournalId,
        title: 'Kế hoạch dã ngoại cuối tuần',
        contentHtml:
          '<p>Cuối tuần này dành một buổi sáng đi dạo gần đồi thông, mang theo máy ảnh và một cuốn sách mỏng.</p>' +
          '<ul>' +
          '<li>Chuẩn bị nước mát, cà phê phin và một ít trái cây.</li>' +
          '<li>Chụp vài tấm ảnh ánh nắng sớm để lưu vào ghi chú này.</li>' +
          '<li>Ghi lại 3 điều khiến mình thấy nhẹ lòng nhất trong tuần.</li>' +
          '</ul>',
        contentText:
          'Cuối tuần này dành một buổi sáng đi dạo gần đồi thông, mang theo máy ảnh và một cuốn sách mỏng. Chuẩn bị nước mát, cà phê phin và một ít trái cây. Chụp vài tấm ảnh ánh nắng sớm để lưu vào ghi chú này. Ghi lại 3 điều khiến mình thấy nhẹ lòng nhất trong tuần.',
        imageIds: [sampleImageId],
        attachmentIds: [],
        coverImageId: sampleImageId,
        isPinned: false,
        createdAt: now - 3600_000 * 2,
        updatedAt: now - 3600_000,
      },
    ]);
  });
}
