import { NextRequest, NextResponse } from 'next/server'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// POST /api/super-admin/reports/export - Export report in specified format
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { reportData, format, reportType } = body

    if (!reportData || !format || !reportType) {
      return NextResponse.json({
        error: 'Missing required fields: reportData, format, reportType'
      }, { status: 400 })
    }

    let exportedData: string
    let contentType: string
    let fileExtension: string

    switch (format) {
      case 'csv':
        exportedData = exportToCSV(reportData, reportType)
        contentType = 'text/csv'
        fileExtension = 'csv'
        break

      case 'json':
        exportedData = JSON.stringify(reportData, null, 2)
        contentType = 'application/json'
        fileExtension = 'json'
        break

      default:
        return NextResponse.json({
          error: `Unsupported export format: ${format}`
        }, { status: 400 })
    }

    const fileName = `${reportType}-${new Date().toISOString().split('T')[0]}.${fileExtension}`

    return new NextResponse(exportedData, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-cache'
      }
    })
  } catch (error) {
    console.error('Error exporting report:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function exportToCSV(reportData: any, reportType: string): string {
  let csvContent = ''

  switch (reportType) {
    case 'tenants-overview':
      if (reportData.tenants && reportData.tenants.length > 0) {
        // Header
        const headers = Object.keys(reportData.tenants[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        // Rows
        reportData.tenants.forEach((tenant: any) => {
          const row = headers.map(header => {
            const value = tenant[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'revenue-analysis':
      if (reportData.breakdown && reportData.breakdown.length > 0) {
        const headers = Object.keys(reportData.breakdown[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.breakdown.forEach((row: any) => {
          const values = headers.map(header => {
            const value = row[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += values.join(',') + '\n'
        })
      }
      break

    case 'user-activity':
      if (reportData.users && reportData.users.length > 0) {
        const headers = Object.keys(reportData.users[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.users.forEach((user: any) => {
          const row = headers.map(header => {
            const value = user[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'subscription-health':
      if (reportData.subscriptions && reportData.subscriptions.length > 0) {
        const headers = Object.keys(reportData.subscriptions[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.subscriptions.forEach((sub: any) => {
          const row = headers.map(header => {
            const value = sub[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'feature-adoption':
      if (reportData.features && reportData.features.length > 0) {
        const headers = Object.keys(reportData.features[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.features.forEach((feature: any) => {
          const row = headers.map(header => {
            const value = feature[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'system-audit':
      if (reportData.logs && reportData.logs.length > 0) {
        const headers = Object.keys(reportData.logs[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.logs.forEach((log: any) => {
          const row = headers.map(header => {
            const value = log[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'job-analytics':
      if (reportData.tenants && reportData.tenants.length > 0) {
        const headers = Object.keys(reportData.tenants[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.tenants.forEach((tenant: any) => {
          const row = headers.map(header => {
            const value = tenant[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    case 'growth-metrics':
      if (reportData.monthlyGrowth && reportData.monthlyGrowth.length > 0) {
        const headers = Object.keys(reportData.monthlyGrowth[0])
        csvContent += headers.map(h => `"${h}"`).join(',') + '\n'

        reportData.monthlyGrowth.forEach((month: any) => {
          const row = headers.map(header => {
            const value = month[header]
            if (value === null || value === undefined) return '""'
            return `"${String(value).replace(/"/g, '""')}"`
          })
          csvContent += row.join(',') + '\n'
        })
      }
      break

    default:
      csvContent = 'Unsupported report type\n'
  }

  return csvContent
}
