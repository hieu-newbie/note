export type ThemeMode = 'light' | 'dark';

export type AccentColor = 'indigo' | 'teal' | 'amber' | 'violet';

export type ViewMode = 'list' | 'grid';

export type PaperStyle = 'plain' | 'lined' | 'dot';

export type ImageSize = 'sm' | 'md' | 'full';

export type FolderTab = 'notes' | 'gallery';

export const TAG_FILTER_PREFIX = 'tag:';

export type ActiveFolderFilter = 'all' | 'pinned' | 'ai-chat' | 'trash' | string;

export interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  attachedNoteTitle?: string;
}

export interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  paperStyle: PaperStyle;
  defaultTitle: string;
  defaultTags: string[];
  contentHtml: string;
  contentText: string;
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
  contentHtml: string;
  contentText: string;
  imageIds: string[];
  attachmentIds: string[];
  coverImageId: string | null;
  paperStyle: PaperStyle;
  isPinned: boolean;
  /** Danh sách thẻ (tags) gắn cho ghi chú — mặc định [] */
  tags?: string[];
  /** Dấu thời gian xóa mềm (Thùng rác) — null nếu ghi chú đang hoạt động */
  deletedAt?: number | null;
  /** Trạng thái mã hóa cục bộ AES-GCM — mặc định false */
  isLocked?: boolean;
  /** Chuỗi Base64 chứa nội dung & ảnh/tệp đã mã hóa bằng AES-GCM */
  encryptedData?: string;
  /** Initialization Vector (12 byte) dạng Base64 */
  iv?: string;
  /** Salt ngẫu nhiên (16 byte) dạng Base64 dùng cho PBKDF2 */
  salt?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UnlockedNoteSession {
  noteId: string;
  password: string;
  contentHtml: string;
  contentText: string;
  imageIds: string[];
  attachmentIds: string[];
  coverImageId: string | null;
  attachments: Attachment[];
}

export interface Attachment {
  id: string;
  noteId: string;
  type: 'image' | 'file';
  name: string;
  mimeType: string;
  size: number;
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
  { name: 'Xanh Indigo', value: '#4f46e5' },
  { name: 'Xanh Ngọc', value: '#0d9488' },
  { name: 'Cam Ấm', value: '#ea580c' },
  { name: 'Tím Nhẹ', value: '#7c3aed' },
  { name: 'Đỏ San Hô', value: '#e11d48' },
  { name: 'Xanh Lá', value: '#059669' },
  { name: 'Xanh Biển', value: '#0284c7' },
  { name: 'Vàng Nghệ', value: '#ca8a04' },
];

export const FOLDER_EMOJIS: string[] = [
  '📓',
  '💡',
  '🌿',
  '📷',
  '✈️',
  '📚',
  '🎨',
  '💼',
  '🏡',
  '🎵',
  '🍵',
  '✨',
  '🧠',
  '🛠️',
  '❤️',
  '🔖',
];

export const PAPER_STYLE_OPTIONS: {
  id: PaperStyle;
  label: string;
  description: string;
}[] = [
  { id: 'plain', label: 'Trơn', description: 'Giấy trắng mịn tối giản' },
  { id: 'lined', label: 'Kẻ ngang', description: 'Dòng kẻ vở ghi chép' },
  { id: 'dot', label: 'Lưới chấm', description: 'Chấm bi Bullet Journal' },
];

export const TEXT_COLOR_SWATCHES: { label: string; value: string }[] = [
  { label: 'Mặc định', value: '' },
  { label: 'Than đậm', value: '#1c1917' },
  { label: 'Xanh Indigo', value: '#4338ca' },
  { label: 'Xanh Ngọc', value: '#0f766e' },
  { label: 'Đỏ Đậm', value: '#be123c' },
  { label: 'Cam Đất', value: '#c2410c' },
  { label: 'Tím Sâu', value: '#6d28d9' },
  { label: 'Xám Đá', value: '#57534e' },
];

export const HIGHLIGHT_SWATCHES: { label: string; value: string }[] = [
  { label: 'Không tô', value: '' },
  { label: 'Vàng nắng', value: '#fef08a' },
  { label: 'Xanh bạc hà', value: '#bbf7d0' },
  { label: 'Xanh trời', value: '#bae6fd' },
  { label: 'Hồng phấn', value: '#fbcfe8' },
  { label: 'Cam đào', value: '#fed7aa' },
  { label: 'Tím oải hương', value: '#ddd6fe' },
];
