'use client';

/** Last resort when even the root layout fails. Plain HTML: the stylesheet may not have loaded. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          display: 'grid',
          placeItems: 'center',
          minHeight: '100dvh',
          margin: 0,
        }}
      >
        <div style={{ textAlign: 'center', padding: 16 }}>
          <h1 style={{ fontSize: 22 }}>This page cannot load right now</h1>
          <p style={{ color: '#4a4460' }}>Wait a moment and try again.</p>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 0,
              background: '#3730a3',
              color: '#fff',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
