import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import type { Product } from '@/types/automation'

const DATA_DIR = path.join(process.cwd(), 'data', 'automations')
const PRODUCTS_FILE = 'products.json'

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true })
}

async function readProducts(): Promise<Product[]> {
  await ensureDataDir()
  const filePath = path.join(DATA_DIR, PRODUCTS_FILE)
  try {
    const data = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(data) as Product[]
  } catch {
    return []
  }
}

async function writeProducts(products: Product[]): Promise<void> {
  await ensureDataDir()
  const filePath = path.join(DATA_DIR, PRODUCTS_FILE)
  await fs.writeFile(filePath, JSON.stringify(products, null, 2), 'utf-8')
}

// GET - Return all products
export async function GET() {
  try {
    const products = await readProducts()
    return NextResponse.json({ success: true, products })
  } catch (error) {
    console.error('Error reading products:', error)
    return NextResponse.json({ error: 'Failed to read products' }, { status: 500 })
  }
}

// POST - Create a new product
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const products = await readProducts()
    const now = new Date().toISOString()

    // If this product is set as default, unset others
    if (body.isDefault) {
      products.forEach((p) => (p.isDefault = false))
    }

    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      name: body.name || '',
      tagline: body.tagline || '',
      description: body.description || '',
      url: body.url || '',
      category: body.category || '',
      features: body.features || [],
      targetAudience: body.targetAudience || '',
      keywords: body.keywords || [],
      tone: body.tone || 'professional',
      isDefault: body.isDefault || false,
      createdAt: now,
      updatedAt: now,
    }

    products.push(newProduct)
    await writeProducts(products)

    return NextResponse.json({ success: true, product: newProduct, products })
  } catch (error) {
    console.error('Error creating product:', error)
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 })
  }
}

// PUT - Update an existing product
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const products = await readProducts()
    const now = new Date().toISOString()

    const index = products.findIndex((p) => p.id === body.id)
    if (index === -1) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    // If this product is set as default, unset others
    if (body.isDefault) {
      products.forEach((p) => (p.isDefault = false))
    }

    products[index] = { ...products[index], ...body, updatedAt: now }
    await writeProducts(products)

    return NextResponse.json({ success: true, product: products[index], products })
  } catch (error) {
    console.error('Error updating product:', error)
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 })
  }
}

// DELETE - Remove a product by ID
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 })
    }

    const products = await readProducts()
    const filtered = products.filter((p) => p.id !== id)

    if (filtered.length === products.length) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    await writeProducts(filtered)
    return NextResponse.json({ success: true, products: filtered })
  } catch (error) {
    console.error('Error deleting product:', error)
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 })
  }
}
