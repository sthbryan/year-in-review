import type { JSX } from 'preact';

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
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 2.5v6.5M5.2 6.4 8 9.2l2.8-2.8M2.5 13.2h11" />
      </svg>
      {label}
    </button>
  );
}
