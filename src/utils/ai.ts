import DOMPurify from 'dompurify';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const RECOMMENDED_GEMINI_MODELS: {
  id: string;
  label: string;
  hint: string;
}[] = [
  {
    id: 'gemini-2.5-flash',
    label: 'gemini-2.5-flash',
    hint: 'Cân bằng tốt, nhanh (mặc định)',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'gemini-2.5-flash-lite',
    hint: 'Siêu nhẹ, tiết kiệm hạn mức',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'gemini-2.5-pro',
    hint: 'Suy luận sâu, viết dài',
  },
];

export type AiTaskType =
  | 'summarize'
  | 'polish'
  | 'continue'
  | 'checklist'
  | 'custom';

export interface RunAiTaskParams {
  apiKey: string;
  model: string;
  task: AiTaskType;
  content: string;
  noteTitle?: string;
  customPrompt?: string;
  hasSelection?: boolean;
  signal?: AbortSignal;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function buildSystemInstruction(): string {
  return [
    'Bạn là Trợ lý viết thông minh tích hợp trong ứng dụng Sổ Tay Cá Nhân.',
    'Trả lời trực tiếp bằng tiếng Việt tự nhiên (trừ khi người dùng yêu cầu dịch sang ngôn ngữ khác).',
    'Chỉ trả về phần nội dung kết quả sạch sẽ, không thêm lời chào đầu câu hay giải thích thừa.',
    'Dùng định dạng Markdown đơn giản (gạch đầu dòng `- `, checklist `- [ ] `, **in đậm**, tiêu đề `## ` nếu cần).',
  ].join(' ');
}

function buildUserPrompt(params: RunAiTaskParams): string {
  const scopeLabel = params.hasSelection
    ? 'Đoạn văn bản người dùng đang chọn'
    : 'Nội dung ghi chú hiện tại';
  const titleLine = params.noteTitle?.trim()
    ? `Tiêu đề ghi chú: ${params.noteTitle.trim()}\n`
    : '';
  const body = params.content.trim();

  switch (params.task) {
    case 'summarize':
      return `${titleLine}Hãy tóm tắt nội dung sau thành 3–6 gạch đầu dòng ngắn gọn, súc tích và giữ đúng ý chính:\n\n${scopeLabel}:\n"""\n${body}\n"""`;
    case 'polish':
      return `${titleLine}Hãy sửa toàn bộ lỗi chính tả, ngữ pháp và diễn đạt lại cho tự nhiên, mạch lạc nhưng vẫn giữ nguyên ý nghĩa và văn phong gốc:\n\n${scopeLabel}:\n"""\n${body}\n"""`;
    case 'continue':
      return `${titleLine}Hãy viết tiếp 1–2 đoạn văn (hoặc các ý triển khai cụ thể) nối liền mạch với nội dung đang có bên dưới, cùng giọng văn tự nhiên:\n\n${scopeLabel}:\n"""\n${body}\n"""`;
    case 'checklist':
      return `${titleLine}Hãy chuyển nội dung sau thành danh sách việc cần làm (Checklist) rõ ràng, mỗi đầu việc trên 1 dòng bắt đầu đúng bằng "- [ ] ":\n\n${scopeLabel}:\n"""\n${body}\n"""`;
    case 'custom': {
      const instruction = params.customPrompt?.trim() || 'Cải thiện nội dung sau';
      if (!body) {
        return `${titleLine}Yêu cầu của người dùng: ${instruction}`;
      }
      return `${titleLine}Yêu cầu của người dùng: ${instruction}\n\n${scopeLabel}:\n"""\n${body}\n"""`;
    }
  }
}

function mapGeminiError(
  status: number,
  apiErrorMessage: string | undefined,
  model: string
): Error {
  const lowerMsg = (apiErrorMessage || '').toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lowerMsg.includes('api key not valid') ||
    lowerMsg.includes('api_key_invalid') ||
    lowerMsg.includes('permission denied')
  ) {
    return new Error(
      'Gemini API Key không hợp lệ hoặc không có quyền truy cập (401/403). Vui lòng kiểm tra lại khóa trong Cài đặt.'
    );
  }

  if (status === 404 || lowerMsg.includes('not found')) {
    return new Error(
      `Không tìm thấy model "${model}" (404). Hãy thử chuyển về model mặc định ${DEFAULT_GEMINI_MODEL}.`
    );
  }

  if (status === 429 || lowerMsg.includes('quota') || lowerMsg.includes('rate limit')) {
    return new Error(
      'API Key đã vượt quá hạn mức hoặc gửi quá nhanh (429). Vui lòng đợi một lát rồi thử lại.'
    );
  }

  if (status === 400) {
    return new Error(
      `Yêu cầu hoặc API Key không hợp lệ (400)${
        apiErrorMessage ? `: ${apiErrorMessage}` : ''
      }. Hãy kiểm tra lại khóa và tên model.`
    );
  }

  if (status >= 500) {
    return new Error(
      'Máy chủ Google Gemini đang bận tạm thời. Vui lòng thử lại sau vài giây.'
    );
  }

  return new Error(
    apiErrorMessage || `Lỗi kết nối Gemini API (mã ${status}).`
  );
}

