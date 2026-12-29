import DOMPurify from 'dompurify';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export interface GeminiModelOption {
  id: string;
  label: string;
  hint?: string;
}

export const PRESET_GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (gemini-2.5-flash)',
    hint: 'Ổn định, nhanh (mặc định)',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)',
    hint: 'Siêu nhẹ, tốc độ cao',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash (gemini-3.8-flash)',
    hint: 'Cân bằng tốc độ và chất lượng',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (gemini-4-hydrogen)',
    hint: 'Thế hệ mới, suy luận mạnh',
  },
];

interface GeminiListModelsResponse {
  models?: Array<{
    name?: string;
    displayName?: string;
    description?: string;
    supportedGenerationMethods?: string[];
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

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

  if (
    status === 404 ||
    lowerMsg.includes('not found') ||
    lowerMsg.includes('not supported for generatecontent')
  ) {
    return new Error(
      `Model "${model}" không tồn tại hoặc chưa hỗ trợ trên API Key này (404). Hãy vào Cài đặt → Trợ lý AI và bấm "Tải danh sách model từ Key" để chọn đúng mã model khả dụng.`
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

/**
 * Gọi REST API liệt kê danh sách model khả dụng từ API Key của người dùng,
 * lọc riêng các model hỗ trợ `generateContent`.
 */
export async function listAvailableGeminiModels(
  apiKey: string,
  signal?: AbortSignal
): Promise<GeminiModelOption[]> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Cần kết nối mạng để tải danh sách model từ Google Gemini.');
  }

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Vui lòng nhập Gemini API Key trước khi tải danh sách model.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
    trimmedKey
  )}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'GET',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Không thể kết nối đến Google Gemini để tải danh sách model. Vui lòng kiểm tra kết nối mạng.'
    );
  }

  let data: GeminiListModelsResponse | null = null;
  try {
    data = (await response.json()) as GeminiListModelsResponse;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw mapGeminiError(response.status, data?.error?.message, 'models');
  }

  const rawModels = Array.isArray(data?.models) ? data.models : [];
  const filtered: GeminiModelOption[] = [];
  const seen = new Set<string>();

  for (const item of rawModels) {
    const methods = Array.isArray(item.supportedGenerationMethods)
      ? item.supportedGenerationMethods
      : [];
    if (!methods.includes('generateContent')) continue;

    const rawName = (item.name || '').trim();
    if (!rawName) continue;
    const id = rawName.replace(/^models\//, '');
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const displayName = item.displayName?.trim();
    filtered.push({
      id,
      label: displayName && displayName !== id ? `${displayName} (${id})` : id,
      hint: item.description?.trim(),
    });
  }

  // Ưu tiên nhóm model Gemini lên đầu theo tên mới nhất
  filtered.sort((a, b) => {
    const aIsGemini = a.id.startsWith('gemini-') ? 0 : 1;
    const bIsGemini = b.id.startsWith('gemini-') ? 0 : 1;
    if (aIsGemini !== bIsGemini) return aIsGemini - bIsGemini;
    return b.id.localeCompare(a.id, 'en');
  });

  if (filtered.length === 0) {
    throw new Error(
      'Không tìm thấy model nào hỗ trợ generateContent trên API Key này.'
    );
  }

  return filtered;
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

/** Trò chuyện nhiều lượt (multi-turn) với Trợ lý AI Gemini (hỗ trợ đính kèm ngữ cảnh 1 ghi chú chưa khóa) */
export async function runGeminiChat(options: {
  apiKey: string;
  model: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  userMessage: string;
  noteContext?: { title: string; contentText: string } | null;
  signal?: AbortSignal;
}): Promise<string> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Cần kết nối mạng để trò chuyện với AI.');
  }

  const trimmedKey = options.apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      'Bạn chưa nhập Gemini API Key. Hãy mở Cài đặt → Trợ lý AI để nhập khóa.'
    );
  }

  const promptText = options.userMessage.trim();
  if (!promptText) {
    throw new Error('Vui lòng nhập nội dung câu hỏi.');
  }

  const modelName = options.model.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent`;

  const systemParts = [
    'Bạn là Trợ lý AI thân thiện, chính xác và ngắn gọn tích hợp trong ứng dụng Sổ Tay Cá Nhân.',
    'Trả lời bằng tiếng Việt tự nhiên (trừ khi người dùng hỏi bằng ngôn ngữ khác).',
    'Dùng Markdown rõ ràng (tiêu đề, gạch đầu dòng, checklist `- [ ] `, khối mã ``` nếu có code) để người dùng dễ đọc hoặc lưu thẳng thành ghi chú.',
  ];

  if (options.noteContext) {
    const trimmedContext = options.noteContext.contentText.trim().slice(0, 8000);
    systemParts.push(
      `Người dùng đang đính kèm ngữ cảnh từ ghi chú "${
        options.noteContext.title.trim() || 'Chưa có tiêu đề'
      }". Hãy bám sát nội dung ghi chú này khi trả lời:\n"""\n${trimmedContext}\n"""`
    );
  }

  // Giới hạn 20 lượt gần nhất để tiết kiệm token và phản hồi nhanh
  const recentHistory = options.history.slice(-20);
  const contents = [
    ...recentHistory.map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: promptText }],
    },
  ];

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemParts.join('\n') }],
        },
        contents,
        generationConfig: {
          temperature: 0.7,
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
      'Google Gemini không trả về câu trả lời nào. Hãy thử diễn đạt lại câu hỏi.'
    );
  }

  return text;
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
  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];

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

    // Khối mã nguồn ```lang ... ```
    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        closeList();
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim().replace(/[^a-zA-Z0-9_+-]/g, '');
        codeLines = [];
      } else {
        const clsAttr = codeLang ? ` class="language-${codeLang}"` : '';
        htmlParts.push(
          `<pre><code${clsAttr}>${escapeHtmlText(codeLines.join('\n'))}</code></pre>`
        );
        inCodeBlock = false;
        codeLang = '';
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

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

  if (inCodeBlock && codeLines.length > 0) {
    const clsAttr = codeLang ? ` class="language-${codeLang}"` : '';
    htmlParts.push(
      `<pre><code${clsAttr}>${escapeHtmlText(codeLines.join('\n'))}</code></pre>`
    );
  }

  closeList();

  return DOMPurify.sanitize(htmlParts.join(''), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['data-type', 'data-checked', 'checked', 'type', 'class'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
  });
}
