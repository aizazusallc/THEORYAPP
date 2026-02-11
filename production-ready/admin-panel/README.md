# Theory Test Ireland - Admin Panel

A React-based admin dashboard for managing the Theory Test Ireland mobile application.

## Features

- 📊 **Dashboard** - Overview of app statistics
- 📂 **Categories** - Manage test categories and subcategories
- ❓ **Questions** - Create and edit questions with audio support
- 👥 **Users** - View and manage user accounts
- 🔔 **Notifications** - Send push notifications to users
- 💳 **Subscriptions** - Manage user subscriptions
- 📝 **Reports** - View user reports and feedback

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
VITE_API_URL=https://api.yourdomain.com
```

### 3. Run Development Server

```bash
npm run dev
# or
yarn dev
```

Open [http://localhost:5173](http://localhost:5173)

### 4. Build for Production

```bash
npm run build
# or
yarn build
```

The build output will be in the `dist` folder.

## Deployment

See `/docs/ADMIN_PANEL_HOSTING.md` for detailed deployment instructions.

### Quick Deploy to Vercel

```bash
npm install -g vercel
vercel --prod
```

## Default Credentials

- **Email:** admin@theorytest.ie
- **Password:** admin123

⚠️ Change these immediately in production!

## Tech Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Zustand (state management)
- Axios (API calls)
- Lucide React (icons)
