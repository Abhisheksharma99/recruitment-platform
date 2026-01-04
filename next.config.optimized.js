/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable SWC minification (faster, better compression)
  swcMinify: true,

  // Optimize images
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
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

    // Server-side only packages (don't bundle in client)
    serverComponentsExternalPackages: [
      'pg',
      'nodemailer',
      'pdf-parse',
      'mammoth',
      'formidable',
      '@langchain/core',
      '@langchain/community',
      'langchain',
    ],
  },

  // Webpack customization
  webpack: (config, { isServer }) => {
    // Externalize heavy server-only packages
    if (isServer) {
      config.externals = config.externals || []
      config.externals.push({
        'pdf-parse': 'pdf-parse',
        'mammoth': 'mammoth',
        'canvas': 'canvas',
      })
    }

    // Ignore Python files
    config.module.rules.push({
      test: /\.py$/,
      loader: 'ignore-loader',
    })

    // Optimize bundle
    config.optimization = {
      ...config.optimization,
      moduleIds: 'deterministic',
      splitChunks: {
        chunks: 'all',
        cacheGroups: {
          default: false,
          vendors: false,
          // Vendor chunk for node_modules
          vendor: {
            name: 'vendor',
            chunks: 'all',
            test: /node_modules/,
            priority: 20,
          },
          // Common chunk
          common: {
            name: 'common',
            minChunks: 2,
            chunks: 'all',
            priority: 10,
            reuseExistingChunk: true,
            enforce: true,
          },
          // UI components chunk
          ui: {
            name: 'ui',
            test: /[\\/]node_modules[\\/](@radix-ui|lucide-react)[\\/]/,
            chunks: 'all',
            priority: 30,
          },
          // Langchain/AI chunk (lazy load)
          ai: {
            name: 'ai',
            test: /[\\/]node_modules[\\/](@langchain|langchain|openai)[\\/]/,
            chunks: 'async',
            priority: 40,
          },
        },
      },
    }

    return config
  },

  // Output configuration
  output: 'standalone', // For Docker/optimized deployment

  // Disable source maps in production (saves space)
  productionBrowserSourceMaps: false,

  // Strict mode
  reactStrictMode: true,

  // Power save mode (reduce CPU usage)
  poweredByHeader: false,

  // Compression
  compress: true,
}

module.exports = nextConfig
