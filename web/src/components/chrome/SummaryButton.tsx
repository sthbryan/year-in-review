import type { JSX } from 'preact';
import { Download } from 'lucide-preact';

/** Writes the Markdown summary to a file. The only thing this app exports. */
export function SummaryButton({ text, filename, label, quiet }: {
  text: string; filename: string; label: string; quiet?: boolean;
}): JSX.Element {
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoking immediately cancels the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <button class={`dl${quiet ? ' quiet' : ''}`} type="button" onClick={save}>
      <Download size={12} strokeWidth={1.4} aria-hidden="true" />
      {label}
    </button>
  );
}
