import { useState } from 'react';
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Check, Copy } from 'lucide-react';
import { CODE_LANGUAGES } from '@/components/notes/extensions/codeBlockConfig';

export function CodeBlockNodeView({ node, updateAttributes }: NodeViewProps) {
  const [copied, setCopied] = useState(false);
  const language = (node.attrs.language as string) || 'plaintext';
  const activeLabel = CODE_LANGUAGES.find((item) => item.value === language)?.label ?? language;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(node.textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <NodeViewWrapper className="my-3 overflow-hidden rounded-lg border border-border bg-muted/60 dark:bg-muted/35">
      <div
        className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/70 px-3 py-1.5 text-xs select-none"
        contentEditable={false}
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {activeLabel}
          </span>
          <select
            aria-label="Code language"
            value={language}
            onChange={(event) => updateAttributes({ language: event.target.value })}
            className="h-6 rounded border border-border/70 bg-background px-1.5 text-xs text-foreground focus:border-ring focus:outline-none"
          >
            {CODE_LANGUAGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          aria-label="Copy code"
          onClick={() => void handleCopy()}
          className="inline-flex h-6 items-center gap-1 rounded px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <NodeViewContent as="code" className={`language-${language}`} />
      </pre>
    </NodeViewWrapper>
  );
}
