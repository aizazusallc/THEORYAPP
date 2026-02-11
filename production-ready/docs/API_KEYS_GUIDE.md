# API Keys Guide - Where to Get Everything

This guide explains every API key you need, where to get it, and where to put it.

---

## Quick Reference Table

| Key | Service | Cost | Required For | Where to Put |
|-----|---------|------|--------------|-------------|
| MONGO_URL | MongoDB Atlas | Free | Database | Backend `.env` |
| SECRET_KEY | Self-generated | Free | JWT Auth | Backend `.env` |
| ONESIGNAL_APP_ID | OneSignal | Free | Push Notifications | Backend `.env` + Mobile `app.json` |
| ONESIGNAL_API_KEY | OneSignal | Free | Push Notifications | Backend `.env` |
| RESEND_API_KEY | Resend | Free (100/day) | Emails | Backend `.env` |
| GOOGLE_CLIENT_ID | Google Cloud | Free | Google Sign-In | Backend `.env` + Mobile `app.json` |
| Apple Team ID | Apple Developer | $99/year | iOS Publishing | Mobile `app.json` |
| Apple Bundle ID | Apple Developer | - | iOS App | Mobile `app.json` |
| Google Package Name | Google Play | $25 once | Android App | Mobile `app.json` |

---

## 1. MongoDB Atlas (MONGO_URL)

### What it's for:
Storing all your application data - users, questions, progress, etc.

### How to get it:

