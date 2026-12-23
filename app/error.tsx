'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>Unable to load this page</h1>
      <div className="actions">
        <button className="primary" onClick={reset}>
          Try again
        </button>
        <a href="/">Return home</a>
      </div>
    </main>
  )
}
