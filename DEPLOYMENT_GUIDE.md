# Theory Test Ireland - Deployment & Configuration Guide

This comprehensive guide covers everything you need to deploy and configure the Theory Test Ireland app for production.

---

## Table of Contents

1. [Overview](#overview)
2. [Required API Keys & Where to Get Them](#required-api-keys--where-to-get-them)
3. [Backend Deployment (VPS with Docker)](#backend-deployment-vps-with-docker)
4. [Database Setup (MongoDB Atlas)](#database-setup-mongodb-atlas)
5. [Admin Dashboard Deployment](#admin-dashboard-deployment)
6. [Mobile App Configuration](#mobile-app-configuration)
7. [Publishing to App Stores](#publishing-to-app-stores)
8. [Environment Variables Reference](#environment-variables-reference)

---

## Overview

The application consists of three main components:

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Mobile App** | Expo (React Native) | iOS & Android app for users |
| **Backend API** | FastAPI + Python | REST API, authentication, data management |
| **Admin Dashboard** | React + Vite | Web interface for content management |
| **Database** | MongoDB | Data storage |

---

## Required API Keys & Where to Get Them

### 1. MongoDB Atlas (Required)
**What it's for:** Cloud-hosted database for storing users, questions, progress, etc.

**Where to get it:**
1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a free account
3. Create a new cluster (M0 Free Tier is fine for starting)
4. Click "Connect" → "Connect your application"
5. Copy the connection string

**Format:**
```
mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/<dbname>?retryWrites=true&w=majority
```

**Where to put it:**
- Backend: `/app/backend/.env` → `MONGO_URL=<your_connection_string>`

---

### 2. OneSignal (Required for Push Notifications)
**What it's for:** Sending push notifications to users.

**Where to get it:**
1. Go to [OneSignal](https://onesignal.com)
2. Create a free account
3. Create a new app
4. Configure iOS and Android platforms
5. Get your credentials:
   - **App ID**: Found in Settings → Keys & IDs
   - **REST API Key**: Found in Settings → Keys & IDs

**Where to put it:**
- Backend: `/app/backend/.env`
  ```
  ONESIGNAL_APP_ID=<your_app_id>
  ONESIGNAL_API_KEY=<your_rest_api_key>
  ```
- Mobile App: `/app/frontend/app.json`
  ```json
  "plugins": [
    ["onesignal-expo-plugin", {
      "mode": "production",
      "devTeam": "YOUR_APPLE_DEVELOPER_TEAM_ID"
    }]
  ]
  ```

---

### 3. Resend (Required for Email Notifications)
**What it's for:** Sending welcome emails and subscription confirmations.

**Where to get it:**
1. Go to [Resend](https://resend.com)
2. Create a free account (100 emails/day free)
3. Verify your domain or use their sandbox
4. Get your API key from the dashboard

**Where to put it:**
- Backend: `/app/backend/.env`
  ```
  RESEND_API_KEY=re_xxxxxxxxxxxxx
  FROM_EMAIL=noreply@yourdomain.com
  ```

---

### 4. Apple Developer Account (Required for iOS)
**What it's for:** Publishing to App Store, In-App Purchases, Push Notifications.

**Where to get it:**
1. Go to [Apple Developer](https://developer.apple.com)
2. Enroll in Apple Developer Program ($99/year)
3. Create App ID for your app
4. Configure capabilities:
   - Push Notifications
   - In-App Purchase

**Credentials needed:**
- **Team ID**: Found in Membership section
- **Bundle ID**: e.g., `com.theorytest.ireland`
- **Push Notification Key (.p8 file)**: For OneSignal iOS
- **In-App Purchase Products**: Create in App Store Connect

---

### 5. Google Play Console (Required for Android)
**What it's for:** Publishing to Play Store, In-App Purchases.

**Where to get it:**
1. Go to [Google Play Console](https://play.google.com/console)
2. Create a developer account ($25 one-time fee)
3. Create your app
4. Configure:
   - Monetization → In-App Products
   - App Integrity → SHA-256 certificate fingerprint

**Credentials needed:**
- **Package Name**: e.g., `com.theorytest.ireland`
- **SHA-256 Fingerprint**: For app signing
- **Service Account JSON**: For server-side receipt validation

---

### 6. Google OAuth (Optional - for Google Sign-In)
**What it's for:** Allow users to sign in with Google.

**Where to get it:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project
3. Enable OAuth consent screen
4. Create OAuth 2.0 credentials:
   - **Web Client ID**: For backend
   - **iOS Client ID**: For iOS app
   - **Android Client ID**: For Android app

**Where to put it:**
- Backend: `/app/backend/.env`
  ```
  GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
  GOOGLE_CLIENT_SECRET=xxxxxx
  ```

---

## Backend Deployment (VPS with Docker)

### Prerequisites
- A VPS (DigitalOcean, Linode, Hostinger, AWS EC2, etc.)
- Docker and Docker Compose installed
- Domain name pointed to your VPS

### Step 1: Create Docker Files

**Dockerfile** (create in `/app/backend/`):
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY . .

# Run the application
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
```

**docker-compose.yml** (create in your server):
```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8001:8001"
    environment:
      - MONGO_URL=${MONGO_URL}
      - SECRET_KEY=${SECRET_KEY}
      - ONESIGNAL_APP_ID=${ONESIGNAL_APP_ID}
      - ONESIGNAL_API_KEY=${ONESIGNAL_API_KEY}
      - RESEND_API_KEY=${RESEND_API_KEY}
      - FROM_EMAIL=${FROM_EMAIL}
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - /etc/letsencrypt:/etc/letsencrypt
    depends_on:
      - backend
    restart: unless-stopped
```

### Step 2: Configure Nginx

**nginx.conf**:
```nginx
events {
    worker_connections 1024;
}

http {
    server {
        listen 80;
        server_name api.yourdomain.com;
        
        location / {
            return 301 https://$server_name$request_uri;
        }
    }

    server {
        listen 443 ssl;
        server_name api.yourdomain.com;

        ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

        location / {
            proxy_pass http://backend:8001;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

### Step 3: Deploy

```bash
# On your VPS
git clone <your-repo>
cd your-project

# Create .env file
cat > .env << EOF
MONGO_URL=mongodb+srv://user:pass@cluster.mongodb.net/theorytest
SECRET_KEY=your-super-secret-key-change-this
ONESIGNAL_APP_ID=your-onesignal-app-id
ONESIGNAL_API_KEY=your-onesignal-api-key
RESEND_API_KEY=re_xxxxxxxxxxxx
FROM_EMAIL=noreply@yourdomain.com
EOF

# Get SSL certificate
sudo certbot certonly --standalone -d api.yourdomain.com

# Start services
docker-compose up -d
```

---

## Database Setup (MongoDB Atlas)

### Step 1: Create Cluster
1. Log in to MongoDB Atlas
2. Create a new project: "Theory Test Ireland"
3. Build a cluster:
   - Choose M0 (Free) for development
   - Choose M10+ for production
   - Select region closest to your users

### Step 2: Configure Access
1. **Database Access**: Create a user with read/write permissions
2. **Network Access**: Add your VPS IP address (or 0.0.0.0/0 for development)

### Step 3: Get Connection String
1. Click "Connect" on your cluster
2. Choose "Connect your application"
3. Copy the connection string
4. Replace `<password>` with your database user's password

### Step 4: Initialize Database
After deploying, call these endpoints to set up initial data:

```bash
# Create admin user
curl -X POST https://api.yourdomain.com/api/setup/admin

# Seed initial categories and questions
curl -X POST https://api.yourdomain.com/api/admin/seed \
  -H "Authorization: Bearer <admin_token>"
```

---

## Admin Dashboard Deployment

### Option 1: Static Hosting (Vercel, Netlify)

**For Vercel:**
```bash
cd admin-dashboard
npm install -g vercel
vercel login
vercel --prod
```

**Environment Variables in Vercel:**
- Add `VITE_API_URL=https://api.yourdomain.com`

### Option 2: Self-hosted (Same VPS)

**Build the dashboard:**
```bash
cd admin-dashboard
yarn build
```

**Add to docker-compose.yml:**
```yaml
admin:
  image: nginx:alpine
  ports:
    - "3001:80"
  volumes:
    - ./admin-dashboard/dist:/usr/share/nginx/html
  restart: unless-stopped
```

**Configure Nginx for subdomain:**
```nginx
server {
    listen 443 ssl;
    server_name admin.yourdomain.com;
    
    ssl_certificate /etc/letsencrypt/live/admin.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/admin.yourdomain.com/privkey.pem;

    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://backend:8001;
    }
}
```

---

## Mobile App Configuration

### Update API URL

**File: `/app/frontend/.env`**
```
EXPO_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

### Configure app.json

**File: `/app/frontend/app.json`**
```json
{
  "expo": {
    "name": "Theory Test Ireland",
    "slug": "theory-test-ireland",
    "version": "1.0.0",
    "scheme": "theorytest",
    "ios": {
      "bundleIdentifier": "com.theorytest.ireland",
      "supportsTablet": true,
      "infoPlist": {
        "NSMicrophoneUsageDescription": "Listen to question audio",
        "ITSAppUsesNonExemptEncryption": false
      }
    },
    "android": {
      "package": "com.theorytest.ireland",
      "versionCode": 1,
      "permissions": [
        "RECEIVE_BOOT_COMPLETED",
        "VIBRATE"
      ]
    },
    "plugins": [
      ["onesignal-expo-plugin", {
        "mode": "production",
        "devTeam": "YOUR_APPLE_TEAM_ID"
      }]
    ]
  }
}
```

---

## Publishing to App Stores

### iOS App Store

#### Prerequisites
- Apple Developer Account ($99/year)
- Mac with Xcode (for final build)
- EAS CLI installed (`npm install -g eas-cli`)

#### Step 1: Configure EAS
```bash
cd frontend
eas login
eas build:configure
```

#### Step 2: Create eas.json
```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "production": {
      "ios": {
        "resourceClass": "m-medium"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "your@email.com",
        "ascAppId": "1234567890"
      }
    }
  }
}
```

#### Step 3: Build and Submit
```bash
# Build for iOS
eas build --platform ios --profile production

# Submit to App Store
eas submit --platform ios
```

#### Step 4: App Store Connect
1. Log in to [App Store Connect](https://appstoreconnect.apple.com)
2. Create your app listing
3. Fill in:
   - App name, subtitle, description
   - Screenshots (6.5", 5.5", 12.9" iPad)
   - Keywords, categories
   - Privacy policy URL
   - Support URL
4. Configure In-App Purchases:
   - Create "Monthly Premium" ($4.99)
   - Create "Yearly Premium" ($29.99)
5. Submit for review

---

### Google Play Store

#### Prerequisites
- Google Play Console account ($25 one-time)
- EAS CLI installed

#### Step 1: Build for Android
```bash
# Build AAB for Play Store
eas build --platform android --profile production
```

#### Step 2: Create Play Console Listing
1. Go to [Google Play Console](https://play.google.com/console)
2. Create new app
3. Fill in:
   - App name, description
   - Screenshots (phone, 7" tablet, 10" tablet)
   - Feature graphic (1024x500)
   - Privacy policy URL

#### Step 3: Configure In-App Products
1. Go to Monetization → Products → In-app products
2. Create products:
   - `monthly_premium` - €4.99 subscription
   - `yearly_premium` - €29.99 subscription
3. Set up subscription benefits

#### Step 4: Upload and Submit
```bash
# Submit to Play Store
eas submit --platform android
```

Or manually:
1. Download the `.aab` file from EAS
2. Upload to Production track in Play Console
3. Complete content rating questionnaire
4. Submit for review

---

## Environment Variables Reference

### Backend (.env)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `MONGO_URL` | ✅ | MongoDB connection string | `mongodb+srv://...` |
| `SECRET_KEY` | ✅ | JWT signing key (random 32+ chars) | `a1b2c3d4...` |
| `ONESIGNAL_APP_ID` | ⚠️ | OneSignal App ID | `xxxxxxxx-xxxx-...` |
| `ONESIGNAL_API_KEY` | ⚠️ | OneSignal REST API Key | `xxxxxxxxxxxxxxxxxx` |
| `RESEND_API_KEY` | ⚠️ | Resend API key | `re_xxxxxxxxxx` |
| `FROM_EMAIL` | ⚠️ | Email sender address | `noreply@domain.com` |
| `DB_NAME` | ❌ | Database name (default: theory_test_ireland) | `theory_test_ireland` |

### Mobile App (.env)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `EXPO_PUBLIC_BACKEND_URL` | ✅ | Backend API URL | `https://api.domain.com` |

### Admin Dashboard (.env)

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_API_URL` | ✅ | Backend API URL | `https://api.domain.com` |

---

## Quick Start Checklist

### Before Development
- [ ] Set up MongoDB Atlas cluster
- [ ] Get Resend API key (for emails)
- [ ] Get OneSignal credentials (for notifications)

### Before Publishing
- [ ] Apple Developer account enrolled
- [ ] Google Play Console account created
- [ ] VPS provisioned and configured
- [ ] SSL certificates installed
- [ ] Domain DNS configured
- [ ] All API keys added to production environment
- [ ] In-App Purchase products created in both stores
- [ ] Privacy Policy page created
- [ ] App Store screenshots prepared

### After Publishing
- [ ] Monitor crash reports
- [ ] Set up analytics
- [ ] Configure subscription webhooks for renewals/cancellations

---

## Support

For issues specific to this application:
- Check the backend logs: `docker-compose logs -f backend`
- Check MongoDB Atlas metrics
- Review OneSignal delivery reports

For Expo/React Native issues:
- [Expo Documentation](https://docs.expo.dev)
- [EAS Build Documentation](https://docs.expo.dev/build/introduction/)

---

## Default Admin Credentials

After running `/api/setup/admin`, use these credentials:
- **Email:** `admin@theorytest.ie`
- **Password:** `admin123`

⚠️ **IMPORTANT:** Change these credentials immediately in production!
