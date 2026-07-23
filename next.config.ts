import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    typedRoutes: false,
  },
}

export default nextConfig

// Lets `next dev` (still the normal way to develop this app) access Cloudflare
// bindings the same way the deployed Worker does. No-op unless this file is
// loaded inside the OpenNext/Wrangler tooling.
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'
initOpenNextCloudflareForDev()
