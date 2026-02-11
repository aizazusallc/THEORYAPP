# Theory Test Ireland - Product Requirements Document

## Overview
A production-ready cross-platform mobile app (Android + iOS) and web-based admin dashboard for a subscription-based exam prep product called "Theory Test Ireland".

## Technology Stack
- **Mobile App**: Expo (React Native) with TypeScript
- **Backend**: FastAPI with MongoDB
- **Admin Dashboard**: React with Vite and Tailwind CSS
- **Authentication**: JWT-based email/password auth
- **Push Notifications**: OneSignal (configured, requires API keys)
- **Email Service**: Resend (configured, requires API key)

## Current Status
✅ **Fully Working:**
- Mobile app with authentication, categories, practice/test modes
- Backend API with all CRUD operations
- Admin dashboard with full management capabilities

⚠️ **MOCKED (requires API keys for production):**
- Push notifications (OneSignal integration ready)
- Email notifications (Resend integration ready)
- In-app purchases (react-native-iap configured)
- Google Sign-In (placeholder button present)

## Core Features Implemented

### Mobile App (Expo)
1. **Authentication**
   - Email/password login and registration
   - JWT token management
   - Persistent sessions with AsyncStorage

2. **Home Screen**
   - Category listing with mode badges (Practice/Test/Official)
   - Quick actions: Wrong Questions, Bookmarked, Daily Mini Test, Custom Test
   - Premium/Demo user status display

3. **Practice Mode**
   - Questions with multiple choice options
   - Immediate feedback on answer selection
   - Explanation display after answering
   - Bookmark functionality
   - Report question feature
   - Audio playback support (per selected language)

4. **Test Mode**
   - Timed tests with countdown timer
   - No back navigation during test
   - Randomized questions and options
   - Auto-submit on time expiry

5. **Results Screen**
   - Score display with pass/fail indication
   - Answer review with explanations
   - Correct/incorrect breakdown

6. **Progress Tracking**
   - Accuracy percentage
   - Streak days
   - Total questions answered
   - Study time tracking
   - Weak topic identification

7. **Settings**
   - Audio language selection (25+ languages supported)
   - Audio speed control (0.75x, 1x, 1.25x, 1.5x)
   - Dark mode / Large text options

8. **User Preferences**
   - Server-synced preferences
   - Local storage for instant load
   - Audio language fallback to English

### Admin Dashboard (React Web App)
1. **Dashboard**
   - Total users, questions, categories stats
   - Pending reports count
   - Most missed questions

2. **Categories Management**
   - CRUD operations for categories
   - Mode selection (practice/test/official)
   - Time limit and pass percentage configuration
   - Subcategory management

3. **Questions Management**
   - CRUD operations for questions
   - Multiple choice options with correct answer marking
   - Demo flag for free users
   - Search and filter functionality

4. **Reports Management**
   - View all user reports
   - Filter by status (pending/resolved/dismissed)
   - Resolve or dismiss reports

### Backend API (FastAPI)
1. **Authentication Endpoints**
   - `/auth/register` - User registration
   - `/auth/login` - User login
   - `/auth/me` - Get current user

2. **Content Endpoints**
   - Categories, Subcategories, Questions CRUD
   - Audio assets management
   - Official test sets

3. **User Progress Endpoints**
   - Test attempts tracking
   - Answer submission
   - Progress summary
   - Bookmarks, Notes, Reports

4. **Admin Endpoints**
   - Statistics dashboard
   - Content management
   - Report management
   - Bulk import

## Database Schema (MongoDB Collections)
- `users` - User accounts with subscription status
- `user_preferences` - Audio language, theme settings
- `categories` - Exam categories with modes
- `subcategories` - Category subdivisions
- `questions` - Exam questions with options
- `audio_assets` - Multilingual audio files
- `official_test_sets` - Pre-configured test sets
- `test_attempts` - User test sessions
- `bookmarks` - User bookmarked questions
- `notes` - User notes per question
- `reports` - User submitted reports
- `question_mastery` - Per-user question mastery tracking

## Audio Language System
- 25+ supported languages
- User preference stored locally and server-side
- Fallback to English if audio not available
- Per-entity audio (question, option, explanation)

## Subscription System (MOCK)
- Demo mode: Limited to demo-flagged questions
- Premium mode: Access to all questions
- Mock upgrade endpoint for testing
- Ready for Apple IAP / Google Play Billing integration

## File Structure
```
/app
├── backend/
│   ├── server.py          # FastAPI backend
│   └── .env               # Backend configuration
├── frontend/
│   ├── app/               # Expo Router screens
│   │   ├── (auth)/        # Auth screens
│   │   ├── (tabs)/        # Tab navigation
│   │   ├── settings/      # Settings screens
│   │   ├── practice.tsx   # Practice mode
│   │   ├── test.tsx       # Test mode
│   │   └── results.tsx    # Results screen
│   └── src/
│       ├── components/    # Reusable components
│       ├── services/      # API and audio services
│       ├── store/         # Zustand state stores
│       └── types/         # TypeScript types
└── admin-dashboard/
    └── src/
        ├── pages/         # Admin pages
        ├── components/    # Layout components
        └── services/      # API service
```

## Default Admin Credentials
- Email: admin@theorytest.ie
- Password: admin123

## Next Steps for Production

See `/app/DEPLOYMENT_GUIDE.md` for detailed instructions on:
1. Setting up all required API keys
2. Deploying backend on VPS with Docker
3. Configuring MongoDB Atlas
4. Publishing to App Store and Play Store

### Required API Keys Summary
| Service | Purpose | Where to Get |
|---------|---------|--------------|
| MongoDB Atlas | Database | mongodb.com/atlas |
| OneSignal | Push Notifications | onesignal.com |
| Resend | Email Notifications | resend.com |
| Apple Developer | iOS Publishing/IAP | developer.apple.com |
| Google Play | Android Publishing/IAP | play.google.com/console |
