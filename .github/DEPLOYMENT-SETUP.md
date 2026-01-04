# GitHub Actions Deployment Setup

## 📋 Required GitHub Secrets

To enable automatic CI/CD deployment, you need to add the following secrets to your GitHub repository.

### How to Add Secrets

1. Go to your GitHub repository
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Add each secret below

---

## 🔑 Required Secrets

### 1. SSH_PRIVATE_KEY

Your SSH private key for server access.

**How to generate:**
```bash
# On your local machine
ssh-keygen -t ed25519 -C "deployment@recruitment-platform" -f ~/.ssh/deployment_key

# Copy private key
cat ~/.ssh/deployment_key
```

**Add to GitHub Secret:**
- Name: `SSH_PRIVATE_KEY`
- Value: Entire content of the private key (including `-----BEGIN OPENSSH PRIVATE KEY-----` and `-----END OPENSSH PRIVATE KEY-----`)

**Add public key to server:**
```bash
# Copy public key
cat ~/.ssh/deployment_key.pub

# On server
ssh deployment@YOUR_SERVER_IP
mkdir -p ~/.ssh
nano ~/.ssh/authorized_keys
# Paste the public key and save
chmod 600 ~/.ssh/authorized_keys
```

---

### 2. SERVER_HOST

Your server's IP address or domain.

**Example:**
```
123.45.67.89
```
or
```
server.yourdomain.com
```

**Add to GitHub Secret:**
- Name: `SERVER_HOST`
- Value: Your server IP or hostname

---

### 3. SERVER_USER

Username for SSH access (usually `deployment`).

**Add to GitHub Secret:**
- Name: `SERVER_USER`
- Value: `deployment` (or the username created during server setup)

---

### 4. DATABASE_URL

PostgreSQL connection string.

**Format:**
```
postgresql://username:password@host:port/database
```

**Example:**
```
postgresql://recruitpro:my_secure_password_123@localhost:5432/recruitment_platform
```

**Add to GitHub Secret:**
- Name: `DATABASE_URL`
- Value: Your PostgreSQL connection string

---

### 5. GEMINI_API_KEY

Your Google Gemini API key for AI features.

**How to get:**
1. Go to https://makersuite.google.com/app/apikey
2. Create a new API key
3. Copy the key

**Add to GitHub Secret:**
- Name: `GEMINI_API_KEY`
- Value: Your Gemini API key

---

### 6. CLOUDINARY_CLOUD_NAME

Your Cloudinary cloud name.

**How to get:**
1. Sign up at https://cloudinary.com (free tier available)
2. Go to Dashboard
3. Find "Cloud name"

**Add to GitHub Secret:**
- Name: `CLOUDINARY_CLOUD_NAME`
- Value: Your Cloudinary cloud name

---

### 7. CLOUDINARY_API_KEY

Your Cloudinary API key.

**How to get:**
1. Go to Cloudinary Dashboard
2. Find "API Key" under Account Details

**Add to GitHub Secret:**
- Name: `CLOUDINARY_API_KEY`
- Value: Your Cloudinary API key

---

### 8. CLOUDINARY_API_SECRET

Your Cloudinary API secret.

**How to get:**
1. Go to Cloudinary Dashboard
2. Find "API Secret" under Account Details (click "Reveal")

**Add to GitHub Secret:**
- Name: `CLOUDINARY_API_SECRET`
- Value: Your Cloudinary API secret

---

## ✅ Verify Secrets

After adding all secrets, you should have 8 secrets:

- [x] SSH_PRIVATE_KEY
- [x] SERVER_HOST
- [x] SERVER_USER
- [x] DATABASE_URL
- [x] GEMINI_API_KEY
- [x] CLOUDINARY_CLOUD_NAME
- [x] CLOUDINARY_API_KEY
- [x] CLOUDINARY_API_SECRET

---

## 🚀 Test Deployment

Once all secrets are added:

1. Make a small change to your code
2. Commit and push to `main` branch:
   ```bash
   git add .
   git commit -m "Test deployment"
   git push origin main
   ```
3. Go to **Actions** tab in GitHub
4. Watch the deployment workflow run
5. If successful, check your server: `ssh deployment@SERVER_IP 'pm2 status'`

---

## 🔒 Security Best Practices

1. **Never commit secrets** to your repository
2. **Rotate keys regularly** (every 90 days)
3. **Use strong passwords** for database (at least 16 characters)
4. **Limit SSH key access** - use deployment-specific keys
5. **Enable 2FA** on GitHub account
6. **Review secret access logs** periodically

---

## 🐛 Troubleshooting

### Deployment fails with "Permission denied"

**Solution:** Check that public key is added to server:
```bash
ssh deployment@SERVER_IP
cat ~/.ssh/authorized_keys
```

### Deployment fails with "Connection refused"

**Solution:** Check SSH_PRIVATE_KEY format - should include BEGIN/END lines

### Database connection fails

**Solution:**
1. Check DATABASE_URL format
2. Verify PostgreSQL is running on server: `sudo systemctl status postgresql`
3. Check firewall allows local connections

### Build fails

**Solution:** Check that all required secrets are added and values are correct

---

## 📚 Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [GitHub Secrets Documentation](https://docs.github.com/en/actions/security-guides/encrypted-secrets)
- [SSH Key Generation Guide](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent)

---

## 🎯 Quick Reference

### Generate Secure Passwords

```bash
# Generate random password
openssl rand -base64 32

# Generate JWT secret
openssl rand -hex 32
```

### Test SSH Connection

```bash
# Test SSH connection with deployment key
ssh -i ~/.ssh/deployment_key deployment@YOUR_SERVER_IP
```

### View Deployment Logs

```bash
# On GitHub
Go to Actions tab → Click on latest workflow run → View logs

# On Server
ssh deployment@SERVER_IP 'pm2 logs recruitment-platform --lines 50'
```

---

**Need help?** Check the main [DEPLOYMENT-GUIDE.md](../DEPLOYMENT-GUIDE.md) for detailed instructions.
