"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap">
      <h1>Could not load this view</h1>
      <p>Check your connection and try again.</p>
      <button onClick={reset}>Try again</button> <a href="/">Home</a>
    </main>
  );
}
