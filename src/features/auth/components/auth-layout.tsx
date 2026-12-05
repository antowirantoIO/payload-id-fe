import { ArrowLeft } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { LocaleSwitcher } from '@/components/shared/locale-switcher'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Link } from '@/i18n/navigation'

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('auth.layout')

  return (
    <div className="grid min-h-svh bg-card text-foreground lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:p-4 xl:p-5">
      <aside
        className="relative isolate hidden overflow-hidden rounded-[24px] bg-[#101c33] px-10 py-14 text-white lg:flex lg:flex-col lg:justify-center xl:px-16 2xl:px-20"
        data-slot="login-brand-panel"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_right,#224576_0%,transparent_66%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-44 -bottom-56 -z-10 size-[34rem] rounded-full border border-white/10 shadow-[0_0_0_36px_#ffffff08,0_0_0_72px_#ffffff05]"
        />
        <div className="relative max-w-md">
          <p className="mb-5 flex items-center gap-3 text-xs font-medium tracking-wide text-blue-200 before:h-px before:w-6 before:bg-current">
            {t('eyebrow')}
          </p>
          <h2 className="text-4xl leading-[1.14] font-semibold tracking-tight text-pretty xl:text-5xl">
            {t('heading')}
          </h2>
          <p className="mt-5 max-w-sm text-base leading-7 text-slate-300">{t('description')}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col px-5 sm:px-8 lg:px-10">
        <header className="mx-auto w-full max-w-3xl pt-4 lg:pt-1">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Link
              href="/"
              className="group inline-flex min-h-10 min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-sm font-semibold text-primary group-hover:bg-primary/15"
              >
                P
              </span>
              <span className="truncate text-sm font-semibold tracking-tight">Payloads</span>
            </Link>
            <div className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-2">
              <LocaleSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center py-10 sm:py-16">
          <div className="w-full min-w-0 max-w-[28rem]">{children}</div>
        </main>

        <footer className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/60 pt-2 pb-4 text-xs text-muted-foreground lg:pb-1">
          <Link
            href="/"
            className="inline-flex min-h-8 items-center gap-1.5 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5 shrink-0" />
            {t('backToHome')}
          </Link>
          <span>{t('regionLabel')}</span>
        </footer>
      </div>
    </div>
  )
}
