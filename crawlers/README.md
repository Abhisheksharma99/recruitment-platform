# Lead Generation Crawlers

Independent deployment package for lead generation crawlers, optimized for low-resource GCP VM (900MB RAM, 1 CPU).

## 📦 What's Included

This package contains **5 independent crawler services**:

1. **LinkedIn Direct Crawler** (`linkedin_direct_crawler.py`)
   - Port: 5004
   - Crawls LinkedIn hiring posts via Google search
   - Extracts company information and job postings

2. **JobSpy Service** (`jobspy_service.py`)
   - Port: 5002
   - Integrates with LinkedIn, Indeed, Naukri, Glassdoor
   - Enhanced company enrichment

3. **Simple JobSpy Service** (`simple_jobspy_service.py`)
   - Lightweight alternative to JobSpy Service
   - Returns real job data

4. **API Lead Generator** (`api_lead_generator.py`)
   - Port: 5001
   - Ultimate multi-platform crawler
   - Combines Reddit, Google, and other sources

5. **Database Manager** (`database_manager.py`)
   - Shared module for database operations
   - Handles persistence of leads and hiring posts

## 🚀 Quick Start

### Option 1: Docker Deployment (Recommended)

```bash
# 1. Configure environment
cp .env.example .env
nano .env  # Update with your database URL

# 2. Build and start all services
docker-compose up -d

# 3. Check service health
curl http://localhost:8080/health
```

### Option 2: Direct Python Deployment

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Configure environment
cp .env.example .env
nano .env  # Update with your configuration

# 3. Start all crawlers
./start-crawlers.sh

# 4. Stop crawlers when needed
./stop-crawlers.sh
```

## 🔧 Configuration

### Environment Variables

Edit `.env` file with your settings:

```env
# Database
DATABASE_URL=postgresql://user:pass@host:port/db

# Tenant ID
TENANT_ID=your_tenant_id

# Ports (if you want to change defaults)
API_LEAD_GEN_PORT=5001
JOBSPY_PORT=5002
LINKEDIN_CRAWLER_PORT=5004
```

### Resource Limits

Each service is configured with memory limits suitable for 900MB RAM VM:

- API Lead Generator: 400MB max
- JobSpy Service: 300MB max
- LinkedIn Crawler: 200MB max
- Nginx: 50MB max

Total: ~950MB (leaves ~50MB for system)

## 📡 API Endpoints

### LinkedIn Crawler (Port 5004)

```bash
# Health check
GET http://localhost:5004/health

# Crawl hiring posts
POST http://localhost:5004/crawl-hiring-posts
{
  "keywords": ["hiring", "we're hiring"],
  "limit": 15
}

# Search companies hiring
POST http://localhost:5004/search-companies-hiring
{
  "limit": 10
}
```

### JobSpy Service (Port 5002)

```bash
# Health check
GET http://localhost:5002/health

# Search jobs
POST http://localhost:5002/search-jobs
{
  "search_term": "software engineer",
  "location": "Remote",
  "site_name": ["linkedin", "indeed"],
  "results_wanted": 20
}

# Discover companies
POST http://localhost:5002/discover-companies
{
  "industries": ["Technology"],
  "locations": ["San Francisco"],
  "company_sizes": ["51-200"],
  "max_results": 50
}
```

### API Lead Generator (Port 5001)

```bash
# Health check
GET http://localhost:5001/health

# Crawl Reddit hiring posts
POST http://localhost:5001/crawl-reddit-hiring
{
  "subreddits": ["forhire", "remotework"],
  "limit": 50
}

# Search LinkedIn posts
POST http://localhost:5001/crawl-linkedin-posts
{
  "keywords": ["hiring", "join our team"],
  "limit": 30
}

# Get aggregated companies
GET http://localhost:5001/get-companies-hiring?limit=20
```

## 🔌 Connecting to Main Application

Update your main application's environment to point to the crawler VM:

```env
# In your main app .env
CRAWLER_SERVICE_URL=http://your-crawler-vm-ip:8080
LINKEDIN_CRAWLER_URL=http://your-crawler-vm-ip:5004
JOBSPY_SERVICE_URL=http://your-crawler-vm-ip:5002
API_LEAD_GEN_URL=http://your-crawler-vm-ip:5001
```

Example API call from main app:

```typescript
// In your main application
const response = await fetch(`${process.env.CRAWLER_SERVICE_URL}/api/linkedin/crawl-hiring-posts`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ keywords: ['hiring'], limit: 20 })
});