async function callGeminiGenerateContent(options: {
  apiKey: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
  maxOutputTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}): Promise<string> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Cần kết nối mạng để sử dụng Trợ lý AI.');
  }

  const trimmedKey = options.apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      'Bạn chưa nhập Gemini API Key. Hãy mở Cài đặt → Trợ lý AI để nhập khóa.'
    );
  }

  const modelName = options.model.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify({
        ...(options.systemInstruction
          ? {
              systemInstruction: {
                parts: [{ text: options.systemInstruction }],
              },
            }
          : {}),
        contents: [
          {
            role: 'user',
            parts: [{ text: options.prompt }],
          },
        ],
        generationConfig: {
          temperature: options.temperature ?? 0.6,
          ...(options.maxOutputTokens
            ? { maxOutputTokens: options.maxOutputTokens }
            : {}),
        },
      }),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Không thể kết nối đến máy chủ Google Gemini. Vui lòng kiểm tra kết nối mạng.'
    );
  }

  let data: GeminiResponsePayload | null = null;
  try {
    data = (await response.json()) as GeminiResponsePayload;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw mapGeminiError(response.status, data?.error?.message, modelName);
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim() ?? '';

  if (!text) {
    throw new Error(
      'Google Gemini không trả về nội dung văn bản nào. Hãy thử diễn đạt lại yêu cầu.'
    );
  }

  return text;
}

/** Kiểm tra kết nối nhanh API Key + tên Model trong màn hình Cài đặt */
export async function testGeminiConnection(
  apiKey: string,
  model: string,
  signal?: AbortSignal
): Promise<string> {
  return callGeminiGenerateContent({
    apiKey,
    model,
    prompt: 'Trả lời đúng 2 từ tiếng Việt: Kết nối ổn.',
    maxOutputTokens: 24,
    temperature: 0,
    signal,
  });
}

/** Thực thi một tác vụ AI trên nội dung ghi chú hoặc đoạn đang bôi đen */
export async function runGeminiNoteTask(
  params: RunAiTaskParams
): Promise<string> {
  if (params.task !== 'custom' && !params.content.trim()) {
    throw new Error(
      'Ghi chú hiện đang trống. Hãy viết vài dòng nội dung trước khi nhờ Trợ lý AI xử lý.'
    );
  }
  if (params.task === 'custom' && !params.customPrompt?.trim()) {
    throw new Error('Vui lòng nhập yêu cầu tùy chỉnh cho Trợ lý AI.');
  }

  return callGeminiGenerateContent({
    apiKey: params.apiKey,
    model: params.model,
    systemInstruction: buildSystemInstruction(),
    prompt: buildUserPrompt(params),
    temperature: params.task === 'polish' ? 0.35 : 0.65,
    signal: params.signal,
  });
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatInlineMarkdown(raw: string): string {
  let html = escapeHtmlText(raw);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
  return html;
}

/**
 * Chuyển kết quả Markdown từ Gemini sang HTML sạch tương thích Tiptap v3
 * (bao gồm Checklist taskList/taskItem tích chọn được, danh sách, tiêu đề, trích dẫn).
 */
export function aiOutputToSafeTiptapHtml(
  rawText: string,
  task?: AiTaskType
): string {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];

  type ListKind = 'ul' | 'ol' | 'task' | null;
  let openList: ListKind = null;

  const closeList = () => {
    if (openList === 'ul' || openList === 'task') {
      htmlParts.push('</ul>');
    } else if (openList === 'ol') {
      htmlParts.push('</ol>');
    }
    openList = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    // Checklist: - [ ] ..., * [x] ..., ☐ ..., ☑ ...
    const taskMatch = /^(?:[-*]\s*\[([ xX])\]\s*|([☐☑])\s*)(.+)$/.exec(trimmed);
    if (taskMatch) {
      if (openList !== 'task') {
        closeList();
        htmlParts.push('<ul data-type="taskList">');
        openList = 'task';
      }
      const checked =
        taskMatch[1]?.toLowerCase() === 'x' || taskMatch[2] === '☑';
      const itemHtml = formatInlineMarkdown(taskMatch[3]);
      htmlParts.push(
        `<li data-type="taskItem" data-checked="${
          checked ? 'true' : 'false'
        }"><label><input type="checkbox"${
          checked ? ' checked="checked"' : ''
        }><span></span></label><div><p>${itemHtml}</p></div></li>`
      );
      continue;
    }

    // Bullet list (nếu tác vụ là checklist mà model trả về gạch đầu dòng thường, vẫn chuyển thành Checklist!)
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      if (task === 'checklist') {
        if (openList !== 'task') {
          closeList();
          htmlParts.push('<ul data-type="taskList">');
          openList = 'task';
        }
        htmlParts.push(
          `<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>${formatInlineMarkdown(
            bulletMatch[1]
          )}</p></div></li>`
        );
      } else {
        if (openList !== 'ul') {
          closeList();
          htmlParts.push('<ul>');
          openList = 'ul';
        }
        htmlParts.push(`<li><p>${formatInlineMarkdown(bulletMatch[1])}</p></li>`);
      }
      continue;
    }

    // Numbered list
    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (orderedMatch) {
      if (openList !== 'ol') {
        closeList();
        htmlParts.push('<ol>');
        openList = 'ol';
      }
      htmlParts.push(`<li><p>${formatInlineMarkdown(orderedMatch[1])}</p></li>`);
      continue;
    }

    closeList();

    // Headings
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const lvl = hMatch[1].length;
      htmlParts.push(`<h${lvl}>${formatInlineMarkdown(hMatch[2])}</h${lvl}>`);
      continue;
    }

    // Blockquote
    const quoteMatch = /^>\s*(.+)$/.exec(trimmed);
    if (quoteMatch) {
      htmlParts.push(
        `<blockquote><p>${formatInlineMarkdown(quoteMatch[1])}</p></blockquote>`
      );
      continue;
    }

    htmlParts.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
  }

  closeList();

  return DOMPurify.sanitize(htmlParts.join(''), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['data-type', 'data-checked', 'checked', 'type'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
  });
}
