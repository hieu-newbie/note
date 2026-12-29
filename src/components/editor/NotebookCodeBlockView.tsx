import { useState } from 'react';
import {
  NodeViewContent,
  NodeViewWrapper,
  type NodeViewProps,
} from '@tiptap/react';
import { Check, Code2, Copy } from 'lucide-react';

const LANGUAGES = [
  { value: '', label: 'Văn bản thuần' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'html', label: 'HTML / JSX' },
  { value: 'css', label: 'CSS' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'json', label: 'JSON' },
];

export function NotebookCodeBlockView({
  node,
  updateAttributes,
  editor,
}: NodeViewProps) {
  const [copied, setCopied] = useState(false);
  const language = (node.attrs.language as string) || '';

  const handleCopy = async () => {
    const text = node.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback an toàn cho trình duyệt hạn chế Clipboard API
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <NodeViewWrapper className="not-prose my-4 overflow-hidden rounded-2xl border border-stone-800/90 bg-[#18181f] text-zinc-100 shadow-sm dark:border-zinc-700/80 dark:bg-[#111116]">
      <div
        contentEditable={false}
        className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-3.5 py-2"
      >
        <div className="flex items-center gap-2">
          <Code2 className="h-3.5 w-3.5 text-accent-400" />
          <select
            aria-label="Ngôn ngữ khối mã"
            disabled={!editor.isEditable}
            value={language}
            onChange={(e) => updateAttributes({ language: e.target.value })}
            className="cursor-pointer rounded-lg bg-transparent py-0.5 text-xs font-semibold text-zinc-300 outline-none transition hover:text-white focus:text-white disabled:cursor-default"
          >
            {LANGUAGES.map((lang) => (
              <option
                key={lang.value || 'plain'}
                value={lang.value}
                className="bg-zinc-900 text-zinc-100"
              >
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="t-press inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 transition hover:bg-white/20"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-300">Đã sao chép</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>

      <pre className="m-0 overflow-x-auto bg-transparent p-4 font-mono text-[13px] leading-relaxed text-zinc-100">
        <NodeViewContent className="block font-mono whitespace-pre" />
      </pre>
    </NodeViewWrapper>
  );
}
