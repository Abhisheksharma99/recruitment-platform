# Recruitment Platform

A comprehensive Next.js-based recruitment platform with multi-tenant support, AI-ready features, and modern UI/UX.

## Features

### 🏢 Multi-Tenant Architecture
- Tenant-specific data isolation using JSON files
- Configurable themes and features per tenant
- URL-based or header-based tenant selection

### 🔐 Authentication & Authorization
- Role-based access control (Admin, Recruiter, Candidate)
- Mock authentication system with session management
- Protected routes and API endpoints

### 👥 User Portals
- **Admin Dashboard**: System overview, user management, analytics
- **Recruiter Dashboard**: Job management, application pipeline, candidate tracking
- **Candidate Portal**: Application tracking, profile management, job browsing

### 🤖 AI-Ready Features
- **Resume Matching**: Upload and analyze resume-job compatibility
- **Sentiment Analysis**: Analyze emotional tone of communications
- **Predictive Retention**: Employee risk scoring (mock data)
- **Live Interview Insights**: Video call interface with transcript analysis
- **Lead Scoring**: CRM integration with candidate scoring
- **Chat Assistant**: Embedded chat widget for AI assistance

### 🎨 Modern UI/UX
- Tailwind CSS + ShadCN/UI components
- Framer Motion animations
- Dark/light mode toggle with persistence
- Responsive design for all screen sizes
- Drag-and-drop application pipeline boards

### 📧 Communication System
- Simulated email sending with JSON queue
- Toast notifications for user actions
- Message inbox with sentiment highlighting
- Onboarding email automation

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
\`\`\`bash
git clone <repository-url>
cd recruitment-platform
\`\`\`

2. Install dependencies:
\`\`\`bash
npm install
\`\`\`

3. Start the development server:
\`\`\`bash
npm run dev
\`\`\`

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### Demo Accounts

Use these credentials to test different user roles:

- **Admin**: admin@acme-corp.com / password
- **Recruiter**: recruiter@acme-corp.com / password  
- **Candidate**: jane.doe@email.com / password

## Project Structure

\`\`\`
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes
│   ├── dashboard/         # Role-based dashboards
│   └── ai/               # AI feature pages
├── components/            # React components
│   ├── dashboards/       # Dashboard components
│   ├── ai/              # AI feature components
│   ├── ui/              # Reusable UI components
│   └── providers/       # Context providers
├── data/                 # JSON data files
│   ├── tenants/         # Tenant-specific data
│   ├── users.json       # User authentication data
│   └── *.json          # Other data files
├── lib/                 # Utility functions
└── public/              # Static assets
\`\`\`

## Data Layer

The application uses JSON files for data persistence, making it easy to swap in a real database later:

- **Tenant Data**: `/data/tenants/{tenantId}.json`
- **User Authentication**: `/data/users.json`
- **Email Queue**: `/data/email-outbox.json`
- **Notifications**: `/data/notifications.json`
- **AI Insights**: `/data/ai-insights.json`

## API Routes

### Authentication
- `POST /api/auth/` - User login
- `POST /api/auth/logout` - User logout

### Data Management
- `GET /api/tenants/{tenantId}` - Get tenant data
- `GET/POST /api/jobs` - Job management
- `GET/POST /api/applications` - Application management
- `POST /api/emails/send` - Send email

### AI Features
- `POST /api/ai/resume-match` - Resume-job matching analysis
- `POST /api/ai/sentiment-analysis` - Message sentiment analysis

## AI Integration Points

The application includes UI stubs and API endpoints ready for AI integration:

1. **Resume Matching**: Upload resume, analyze against job description
2. **Sentiment Analysis**: Analyze candidate communications
3. **Predictive Analytics**: Employee retention scoring
4. **Interview Insights**: Real-time interview analysis
5. **Lead Scoring**: Candidate qualification scoring
6. **Chat Assistant**: AI-powered candidate support

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Deploy with default settings

### Self-Hosting

1. Build the application:
\`\`\`bash
npm run build
\`\`\`

2. Start the production server:
\`\`\`bash
npm start
\`\`\`

## Development

### Adding New Features

1. **New API Route**: Add to `/app/api/`
2. **New Page**: Add to `/app/` with appropriate layout
3. **New Component**: Add to `/components/` with proper TypeScript types
4. **New Data**: Add JSON files to `/data/` directory

### Testing

\`\`\`bash
# Run linter
npm run lint

# Run tests
npm test

# Type checking
npx tsc --noEmit
\`\`\`

### Database Migration

To replace JSON files with PostgreSQL:

1. Set up your database schema
2. Replace `/lib/json-db.ts` functions with database queries
3. Update API routes to use new data layer
4. UI components remain unchanged

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.
