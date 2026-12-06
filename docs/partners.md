# Partners & channels

This is a mock workspace. Providers, payment channels, channel mappings and routing rules keep changes across navigation and reload in the same tab. Storage is scoped to the signed-in profile, tenant and merchant workspace; no mutations are sent to the Provider service.

- **Providers and channels:** create opens the saved detail, edit updates that detail, and status changes, archive, and restore are confirmed separately. Restore returns a record to the current list. Provider endpoint checks validate configuration locally and never contact the endpoint.
- **Channel mappings:** accessible from Providers and Channels with `provider_channel.view`. A mapping links existing provider and channel IDs, has optional provider code, exact decimal limits and expiry, and can be edited, archived, or restored. Restoring requires both records to be available and no conflicting current pair. Mapping changes do not rewrite existing merchant-routing fixtures.
- **Routing:** rules keep their identity across archive and restore. The app rejects restores that would create a duplicate provider/channel/merchant scope. These synthetic rules are not used to route real payments.
- **Credentials:** accessible from Providers and in provider detail, with credential-specific permissions. Only fixture key names and masked indicators are shown; no value can be entered, displayed, rotated, or stored. Removing metadata requires confirmation.

Create, edit/status and archive are gated using the existing Provider service permissions. Restore is a demo-only update operation, not a live Provider API endpoint.
