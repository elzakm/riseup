import { defineCloudflareConfig } from '@opennextjs/cloudflare'

// This app has no ISR pages (no `export const revalidate`) and doesn't use
// next/image, so the default in-memory incremental cache is sufficient —
// no R2 bucket or Images binding needed. See README's Cloudflare section.
export default defineCloudflareConfig()
