export type ThemeMode = 'light' | 'dark';

export type AccentColor = 'indigo' | 'teal' | 'amber' | 'violet';

export type ViewMode = 'list' | 'grid';

export type PaperStyle = 'plain' | 'lined' | 'dot';

export type ImageSize = 'sm' | 'md' | 'full';

export type FolderTab = 'notes' | 'gallery';

/** Bộ lọc hệ thống mặc định hoặc ID thư mục tùy biến */
export type ActiveFolderFilter = 'all' | 'pinned' | string;

export interface ThemeSettings {
  mode: ThemeMode;
  accent: AccentColor;
}

export interface Folder {
  id: string;
  name: string;
  icon: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export interface Note {
  id: string;
  folderId: string | null;
  title: string;
  /** Nội dung định dạng HTML dùng cho trình soạn thảo Rich-Text */
  contentHtml: string;
  /** Bản văn bản thuần để tìm kiếm nhanh và hiển thị trích đoạn */
  contentText: string;
  /** Danh sách ID ảnh lưu trong bảng attachments */
  imageIds: string[];
  /** Danh sách ID tệp đính kèm khác lưu trong bảng attachments */
  attachmentIds: string[];
  /** Ảnh bìa xem trước / ảnh bìa trang ghi chú */
  coverImageId: string | null;
  /** Nền giấy sổ tay cho từng trang ghi chú */
  paperStyle?: PaperStyle;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Attachment {
  id: string;
  noteId: string;
  type: 'image' | 'file';
  name: string;
  mimeType: string;
  size: number;
  /** Lưu dữ liệu nhị phân Blob (hoặc chuỗi Base64) tách riêng khỏi bảng notes */
  data: Blob | string;
  createdAt: number;
}

export interface LightboxImageItem {
  attachmentId: string;
  name: string;
  noteId: string;
  noteTitle: string;
  caption?: string;
  createdAt: number;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

export const ACCENT_OPTIONS: {
  id: AccentColor;
  label: string;
  swatch: string;
}[] = [
  { id: 'indigo', label: 'Xanh Indigo', swatch: '#4f46e5' },
  { id: 'teal', label: 'Xanh Ngọc', swatch: '#0d9488' },
  { id: 'amber', label: 'Cam Ấm', swatch: '#ea580c' },
  { id: 'violet', label: 'Tím Nhẹ', swatch: '#7c3aed' },
];

export const FOLDER_COLORS: { name: string; value: string }[] = [
  { name: 'Xanh Indigo', value: '#6366f1' },
  { name: 'Xanh Ngọc', value: '#14b8a6' },
  { name: 'Cam Ấm', value: '#f97316' },
  { name: 'Tím Nhẹ', value: '#8b5cf6' },
  { name: 'Hồng San Hô', value: '#f43f5e' },
  { name: 'Xanh Lá', value: '#10b981' },
  { name: 'Xanh Biển', value: '#0ea5e9' },
  { name: 'Vàng Nắng', value: '#eab308' },
];

export const FOLDER_EMOJIS: string[] = [
  '📒',
  '💡',
  '🌿',
  '📷',
  '✈️',
  '📚',
  '🎨',
  '💼',
  '🏠',
  '🎵',
  '🍳',
  '⭐',
  '🧠',
  '🛠️',
  '❤️',
  '🔖',
];

export const PAPER_STYLE_OPTIONS: { id: PaperStyle; label: string }[] = [
  { id: 'plain', label: 'Trơn' },
  { id: 'lined', label: 'Kẻ ngang' },
  { id: 'dot', label: 'Lưới chấm' },
];