const data = await response.json();
```

## 🚀 GCP VM Deployment Guide

### 1. Create GCP VM Instance

```bash
# Create a free tier VM
gcloud compute instances create crawler-vm \
  --machine-type=e2-micro \
  --zone=us-central1-a \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=10GB
```

### 2. SSH into VM

```bash
gcloud compute ssh crawler-vm --zone=us-central1-a
```

### 3. Install Dependencies

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Python 3.11
sudo apt install -y python3.11 python3.11-venv python3-pip git curl

# Install Docker (optional, for docker deployment)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

### 4. Deploy Crawlers

```bash
# Clone or copy your crawler folder
git clone <your-repo> recruitment-platform
cd recruitment-platform/crawlers

# Setup environment
cp .env.example .env
nano .env  # Update with your database URL

# Option A: Docker deployment
docker-compose up -d

# Option B: Direct deployment
pip install -r requirements.txt
./start-crawlers.sh
```

### 5. Configure Firewall

```bash
# Allow incoming traffic on crawler ports
gcloud compute firewall-rules create allow-crawlers \
  --allow tcp:5001,tcp:5002,tcp:5004,tcp:8080 \
  --source-ranges 0.0.0.0/0 \
  --description "Allow crawler services"
```

### 6. Setup Systemd Service (Auto-start on boot)

```bash
# Create systemd service
sudo nano /etc/systemd/system/crawlers.service
```

Add this content:

```ini
[Unit]
Description=Lead Generation Crawlers
After=network.target

[Service]
Type=forking
User=your-username
WorkingDirectory=/home/your-username/recruitment-platform/crawlers
ExecStart=/home/your-username/recruitment-platform/crawlers/start-crawlers.sh
ExecStop=/home/your-username/recruitment-platform/crawlers/stop-crawlers.sh
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl enable crawlers
sudo systemctl start crawlers
sudo systemctl status crawlers
```

## 📊 Monitoring & Logs

### View Logs

```bash
# View all logs
tail -f logs/*.log

# View specific service
tail -f logs/LinkedIn-Crawler.log
tail -f logs/JobSpy-Service.log
tail -f logs/API-Lead-Generator.log
```

### Docker Logs

```bash
# View all container logs
docker-compose logs -f

# View specific service
docker-compose logs -f linkedin-crawler
```

### Health Check

```bash
# Check all services
curl http://localhost:5001/health
curl http://localhost:5002/health
curl http://localhost:5004/health

# Or via nginx
curl http://localhost:8080/health
```

## 🔒 Security Best Practices

1. **Environment Variables**: Never commit `.env` file
2. **Firewall**: Restrict access to your main application IP only
3. **API Keys**: Use authentication tokens for production
4. **Rate Limiting**: Nginx is configured with rate limits
5. **User Permissions**: Services run as non-root user in Docker

## 🐛 Troubleshooting

### Services won't start

```bash
# Check if ports are in use
sudo lsof -i :5001
sudo lsof -i :5002
sudo lsof -i :5004

# Check logs
tail -f logs/*.log
```

### Out of Memory

```bash
# Check memory usage
free -h
docker stats

# Reduce concurrent workers in .env
CRAWLER_MAX_WORKERS=3
```

### Database Connection Issues

```bash
# Test database connection
python3 -c "import psycopg2; conn = psycopg2.connect('your-db-url'); print('✅ Connected')"
```

### Google Blocking Requests

The crawlers may be rate-limited by Google. Solutions:
- Increase delay between requests in crawler config
- Use proxy rotation (add proxy settings in .env)
- Reduce concurrent requests

## 📝 Database Schema

The crawlers use these database tables:

- `hiring_posts` - Detailed job posting data
- `company_leads` - Aggregated company information
- `lead_hiring_posts` - Junction table linking leads to posts
- `leads` - Main leads table (for compatibility)

Schema is automatically created by running:

```bash
# From main project root
npx tsx scripts/setup-crawler-database.ts
```

## 🔄 Updates & Maintenance

### Update Crawlers

```bash
# Pull latest changes
git pull

# Rebuild Docker containers
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# Or restart Python services
./stop-crawlers.sh
./start-crawlers.sh
```

### Backup Data

```bash
# Backup database
pg_dump $DATABASE_URL > backup-$(date +%Y%m%d).sql

# Backup logs
tar -czf logs-backup-$(date +%Y%m%d).tar.gz logs/
```

## 📞 Support

For issues or questions:
1. Check logs in `logs/` directory
2. Review troubleshooting section above
3. Check service health endpoints
4. Verify database connectivity

## 📄 License

Same as main recruitment platform project.

---

**🎉 Your crawlers are now independent and ready to run on a separate VM!**
