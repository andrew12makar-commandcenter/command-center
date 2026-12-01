import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
 reactStrictMode: true,
 outputFileTracingIncludes: {
  '/app/leads/offers/generator': [
   './docs/three-offer-leads/final/*-import.csv',
   './docs/three-offer-leads/final/event-intake.csv',
   './docs/three-offer-leads/final/people/lead-people.csv',
  ],
 },
 // Bounded private Lighthouse JSON uploads (< 8 MB in server action).
 // Next defaults to 1 MB for all Server Actions; allow multipart overhead.
 experimental: { serverActions: { bodySizeLimit: '9mb' } },
};
export default nextConfig;
