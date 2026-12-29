import { createElement, Fragment, useMemo, type ReactNode } from 'react';

interface ParsedToken {
  text: string;
  unitIndex: number;
}

interface ParsedTextNode {
  kind: 'text';
  tokens: ParsedToken[];
  startUnit: number;
  endUnit: number;
}

interface ParsedElementNode {
  kind: 'element';
  tag: string;
  className?: string;
  dataType?: string;
  dataChecked?: string;
  inputType?: string;
  checked?: boolean;
  children: ParsedNode[];
  startUnit: number;
  endUnit: number;
}

type ParsedNode = ParsedTextNode | ParsedElementNode;

export interface ParsedStreamingDoc {
  nodes: ParsedNode[];
  totalUnits: number;
}

const ALLOWED_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'em',
  'span',
  'div',
  'label',
  'input',
  'br',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

const BLOCK_ANIMATION_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'li',
  'blockquote',
  'pre',
]);

function splitTextIntoChunks(raw: string, inCode: boolean): string[] {
  if (!raw) return [];
  if (inCode) {
    // Khối code chia theo cụm ký tự ngắn hoặc xuống dòng để đổ chữ tự nhiên
    const chunks = raw.match(/\n|[^\n]{1,14}/g);
    return chunks ?? [raw];
  }
  // Văn bản thường chia theo từng từ (giữ nguyên khoảng trắng đi kèm) để giữ chuẩn dấu tiếng Việt & ngắt dòng
  const chunks = raw.match(/\S+\s*|\s+/g);
  return chunks ?? [raw];
}

/**
 * Chuyển HTML đã được làm sạch bằng DOMPurify (từ aiOutputToSafeTiptapHtml)
 * thành cây hiển thị theo từng cụm từ (unit) để đổ chữ mượt mà không phá vỡ Markdown.
 */
export function parseSanitizedHtmlToStreamingDoc(
  safeHtml: string
): ParsedStreamingDoc {
  const parser = new DOMParser();
  const doc = parser.parseFromString(safeHtml, 'text/html');
  let unitCursor = 0;

  const walk = (domNode: ChildNode, inCode: boolean): ParsedNode | null => {
    if (domNode.nodeType === Node.TEXT_NODE) {
      const value = domNode.nodeValue ?? '';
      if (!value) return null;
      // Bỏ qua các khoảng trắng thuần túy giữa các thẻ block ngoài khối code
      if (!inCode && !value.trim() && domNode.parentElement?.tagName !== 'P') {
        return null;
      }
      const rawChunks = splitTextIntoChunks(value, inCode);
      const startUnit = unitCursor;
      const tokens: ParsedToken[] = rawChunks.map((text) => ({
        text,
        unitIndex: unitCursor++,
      }));
      return {
        kind: 'text',
        tokens,
        startUnit,
        endUnit: unitCursor,
      };
    }

    if (domNode.nodeType === Node.ELEMENT_NODE) {
      const el = domNode as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return null;

      const nextInCode = inCode || tag === 'pre' || tag === 'code';
      const startUnit = unitCursor;
      const children: ParsedNode[] = [];

      for (const child of Array.from(el.childNodes)) {
        const parsed = walk(child, nextInCode);
        if (parsed) children.push(parsed);
      }

      const endUnit = unitCursor;

      return {
        kind: 'element',
        tag,
        className: el.getAttribute('class') ?? undefined,
        dataType: el.getAttribute('data-type') ?? undefined,
        dataChecked: el.getAttribute('data-checked') ?? undefined,
        inputType:
          tag === 'input' ? el.getAttribute('type') ?? 'checkbox' : undefined,
        checked:
          tag === 'input'
            ? el.hasAttribute('checked') || (el as HTMLInputElement).checked
            : undefined,
        children,
        startUnit,
        endUnit,
      };
    }

    return null;
  };

  const nodes: ParsedNode[] = [];
  for (const child of Array.from(doc.body.childNodes)) {
    const parsed = walk(child, false);
    if (parsed) nodes.push(parsed);
  }

  return { nodes, totalUnits: unitCursor };
}

/**
 * Cắt nội dung Markdown gốc tương ứng với tiến độ đã hiển thị khi người dùng bấm "Dừng"
 * giữa chừng, đồng thời đóng gọn code fence / in đậm nếu bị cắt ngang.
 */
