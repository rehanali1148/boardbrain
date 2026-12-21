/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: "/api/v1",
  },
  // Reference Lab: static pages in public/reference-lab (links inside it already end in index.html).
  async redirects() {
    return [{ source: "/reference-lab", destination: "/reference-lab/index.html", permanent: false }];
  },
};

export default nextConfig;
