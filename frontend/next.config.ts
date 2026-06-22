import type { NextConfig } from "next";

// Allow fast builds on resource constrained prod by skipping lint/type when explicitly requested
const isSkipStrict = process.env.SKIP_STRICT_BUILD === '1'
const isProd = process.env.NODE_ENV === 'production'

const nextConfig: NextConfig = {
  compiler: {
    removeConsole: isProd ? {
      exclude: ['error', 'warn', 'info']
    } : false
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // Content Security Policy
          {
            key: 'Content-Security-Policy',
            value: `
              default-src 'self';
              script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.jsdelivr.net;
              connect-src 'self' https://interview-copilot.example.com wss://interview-copilot.example.com https://203.0.113.11 https://de.sentry.io wss://api.deepgram.com;
              img-src 'self' data: blob:;
              media-src 'self' blob:;
              worker-src 'self' blob:;
              style-src 'self' 'unsafe-inline';
              font-src 'self' data:;
              object-src 'none';
              base-uri 'self';
              form-action 'self';
              frame-ancestors 'none';
              upgrade-insecure-requests;
            `.replace(/\s+/g, ' ').trim()
          },
          // Security Headers
          {
            key: 'X-Frame-Options',
            value: 'DENY'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()'
          },
          {
            key: 'X-Security-Implementation',
            value: 'next-config-headers'
          }
        ]
      }
    ]
  },
  // Next.js 16+ removed eslint from config, use next lint CLI instead
  typescript: {
    // In fast mode we accept transient TS errors to avoid SIGKILL (OOM) during heavy checks
    ignoreBuildErrors: isSkipStrict,
  }
};

export default nextConfig;
