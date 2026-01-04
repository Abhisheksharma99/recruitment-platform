/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for Docker deployment
  output: 'standalone',

  // Keep existing server external packages and add more
  serverExternalPackages: [
    'fs',
    'pg',
    'nodemailer',
    'pdf-parse',
    'mammoth',
    'formidable',
    '@langchain/core',
    '@langchain/community',
    'langchain',
  ],


  typescript: {
    ignoreBuildErrors: true,
  },

  // Optimize images
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    unoptimized: true
  },

  // Compiler options
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },

  // Experimental features for bundle optimization
  experimental: {
    // Optimize package imports (tree-shaking)
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-icons',
      'date-fns',
      'lodash',
    ],
  },

  // Webpack customization
  webpack: (config, { isServer }) => {
    // Ignore Python files
    config.module.rules.push({
      test: /\.py$/,
      type: 'asset/resource',
      generator: {
        emit: false,
      },
    })

    return config
  },

  // Disable source maps in production (saves space)
  productionBrowserSourceMaps: false,

  // Strict mode
  reactStrictMode: true,

  // Power save mode (reduce CPU usage)
  poweredByHeader: false,

  // Compression
  compress: true,

  // Enable static file serving from public directory
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: '/api/uploads/:path*'
      }
    ]
  }
}

export default nextConfig
