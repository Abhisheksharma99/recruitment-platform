const sharp = require('sharp')
const fs = require('fs')
const path = require('path')

const sizes = [72, 96, 128, 144, 152, 192, 384, 512]
const sourceImage = path.join(__dirname, '../public/assets/Logo.png')
const outputDir = path.join(__dirname, '../public/icons')

// Create output directory if it doesn't exist
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true })
  console.log('✓ Created icons directory')
}

async function generateIcons() {
  try {
    console.log('🎨 Generating PWA icons from Logo.png...\n')

    // Generate all standard PWA icons
    for (const size of sizes) {
      await sharp(sourceImage)
        .resize(size, size, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        })
        .toFile(path.join(outputDir, `icon-${size}x${size}.png`))
      console.log(`✓ Generated icon-${size}x${size}.png`)
    }

    // Generate Apple touch icon (180x180)
    await sharp(sourceImage)
      .resize(180, 180, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(path.join(__dirname, '../public/apple-touch-icon.png'))
    console.log('✓ Generated apple-touch-icon.png')

    // Generate favicon (32x32)
    await sharp(sourceImage)
      .resize(32, 32, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(path.join(__dirname, '../public/favicon-32x32.png'))
    console.log('✓ Generated favicon-32x32.png')

    // Generate favicon (16x16)
    await sharp(sourceImage)
      .resize(16, 16, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(path.join(__dirname, '../public/favicon-16x16.png'))
    console.log('✓ Generated favicon-16x16.png')

    console.log('\n🎉 All PWA icons generated successfully!')
    console.log(`📁 Icons saved to: ${outputDir}`)
  } catch (error) {
    console.error('❌ Error generating icons:', error)
    process.exit(1)
  }
}

generateIcons()
