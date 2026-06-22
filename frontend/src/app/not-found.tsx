import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[color:var(--color-brand-bg)] text-[color:var(--foreground)]">
      <div className="min-h-screen bg-[radial-gradient(circle_at_15%_20%,var(--color-primary-15),transparent_45%),radial-gradient(circle_at_80%_10%,var(--color-primary-08),transparent_35%)]">
        <div className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-16">
          <div className="w-full rounded-3xl border border-[color:var(--color-border-muted)] bg-[color:var(--color-brand-card)] p-8 shadow-[0_24px_60px_var(--color-black-50)] md:p-12">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-[18px] border border-[color:var(--color-border-muted)] bg-[color:var(--color-surface-ghost)] text-[color:var(--color-brand-primary)]">
              <svg
                aria-hidden="true"
                className="h-8 w-8"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 16l-1.5 1.5a3 3 0 104.243 4.243L12 20m0-4a4 4 0 00-4-4H6m10-6a4 4 0 00-4 4v1m5 9l2 2m1.5-5.5a3 3 0 104.243-4.243L18 8"
                />
              </svg>
            </div>

            <p className="text-center text-4xl font-bold tracking-[-0.04em] md:text-6xl">
              404
            </p>
            <h1 className="mt-4 text-center text-2xl font-semibold md:text-3xl">
              Страница не найдена
            </h1>
            <p className="mt-3 text-center text-sm text-[color:var(--color-text-muted)] md:text-base">
              Похоже, вы перешли по устаревшей ссылке или адрес введён с
              ошибкой. Мы можем вернуть вас на главную или в дашборд.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[color:var(--color-brand-primary)] px-6 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:bg-[color:var(--color-primary-90)]"
              >
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M3 10.5l9-7 9 7V21a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-10.5z"
                  />
                </svg>
                На главную
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[color:var(--color-border-muted)] bg-[color:var(--color-surface-ghost)] px-6 py-3 text-sm font-semibold text-[color:var(--color-text-secondary)] transition hover:bg-[color:var(--color-surface-ghost-strong)]"
              >
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 13h6v8H4v-8zm10-10h6v18h-6V3zM4 3h6v6H4V3zm10 8h6v6h-6v-6z"
                  />
                </svg>
                В дашборд
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
