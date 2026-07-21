export function SetupNeeded() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="text-4xl">🔧</span>
      <h1 className="text-xl font-bold">Firebase isn't configured yet</h1>
      <p className="max-w-sm text-sm text-slate-500">
        Create a free Firebase project, then copy your config into a{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">.env</code> file (see{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">.env.example</code> and the
        README's setup section) and restart the app.
      </p>
    </div>
  )
}
