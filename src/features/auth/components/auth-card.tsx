import type { LucideIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

interface AuthCardProps {
  title: string
  description?: string
  icon?: LucideIcon
  children: ReactNode
  footer?: ReactNode
}

export async function AuthCard({
  title,
  description,
  icon: Icon,
  children,
  footer,
}: AuthCardProps) {
  const t = await getTranslations('auth.access')
  return (
    <section aria-labelledby="auth-title" className="w-full min-w-0 space-y-7">
      {Icon && (
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
          <Icon aria-hidden="true" className="size-3.5 shrink-0" />
          {t('secureAccess')}
        </div>
      )}
      <div className="space-y-7">
        <div className="min-w-0 space-y-2">
          <h1
            id="auth-title"
            className="text-3xl leading-tight font-semibold tracking-tight text-balance wrap-break-word sm:text-4xl"
          >
            {title}
          </h1>
          {description && (
            <p className="text-sm leading-5 wrap-break-word text-muted-foreground">{description}</p>
          )}
        </div>
        {children}
        {footer && (
          <div className="border-t pt-4 text-center text-sm text-muted-foreground">{footer}</div>
        )}
      </div>
    </section>
  )
}
