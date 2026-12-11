'use client';

// Replaces the root layout when it fails, so it brings its own document and plain styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: 'system-ui, sans-serif', color: '#111816', margin: 0, padding: '64px 24px' }}>
        <title>Something went wrong</title>
        <h1 style={{ fontSize: 30, margin: 0 }}>This page didn&rsquo;t load</h1>
        <p style={{ color: '#48524f' }}>Something went wrong on our side. Please try again in a moment.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ background: '#3730a3', color: '#fff', border: 0, borderRadius: 8, padding: '10px 16px', font: 'inherit' }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
