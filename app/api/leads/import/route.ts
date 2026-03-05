import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { requireFeatures } from '@/lib/subscription-guard'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'recruiter', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check feature access for lead management + bulk operations
    const featureDenied = await requireFeatures(user.tenantId, ["lead_management", "bulk_operations"])
    if (featureDenied) return featureDenied

    const contentType = request.headers.get('content-type') || ''
    let leads: any[] = []

    if (contentType.includes('application/json')) {
      const body = await request.json()
      leads = Array.isArray(body) ? body : (body.leads || [])
    } else if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const file = formData.get('file') as File

      if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 })
      }

      const text = await file.text()
      const fileName = file.name.toLowerCase()

      if (fileName.endsWith('.json')) {
        const parsed = JSON.parse(text)
        leads = Array.isArray(parsed) ? parsed : (parsed.leads || [])
      } else if (fileName.endsWith('.csv')) {
        leads = parseCSV(text)
      } else {
        return NextResponse.json({ error: 'Unsupported file format. Use CSV or JSON.' }, { status: 400 })
      }
    } else {
      return NextResponse.json({ error: 'Unsupported content type' }, { status: 400 })
    }

    if (leads.length === 0) {
      return NextResponse.json({ error: 'No leads found in the data' }, { status: 400 })
    }

    if (leads.length > 1000) {
      return NextResponse.json({ error: 'Maximum 1000 leads per import' }, { status: 400 })
    }

    // Import leads
    let imported = 0
    let skipped = 0
    let errors: string[] = []

    for (const lead of leads) {
      try {
        const companyName = lead.companyName || lead.company_name || lead.company
        if (!companyName) {
          skipped++
          continue
        }

        // Check for duplicates by company name
        const existing = await executeQuery(
          'SELECT id FROM leads WHERE company_name = $1 AND tenant_id = $2 LIMIT 1',
          [companyName, user.tenantId]
        )

        if (existing.rows.length > 0) {
          skipped++
          continue
        }

        const leadId = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`

        await executeQuery(`
          INSERT INTO leads (
            id, company_name, company_website, company_domain, company_size,
            industry, location, country, contact_name, contact_title,
            contact_email, contact_phone, contact_linkedin, status,
            priority, notes, platform, hiring_urgency, tenant_id,
            created_by, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          )
        `, [
          leadId,
          companyName,
          lead.companyWebsite || lead.company_website || lead.website || null,
          lead.companyDomain || lead.company_domain || lead.domain || null,
          lead.companySize || lead.company_size || null,
          lead.industry || null,
          lead.location || null,
          lead.country || null,
          lead.contactName || lead.contact_name || lead.contact || null,
          lead.contactTitle || lead.contact_title || lead.title || null,
          lead.contactEmail || lead.contact_email || lead.email || null,
          lead.contactPhone || lead.contact_phone || lead.phone || null,
          lead.contactLinkedin || lead.contact_linkedin || lead.linkedin || null,
          lead.status || 'new',
          lead.priority || 'medium',
          lead.notes || null,
          lead.platform || 'import',
          lead.hiringUrgency || lead.hiring_urgency || null,
          user.tenantId,
          user.id,
        ])

        imported++
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error'
        errors.push(`Row ${imported + skipped + errors.length + 1}: ${msg}`)
        if (errors.length > 10) break
      }
    }

    return NextResponse.json({
      success: true,
      imported,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
      total: leads.length,
      message: `Successfully imported ${imported} leads. ${skipped} duplicates skipped.`
    })

  } catch (error) {
    console.error('Lead import error:', error)
    return NextResponse.json({
      error: 'Failed to import leads'
    }, { status: 500 })
  }
}

function parseCSV(text: string): any[] {
  const lines = text.split('\n').filter(line => line.trim())
  if (lines.length < 2) return []

  const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''))

  // Map CSV headers to expected field names
  const headerMap: Record<string, string> = {
    'company': 'companyName',
    'company name': 'companyName',
    'company_name': 'companyName',
    'website': 'companyWebsite',
    'company website': 'companyWebsite',
    'company_website': 'companyWebsite',
    'domain': 'companyDomain',
    'size': 'companySize',
    'company size': 'companySize',
    'company_size': 'companySize',
    'industry': 'industry',
    'location': 'location',
    'country': 'country',
    'contact': 'contactName',
    'contact name': 'contactName',
    'contact_name': 'contactName',
    'title': 'contactTitle',
    'contact title': 'contactTitle',
    'contact_title': 'contactTitle',
    'email': 'contactEmail',
    'contact email': 'contactEmail',
    'contact_email': 'contactEmail',
    'phone': 'contactPhone',
    'contact phone': 'contactPhone',
    'contact_phone': 'contactPhone',
    'linkedin': 'contactLinkedin',
    'contact_linkedin': 'contactLinkedin',
    'status': 'status',
    'priority': 'priority',
    'notes': 'notes',
    'platform': 'platform',
    'hiring urgency': 'hiringUrgency',
    'hiring_urgency': 'hiringUrgency',
  }

  const mappedHeaders = headers.map(h => headerMap[h.toLowerCase()] || h)

  return lines.slice(1).map(line => {
    const values = parseCSVLine(line)
    const obj: Record<string, string> = {}
    mappedHeaders.forEach((header, i) => {
      if (values[i]?.trim()) {
        obj[header] = values[i].trim().replace(/^["']|["']$/g, '')
      }
    })
    return obj
  })
}

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"' && !inQuotes) {
      inQuotes = true
    } else if (char === '"' && inQuotes) {
      if (i + 1 < line.length && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = false
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += char
    }
  }
  result.push(current)
  return result
}
