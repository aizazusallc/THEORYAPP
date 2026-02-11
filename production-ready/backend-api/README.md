# Theory Test Ireland - Backend API

A FastAPI backend server for the Theory Test Ireland mobile application.

## Features

- 🔐 **Authentication** - JWT-based auth with email/password
- 📚 **Content Management** - Categories, subcategories, questions
- 👥 **User Management** - User accounts and preferences
- 📊 **Progress Tracking** - Test attempts and mastery levels
- 🔔 **Push Notifications** - OneSignal integration
- 📧 **Email Service** - Resend integration
- 💳 **Subscriptions** - Subscription management

## Quick Start

### Local Development

#### 1. Install Dependencies

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

#### 2. Configure Environment

Copy `.env.example` to `.env` and update:

```bash
cp .env.example .env
```

Minimum required:
```
MONGO_URL=mongodb://localhost:27017/theory_test_ireland
SECRET_KEY=your-random-secret-key
```

#### 3. Run Server

```bash
uvicorn server:app --reload --port 8001
```

API available at [http://localhost:8001](http://localhost:8001)

API docs at [http://localhost:8001/docs](http://localhost:8001/docs)

### Docker Deployment

#### 1. Configure Environment

```bash
cp .env.example .env
# Edit .env with your production values
```

#### 2. Build and Run

```bash
docker-compose up -d
```

#### 3. Initialize Database

```bash
# Create admin user
curl -X POST http://localhost:8001/api/setup/admin

# Login and get token
TOKEN=$(curl -s -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@theorytest.ie","password":"admin123"}' \
  | jq -r '.access_token')

# Seed sample data
curl -X POST http://localhost:8001/api/admin/seed \
  -H "Authorization: Bearer $TOKEN"
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get JWT token
- `GET /api/auth/me` - Get current user

### Categories
- `GET /api/categories` - List all categories
- `POST /api/admin/categories` - Create category (admin)
- `PUT /api/admin/categories/{id}` - Update category (admin)
- `DELETE /api/admin/categories/{id}` - Delete category (admin)

### Questions
- `GET /api/questions` - List questions (with filters)
- `POST /api/admin/questions` - Create question (admin)
- `PUT /api/admin/questions/{id}` - Update question (admin)
- `DELETE /api/admin/questions/{id}` - Delete question (admin)

### Progress
- `GET /api/progress/stats` - Get user statistics
- `POST /api/test-attempts` - Submit test attempt
- `GET /api/test-attempts` - Get test history

### Admin
- `POST /api/setup/admin` - Create initial admin user
- `POST /api/admin/seed` - Seed sample data
- `GET /api/admin/users` - List all users
- `POST /api/admin/notifications/send` - Send push notification

## Deployment

See `/docs/COMPLETE_SETUP_GUIDE.md` for detailed deployment instructions.

## Default Credentials

- **Email:** admin@theorytest.ie
- **Password:** admin123

⚠️ Change these immediately in production!

## Tech Stack

- Python 3.11
- FastAPI
- Motor (async MongoDB driver)
- Pydantic
- JWT (python-jose)
- Passlib (password hashing)
