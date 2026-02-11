# Theory Test Ireland - Mobile App

An Expo (React Native) mobile application for iOS and Android.

## Features

- 📚 **Study Modes** - Practice, Test, and Official Mock Exam
- 🎧 **Audio Support** - 25+ languages with text-to-speech
- 📊 **Progress Tracking** - Track your learning progress
- 🔔 **Push Notifications** - Get study reminders
- 👑 **Premium Features** - Monthly and yearly subscriptions
- 🌐 **Offline Support** - Study without internet

## Quick Start

### 1. Install Dependencies

```bash
npm install
# or
yarn install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and update:

```bash
cp .env.example .env
```

Edit `.env`:
```
EXPO_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

### 3. Run Development Server

```bash
npm start
# or
yarn start
```

Scan the QR code with Expo Go app on your phone.

## Building for Production

### Prerequisites

- EAS CLI: `npm install -g eas-cli`
- Expo account: [expo.dev](https://expo.dev)

### Configure EAS

```bash
eas login
eas build:configure
```

### Update app.json

Edit `app.json` and update:
- `name` - Your app name
- `slug` - URL-friendly name
- `ios.bundleIdentifier` - Your iOS bundle ID
- `android.package` - Your Android package name

### Build

```bash
# iOS
eas build --platform ios --profile production

# Android
eas build --platform android --profile production

# Both
eas build --platform all --profile production
```

### Submit to Stores

```bash
# iOS
eas submit --platform ios

# Android
eas submit --platform android
```

## Project Structure

```
mobile-app/
├── app/                    # Screen files (file-based routing)
│   ├── (auth)/             # Authentication screens
│   ├── (tabs)/             # Main tab screens
│   └── _layout.tsx         # Root layout
├── src/
│   ├── components/         # Reusable components
│   ├── services/           # API services
│   ├── store/              # Zustand state management
│   └── types/              # TypeScript types
├── assets/                 # Images, fonts
├── app.json                # Expo config
└── eas.json                # EAS Build config
```

## Deployment

See `/docs/MOBILE_APP_PUBLISHING.md` for detailed publishing instructions.

## Tech Stack

- Expo SDK 52
- React Native
- TypeScript
- Expo Router (file-based routing)
- Zustand (state management)
- Axios (API calls)
- React Native Reanimated (animations)
