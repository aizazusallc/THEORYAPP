# Admin Panel Hosting Guide

This guide covers deploying the Theory Test Ireland admin dashboard.

---

## Table of Contents

1. [Build the Admin Panel](#build-the-admin-panel)
2. [Option 1: Deploy to Vercel](#option-1-deploy-to-vercel-recommended)
3. [Option 2: Deploy to Netlify](#option-2-deploy-to-netlify)
4. [Option 3: Self-Host on VPS](#option-3-self-host-on-vps)
5. [Configure Custom Domain](#configure-custom-domain)
6. [Environment Variables](#environment-variables)
7. [Security Considerations](#security-considerations)

---

## Build the Admin Panel

### 1. Install Dependencies

```bash
cd admin-panel
npm install
# or
yarn install
```

### 2. Configure Environment

Create `.env` file:
```
VITE_API_URL=https://api.yourdomain.com
```

### 3. Build for Production

```bash
npm run build
# or
yarn build
```

This creates a `dist` folder with static files.

---

## Option 1: Deploy to Vercel (Recommended)

Vercel offers the easiest deployment with automatic HTTPS and global CDN.

### Step 1: Install Vercel CLI

```bash
npm install -g vercel
```

### Step 2: Login

```bash
vercel login
```

### Step 3: Deploy

```bash
cd admin-panel
vercel
```

Follow the prompts:
- Set up and deploy? **Y**
- Which scope? **Your account**
- Link to existing project? **N**
- Project name? **theory-test-admin**
- Directory? **./dist** (or let it auto-detect)

### Step 4: Set Environment Variables

```bash
vercel env add VITE_API_URL
# Enter: https://api.yourdomain.com
# Select: Production, Preview, Development
```

### Step 5: Deploy to Production

```bash
vercel --prod
```

### Custom Domain on Vercel

1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Select your project
3. Go to Settings → Domains
4. Add your domain: `admin.yourdomain.com`
5. Update DNS records as instructed

---

## Option 2: Deploy to Netlify

### Step 1: Create Netlify Account

Go to [netlify.com](https://netlify.com) and sign up.

### Step 2: Install Netlify CLI

```bash
npm install -g netlify-cli
netlify login
```

### Step 3: Deploy

```bash
cd admin-panel
npm run build
netlify deploy --prod --dir=dist
```

### Step 4: Set Environment Variables

1. Go to Netlify dashboard
2. Select your site
3. Site settings → Environment variables
4. Add `VITE_API_URL` = `https://api.yourdomain.com`

### Handle Client-Side Routing

Create `public/_redirects`:
```
/*    /index.html   200
```

Or create `netlify.toml`:
```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## Option 3: Self-Host on VPS

### Using Nginx

#### Step 1: Install Nginx

```bash
sudo apt update
sudo apt install nginx -y
```

#### Step 2: Upload Build Files

```bash
# From your local machine
scp -r dist/* root@your-server:/var/www/admin
```

#### Step 3: Configure Nginx

Create `/etc/nginx/sites-available/admin`:

```nginx
server {
    listen 80;
    server_name admin.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name admin.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/admin.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/admin.yourdomain.com/privkey.pem;

    root /var/www/admin;
    index index.html;

    # Handle client-side routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
}
```

#### Step 4: Enable Site

```bash
sudo ln -s /etc/nginx/sites-available/admin /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### Step 5: Get SSL Certificate

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d admin.yourdomain.com
```

### Using Docker

Create `Dockerfile` in admin-panel:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Create `nginx.conf`:

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Build and run:

```bash
docker build -t theory-test-admin .
docker run -d -p 3001:80 theory-test-admin
```

---

## Configure Custom Domain

### DNS Configuration

Add these DNS records for your domain:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | admin | Your server IP | 300 |
| CNAME | admin | your-vercel-url.vercel.app | 300 |

### SSL Certificate

**Vercel/Netlify:** Automatic SSL included.

**Self-hosted:**
```bash
sudo certbot certonly --nginx -d admin.yourdomain.com
```

---

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|--------|
| `VITE_API_URL` | Backend API URL | `https://api.yourdomain.com` |

### Setting Variables by Platform

**Vercel:**
```bash
vercel env add VITE_API_URL
```

**Netlify:**
Site settings → Environment variables

**Self-hosted:**
Set before building:
```bash
export VITE_API_URL=https://api.yourdomain.com
npm run build
```

---

## Security Considerations

### 1. Restrict Access

The admin panel should only be accessible to authorized users. Consider:

- **IP Whitelisting:** Restrict access to specific IP addresses
- **VPN:** Require VPN connection to access admin
- **Basic Auth:** Add HTTP basic authentication as extra layer

### 2. IP Whitelisting with Nginx

```nginx
location / {
    # Allow specific IPs
    allow 1.2.3.4;
    allow 5.6.7.8;
    deny all;
    
    try_files $uri $uri/ /index.html;
}
```

### 3. Basic Auth with Nginx

```bash
# Create password file
sudo htpasswd -c /etc/nginx/.htpasswd admin

# Add to nginx config
location / {
    auth_basic "Admin Access";
    auth_basic_user_file /etc/nginx/.htpasswd;
    try_files $uri $uri/ /index.html;
}
```

### 4. Content Security Policy

Add to nginx:

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.yourdomain.com;" always;
```

---

## Updating the Admin Panel

### Vercel

```bash
cd admin-panel
vercel --prod
```

### Netlify

```bash
npm run build
netlify deploy --prod --dir=dist
```

### Self-hosted

```bash
# Build locally
npm run build

# Upload to server
scp -r dist/* root@your-server:/var/www/admin

# Or with rsync
rsync -avz --delete dist/ root@your-server:/var/www/admin/
```

---

## Troubleshooting

### Blank page after deployment

**Cause:** Client-side routing not configured.

**Solution:** Ensure fallback to index.html is configured (see platform-specific instructions above).

### API calls failing

**Cause:** CORS or wrong API URL.

**Solutions:**
1. Check `VITE_API_URL` is correct
2. Ensure backend allows CORS from admin domain
3. Check browser console for specific errors

### Changes not appearing

**Cause:** Browser caching.

**Solutions:**
1. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
2. Clear browser cache
3. Check deployment actually completed

### SSL certificate errors

**Cause:** Certificate expired or misconfigured.

**Solution:**
```bash
sudo certbot renew
sudo systemctl reload nginx
```
