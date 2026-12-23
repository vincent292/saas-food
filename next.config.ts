import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV !== "production";
const r2PublicUrl = process.env.R2_PUBLIC_URL;
const r2Endpoint = process.env.R2_ENDPOINT;
const r2AccountId = process.env.R2_ACCOUNT_ID;
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""} https://maps.googleapis.com https://maps.gstatic.com https://connect.facebook.net https://www.facebook.com https://web.facebook.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://maps.googleapis.com https://maps.gstatic.com https://graph.facebook.com https://connect.facebook.net https://www.facebook.com https://web.facebook.com",
  "frame-src 'self' https://www.facebook.com https://web.facebook.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
].join("; ");

function remoteImagePatternFromUrl(value?: string) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") {
      return null;
    }

    return {
      protocol: "https" as const,
      hostname: url.hostname,
    };
  } catch {
    return null;
  }
}

const r2RemotePatterns = [
  {
    protocol: "https" as const,
    hostname: "**.r2.dev",
  },
  {
    protocol: "https" as const,
    hostname: "**.r2.cloudflarestorage.com",
  },
  remoteImagePatternFromUrl(r2PublicUrl),
  remoteImagePatternFromUrl(r2Endpoint),
  r2AccountId
    ? {
        protocol: "https" as const,
        hostname: `${r2AccountId}.r2.cloudflarestorage.com`,
      }
    : null,
].filter((pattern): pattern is { protocol: "https"; hostname: string } => Boolean(pattern));

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.QA_NEXT_DIST_DIR ? ["127.0.0.1"] : undefined,
  devIndicators: process.env.QA_NEXT_DIST_DIR ? false : undefined,
  distDir: process.env.QA_NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/.well-known/:path*",
        headers: [
          { key: "Content-Type", value: "application/json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/api/mobile/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type, x-table-call-token" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      ...r2RemotePatterns,
    ],
  },
};

export default nextConfig;
