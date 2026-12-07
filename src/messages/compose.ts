import { backofficeMessages } from '@/messages/backoffice'
import { channelMessages } from '@/messages/channels'
import { featureMessages } from '@/messages/features'
import { ledgerMessages } from '@/messages/ledger'
import { merchantMessages } from '@/messages/merchants'
import { moduleMessages, navigationMessages } from '@/messages/navigation'
import { operationalDashboardMessages } from '@/messages/operational-dashboard'
import { partnerMappingMessages } from '@/messages/partner-mappings'
import { payoutMessages } from '@/messages/payouts'
import { pricingMessages } from '@/messages/pricing'
import { providerMessages } from '@/messages/providers'
import { reconBatchMessages } from '@/messages/recon-batches'
import { reconDisputeMessages } from '@/messages/recon-disputes'
import { reportsMessages } from '@/messages/reports'
import { resellerMessages } from '@/messages/resellers'
import { routingMessages } from '@/messages/routing'
import { scheduleMessages } from '@/messages/settlement-schedules'
import { settlementMessages } from '@/messages/settlements'
import { tableMessages } from '@/messages/table'
import { transactionMessages } from '@/messages/transactions'
import { walletMessages } from '@/messages/wallets'
import en from './en.json'
import id from './id.json'

export const supportedLocales = ['en', 'id'] as const
export type SupportedLocale = (typeof supportedLocales)[number]
const baseMessages = { en, id }

export function composeMessages(locale: SupportedLocale) {
  const messages = baseMessages[locale]
  return {
    ...messages,
    dashboardChrome: {
      ...messages.dashboardChrome,
      ...navigationMessages[locale],
      ...backofficeMessages[locale],
      ...featureMessages[locale],
      administrationGroup: locale === 'id' ? 'Pengaturan' : 'Settings',
      featureNavigation: locale === 'id' ? 'Navigasi utama' : 'Main navigation',
    },
    merchants: merchantMessages[locale],
    modules: moduleMessages[locale],
    table: tableMessages[locale],
    transactions: transactionMessages[locale],
    operationalDashboard: operationalDashboardMessages[locale],
    payouts: payoutMessages[locale],
    providers: providerMessages[locale],
    partnerMappings: partnerMappingMessages[locale],
    pricing: pricingMessages[locale],
    reports: reportsMessages[locale],
    resellers: resellerMessages[locale],
    channels: channelMessages[locale],
    routing: routingMessages[locale],
    wallets: walletMessages[locale],
    ledger: ledgerMessages[locale],
    settlements: settlementMessages[locale],
    reconBatches: reconBatchMessages[locale],
    reconDisputes: reconDisputeMessages[locale],
    settlementSchedules: scheduleMessages[locale],
  }
}
