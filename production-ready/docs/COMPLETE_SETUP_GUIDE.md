# Complete Setup Guide - Theory Test Ireland

This guide walks you through deploying the entire Theory Test Ireland application from scratch.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Step 1: Set Up MongoDB Atlas](#step-1-set-up-mongodb-atlas)
3. [Step 2: Get API Keys](#step-2-get-api-keys)
4. [Step 3: Deploy Backend API](#step-3-deploy-backend-api)
5. [Step 4: Deploy Admin Panel](#step-4-deploy-admin-panel)
6. [Step 5: Configure Mobile App](#step-5-configure-mobile-app)
7. [Step 6: Build & Publish Mobile App](#step-6-build--publish-mobile-app)
8. [Post-Deployment Checklist](#post-deployment-checklist)

---

## 1. Prerequisites

Before starting, ensure you have:

- [ ] A computer with Node.js 18+ installed
- [ ] A code editor (VS Code recommended)
- [ ] A VPS or cloud server for backend (DigitalOcean, AWS, Hostinger, etc.)
- [ ] Apple Developer Account ($99/year) for iOS publishing
- [ ] Google Play Console Account ($25 one-time) for Android publishing
- [ ] Basic knowledge of command line

---

## Step 1: Set Up MongoDB Atlas

### 1.1 Create MongoDB Atlas Account

1. Go to [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Click "Try Free" and create an account
3. Verify your email address

### 1.2 Create a Cluster

1. Click "Build a Database"
2. Choose **M0 FREE** tier (perfect for starting)
3. Select your preferred cloud provider (AWS recommended)
4. Choose a region close to your users (e.g., Ireland for EU)
5. Name your cluster (e.g., "theory-test-cluster")
6. Click "Create"

### 1.3 Create Database User

1. Go to "Database Access" in the left sidebar
2. Click "Add New Database User"
3. Choose "Password" authentication
4. Enter a username (e.g., `theorytest_admin`)
5. Click "Autogenerate Secure Password" and **SAVE THIS PASSWORD**
6. Set privileges to "Read and write to any database"
7. Click "Add User"

### 1.4 Configure Network Access

1. Go to "Network Access" in the left sidebar
2. Click "Add IP Address"
3. For development: Click "Allow Access from Anywhere" (0.0.0.0/0)
4. For production: Add your specific server IP addresses
5. Click "Confirm"

### 1.5 Get Connection String

1. Go to "Database" in the left sidebar
2. Click "Connect" on your cluster
3. Choose "Connect your application"
4. Select Driver: Python, Version: 3.12 or later
5. Copy the connection string, it looks like:
   ```
   mongodb+srv://theorytest_admin:<password>@theory-test-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Replace `<password>` with your actual password
7. Add database name before the `?`:
   ```
   mongodb+srv://theorytest_admin:YOUR_PASSWORD@theory-test-cluster.xxxxx.mongodb.net/theory_test_ireland?retryWrites=true&w=majority
   ```

**Save this connection string - you'll need it for the backend!**

---

## Step 2: Get API Keys

Refer to `/docs/API_KEYS_GUIDE.md` for detailed instructions on getting:

- [ ] MongoDB Atlas connection string (completed in Step 1)
- [ ] OneSignal App ID and REST API Key
- [ ] Resend API Key
- [ ] Google OAuth credentials (optional)
- [ ] Apple Developer credentials
- [ ] Google Play Console credentials

---

## Step 3: Deploy Backend API

### Option A: Deploy to VPS with Docker (Recommended)

#### 3.1 Prepare Your VPS

1. Get a VPS from DigitalOcean, Linode, Hostinger, or AWS
2. SSH into your server:
   ```bash
   ssh root@your-server-ip
   ```

3. Install Docker:
   ```bash
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   sudo systemctl enable docker
   sudo systemctl start docker
   ```

4. Install Docker Compose:
   ```bash
   sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   sudo chmod +x /usr/local/bin/docker-compose
   ```

#### 3.2 Upload Backend Code

1. Copy the `backend-api` folder to your server:
   ```bash
   scp -r backend-api root@your-server-ip:/opt/theory-test/
   ```

2. SSH into server and navigate to the folder:
   ```bash
   ssh root@your-server-ip
   cd /opt/theory-test/backend-api
   ```

#### 3.3 Configure Environment Variables

1. Create the `.env` file:
   ```bash
   nano .env
   ```

2. Add your configuration:
   ```
   MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/theory_test_ireland?retryWrites=true&w=majority
   DB_NAME=theory_test_ireland
   SECRET_KEY=your-super-secret-key-at-least-32-characters-long
   ONESIGNAL_APP_ID=your-onesignal-app-id
   ONESIGNAL_API_KEY=your-onesignal-rest-api-key
   RESEND_API_KEY=re_your-resend-api-key
   FROM_EMAIL=noreply@yourdomain.com
   ```

3. Save and exit (Ctrl+X, Y, Enter)

#### 3.4 Start the Backend

```bash
docker-compose up -d
```

#### 3.5 Set Up SSL with Certbot

```bash
# Install Certbot
sudo apt update
sudo apt install certbot python3-certbot-nginx -y

# Get SSL certificate
sudo certbot --nginx -d api.yourdomain.com

# Auto-renewal (already set up by certbot)
```

#### 3.6 Initialize the Database

```bash
# Create admin user
curl -X POST https://api.yourdomain.com/api/setup/admin

# Login to get token
TOKEN=$(curl -s -X POST https://api.yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@theorytest.ie","password":"admin123"}' | jq -r '.access_token')

# Seed sample data
curl -X POST https://api.yourdomain.com/api/admin/seed \
  -H "Authorization: Bearer $TOKEN"
```

### Option B: Deploy to Railway/Render (Easier)

1. Create account on [Railway](https://railway.app) or [Render](https://render.com)
2. Connect your GitHub repository
3. Add environment variables in the dashboard
4. Deploy automatically

---

## Step 4: Deploy Admin Panel

See `/docs/ADMIN_PANEL_HOSTING.md` for detailed instructions.

### Quick Deploy to Vercel:

1. Install Vercel CLI:
   ```bash
   npm install -g vercel
   ```

2. Navigate to admin panel:
   ```bash
   cd admin-panel
   ```

3. Update API URL in `.env`:
   ```
   VITE_API_URL=https://api.yourdomain.com
   ```

4. Deploy:
   ```bash
   vercel --prod
   ```

---

## Step 5: Configure Mobile App

See `/docs/MOBILE_APP_PUBLISHING.md` for detailed instructions.

### Quick Setup:

1. Navigate to mobile app:
   ```bash
   cd mobile-app
   ```

2. Update `.env`:
   ```
   EXPO_PUBLIC_BACKEND_URL=https://api.yourdomain.com
   ```

3. Update `app.json` with your app details:
   - Change `name` to "Theory Test Ireland"
   - Change `slug` to "theory-test-ireland"
   - Update `ios.bundleIdentifier`
   - Update `android.package`
   - Add your OneSignal configuration

4. Install dependencies:
   ```bash
   npm install
   ```

---

## Step 6: Build & Publish Mobile App

### Install EAS CLI:
```bash
npm install -g eas-cli
eas login
```

### Build for iOS:
```bash
eas build --platform ios --profile production
```

### Build for Android:
```bash
eas build --platform android --profile production
```

### Submit to Stores:
```bash
# iOS
eas submit --platform ios

# Android
eas submit --platform android
```

---

## Post-Deployment Checklist

- [ ] Backend API responding at https://api.yourdomain.com/api/health
- [ ] Admin panel accessible at https://admin.yourdomain.com
- [ ] Admin can login with default credentials
- [ ] Changed default admin password
- [ ] Categories and questions visible in admin
- [ ] Mobile app connects to backend
- [ ] Push notifications working (test from admin panel)
- [ ] Email notifications working (test registration)
- [ ] In-app purchases configured (if applicable)
- [ ] App submitted to App Store review
- [ ] App submitted to Play Store review

---

## Troubleshooting

### Backend not starting?
- Check Docker logs: `docker-compose logs -f`
- Verify MongoDB connection string
- Ensure all environment variables are set

### Admin panel shows blank page?
- Check browser console for errors
- Verify VITE_API_URL is correct
- Ensure CORS is configured on backend

### Mobile app can't connect?
- Verify EXPO_PUBLIC_BACKEND_URL is correct
- Check if backend is accessible from internet
- Test API with curl from your phone's network

### Push notifications not working?
- Verify OneSignal credentials
- Ensure mobile app has notification permissions
- Check OneSignal dashboard for delivery status