export function sliceMarkdownByProgress(
  fullMarkdown: string,
  revealedUnits: number,
  totalUnits: number
): string {
  const clean = fullMarkdown.trim();
  if (!clean) return '';
  if (totalUnits <= 0 || revealedUnits >= totalUnits) return clean;

  const ratio = Math.max(0.03, Math.min(1, revealedUnits / totalUnits));
  const rawCut = Math.max(1, Math.floor(clean.length * ratio));

  // Tìm ranh giới từ hoặc xuống dòng gần nhất để không cắt ngang giữa từ tiếng Việt
  let cutIndex = rawCut;
  while (cutIndex < clean.length && !/\s/.test(clean[cutIndex])) {
    cutIndex += 1;
  }

  let sliced = clean.slice(0, cutIndex).trimEnd();
  if (!sliced) {
    sliced = clean.slice(0, Math.min(clean.length, 24)).trimEnd();
  }

  // Bỏ dòng mở đầu rỗng như "-", "##", "- [ ]" ở cuối nếu vừa cắt ngay trước chữ
  sliced = sliced.replace(/\n?(?:#{1,3}|[-*•]\s*(?:\[[ xX]\])?|\d+[.)]|>)\s*$/, '').trimEnd();

  // Nếu bị cắt giữa khối ```code```, tự đóng fence để giữ cấu trúc Markdown sạch
  const fenceMatches = sliced.match(/```/g);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    sliced = `${sliced}\n\`\`\``;
  }

  // Nếu số cặp ** bị lẻ trên dòng cuối, tự đóng gọn để không hỏng định dạng in đậm
  const lastLine = sliced.split('\n').pop() ?? '';
  const boldMatches = lastLine.match(/\*\*/g);
  if (boldMatches && boldMatches.length % 2 === 1) {
    sliced = `${sliced}**`;
  }

  return sliced;
}

interface AiStreamingMarkdownProps {
  /** HTML đã được lọc sạch bằng DOMPurify từ aiOutputToSafeTiptapHtml */
  safeHtml: string;
  isStreaming: boolean;
  revealedUnits: number;
  parsedDoc?: ParsedStreamingDoc;
}

export function AiStreamingMarkdown({
  safeHtml,
  isStreaming,
  revealedUnits,
  parsedDoc,
}: AiStreamingMarkdownProps) {
  const internalDoc = useMemo(
    () => parsedDoc ?? parseSanitizedHtmlToStreamingDoc(safeHtml),
    [parsedDoc, safeHtml]
  );

  // Khi đã hoàn tất, render thẳng HTML tĩnh để nhẹ nhất và đồng nhất tuyệt đối
  if (!isStreaming) {
    return (
      <div
        className="docx-reader text-[13.5px] leading-relaxed [&_pre]:my-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-900 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:text-zinc-100"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  const budget = Math.max(0, Math.min(revealedUnits, internalDoc.totalUnits));
  const lastVisibleUnit = budget > 0 ? budget - 1 : -1;

  const renderNode = (
    node: ParsedNode,
    pathKey: string,
    isInsideListItem: boolean
  ): ReactNode => {
    if (node.kind === 'text') {
      if (budget <= node.startUnit) return null;
      const visibleTokens = node.tokens.filter((t) => t.unitIndex < budget);
      if (visibleTokens.length === 0) return null;

      return (
        <Fragment key={pathKey}>
          {visibleTokens.map((token) => (
            <Fragment key={token.unitIndex}>
              <span className="ai-stream-chunk">{token.text}</span>
              {token.unitIndex === lastVisibleUnit && (
                <span className="ai-stream-cursor" aria-hidden="true" />
              )}
            </Fragment>
          ))}
        </Fragment>
      );
    }

    // Không render block chưa tới lượt xuất hiện (tránh checkbox/bullet trống lộ sớm)
    if (node.endUnit > node.startUnit && budget <= node.startUnit) {
      return null;
    }

    // Các thẻ void (input checkbox, br, hr)
    if (node.tag === 'input') {
      return (
        <input
          key={pathKey}
          type={node.inputType ?? 'checkbox'}
          checked={Boolean(node.checked)}
          readOnly
          tabIndex={-1}
        />
      );
    }
    if (node.tag === 'br' || node.tag === 'hr') {
      return createElement(node.tag, { key: pathKey });
    }

    const nextInListItem = isInsideListItem || node.tag === 'li';
    const renderedChildren = node.children
      .map((child, idx) =>
        renderNode(child, `${pathKey}.${idx}`, nextInListItem)
      )
      .filter((c) => c !== null && c !== undefined);

    // Cho phép thẻ trang trí rỗng như <span></span> trong <label> của checkbox
    if (
      renderedChildren.length === 0 &&
      node.tag !== 'span' &&
      node.tag !== 'label'
    ) {
      return null;
    }

    const shouldAnimateBlock =
      BLOCK_ANIMATION_TAGS.has(node.tag) &&
      !(node.tag === 'p' && isInsideListItem);

    const mergedClass = [
      node.className,
      shouldAnimateBlock ? 'ai-stream-block' : undefined,
    ]
      .filter(Boolean)
      .join(' ');

    const props: Record<string, unknown> = { key: pathKey };
    if (mergedClass) props.className = mergedClass;
    if (node.dataType) props['data-type'] = node.dataType;
    if (node.dataChecked) props['data-checked'] = node.dataChecked;

    return createElement(node.tag, props, renderedChildren);
  };

  return (
    <div className="docx-reader text-[13.5px] leading-relaxed [&_pre]:my-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-900 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:text-zinc-100">
      {budget === 0 ? (
        <p className="min-h-[1.5em]">
          <span className="ai-stream-cursor" aria-hidden="true" />
        </p>
      ) : (
        internalDoc.nodes.map((node, idx) => renderNode(node, `b${idx}`, false))
      )}
    </div>
  );
}
