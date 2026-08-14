# Complete Docker + Nginx Production Deployment Guide

**Domain:** nchrecruitpro.neocodehub.com
**Server IP:** 148.113.196.149
**Stack:** Docker + Nginx + PostgreSQL + Next.js + 4 Python Crawlers + Crawl4AI

**🚀 Complete Microservices Stack - 6 Containers + 2 Host Services**

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Architecture Overview](#architecture-overview)
3. [Step-by-Step Deployment](#step-by-step-deployment)
4. [DNS Configuration](#dns-configuration)
5. [SSL Certificate Setup](#ssl-certificate-setup)
6. [Deployment Management](#deployment-management)
7. [Monitoring & Logs](#monitoring--logs)
8. [Troubleshooting](#troubleshooting)
9. [Security Hardening](#security-hardening)
10. [Backup & Recovery](#backup--recovery)

---

## Prerequisites

### On Your Local Machine
- ✅ Git repository with latest code
- ✅ Access to domain DNS settings (neocodehub.com)
- ✅ SSH access to server (ubuntu@148.113.196.149)

### On Server (OVH VPS)
- ✅ Ubuntu Server 22.04+ or Debian 11+
- ✅ PostgreSQL installed and configured
- ✅ Database migrated with data
- ✅ Root/sudo access

---

## Architecture Overview

### Complete Stack Diagram

```
┌─────────────────────────────────────────────────────┐
│              Internet Users                          │
└───────────────────┬─────────────────────────────────┘
                    │
      DNS: nchrecruitpro.neocodehub.com
                    │
                    ▼
┌──────────────────────────────────────────────────────┐
│            OVH VPS Server (12GB RAM, 6 vCPU)        │
│                                                      │
│  ┌────────────────────────────────────────────────┐ │
│  │  Nginx (Port 80/443) - Host Process           │ │
│  │  SSL: Let's Encrypt                            │ │
│  └────────────────┬───────────────────────────────┘ │
│                   │                                  │
│                   ▼                                  │
│  ┌────────────────────────────────────────────────┐ │
│  │  DOCKER NETWORK                                │ │
│  │                                                │ │
│  │  ┌──────────────────────────────────────────┐ │ │
│  │  │  Next.js App (Port 3000)                 │ │ │
│  │  │  Main Application                        │ │ │
│  │  └──────────────────────────────────────────┘ │ │
│  │           ↓       ↓       ↓       ↓          │ │
│  │  ┌────────┐ ┌────────┐ ┌────────┐ ┌───────┐ │ │
│  │  │LinkedIn│ │JobSpy  │ │API Lead│ │Simple │ │ │
│  │  │:5004   │ │:5002   │ │Gen     │ │JobSpy │ │ │
│  │  │        │ │        │ │:5001   │ │:5003  │ │ │
│  │  └────────┘ └────────┘ └────────┘ └───────┘ │ │
│  │                    ↓                          │ │
│  │             ┌─────────────┐                   │ │
│  │             │  Crawl4AI   │                   │ │
│  │             │  :11235     │                   │ │
│  │             └─────────────┘                   │ │
│  └────────────────┬──────────────────────────────┘ │
│                   │                                 │
│                   ▼                                 │
│  ┌─────────────────────────────────────────────┐   │
│  │  PostgreSQL (Port 5432) - Host Process      │   │
│  │  Database: recruitment_platform             │   │
│  │  User: recruitpro                           │   │
│  └─────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Services Breakdown

| Service | Port | Type | RAM | CPU | Purpose |
|---------|------|------|-----|-----|---------|
| **Next.js App** | 3000 | Container | 1.5GB | 1.0 | Main web application |
| **LinkedIn Crawler** | 5004 | Container | 300MB | 0.3 | LinkedIn data scraping |
| **JobSpy Service** | 5002 | Container | 400MB | 0.4 | Multi-platform job aggregation |
| **API Lead Gen** | 5001 | Container | 500MB | 0.5 | Lead generation from Reddit/APIs |
| **Simple JobSpy** | 5003 | Container | 250MB | 0.2 | Lightweight job search |
| **Crawl4AI** | 11235 | Container | 1.0GB | 0.5 | AI-powered web scraping |
| **Nginx** | 80/443 | Host | 50MB | 0.2 | Reverse proxy + SSL |
| **PostgreSQL** | 5432 | Host | 3.0GB | 1.5 | Database |
| **TOTAL** | - | - | **~9GB** | **5.7** | **Buffer: 3GB RAM, 0.3 CPU** |

### Why This Stack?
- **Docker:** Isolated microservices, easy scaling, portable
- **Nginx:** High performance reverse proxy (better than Apache)
- **PostgreSQL:** Persistent data on host (survives container restarts)
- **Microservices:** Each crawler runs independently
- **Let's Encrypt:** Free auto-renewing SSL certificates

### Key Features
✅ **6 Docker Containers** - Isolated services
✅ **Complete Lead Generation** - LinkedIn, Job boards, Reddit
✅ **AI-Powered Scraping** - Crawl4AI for intelligent data extraction
✅ **Production-Ready** - Health checks, auto-restart, logging
✅ **Secure** - HTTPS, firewalled, isolated network
✅ **Scalable** - Can add more crawler instances easily

---

## Step-by-Step Deployment

### Phase 1: Prepare Local Repository

#### 1.1 Commit Production Files

```bash
cd /Users/abhisheksharma/work/recruitment-platform

# Check what's changed
git status

# Add new production files
git add docker-compose.prod.yml .env.production.example next.config.mjs
git commit -m "Add production Docker and Nginx configuration"
git push origin main
```

#### 1.2 Verify Files Pushed

```bash
# Ensure these files exist in your repo:
# - docker-compose.prod.yml
# - Dockerfile
# - .env.production.example
# - next.config.mjs (with output: 'standalone')
```

---

### Phase 2: Server Initial Setup

#### 2.1 SSH into Server

```bash
ssh ubuntu@148.113.196.149
```

#### 2.2 Install Docker

```bash
# Install Docker using official script
curl -fsSL https://get.docker.com | sudo sh

# Add ubuntu user to docker group (avoid sudo)
sudo usermod -aG docker ubuntu

# Verify installation
docker --version

# IMPORTANT: Logout and login again for group changes
exit
ssh ubuntu@148.113.196.149
```

#### 2.3 Install Docker Compose (if not included)

```bash
# Check if docker compose is available
docker compose version

# If not available, install plugin
sudo apt-get update
sudo apt-get install -y docker-compose-plugin

# Verify
docker compose version
```

#### 2.4 Install Nginx

```bash
# Update package list
sudo apt-get update

# Install Nginx
sudo apt-get install -y nginx

# Start and enable Nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Check status
sudo systemctl status nginx

# Check Nginx version
nginx -v
```

#### 2.5 Stop Apache (if running)

```bash
# Stop Apache if it was installed
sudo systemctl stop apache2 2>/dev/null || true
sudo systemctl disable apache2 2>/dev/null || true
```

---

### Phase 3: Application Deployment

#### 3.1 Clone Repository

```bash
# Navigate to home directory
cd ~

# Clone your repository (replace with your actual repo)
git clone https://github.com/YOUR_USERNAME/recruitment-platform.git

# Navigate to app directory
cd recruitment-platform
```

#### 3.2 Create Production Environment File

```bash
# Create .env.production file
nano .env.production
```

**Paste the following (update with your actual values):**

```env
# Database Password
DB_PASSWORD=Intruder@1973

# Application URL
NEXTAUTH_URL=https://nchrecruitpro.neocodehub.com

# NextAuth Secret (generate with: openssl rand -base64 32)
NEXTAUTH_SECRET=your_generated_secret_here

# Gemini AI API Key
GEMINI_API_KEY=your_gemini_api_key

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# SMTP Configuration (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password
SMTP_FROM=noreply@neocodehub.com
```

**Save:** Press `Ctrl+O`, then `Enter`, then `Ctrl+X`

**Generate NEXTAUTH_SECRET:**
```bash
openssl rand -base64 32
```

#### 3.3 Build and Start Docker Container

```bash
# Build the Docker image and start container
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# This will:
# 1. Build Next.js app inside Docker
# 2. Create optimized production build
# 3. Start container on port 3000
# 4. Run in detached mode (-d)
```

#### 3.4 Verify Container is Running

```bash
# Check running containers
docker ps

# You should see: recruitment-platform

# Check logs (wait for "ready on 0.0.0.0:3000")
docker logs -f recruitment-platform

# Press Ctrl+C to exit logs
```

**Expected output:**
```
▲ Next.js 14.x.x
- Local:        http://localhost:3000
- Network:      http://0.0.0.0:3000

✓ Ready in Xms
```

#### 3.5 Test Container Locally

```bash
# Test if app responds
curl http://localhost:3000

# Should return HTML content
```

---

### Phase 4: Configure Nginx Reverse Proxy

#### 4.1 Create Nginx Configuration

```bash
sudo nano /etc/nginx/sites-available/nchrecruitpro.neocodehub.com
```

**Paste this configuration:**

```nginx
# Upstream definition for load balancing (future-proof)
upstream recruitment_app {
    server 127.0.0.1:3000;
    keepalive 64;
}

# HTTP Server (will redirect to HTTPS after SSL setup)
server {
    listen 80;
    listen [::]:80;
    server_name nchrecruitpro.neocodehub.com;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Logging
    access_log /var/log/nginx/nchrecruitpro-access.log;
    error_log /var/log/nginx/nchrecruitpro-error.log;

    # Client upload size (for resume uploads)
    client_max_body_size 50M;

    # Proxy settings
    location / {
        proxy_pass http://recruitment_app;
        proxy_http_version 1.1;

        # WebSocket support
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';

        # Standard proxy headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Disable buffering for real-time features
        proxy_buffering off;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check endpoint
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }
}
```

**Save:** Press `Ctrl+O`, then `Enter`, then `Ctrl+X`

#### 4.2 Enable Site Configuration

```bash
# Create symbolic link to enable site
sudo ln -s /etc/nginx/sites-available/nchrecruitpro.neocodehub.com /etc/nginx/sites-enabled/

# Remove default site (optional)
sudo rm -f /etc/nginx/sites-enabled/default

# Test Nginx configuration
sudo nginx -t

# Should output: "syntax is ok" and "test is successful"
```

#### 4.3 Reload Nginx

```bash
# Reload Nginx to apply changes
sudo systemctl reload nginx

# Check Nginx status
sudo systemctl status nginx
```

#### 4.4 Configure Firewall

```bash
# Allow HTTP and HTTPS traffic
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Check firewall status
sudo ufw status
```

---

### Phase 5: DNS Configuration

#### 5.1 Add DNS Record

Go to your domain registrar where **neocodehub.com** is hosted (GoDaddy, Namecheap, Cloudflare, etc.)

**Add A Record:**

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | nchrecruitpro | 148.113.196.149 | 300 (5 min) |

**Save the DNS record**

#### 5.2 Wait for DNS Propagation

```bash
# Wait 5-10 minutes, then test DNS
dig nchrecruitpro.neocodehub.com

# Or use nslookup
nslookup nchrecruitpro.neocodehub.com

# Expected output should show: 148.113.196.149
```

#### 5.3 Test HTTP Access

```bash
# Test from server
curl -I http://nchrecruitpro.neocodehub.com

# Should return HTTP 200 OK
```

**Open in browser:** http://nchrecruitpro.neocodehub.com
(Not secure yet - we'll add SSL next)

---

### Phase 6: SSL Certificate Setup

#### 6.1 Install Certbot

```bash
# Install Certbot and Nginx plugin
sudo apt-get update
sudo apt-get install -y certbot python3-certbot-nginx
```

#### 6.2 Obtain SSL Certificate

```bash
# Get certificate for your domain
sudo certbot --nginx -d nchrecruitpro.neocodehub.com
```

**Follow the prompts:**
1. Enter email address: `your-email@example.com`
2. Agree to Terms of Service: `Y`
3. Share email with EFF: `N` (optional)
4. Redirect HTTP to HTTPS: `2` (Select option 2 - Redirect)

**Certbot will automatically:**
- Obtain SSL certificate from Let's Encrypt
- Modify your Nginx config to use SSL
- Set up automatic renewal

#### 6.3 Test Auto-Renewal

```bash
# Test certificate renewal (dry run)
sudo certbot renew --dry-run

# Should output: "Congratulations, all simulated renewals succeeded"
```

#### 6.4 Verify HTTPS

**Open in browser:** https://nchrecruitpro.neocodehub.com

✅ **You should see a secure padlock icon!**

```bash
# Test HTTPS from command line
curl -I https://nchrecruitpro.neocodehub.com

# Should return: HTTP/2 200
```

---

## Deployment Management

### Updating Application (After Code Changes)

#### On Your Mac (Local)
```bash
cd /Users/abhisheksharma/work/recruitment-platform

# Make your code changes
git add .
git commit -m "Your changes description"
git push origin main
```

#### On Server
```bash
ssh ubuntu@148.113.196.149
cd ~/recruitment-platform

# FAST redeploy (app-only — the usual case; pulls, rebuilds and restarts
# ONLY the Next.js app; crawlers/crawl4ai keep running untouched):
./deploy.sh

# If crawler code changed:
./deploy.sh crawlers

# Full stack rebuild (rare — compose/env/infra changes):
./deploy.sh full

# Follow logs to ensure successful restart
docker logs -f recruitment-platform-app
```

> **Why redeploys used to be slow:** `up -d --build` rebuilt all five images on
> every deploy — including four separate builds of the identical crawlers
> Dockerfile — and restarted every container. The crawler services now share one
> image (`recruitment-crawlers:latest`, built once), npm/pip use BuildKit cache
> mounts, and `deploy.sh` defaults to the app-only path.

### Quick Restart (No Code Changes)

```bash
# Restart container
docker compose -f docker-compose.prod.yml restart

# Or restart just the app
docker restart recruitment-platform
```

### Environment Variable Updates

```bash
# Edit environment file
nano ~/recruitment-platform/.env.production

# Restart container to pick up changes
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

---

## Monitoring & Logs

### Docker Logs

```bash
# View real-time logs
docker logs -f recruitment-platform

# View last 100 lines
docker logs --tail 100 recruitment-platform

# View logs since 1 hour ago
docker logs --since 1h recruitment-platform
```

### Nginx Logs

```bash
# Access logs
sudo tail -f /var/log/nginx/nchrecruitpro-access.log

# Error logs
sudo tail -f /var/log/nginx/nchrecruitpro-error.log

# View last 50 lines
sudo tail -n 50 /var/log/nginx/nchrecruitpro-error.log
```

### System Resources

```bash
# Container resource usage
docker stats recruitment-platform

# All containers
docker stats

# System resources
htop

# Disk usage
df -h

# Docker disk usage
docker system df
```

### Health Checks

```bash
# Check if container is running
docker ps | grep recruitment-platform

# Check Nginx status
sudo systemctl status nginx

# Test application endpoint
curl http://localhost:3000

# Test Nginx proxy
curl https://nchrecruitpro.neocodehub.com
```

---

## Troubleshooting

### Container Won't Start

```bash
# Check container status
docker ps -a

# View error logs
docker logs recruitment-platform

# Common issues:
# 1. Port 3000 already in use
sudo lsof -i :3000

# 2. Database connection failed
# Check DATABASE_URL in .env.production

# 3. Build errors
# Check build logs
docker compose -f docker-compose.prod.yml build
```

### Nginx 502 Bad Gateway

```bash
# Check if container is running
docker ps | grep recruitment-platform

# Check if app is responding
curl http://localhost:3000

# Check Nginx error logs
sudo tail -f /var/log/nginx/nchrecruitpro-error.log

# Restart Nginx
sudo systemctl restart nginx
```

### SSL Certificate Issues

```bash
# Check certificate status
sudo certbot certificates

# Renew certificate manually
sudo certbot renew

# Check Nginx SSL config
sudo nginx -t
```

### Database Connection Issues

```bash
# Test PostgreSQL connection from container
docker exec -it recruitment-platform sh
# Inside container:
wget --spider http://host.docker.internal:5432

# Test from host
sudo -u postgres psql -d recruitment_platform -c "SELECT 1;"

# Check PostgreSQL is running
sudo systemctl status postgresql
```

### DNS Not Resolving

```bash
# Check DNS propagation
dig nchrecruitpro.neocodehub.com

# Test from different DNS server
dig @8.8.8.8 nchrecruitpro.neocodehub.com

# Clear local DNS cache (on your Mac)
sudo dscacheutil -flushcache
```

### High Memory Usage

```bash
# Check container memory
docker stats recruitment-platform

# Restart container to free memory
docker restart recruitment-platform

# Clean unused Docker resources
docker system prune -a
```

---

## Security Hardening

### 1. Firewall Configuration

```bash
# Check current rules
sudo ufw status numbered

# Allow only necessary ports
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP'
sudo ufw allow 443/tcp comment 'HTTPS'

# Enable firewall
sudo ufw enable
```

### 2. Fail2ban for SSH Protection

```bash
# Install fail2ban
sudo apt-get install -y fail2ban

# Configure
sudo nano /etc/fail2ban/jail.local
```

**Add:**
```ini
[sshd]
enabled = true
port = 22
maxretry = 3
bantime = 3600
```

```bash
# Restart fail2ban
sudo systemctl restart fail2ban

# Check status
sudo fail2ban-client status sshd
```

### 3. Disable Root SSH Login

```bash
sudo nano /etc/ssh/sshd_config
```

**Change:**
```
PermitRootLogin no
PasswordAuthentication no  # Use SSH keys only
```

```bash
sudo systemctl restart sshd
```

### 4. Docker Security

```bash
# Run containers as non-root (already configured in Dockerfile)

# Limit container resources
docker update --memory="1g" --cpus="1" recruitment-platform

# Regular security updates
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

### 5. Hide Nginx Version

```bash
sudo nano /etc/nginx/nginx.conf
```

**Add in http block:**
```nginx
server_tokens off;
```

```bash
sudo systemctl reload nginx
```

---

## Backup & Recovery

### Database Backups

#### Manual Backup
```bash
# Create backup
sudo -u postgres pg_dump -Fc recruitment_platform > ~/backups/db_$(date +%Y%m%d_%H%M%S).dump

# Compress backup
gzip ~/backups/db_$(date +%Y%m%d_%H%M%S).dump
```

#### Automated Daily Backups

```bash
# Create backup script
nano ~/backup-db.sh
```

**Add:**
```bash
#!/bin/bash
BACKUP_DIR="$HOME/backups"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="recruitment_platform"

mkdir -p $BACKUP_DIR

# Create backup
sudo -u postgres pg_dump -Fc $DB_NAME > $BACKUP_DIR/db_${DATE}.dump

# Compress
gzip $BACKUP_DIR/db_${DATE}.dump

# Keep only last 30 days
find $BACKUP_DIR -name "*.dump.gz" -mtime +30 -delete

echo "$(date): Backup completed - db_${DATE}.dump.gz"
```

```bash
# Make executable
chmod +x ~/backup-db.sh

# Schedule daily at 2 AM
crontab -e

# Add line:
0 2 * * * /home/ubuntu/backup-db.sh >> /home/ubuntu/backups/backup.log 2>&1
```

#### Restore from Backup

```bash
# Stop application
docker compose -f docker-compose.prod.yml down

# Restore database
gunzip -c ~/backups/db_20240104_020000.dump.gz | sudo -u postgres pg_restore -d recruitment_platform --clean

# Start application
docker compose -f docker-compose.prod.yml up -d
```

### Application Backups

```bash
# Backup entire application directory
tar -czf ~/backups/app_$(date +%Y%m%d).tar.gz ~/recruitment-platform

# Restore
tar -xzf ~/backups/app_20240104.tar.gz -C ~/
```

---

## Quick Reference Commands

### Docker Commands
```bash
# Start application
docker compose -f docker-compose.prod.yml up -d

# Stop application
docker compose -f docker-compose.prod.yml down

# Restart application
docker compose -f docker-compose.prod.yml restart

# View logs
docker logs -f recruitment-platform

# Rebuild and restart
docker compose -f docker-compose.prod.yml up -d --build

# Shell into container
docker exec -it recruitment-platform sh

# View resource usage
docker stats
```

### Nginx Commands
```bash
# Test configuration
sudo nginx -t

# Reload Nginx (graceful)
sudo systemctl reload nginx

# Restart Nginx
sudo systemctl restart nginx

# Check status
sudo systemctl status nginx

# View access logs
sudo tail -f /var/log/nginx/nchrecruitpro-access.log

# View error logs
sudo tail -f /var/log/nginx/nchrecruitpro-error.log
```

### SSL/Certbot Commands
```bash
# Renew all certificates
sudo certbot renew

# Renew specific certificate
sudo certbot renew --cert-name nchrecruitpro.neocodehub.com

# List certificates
sudo certbot certificates

# Test renewal
sudo certbot renew --dry-run
```

### System Commands
```bash
# Check disk space
df -h

# Check memory
free -h

# Check running processes
htop

# Check port usage
sudo lsof -i :3000
sudo lsof -i :80
sudo lsof -i :443

# Check firewall
sudo ufw status
```

---

## Performance Optimization

### 1. Enable Nginx Caching

```bash
sudo nano /etc/nginx/sites-available/nchrecruitpro.neocodehub.com
```

**Add before server block:**
```nginx
# Cache configuration
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=app_cache:10m max_size=1g inactive=60m use_temp_path=off;
```

**Inside location / block:**
```nginx
# Enable caching for static assets
location ~* \.(jpg|jpeg|png|gif|ico|css|js|svg|woff|woff2|ttf|eot)$ {
    proxy_pass http://recruitment_app;
    proxy_cache app_cache;
    proxy_cache_valid 200 60m;
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### 2. Gzip Compression

```bash
sudo nano /etc/nginx/nginx.conf
```

**Add in http block:**
```nginx
# Gzip compression
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css text/xml text/javascript
           application/json application/javascript application/xml+rss
           application/rss+xml font/truetype font/opentype
           application/vnd.ms-fontobject image/svg+xml;
```

### 3. Docker Resource Limits

```bash
# Limit container resources
docker update --memory="2g" --cpus="2" recruitment-platform
```

---

## Monitoring Setup (Optional)

### Basic Uptime Monitoring

```bash
# Install monitoring tools
sudo apt-get install -y htop iotop nethogs

# Use htop for real-time monitoring
htop
```

### Log Monitoring with Logrotate

```bash
# Configure log rotation
sudo nano /etc/logrotate.d/nginx
```

**Ensure:**
```
/var/log/nginx/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data adm
    sharedscripts
    postrotate
        [ -f /var/run/nginx.pid ] && kill -USR1 `cat /var/run/nginx.pid`
    endscript
}
```

---

## Production Checklist

Before going live, verify:

### Infrastructure
- [ ] Server has sufficient resources (CPU, RAM, Disk)
- [ ] Firewall configured (ports 22, 80, 443 only)
- [ ] SSH key authentication enabled
- [ ] Fail2ban configured for SSH protection
- [ ] PostgreSQL optimized for production

### Application
- [ ] Docker container running successfully
- [ ] Environment variables correctly set
- [ ] Database connected and migrated
- [ ] Application accessible on port 3000

### Web Server
- [ ] Nginx installed and running
- [ ] Virtual host configured correctly
- [ ] Nginx test passes (`nginx -t`)
- [ ] Access and error logs working

### DNS & SSL
- [ ] DNS A record pointing to server IP
- [ ] DNS propagated (check with `dig`)
- [ ] SSL certificate installed
- [ ] HTTPS working with valid certificate
- [ ] HTTP redirects to HTTPS
- [ ] Auto-renewal configured

### Security
- [ ] Firewall enabled
- [ ] Fail2ban running
- [ ] Root login disabled
- [ ] Strong passwords used
- [ ] SSL certificate valid
- [ ] Security headers configured

### Backups
- [ ] Database backup script created
- [ ] Backup cron job scheduled
- [ ] Backup tested and verified
- [ ] Offsite backup configured (optional)

### Monitoring
- [ ] Application logs accessible
- [ ] Nginx logs accessible
- [ ] Uptime monitoring configured (optional)
- [ ] Alert system configured (optional)

---

## Support & Resources

### Documentation
- [Docker Documentation](https://docs.docker.com/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

### Useful Tools
- DNS Checker: https://dnschecker.org/
- SSL Checker: https://www.sslshopper.com/ssl-checker.html
- Nginx Config Generator: https://www.digitalocean.com/community/tools/nginx

---

## Conclusion

Your application should now be running at:
**https://nchrecruitpro.neocodehub.com**

For issues or questions, check the [Troubleshooting](#troubleshooting) section first.

**Created:** 2026-01-04
**Last Updated:** 2026-01-04