1. Go to [https://mongodb.com/atlas](https://mongodb.com/atlas)
2. Create free account
3. Create a new cluster (M0 Free tier)
4. Create database user with password
5. Whitelist your IP (or 0.0.0.0/0 for all)
6. Click Connect → Connect your application
7. Copy connection string

### Format:
```
mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>?retryWrites=true&w=majority
```

### Where to put it:
**File:** `backend-api/.env`
```
MONGO_URL=mongodb+srv://myuser:mypassword@cluster0.abc123.mongodb.net/theory_test_ireland?retryWrites=true&w=majority
```

---

## 2. SECRET_KEY (JWT Secret)

### What it's for:
Signing JWT tokens for user authentication. This keeps user sessions secure.

### How to generate:

**Option 1 - Using Python:**
```python
import secrets
print(secrets.token_hex(32))
```

**Option 2 - Using OpenSSL:**
```bash
openssl rand -hex 32
```

**Option 3 - Online generator:**
Go to [https://randomkeygen.com](https://randomkeygen.com) and use a "256-bit Key"

### Format:
```
SECRET_KEY=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6
```

### Where to put it:
**File:** `backend-api/.env`
```
SECRET_KEY=your-64-character-random-string-here
```

⚠️ **IMPORTANT:** Never share this key. Never commit it to Git. Generate a new one for production.

---

## 3. OneSignal (Push Notifications)

### What it's for:
Sending push notifications to users' phones.

### How to get it:

1. Go to [https://onesignal.com](https://onesignal.com)
2. Create free account
3. Click "New App/Website"
4. Enter app name: "Theory Test Ireland"
5. Select platform: "Apple iOS" and "Google Android"

#### For iOS:
1. You need an Apple Developer account
2. Create an APNs Key in Apple Developer Console:
   - Go to [developer.apple.com](https://developer.apple.com)
   - Certificates, Identifiers & Profiles → Keys
   - Create new key with "Apple Push Notifications service (APNs)"
   - Download the .p8 file
3. Upload the .p8 file to OneSignal
4. Enter your Team ID and Key ID

#### For Android:
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a project or use existing
3. Go to Project Settings → Cloud Messaging
4. Copy the "Server Key" (or create a new one)
5. Paste into OneSignal

### Where to find your keys:
- **App ID:** Settings → Keys & IDs → OneSignal App ID
- **REST API Key:** Settings → Keys & IDs → REST API Key

### Where to put it:

**File:** `backend-api/.env`
```
ONESIGNAL_APP_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
ONESIGNAL_API_KEY=your-rest-api-key-here
```

**File:** `mobile-app/app.json` (inside expo.plugins):
```json
["onesignal-expo-plugin", {
  "mode": "production",
  "devTeam": "YOUR_APPLE_TEAM_ID"
}]
```

---

## 4. Resend (Email Service)

### What it's for:
Sending welcome emails, subscription confirmations, and other transactional emails.

### How to get it:

1. Go to [https://resend.com](https://resend.com)
2. Create free account (100 emails/day free)
3. Verify your email
4. Go to API Keys section
5. Create new API key
6. Copy the key (starts with `re_`)

### Optional: Verify your domain
For better deliverability:
1. Go to Domains section
2. Add your domain
3. Add the DNS records they provide
4. Wait for verification

### Where to put it:
**File:** `backend-api/.env`
```
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxxx
FROM_EMAIL=noreply@yourdomain.com
```

---

## 5. Google OAuth (Optional - Google Sign-In)

### What it's for:
Allowing users to sign in with their Google account.

### How to get it:

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Go to "APIs & Services" → "Credentials"
4. Click "Create Credentials" → "OAuth client ID"
5. Configure consent screen if prompted
6. Create THREE OAuth clients:

#### For Web (Backend):
- Application type: Web application
- Authorized redirect URIs: `https://api.yourdomain.com/api/auth/google/callback`

#### For iOS:
- Application type: iOS
- Bundle ID: `com.theorytest.ireland` (your bundle ID)

#### For Android:
- Application type: Android
- Package name: `com.theorytest.ireland`
- SHA-1 certificate fingerprint (get from EAS build)

### Where to put it:

**File:** `backend-api/.env`
```
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxx
```

**File:** `mobile-app/app.json`:
```json
"ios": {
  "config": {
    "googleSignIn": {
      "reservedClientId": "com.googleusercontent.apps.xxxxx"
    }
  }
},
"android": {
  "config": {
    "googleSignIn": {
      "certificateHash": "your-sha1-fingerprint"
    }
  }
}
```

---

## 6. Apple Developer Account

### What it's for:
- Publishing to App Store
- Push notifications on iOS
- In-App Purchases

### How to get it:

1. Go to [developer.apple.com](https://developer.apple.com)
2. Click "Account" → "Enroll"
3. Pay $99/year
4. Wait 24-48 hours for approval

### What you'll need:

| Item | Where to Find | Where to Put |
|------|--------------|-------------|
| Team ID | Membership → Team ID | Mobile `app.json` |
| Bundle ID | Create in Identifiers | Mobile `app.json` |
| APNs Key (.p8) | Keys section | OneSignal dashboard |

### Creating your App ID:
1. Go to Certificates, Identifiers & Profiles
2. Click Identifiers → + button
3. Select "App IDs" → Continue
4. Select "App" → Continue
5. Enter description and Bundle ID (e.g., `com.yourcompany.theorytest`)
6. Enable capabilities:
   - Push Notifications
   - In-App Purchase
7. Register

---

## 7. Google Play Console

### What it's for:
- Publishing to Play Store
- In-App Purchases on Android

### How to get it:

1. Go to [play.google.com/console](https://play.google.com/console)
2. Create developer account ($25 one-time)
3. Complete account details
4. Accept agreements

### Creating your app:
1. Click "Create app"
2. Enter app details
3. Complete all sections in the dashboard

### For In-App Purchases:
1. Go to Monetize → Products → Subscriptions
2. Create products:
   - `monthly_premium` - €4.99/month
   - `yearly_premium` - €29.99/year

---

## Complete .env Files

### Backend (`backend-api/.env`):
```env
# Database
MONGO_URL=mongodb+srv://user:pass@cluster.mongodb.net/theory_test_ireland?retryWrites=true&w=majority
DB_NAME=theory_test_ireland

# Security
SECRET_KEY=your-64-character-random-string-here

# Push Notifications (OneSignal)
ONESIGNAL_APP_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
ONESIGNAL_API_KEY=your-onesignal-rest-api-key

# Email (Resend)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxx
FROM_EMAIL=noreply@yourdomain.com

# Google OAuth (Optional)
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxx
```

### Admin Panel (`admin-panel/.env`):
```env
VITE_API_URL=https://api.yourdomain.com
```

### Mobile App (`mobile-app/.env`):
```env
EXPO_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

---

## Security Checklist

- [ ] Never commit .env files to Git
- [ ] Use different SECRET_KEY for development and production
- [ ] Restrict MongoDB IP whitelist in production
- [ ] Rotate API keys if compromised
- [ ] Use environment variables in CI/CD
- [ ] Enable 2FA on all service accounts
