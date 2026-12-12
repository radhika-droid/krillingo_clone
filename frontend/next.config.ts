import path from 'node:path';
import type { NextConfig } from 'next';

const rawBackend = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
const backendUrl = rawBackend.startsWith('http') ? rawBackend : `http://${rawBackend}`;

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname),
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
