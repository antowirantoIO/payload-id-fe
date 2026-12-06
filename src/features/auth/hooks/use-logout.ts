'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { fetchCsrf } from '@/lib/auth/csrf-client'

export function useLogout() {
  const client = useQueryClient()
  const t = useTranslations('common')
  const mutation = useMutation({
    mutationFn: async () => {
      const { token, status } = await fetchCsrf()
      if (!token && status !== 401) throw new Error('CSRF unavailable')
      const result = await fetch('/api/iam/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: token ? { 'X-CSRF-Token': token } : undefined,
      })
      if (!result.ok) throw new Error('Logout unavailable')
      client.clear()
      window.location.reload()
    },
    onError: () => toast.error(t('signOutFailed')),
  })
  return { logout: () => mutation.mutate(), isPending: mutation.isPending }
}
