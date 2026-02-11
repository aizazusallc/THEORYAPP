# Mobile App Publishing Guide

This guide covers building and publishing the Theory Test Ireland mobile app to the Apple App Store and Google Play Store.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Initial Setup](#initial-setup)
3. [Configure app.json](#configure-appjson)
4. [Set Up EAS Build](#set-up-eas-build)
5. [Build for iOS](#build-for-ios)
6. [Build for Android](#build-for-android)
7. [Submit to App Store](#submit-to-app-store)
8. [Submit to Play Store](#submit-to-play-store)
9. [In-App Purchases Setup](#in-app-purchases-setup)
10. [Common Issues](#common-issues)

---

## Prerequisites

Before publishing, ensure you have:

- [ ] Node.js 18+ installed
- [ ] EAS CLI installed (`npm install -g eas-cli`)
- [ ] Expo account (free at expo.dev)
- [ ] Apple Developer account ($99/year)
- [ ] Google Play Console account ($25 one-time)
- [ ] Backend API deployed and running
- [ ] All app icons and screenshots prepared

---

## Initial Setup

### 1. Install Dependencies

```bash
cd mobile-app
npm install
```

### 2. Login to Expo/EAS

```bash
eas login
# Enter your Expo credentials
```

### 3. Configure EAS

```bash
eas build:configure
```

This creates/updates `eas.json` in your project.

---

## Configure app.json

Update `mobile-app/app.json` with your app details:

```json
{
  "expo": {
    "name": "Theory Test Ireland",
    "slug": "theory-test-ireland",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "theorytest",
    "userInterfaceStyle": "automatic",
    
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.yourcompany.theorytestireland",
      "buildNumber": "1",
      "config": {
        "usesNonExemptEncryption": false
      },
      "infoPlist": {
        "NSMicrophoneUsageDescription": "Listen to question audio",
        "UIBackgroundModes": ["audio"]
      }
    },
    
    "android": {
      "package": "com.yourcompany.theorytestireland",
      "versionCode": 1,
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#4F46E5"
      },
      "permissions": [
        "android.permission.INTERNET",
        "android.permission.VIBRATE",
        "android.permission.RECEIVE_BOOT_COMPLETED"
      ]
    },
    
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 200,
          "resizeMode": "contain",
          "backgroundColor": "#4F46E5"
        }
      ],
      [
        "onesignal-expo-plugin",
        {
          "mode": "production",
          "devTeam": "YOUR_APPLE_TEAM_ID"
        }
      ]
    ],
    
    "extra": {
      "eas": {
        "projectId": "your-eas-project-id"
      },
      "EXPO_PUBLIC_BACKEND_URL": "https://api.yourdomain.com"
    }
  }
}
```

### Important Fields to Update:

| Field | Example | Description |
|-------|---------|-------------|
| `name` | "Theory Test Ireland" | App name shown to users |
| `slug` | "theory-test-ireland" | URL-friendly name (lowercase, hyphens) |
| `version` | "1.0.0" | User-visible version |
| `ios.bundleIdentifier` | "com.yourcompany.theorytest" | Unique iOS app ID |
| `android.package` | "com.yourcompany.theorytest" | Unique Android app ID |
| `ios.buildNumber` | "1" | iOS build number (increment for each build) |
| `android.versionCode` | 1 | Android build number (increment for each build) |

---

## Set Up EAS Build

### Create eas.json:

```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "ios": {
        "simulator": false
      }
    },
    "production": {
      "autoIncrement": true,
      "ios": {
        "resourceClass": "m-medium"
      },
      "android": {
        "buildType": "app-bundle"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "your-apple-id@email.com",
        "ascAppId": "1234567890"
      },
      "android": {
        "serviceAccountKeyPath": "./play-store-credentials.json",
        "track": "production"
      }
    }
  }
}
```

---

## Build for iOS

### Step 1: Create App in App Store Connect

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Click "My Apps" → "+" → "New App"
3. Fill in:
   - Platform: iOS
   - Name: Theory Test Ireland
   - Primary Language: English (Ireland)
   - Bundle ID: Select your bundle ID
   - SKU: theory-test-ireland
   - User Access: Full Access
4. Click "Create"

### Step 2: Build

```bash
eas build --platform ios --profile production
```

EAS will:
1. Ask for Apple credentials
2. Create/manage certificates automatically
3. Build the app in the cloud
4. Provide download link when complete

### Step 3: Download or Submit

```bash
# Automatic submission
eas submit --platform ios

# Or download .ipa and upload via Transporter app
```

---

## Build for Android

### Step 1: Create App in Play Console

1. Go to [Google Play Console](https://play.google.com/console)
2. Click "Create app"
3. Fill in:
   - App name: Theory Test Ireland
   - Default language: English (United Kingdom)
   - App or game: App
   - Free or paid: Free (with in-app purchases)
4. Accept policies and create

### Step 2: Build

```bash
eas build --platform android --profile production
```

This creates an `.aab` file (Android App Bundle).

### Step 3: Submit

```bash
# Automatic submission (requires service account)
eas submit --platform android

# Or manually:
# 1. Download the .aab file
# 2. Go to Play Console → Production → Create new release
# 3. Upload the .aab file
# 4. Complete release notes and roll out
```

---

## Submit to App Store

### Prepare App Store Listing

In App Store Connect, fill in:

#### App Information
- **Name:** Theory Test Ireland
- **Subtitle:** Pass Your Driving Theory Test
- **Category:** Education
- **Secondary Category:** Reference

#### Pricing and Availability
- **Price:** Free
- **Availability:** All territories (or select specific)

#### Screenshots Required:
- 6.5" Display (iPhone 14 Pro Max): 1284 x 2778 px
- 5.5" Display (iPhone 8 Plus): 1242 x 2208 px
- 12.9" iPad Pro: 2048 x 2732 px (if supporting iPad)

#### Description:
```
Prepare for your Irish driving theory test with our comprehensive study app!

Features:
• 1000+ practice questions
• Multiple study modes: Practice, Test, and Official Mock Exam
• Detailed explanations for every question
• Track your progress and identify weak areas
• Audio support in 25+ languages
• Offline mode available

Whether you're preparing for your car, motorcycle, or truck theory test, this app has everything you need to pass on your first attempt.

Download now and start your journey to getting your Irish driving licence!
```

#### Keywords:
```
theory test,driving test,ireland,rsa,learner permit,driving licence,road signs,rules of the road
```

#### Privacy Policy URL:
- Host a privacy policy on your website
- Example: `https://yourdomain.com/privacy`

#### Support URL:
- Example: `https://yourdomain.com/support`

### Submit for Review

1. Complete all required fields
2. Add app screenshots
3. Submit for review
4. Wait 24-48 hours (typically)

---

## Submit to Play Store

### Complete Store Listing

#### Main Store Listing
- **App name:** Theory Test Ireland
- **Short description:** Pass your Irish driving theory test with 1000+ practice questions
- **Full description:** (same as App Store)

#### Graphics
- **App icon:** 512 x 512 px
- **Feature graphic:** 1024 x 500 px
- **Phone screenshots:** Minimum 2, up to 8
- **Tablet screenshots:** Required if supporting tablets

#### Content Rating
1. Go to "Policy" → "App content" → "Content ratings"
2. Complete the questionnaire
3. Educational app with no objectionable content = PEGI 3

#### Privacy Policy
- Add your privacy policy URL

#### Ads Declaration
- Does your app contain ads? No (unless you add them)

### Release

1. Complete all required sections
2. Create a production release
3. Upload the AAB file
4. Add release notes
5. Review and roll out

---

## In-App Purchases Setup

### iOS (App Store Connect)

1. Go to your app → Features → In-App Purchases
2. Click "+" to add new
3. Select "Auto-Renewable Subscription"
4. Create subscription group: "Premium Access"
5. Add products:

| Product ID | Name | Price |
|------------|------|-------|
| `monthly_premium` | Monthly Premium | €4.99 |
| `yearly_premium` | Yearly Premium | €29.99 |

### Android (Play Console)

1. Go to Monetize → Products → Subscriptions
2. Click "Create subscription"
3. Add:

| Product ID | Name | Price | Billing Period |
|------------|------|-------|----------------|
| `monthly_premium` | Monthly Premium | €4.99 | 1 Month |
| `yearly_premium` | Yearly Premium | €29.99 | 1 Year |

---

## Common Issues

### "Missing Compliance" on iOS

**Solution:** Add to app.json under ios:
```json
"config": {
  "usesNonExemptEncryption": false
}
```

### Build Fails with Certificate Error

**Solution:**
```bash
eas credentials
# Select iOS → Remove credentials → Recreate
```

### "App rejected for guideline X.X"

**Common reasons:**
- Missing privacy policy
- Broken links
- App crashes during review
- Placeholder content

**Solution:** Read the rejection reason carefully and fix the specific issue.

### Android AAB Upload Fails

**Solution:** Ensure you're uploading `.aab` not `.apk` for Play Store.

---

## Version Updates

When releasing updates:

1. Update `version` in app.json (e.g., "1.0.1")
2. Increment `ios.buildNumber` (e.g., "2")
3. Increment `android.versionCode` (e.g., 2)
4. Build and submit again

```bash
# Build both platforms
eas build --platform all --profile production

# Submit both
eas submit --platform all
```

---

## Timeline Expectations

| Step | Duration |
|------|----------|
| EAS Build (iOS) | 15-30 minutes |
| EAS Build (Android) | 10-20 minutes |
| App Store Review | 24-48 hours |
| Play Store Review | 24-72 hours |
| First time setup | 1-2 days |

---

## Support

- **Expo/EAS Issues:** [expo.dev/support](https://expo.dev/support)
- **App Store Issues:** [developer.apple.com/contact](https://developer.apple.com/contact)
- **Play Store Issues:** [support.google.com/googleplay/android-developer](https://support.google.com/googleplay/android-developer)
