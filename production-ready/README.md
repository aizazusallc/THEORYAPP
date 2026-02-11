# Theory Test Ireland - Production Ready Package

This package contains three separate deployable components:

## 📁 Folder Structure

```
production-ready/
├── backend-api/          # FastAPI Backend Server
├── mobile-app/           # Expo React Native Mobile App
├── admin-panel/          # React Admin Dashboard
└── docs/                 # Documentation & Guides
    ├── COMPLETE_SETUP_GUIDE.md
    ├── API_KEYS_GUIDE.md
    ├── MOBILE_APP_PUBLISHING.md
    └── ADMIN_PANEL_HOSTING.md
```

## 🚀 Quick Start

### Step 1: Read the Documentation
Start with `/docs/COMPLETE_SETUP_GUIDE.md` for a full walkthrough.

### Step 2: Get Your API Keys
Refer to `/docs/API_KEYS_GUIDE.md` for instructions on obtaining all required keys.

### Step 3: Deploy Backend
1. Set up MongoDB Atlas (free tier available)
2. Deploy backend to your VPS or cloud provider
3. Configure environment variables

### Step 4: Deploy Admin Panel
1. Build the React app
2. Host on Vercel, Netlify, or your own server

### Step 5: Publish Mobile App
1. Configure app.json with your credentials
2. Build using EAS Build
3. Submit to App Store and Play Store

## 📋 Required API Keys Summary

| Service | Required For | Free Tier |
|---------|-------------|----------|
| MongoDB Atlas | Database | ✅ Yes |
| OneSignal | Push Notifications | ✅ Yes |
| Resend | Email Notifications | ✅ Yes (100/day) |
| Apple Developer | iOS Publishing | ❌ $99/year |
| Google Play Console | Android Publishing | ❌ $25 one-time |

## 🔐 Default Test Credentials

- **Admin Email:** admin@theorytest.ie
- **Admin Password:** admin123

⚠️ **IMPORTANT:** Change these credentials immediately after first login in production!

## 📞 Support

For technical issues, refer to the troubleshooting section in each guide.
