import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../context/ToastContext';

export function CodeBlock({ content = '', filename = '' }) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();
  const lines = String(content).replace(/\n$/, '').split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      showToast(`Copied ${filename || 'file'} to clipboard.`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Could not copy automatically. Please select and copy manually.', 'error');
    }
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-[#080b10]">
      <div className="flex items-center justify-between border-b border-border bg-elevated/50 px-3 py-2">
        <span className="font-mono text-xs text-slate-300">{filename || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-canvas px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-accent hover:text-white"
          aria-label={`Copy ${filename || 'code'}`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </>
          )}
        </button>
      </div>

      <div className="overflow-x-auto p-3">
        <pre className="font-mono text-xs leading-6 text-slate-200 sm:text-[13px]">
          {lines.map((line, index) => (
            <div key={`${index}-${line.slice(0, 8)}`} className="flex">
              <span
                className="mr-4 inline-block w-8 shrink-0 select-none text-right text-slate-600"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <code className="whitespace-pre">{line}</code>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
