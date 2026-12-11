function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-900">
      <section className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          Application foundation in development
        </span>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
          RoleWeave
        </h1>

        <p className="mt-1 text-base font-medium text-indigo-600">
          Career Intelligence &amp; Opportunity Platform
        </p>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Weave your skills into opportunities.
        </p>

        <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
          Initial frontend architecture and routing are now configured.
        </p>
      </section>
    </main>
  )
}

export default HomePage
