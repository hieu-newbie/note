import type { NoteTemplate } from '../types/notebook';

function formatTodayVi(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
}

/** 3 mẫu ghi chú dựng sẵn tiếng Việt tự nhiên */
export function getNoteTemplates(): NoteTemplate[] {
  const today = formatTodayVi();

  return [
    {
      id: 'daily-journal',
      name: 'Nhật ký hàng ngày',
      description: 'Cảm xúc, 3 điều biết ơn & thói quen trong ngày',
      icon: '☀️',
      paperStyle: 'lined',
      defaultTitle: `Nhật ký ngày ${today}`,
      defaultTags: ['nhật-ký'],
      contentHtml:
        '<h2>1. Điểm nhấn hôm nay</h2>' +
        '<p>Điều gì khiến mình thấy vui, tự hào hoặc đáng nhớ nhất trong hôm nay?</p>' +
        '<h2>2. Ba điều biết ơn</h2>' +
        '<ul>' +
        '<li><p>Điều thứ nhất...</p></li>' +
        '<li><p>Điều thứ hai...</p></li>' +
        '<li><p>Điều thứ ba...</p></li>' +
        '</ul>' +
        '<h2>3. Thói quen nhỏ trong ngày</h2>' +
        '<ul data-type="taskList">' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Uống đủ nước và vận động 20 phút</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Đọc sách ít nhất 15 phút trước khi ngủ</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Dọn gọn góc làm việc và chuẩn bị cho ngày mai</p></div></li>' +
        '</ul>' +
        '<blockquote>Một ngày bình an bắt đầu từ việc lắng nghe chính mình.</blockquote>',
      contentText:
        'Điểm nhấn hôm nay. Ba điều biết ơn. Thói quen nhỏ trong ngày: Uống đủ nước và vận động 20 phút, Đọc sách ít nhất 15 phút, Dọn gọn góc làm việc.',
    },
    {
      id: 'weekly-plan',
      name: 'Kế hoạch tuần',
      description: 'Mục tiêu trọng tâm, lịch trình 7 ngày & checklist',
      icon: '🗓️',
      paperStyle: 'dot',
      defaultTitle: 'Kế hoạch tuần mới',
      defaultTags: ['kế-hoạch', 'công-việc'],
      contentHtml:
        '<h2>🎯 3 Mục tiêu trọng tâm</h2>' +
        '<ul data-type="taskList">' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Mục tiêu ưu tiên #1: ...</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Mục tiêu ưu tiên #2: ...</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Mục tiêu ưu tiên #3: ...</p></div></li>' +
        '</ul>' +
        '<h2>📅 Lịch trình trong tuần</h2>' +
        '<table><tbody>' +
        '<tr><th><p>Ngày</p></th><th><p>Công việc chính</p></th><th><p>Ghi chú</p></th></tr>' +
        '<tr><td><p>Thứ 2 – Thứ 3</p></td><td><p>Khởi động dự án &amp; xử lý đầu việc gấp</p></td><td><p></p></td></tr>' +
        '<tr><td><p>Thứ 4 – Thứ 5</p></td><td><p>Tập trung chuyên sâu &amp; rà soát tiến độ</p></td><td><p></p></td></tr>' +
        '<tr><td><p>Thứ 6 – Cuối tuần</p></td><td><p>Hoàn thiện, tổng kết &amp; nghỉ ngơi</p></td><td><p></p></td></tr>' +
        '</tbody></table>' +
        '<h3>Tổng kết cuối tuần</h3>' +
        '<p>Điều làm tốt và điểm cần cải thiện cho tuần sau...</p>',
      contentText:
        '3 Mục tiêu trọng tâm. Lịch trình trong tuần: Thứ 2 - Thứ 3, Thứ 4 - Thứ 5, Thứ 6 - Cuối tuần. Tổng kết cuối tuần.',
    },
    {
      id: 'study-notes',
      name: 'Ghi chú học tập',
      description: 'Tóm tắt kiến thức, ví dụ mã nguồn & câu hỏi ôn tập',
      icon: '📚',
      paperStyle: 'plain',
      defaultTitle: 'Ghi chú học tập — Chủ đề mới',
      defaultTags: ['học-tập'],
      contentHtml:
        '<p><strong>Nguồn tài liệu / Khóa học:</strong> ...</p>' +
        '<h2>1. Khái niệm cốt lõi</h2>' +
        '<ul>' +
        '<li><p><strong>Ý chính 1:</strong> Giải thích ngắn gọn bằng ngôn từ của bạn.</p></li>' +
        '<li><p><strong>Ý chính 2:</strong> So sánh hoặc liên hệ với kiến thức đã biết.</p></li>' +
        '</ul>' +
        '<h2>2. Ví dụ minh họa / Đoạn mã</h2>' +
        '<pre><code class="language-typescript">// Ghi lại công thức hoặc đoạn code quan trọng tại đây\nfunction tomTat(chuDe: string) {\n  return `Đã nắm vững: ${chuDe}`;\n}</code></pre>' +
        '<h2>3. Câu hỏi cần ôn tập lại</h2>' +
        '<ul data-type="taskList">' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Tự giải thích lại chủ đề này trong 2 phút không nhìn tài liệu</p></div></li>' +
        '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Làm thêm bài tập áp dụng thực tế</p></div></li>' +
        '</ul>' +
        '<blockquote>Tóm lược 1 câu: Ghi lại nguyên lý quan trọng nhất cần nhớ sau buổi học này.</blockquote>',
      contentText:
        'Nguồn tài liệu. Khái niệm cốt lõi. Ví dụ minh họa / Đoạn mã. Câu hỏi cần ôn tập lại. Tóm lược 1 câu.',
    },
  ];
}
