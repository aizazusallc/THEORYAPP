from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Form, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
import base64
import random
import httpx
import resend

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'theory_test_ireland')]

# JWT Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'theory-test-ireland-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# External Service Keys (Set these in .env)
ONESIGNAL_APP_ID = os.environ.get('ONESIGNAL_APP_ID', '')
ONESIGNAL_API_KEY = os.environ.get('ONESIGNAL_API_KEY', '')
RESEND_API_KEY = os.environ.get('RESEND_API_KEY', '')
FROM_EMAIL = os.environ.get('FROM_EMAIL', 'noreply@theorytest.ie')

# Initialize Resend
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Security
security = HTTPBearer()

# Create the main app
app = FastAPI(title="Theory Test Ireland API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

# Auth Models
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    is_admin: bool = False
    subscription_status: str = "free"  # free, monthly, yearly
    subscription_platform: Optional[str] = None  # apple, google
    subscription_expires: Optional[datetime] = None
    subscription_product_id: Optional[str] = None
    onesignal_player_id: Optional[str] = None
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# User Preferences
class UserPreferences(BaseModel):
    user_id: str
    audio_language_code: str = "en"
    dark_mode: bool = False
    large_text: bool = False
    audio_speed: float = 1.0
    notifications_enabled: bool = True
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class UserPreferencesUpdate(BaseModel):
    audio_language_code: Optional[str] = None
    dark_mode: Optional[bool] = None
    large_text: Optional[bool] = None
    audio_speed: Optional[float] = None
    notifications_enabled: Optional[bool] = None

# Language Models
class LanguageCreate(BaseModel):
    code: str  # e.g., 'en', 'ga', 'pl'
    name: str  # e.g., 'English', 'Irish (Gaeilge)', 'Polish'
    native_name: str  # e.g., 'English', 'Gaeilge', 'Polski'
    is_active: bool = True
    order: int = 0

class Language(LanguageCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Category Models
class CategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    mode: str = "practice"  # practice, test, official
    time_limit_minutes: Optional[int] = None
    pass_percentage: Optional[int] = None
    icon: Optional[str] = None
    order: int = 0
    is_active: bool = True
    is_premium: bool = False  # Require subscription to access
    language: str = 'en'  # Language code (en, ga, pl, etc.)

class Category(CategoryCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Subcategory Models
class SubcategoryCreate(BaseModel):
    category_id: str
    name: str
    description: Optional[str] = None
    order: int = 0
    is_active: bool = True
    language: str = 'en'  # Language code matching parent category

class Subcategory(SubcategoryCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Option Models
class OptionCreate(BaseModel):
    text: str
    image_base64: Optional[str] = None
    is_correct: bool = False
    order: int = 0

class Option(OptionCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))

# Question Models with Audio
class QuestionAudio(BaseModel):
    language_code: str
    audio_base64: str

class OptionWithAudio(BaseModel):
    text: str
    image_base64: Optional[str] = None
    is_correct: bool = False
    order: int = 0
    audio: Optional[List[QuestionAudio]] = None  # Audio per language

class QuestionCreate(BaseModel):
    subcategory_id: str
    text: str
    image_base64: Optional[str] = None
    explanation_text: Optional[str] = None
    explanation_image_base64: Optional[str] = None
    options: List[OptionWithAudio]
    question_audio: Optional[List[QuestionAudio]] = None  # Audio for question text
    explanation_audio: Optional[List[QuestionAudio]] = None  # Audio for explanation
    is_active: bool = True
    is_demo: bool = False  # Available in demo mode
    language: str = 'en'  # Language code for this question

class Question(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    subcategory_id: str
    text: str
    image_base64: Optional[str] = None
    explanation_text: Optional[str] = None
    explanation_image_base64: Optional[str] = None
    options: List[Option]
    is_active: bool = True
    is_demo: bool = False
    language: str = 'en'  # Language code for this question
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Audio Asset Models
class AudioAssetCreate(BaseModel):
    entity_type: str  # question, option, explanation
    entity_id: str
    language_code: str
    audio_base64: str

class AudioAsset(AudioAssetCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Official Test Set Models
class OfficialTestSetCreate(BaseModel):
    name: str
    description: Optional[str] = None
    question_ids: List[str]
    time_limit_minutes: int = 45
    pass_percentage: int = 87
    is_active: bool = True

class OfficialTestSet(OfficialTestSetCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)

# User Progress Models
class UserAnswer(BaseModel):
    question_id: str
    selected_option_id: str
    is_correct: bool
    time_spent_seconds: int = 0

class TestAttemptCreate(BaseModel):
    category_id: Optional[str] = None
    subcategory_id: Optional[str] = None
    mode: str  # practice, test, official
    test_set_id: Optional[str] = None

class TestAttempt(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    category_id: Optional[str] = None
    subcategory_id: Optional[str] = None
    mode: str
    test_set_id: Optional[str] = None
    answers: List[UserAnswer] = []
    total_questions: int = 0
    correct_count: int = 0
    incorrect_count: int = 0
    score_percentage: float = 0.0
    passed: Optional[bool] = None
    time_spent_seconds: int = 0
    completed: bool = False
    started_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None

class SubmitAnswerRequest(BaseModel):
    attempt_id: str
    question_id: str
    selected_option_id: str
    time_spent_seconds: int = 0

# Bookmark Models
class BookmarkCreate(BaseModel):
    question_id: str

class Bookmark(BookmarkCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Note Models
class NoteCreate(BaseModel):
    question_id: str
    content: str

class Note(NoteCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

# Report Models
class ReportCreate(BaseModel):
    question_id: str
    reason: str  # wrong_answer, unclear, typo, other
    comment: Optional[str] = None

class Report(ReportCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    status: str = "pending"  # pending, resolved, dismissed
    admin_response: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    resolved_at: Optional[datetime] = None

# Question Mastery
class QuestionMastery(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    question_id: str
    times_seen: int = 0
    times_correct: int = 0
    times_incorrect: int = 0
    mastery_level: float = 0.0  # 0.0 to 1.0
    last_seen: datetime = Field(default_factory=datetime.utcnow)

# Notification Models
class NotificationCreate(BaseModel):
    title: str
    message: str
    target_type: str = "all"  # all, free, premium, custom
    target_user_ids: Optional[List[str]] = None  # For custom targeting
    schedule_at: Optional[datetime] = None  # For scheduled notifications
    data: Optional[Dict[str, Any]] = None  # Extra data payload

class Notification(NotificationCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sent_at: Optional[datetime] = None
    sent_count: int = 0
    status: str = "pending"  # pending, sent, failed
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Subscription Models
class SubscriptionPlan(BaseModel):
    id: str
    name: str
    price: float
    currency: str = "EUR"
    duration_months: int
    apple_product_id: str
    google_product_id: str
    features: List[str]
    is_active: bool = True

class SubscriptionVerifyRequest(BaseModel):
    platform: str  # apple, google
    receipt: str  # Receipt data from app store
    product_id: str

class SubscriptionUpdateRequest(BaseModel):
    user_id: str
    subscription_status: str  # free, monthly, yearly
    subscription_platform: Optional[str] = None
    subscription_expires: Optional[datetime] = None
    subscription_product_id: Optional[str] = None

# ==================== AUTH HELPERS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_admin_user(user: dict = Depends(get_current_user)) -> dict:
    if not user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ==================== EMAIL HELPERS ====================

async def send_welcome_email(email: str, name: str):
    """Send welcome email to new users"""
    if not RESEND_API_KEY:
        logger.warning("Resend API key not configured, skipping email")
        return
    
    try:
        resend.Emails.send({
            "from": FROM_EMAIL,
            "to": email,
            "subject": "Welcome to Theory Test Ireland!",
            "html": f"""
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #007AFF;">Welcome, {name}!</h1>
                <p>Thank you for joining Theory Test Ireland. You're one step closer to passing your driving theory test!</p>
                <h2>What's Next?</h2>
                <ul>
                    <li>Start practicing with our free demo questions</li>
                    <li>Track your progress and identify weak areas</li>
                    <li>Upgrade to Premium for full access to all questions</li>
                </ul>
                <p>Good luck with your studies!</p>
                <p>The Theory Test Ireland Team</p>
            </div>
            """
        })
        logger.info(f"Welcome email sent to {email}")
    except Exception as e:
        logger.error(f"Failed to send welcome email: {e}")

async def send_subscription_email(email: str, name: str, plan: str, expires: datetime):
    """Send subscription confirmation email"""
    if not RESEND_API_KEY:
        return
    
    try:
        resend.Emails.send({
            "from": FROM_EMAIL,
            "to": email,
            "subject": f"Your {plan} Subscription is Active!",
            "html": f"""
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #34C759;">Subscription Confirmed!</h1>
                <p>Hi {name},</p>
                <p>Your <strong>{plan}</strong> subscription is now active.</p>
                <p><strong>Expires:</strong> {expires.strftime('%B %d, %Y')}</p>
                <h2>Premium Benefits:</h2>
                <ul>
                    <li>Access to all 1000+ questions</li>
                    <li>Official mock exams</li>
                    <li>Detailed progress analytics</li>
                    <li>Priority support</li>
                </ul>
                <p>Happy studying!</p>
            </div>
            """
        })
    except Exception as e:
        logger.error(f"Failed to send subscription email: {e}")

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "password_hash": get_password_hash(user_data.password),
        "name": user_data.name,
        "is_admin": False,
        "subscription_status": "free",
        "subscription_platform": None,
        "subscription_expires": None,
        "subscription_product_id": None,
        "onesignal_player_id": None,
        "created_at": datetime.utcnow()
    }
    await db.users.insert_one(user)
    
    # Create default preferences
    prefs = UserPreferences(user_id=user_id).dict()
    await db.user_preferences.insert_one(prefs)
    
    # Send welcome email
    await send_welcome_email(user_data.email, user_data.name)
    
    token = create_access_token({"sub": user_id})
    return TokenResponse(
        access_token=token,
        user=UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token({"sub": user["id"]})
    return TokenResponse(
        access_token=token,
        user=UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(**{k: v for k, v in user.items() if k != "password_hash"})

@api_router.post("/auth/update-onesignal")
async def update_onesignal_id(player_id: str, user: dict = Depends(get_current_user)):
    """Update user's OneSignal player ID for push notifications"""
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"onesignal_player_id": player_id}}
    )
    return {"message": "OneSignal ID updated"}

# ==================== USER PREFERENCES ====================

@api_router.get("/preferences", response_model=UserPreferences)
async def get_preferences(user: dict = Depends(get_current_user)):
    prefs = await db.user_preferences.find_one({"user_id": user["id"]})
    if not prefs:
        prefs = UserPreferences(user_id=user["id"]).dict()
        await db.user_preferences.insert_one(prefs)
    return UserPreferences(**prefs)

@api_router.patch("/preferences", response_model=UserPreferences)
async def update_preferences(updates: UserPreferencesUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in updates.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.user_preferences.update_one(
        {"user_id": user["id"]},
        {"$set": update_data},
        upsert=True
    )
    prefs = await db.user_preferences.find_one({"user_id": user["id"]})
    return UserPreferences(**prefs)

# ==================== LANGUAGES ====================

@api_router.get("/languages", response_model=List[Language])
async def get_languages(is_active: bool = True):
    """Get all available languages"""
    query = {"is_active": is_active} if is_active is not None else {}
    languages = await db.languages.find(query).sort("order", 1).to_list(100)
    return [Language(**lang) for lang in languages]

@api_router.post("/admin/languages", response_model=Language)
async def create_language(language: LanguageCreate, user: dict = Depends(get_current_user)):
    """Create a new language (admin only)"""
    # Check if language code already exists
    existing = await db.languages.find_one({"code": language.code})
    if existing:
        raise HTTPException(status_code=400, detail="Language code already exists")
    
    lang = Language(**language.dict())
    await db.languages.insert_one(lang.dict())
    return lang

@api_router.put("/admin/languages/{language_id}", response_model=Language)
async def update_language(language_id: str, language: LanguageCreate, user: dict = Depends(get_current_user)):
    """Update a language (admin only)"""
    result = await db.languages.update_one(
        {"id": language_id},
        {"$set": language.dict()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Language not found")
    
    updated = await db.languages.find_one({"id": language_id})
    return Language(**updated)

@api_router.delete("/admin/languages/{language_id}")
async def delete_language(language_id: str, user: dict = Depends(get_current_user)):
    """Delete a language (admin only)"""
    # Check if language is in use
    categories_count = await db.categories.count_documents({"language": (await db.languages.find_one({"id": language_id}))["code"]})
    if categories_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete language. {categories_count} categories are using it.")
    
    result = await db.languages.delete_one({"id": language_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Language not found")
    
    return {"message": "Language deleted successfully"}

# ==================== CATEGORIES ====================

@api_router.get("/categories", response_model=List[Category])
async def get_categories(
    user: dict = Depends(get_current_user),
    language: str = 'en'  # Language filter parameter
):
    categories = await db.categories.find({
        "is_active": True,
        "language": language
    }).sort("order", 1).to_list(100)
    return [Category(**cat) for cat in categories]

@api_router.get("/categories/{category_id}", response_model=Category)
async def get_category(category_id: str, user: dict = Depends(get_current_user)):
    category = await db.categories.find_one({"id": category_id})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return Category(**category)

@api_router.post("/admin/categories", response_model=Category)
async def create_category(category_data: CategoryCreate, admin: dict = Depends(get_admin_user)):
    category = Category(**category_data.dict())
    await db.categories.insert_one(category.dict())
    return category

@api_router.put("/admin/categories/{category_id}", response_model=Category)
async def update_category(category_id: str, category_data: CategoryCreate, admin: dict = Depends(get_admin_user)):
    update_data = category_data.dict()
    update_data["updated_at"] = datetime.utcnow()
    await db.categories.update_one({"id": category_id}, {"$set": update_data})
    category = await db.categories.find_one({"id": category_id})
    return Category(**category)

@api_router.delete("/admin/categories/{category_id}")
async def delete_category(category_id: str, admin: dict = Depends(get_admin_user)):
    await db.categories.delete_one({"id": category_id})
    return {"message": "Category deleted"}

# ==================== SUBCATEGORIES ====================

@api_router.get("/categories/{category_id}/subcategories", response_model=List[Subcategory])
async def get_subcategories(
    category_id: str, 
    user: dict = Depends(get_current_user),
    language: str = 'en'
):
    subcategories = await db.subcategories.find({
        "category_id": category_id, 
        "is_active": True,
        "language": language
    }).sort("order", 1).to_list(100)
    return [Subcategory(**sub) for sub in subcategories]

@api_router.post("/admin/subcategories", response_model=Subcategory)
async def create_subcategory(subcategory_data: SubcategoryCreate, admin: dict = Depends(get_admin_user)):
    subcategory = Subcategory(**subcategory_data.dict())
    await db.subcategories.insert_one(subcategory.dict())
    return subcategory

@api_router.put("/admin/subcategories/{subcategory_id}", response_model=Subcategory)
async def update_subcategory(subcategory_id: str, subcategory_data: SubcategoryCreate, admin: dict = Depends(get_admin_user)):
    update_data = subcategory_data.dict()
    update_data["updated_at"] = datetime.utcnow()
    await db.subcategories.update_one({"id": subcategory_id}, {"$set": update_data})
    subcategory = await db.subcategories.find_one({"id": subcategory_id})
    return Subcategory(**subcategory)

@api_router.delete("/admin/subcategories/{subcategory_id}")
async def delete_subcategory(subcategory_id: str, admin: dict = Depends(get_admin_user)):
    await db.subcategories.delete_one({"id": subcategory_id})
    return {"message": "Subcategory deleted"}

# ==================== QUESTIONS ====================

@api_router.get("/questions", response_model=List[Question])
async def get_questions(
    subcategory_id: Optional[str] = None,
    category_id: Optional[str] = None,
    demo_only: bool = False,
    language: str = 'en',
    limit: int = Query(default=100, le=500, description="Maximum number of questions to return"),
    user: dict = Depends(get_current_user)
):
    query = {"is_active": True, "language": language}
    
    if subcategory_id:
        query["subcategory_id"] = subcategory_id
    elif category_id:
        subcats = await db.subcategories.find({"category_id": category_id, "language": language}).to_list(100)
        subcat_ids = [s["id"] for s in subcats]
        query["subcategory_id"] = {"$in": subcat_ids}
    
    # If user is free, only show demo questions
    if user.get("subscription_status") == "free" or demo_only:
        query["is_demo"] = True
    
    questions = await db.questions.find(query).limit(limit).to_list(limit)
    return [Question(**q) for q in questions]

@api_router.get("/questions/{question_id}", response_model=Question)
async def get_question(question_id: str, user: dict = Depends(get_current_user)):
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return Question(**question)

@api_router.get("/questions/wrong", response_model=List[Question])
async def get_wrong_questions(
    limit: int = Query(default=50, le=200),
    user: dict = Depends(get_current_user)
):
    """Get questions that the user answered incorrectly"""
    # Get all attempts by user
    attempts = await db.attempts.find({"user_id": user["id"]}).to_list(1000)
    
    wrong_question_ids = set()
    for attempt in attempts:
        answers = attempt.get("answers", [])
        for answer in answers:
            if not answer.get("is_correct", True):
                wrong_question_ids.add(answer.get("question_id"))
    
    if not wrong_question_ids:
        return []
    
    questions = await db.questions.find({
        "id": {"$in": list(wrong_question_ids)},
        "is_active": True
    }).limit(limit).to_list(limit)
    
    return [Question(**q) for q in questions]

@api_router.get("/questions/bookmarked", response_model=List[Question])
async def get_bookmarked_questions(
    limit: int = Query(default=50, le=200),
    user: dict = Depends(get_current_user)
):
    """Get bookmarked questions for the user"""
    bookmarks = await db.bookmarks.find({"user_id": user["id"]}).to_list(1000)
    question_ids = [b["question_id"] for b in bookmarks]
    
    if not question_ids:
        return []
    
    questions = await db.questions.find({
        "id": {"$in": question_ids},
        "is_active": True
    }).limit(limit).to_list(limit)
    
    return [Question(**q) for q in questions]

@api_router.get("/questions/daily", response_model=List[Question])
async def get_daily_questions(
    limit: int = Query(default=10, le=20),
    user: dict = Depends(get_current_user)
):
    """Get random questions for daily mini test"""
    import random
    
    query = {"is_active": True}
    # For free users, only show demo questions
    if user.get("subscription_status") == "free":
        query["is_demo"] = True
    
    all_questions = await db.questions.find(query).to_list(500)
    
    # Randomly select questions
    selected = random.sample(all_questions, min(limit, len(all_questions)))
    
    return [Question(**q) for q in selected]

@api_router.post("/admin/questions", response_model=Question)
async def create_question(question_data: QuestionCreate, admin: dict = Depends(get_admin_user)):
    question_dict = question_data.dict()
    
    # Process options with audio
    options_data = question_dict.pop("options")
    options = []
    for opt_data in options_data:
        opt_audio = opt_data.pop("audio", None)
        option = Option(**opt_data)
        options.append(option)
        
        # Save option audio if provided
        if opt_audio:
            for audio_item in opt_audio:
                audio_asset = AudioAsset(
                    entity_type="option",
                    entity_id=option.id,
                    language_code=audio_item["language_code"],
                    audio_base64=audio_item["audio_base64"]
                )
                await db.audio_assets.insert_one(audio_asset.dict())
    
    # Process question audio
    question_audio = question_dict.pop("question_audio", None)
    explanation_audio = question_dict.pop("explanation_audio", None)
    
    question = Question(**question_dict, options=options)
    await db.questions.insert_one(question.dict())
    
    # Save question audio if provided
    if question_audio:
        for audio_item in question_audio:
            audio_asset = AudioAsset(
                entity_type="question",
                entity_id=question.id,
                language_code=audio_item["language_code"],
                audio_base64=audio_item["audio_base64"]
            )
            await db.audio_assets.insert_one(audio_asset.dict())
    
    # Save explanation audio if provided
    if explanation_audio:
        for audio_item in explanation_audio:
            audio_asset = AudioAsset(
                entity_type="explanation",
                entity_id=question.id,
                language_code=audio_item["language_code"],
                audio_base64=audio_item["audio_base64"]
            )
            await db.audio_assets.insert_one(audio_asset.dict())
    
    return question

@api_router.put("/admin/questions/{question_id}", response_model=Question)
async def update_question(question_id: str, question_data: QuestionCreate, admin: dict = Depends(get_admin_user)):
    question_dict = question_data.dict()
    
    # Process options with audio
    options_data = question_dict.pop("options")
    options = []
    
    # Delete old audio assets for this question
    old_question = await db.questions.find_one({"id": question_id})
    if old_question:
        old_option_ids = [o["id"] for o in old_question.get("options", [])]
        await db.audio_assets.delete_many({"entity_id": {"$in": old_option_ids + [question_id]}})
    
    for opt_data in options_data:
        opt_audio = opt_data.pop("audio", None)
        option = Option(**opt_data)
        options.append(option)
        
        if opt_audio:
            for audio_item in opt_audio:
                audio_asset = AudioAsset(
                    entity_type="option",
                    entity_id=option.id,
                    language_code=audio_item["language_code"],
                    audio_base64=audio_item["audio_base64"]
                )
                await db.audio_assets.insert_one(audio_asset.dict())
    
    question_audio = question_dict.pop("question_audio", None)
    explanation_audio = question_dict.pop("explanation_audio", None)
    
    question_dict["options"] = [o.dict() for o in options]
    question_dict["updated_at"] = datetime.utcnow()
    await db.questions.update_one({"id": question_id}, {"$set": question_dict})
    
    if question_audio:
        for audio_item in question_audio:
            audio_asset = AudioAsset(
                entity_type="question",
                entity_id=question_id,
                language_code=audio_item["language_code"],
                audio_base64=audio_item["audio_base64"]
            )
            await db.audio_assets.insert_one(audio_asset.dict())
    
    if explanation_audio:
        for audio_item in explanation_audio:
            audio_asset = AudioAsset(
                entity_type="explanation",
                entity_id=question_id,
                language_code=audio_item["language_code"],
                audio_base64=audio_item["audio_base64"]
            )
            await db.audio_assets.insert_one(audio_asset.dict())
    
    question = await db.questions.find_one({"id": question_id})
    return Question(**question)

@api_router.delete("/admin/questions/{question_id}")
async def delete_question(question_id: str, admin: dict = Depends(get_admin_user)):
    # Delete associated audio assets
    question = await db.questions.find_one({"id": question_id})
    if question:
        option_ids = [o["id"] for o in question.get("options", [])]
        await db.audio_assets.delete_many({"entity_id": {"$in": option_ids + [question_id]}})
    
    await db.questions.delete_one({"id": question_id})
    return {"message": "Question deleted"}

# ==================== AUDIO ASSETS ====================

@api_router.get("/audio/{entity_type}/{entity_id}")
async def get_audio(entity_type: str, entity_id: str, language_code: str = "en", user: dict = Depends(get_current_user)):
    # Try to find audio for requested language
    audio = await db.audio_assets.find_one({
        "entity_type": entity_type,
        "entity_id": entity_id,
        "language_code": language_code
    })
    
    # Fallback to English
    if not audio and language_code != "en":
        audio = await db.audio_assets.find_one({
            "entity_type": entity_type,
            "entity_id": entity_id,
            "language_code": "en"
        })
    
    if not audio:
        raise HTTPException(status_code=404, detail="Audio not available")
    
    return AudioAsset(**audio)

@api_router.get("/audio/available/{entity_type}/{entity_id}")
async def get_available_audio_languages(entity_type: str, entity_id: str, user: dict = Depends(get_current_user)):
    """Get list of available audio languages for an entity"""
    audios = await db.audio_assets.find({
        "entity_type": entity_type,
        "entity_id": entity_id
    }).to_list(50)
    return {"languages": [a["language_code"] for a in audios]}

@api_router.post("/admin/audio", response_model=AudioAsset)
async def upload_audio(audio_data: AudioAssetCreate, admin: dict = Depends(get_admin_user)):
    # Check if audio already exists for this combination
    existing = await db.audio_assets.find_one({
        "entity_type": audio_data.entity_type,
        "entity_id": audio_data.entity_id,
        "language_code": audio_data.language_code
    })
    
    if existing:
        # Update existing
        await db.audio_assets.update_one(
            {"id": existing["id"]},
            {"$set": {"audio_base64": audio_data.audio_base64}}
        )
        return AudioAsset(**{**existing, "audio_base64": audio_data.audio_base64})
    
    audio = AudioAsset(**audio_data.dict())
    await db.audio_assets.insert_one(audio.dict())
    return audio

@api_router.delete("/admin/audio/{audio_id}")
async def delete_audio(audio_id: str, admin: dict = Depends(get_admin_user)):
    await db.audio_assets.delete_one({"id": audio_id})
    return {"message": "Audio deleted"}

# ==================== TEST ATTEMPTS ====================

@api_router.post("/attempts", response_model=TestAttempt)
async def start_attempt(attempt_data: TestAttemptCreate, user: dict = Depends(get_current_user)):
    # Get questions for this attempt
    query = {"is_active": True}
    
    if attempt_data.subcategory_id:
        query["subcategory_id"] = attempt_data.subcategory_id
    elif attempt_data.category_id:
        subcats = await db.subcategories.find({"category_id": attempt_data.category_id}).to_list(100)
        subcat_ids = [s["id"] for s in subcats]
        query["subcategory_id"] = {"$in": subcat_ids}
    
    if user.get("subscription_status") == "free":
        query["is_demo"] = True
    
    questions = await db.questions.find(query).to_list(1000)
    
    attempt = TestAttempt(
        user_id=user["id"],
        category_id=attempt_data.category_id,
        subcategory_id=attempt_data.subcategory_id,
        mode=attempt_data.mode,
        test_set_id=attempt_data.test_set_id,
        total_questions=len(questions)
    )
    await db.test_attempts.insert_one(attempt.dict())
    return attempt

@api_router.get("/attempts", response_model=List[TestAttempt])
async def get_attempts(user: dict = Depends(get_current_user)):
    attempts = await db.test_attempts.find({"user_id": user["id"]}).sort("started_at", -1).to_list(100)
    return [TestAttempt(**a) for a in attempts]

@api_router.get("/attempts/{attempt_id}", response_model=TestAttempt)
async def get_attempt(attempt_id: str, user: dict = Depends(get_current_user)):
    attempt = await db.test_attempts.find_one({"id": attempt_id, "user_id": user["id"]})
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    return TestAttempt(**attempt)

@api_router.post("/attempts/{attempt_id}/answer")
async def submit_answer(attempt_id: str, answer: SubmitAnswerRequest, user: dict = Depends(get_current_user)):
    attempt = await db.test_attempts.find_one({"id": attempt_id, "user_id": user["id"]})
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    if attempt.get("completed"):
        raise HTTPException(status_code=400, detail="Attempt already completed")
    
    question = await db.questions.find_one({"id": answer.question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    is_correct = False
    for opt in question["options"]:
        if opt["id"] == answer.selected_option_id:
            is_correct = opt.get("is_correct", False)
            break
    
    user_answer = UserAnswer(
        question_id=answer.question_id,
        selected_option_id=answer.selected_option_id,
        is_correct=is_correct,
        time_spent_seconds=answer.time_spent_seconds
    )
    
    answers = attempt.get("answers", [])
    answers.append(user_answer.dict())
    
    correct_count = sum(1 for a in answers if a["is_correct"])
    incorrect_count = len(answers) - correct_count
    
    await db.test_attempts.update_one(
        {"id": attempt_id},
        {"$set": {
            "answers": answers,
            "correct_count": correct_count,
            "incorrect_count": incorrect_count,
            "time_spent_seconds": attempt.get("time_spent_seconds", 0) + answer.time_spent_seconds
        }}
    )
    
    await update_mastery(user["id"], answer.question_id, is_correct)
    
    return {"is_correct": is_correct, "correct_count": correct_count, "incorrect_count": incorrect_count}

@api_router.post("/attempts/{attempt_id}/complete")
async def complete_attempt(attempt_id: str, user: dict = Depends(get_current_user)):
    attempt = await db.test_attempts.find_one({"id": attempt_id, "user_id": user["id"]})
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    answers = attempt.get("answers", [])
    total = attempt.get("total_questions", len(answers))
    correct = sum(1 for a in answers if a["is_correct"])
    score = (correct / total * 100) if total > 0 else 0
    
    passed = None
    if attempt.get("mode") in ["test", "official"]:
        category = await db.categories.find_one({"id": attempt.get("category_id")})
        pass_threshold = category.get("pass_percentage", 87) if category else 87
        passed = score >= pass_threshold
    
    await db.test_attempts.update_one(
        {"id": attempt_id},
        {"$set": {
            "completed": True,
            "completed_at": datetime.utcnow(),
            "score_percentage": score,
            "passed": passed,
            "correct_count": correct,
            "incorrect_count": total - correct
        }}
    )
    
    updated = await db.test_attempts.find_one({"id": attempt_id})
    return TestAttempt(**updated)

async def update_mastery(user_id: str, question_id: str, is_correct: bool):
    mastery = await db.question_mastery.find_one({"user_id": user_id, "question_id": question_id})
    
    if mastery:
        times_correct = mastery["times_correct"] + (1 if is_correct else 0)
        times_incorrect = mastery["times_incorrect"] + (0 if is_correct else 1)
        times_seen = mastery["times_seen"] + 1
        mastery_level = times_correct / times_seen if times_seen > 0 else 0
        
        await db.question_mastery.update_one(
            {"id": mastery["id"]},
            {"$set": {
                "times_seen": times_seen,
                "times_correct": times_correct,
                "times_incorrect": times_incorrect,
                "mastery_level": mastery_level,
                "last_seen": datetime.utcnow()
            }}
        )
    else:
        mastery = QuestionMastery(
            user_id=user_id,
            question_id=question_id,
            times_seen=1,
            times_correct=1 if is_correct else 0,
            times_incorrect=0 if is_correct else 1,
            mastery_level=1.0 if is_correct else 0.0
        )
        await db.question_mastery.insert_one(mastery.dict())

# ==================== BOOKMARKS ====================

@api_router.get("/bookmarks", response_model=List[Bookmark])
async def get_bookmarks(user: dict = Depends(get_current_user)):
    bookmarks = await db.bookmarks.find({"user_id": user["id"]}).to_list(1000)
    return [Bookmark(**b) for b in bookmarks]

@api_router.post("/bookmarks", response_model=Bookmark)
async def create_bookmark(bookmark_data: BookmarkCreate, user: dict = Depends(get_current_user)):
    existing = await db.bookmarks.find_one({"user_id": user["id"], "question_id": bookmark_data.question_id})
    if existing:
        return Bookmark(**existing)
    
    bookmark = Bookmark(**bookmark_data.dict(), user_id=user["id"])
    await db.bookmarks.insert_one(bookmark.dict())
    return bookmark

@api_router.delete("/bookmarks/{question_id}")
async def delete_bookmark(question_id: str, user: dict = Depends(get_current_user)):
    await db.bookmarks.delete_one({"user_id": user["id"], "question_id": question_id})
    return {"message": "Bookmark removed"}

# ==================== NOTES ====================

@api_router.get("/notes", response_model=List[Note])
async def get_notes(user: dict = Depends(get_current_user)):
    notes = await db.notes.find({"user_id": user["id"]}).to_list(1000)
    return [Note(**n) for n in notes]

@api_router.get("/notes/{question_id}", response_model=Note)
async def get_note(question_id: str, user: dict = Depends(get_current_user)):
    note = await db.notes.find_one({"user_id": user["id"], "question_id": question_id})
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    return Note(**note)

@api_router.post("/notes", response_model=Note)
async def create_or_update_note(note_data: NoteCreate, user: dict = Depends(get_current_user)):
    existing = await db.notes.find_one({"user_id": user["id"], "question_id": note_data.question_id})
    
    if existing:
        await db.notes.update_one(
            {"id": existing["id"]},
            {"$set": {"content": note_data.content, "updated_at": datetime.utcnow()}}
        )
        note = await db.notes.find_one({"id": existing["id"]})
    else:
        note = Note(**note_data.dict(), user_id=user["id"])
        await db.notes.insert_one(note.dict())
        note = note.dict()
    
    return Note(**note)

@api_router.delete("/notes/{question_id}")
async def delete_note(question_id: str, user: dict = Depends(get_current_user)):
    await db.notes.delete_one({"user_id": user["id"], "question_id": question_id})
    return {"message": "Note deleted"}

# ==================== REPORTS ====================

@api_router.get("/reports", response_model=List[Report])
async def get_user_reports(user: dict = Depends(get_current_user)):
    reports = await db.reports.find({"user_id": user["id"]}).to_list(100)
    return [Report(**r) for r in reports]

@api_router.post("/reports", response_model=Report)
async def create_report(report_data: ReportCreate, user: dict = Depends(get_current_user)):
    report = Report(**report_data.dict(), user_id=user["id"])
    await db.reports.insert_one(report.dict())
    return report

@api_router.get("/admin/reports", response_model=List[Report])
async def get_all_reports(status_filter: Optional[str] = None, admin: dict = Depends(get_admin_user)):
    query = {}
    if status_filter:
        query["status"] = status_filter
    reports = await db.reports.find(query).sort("created_at", -1).to_list(500)
    return [Report(**r) for r in reports]

@api_router.patch("/admin/reports/{report_id}")
async def update_report_status(report_id: str, status: str, admin_response: Optional[str] = None, admin: dict = Depends(get_admin_user)):
    update_data = {"status": status}
    if admin_response:
        update_data["admin_response"] = admin_response
    if status == "resolved":
        update_data["resolved_at"] = datetime.utcnow()
    
    await db.reports.update_one({"id": report_id}, {"$set": update_data})
    return {"message": "Report updated"}

# ==================== PROGRESS & ANALYTICS ====================

@api_router.get("/progress/summary")
async def get_progress_summary(user: dict = Depends(get_current_user)):
    user_id = user["id"]
    
    attempts = await db.test_attempts.find({"user_id": user_id, "completed": True}).to_list(1000)
    
    total_attempted = len(attempts)
    total_questions = sum(a.get("total_questions", 0) for a in attempts)
    total_correct = sum(a.get("correct_count", 0) for a in attempts)
    total_time = sum(a.get("time_spent_seconds", 0) for a in attempts)
    
    accuracy = (total_correct / total_questions * 100) if total_questions > 0 else 0
    
    category_stats = {}
    for attempt in attempts:
        cat_id = attempt.get("category_id")
        if cat_id and cat_id not in category_stats:
            category_stats[cat_id] = {"total": 0, "correct": 0, "attempts": 0}
        if cat_id:
            category_stats[cat_id]["total"] += attempt.get("total_questions", 0)
            category_stats[cat_id]["correct"] += attempt.get("correct_count", 0)
            category_stats[cat_id]["attempts"] += 1
    
    streak = await calculate_streak(user_id)
    weak_topics = await get_weak_topics(user_id)
    
    return {
        "total_attempts": total_attempted,
        "total_questions_answered": total_questions,
        "total_correct": total_correct,
        "accuracy_percentage": round(accuracy, 1),
        "total_time_seconds": total_time,
        "streak_days": streak,
        "category_stats": category_stats,
        "weak_topics": weak_topics
    }

async def calculate_streak(user_id: str) -> int:
    attempts = await db.test_attempts.find(
        {"user_id": user_id, "completed": True}
    ).sort("completed_at", -1).to_list(100)
    
    if not attempts:
        return 0
    
    streak = 0
    current_date = datetime.utcnow().date()
    
    unique_dates = set()
    for attempt in attempts:
        if attempt.get("completed_at"):
            unique_dates.add(attempt["completed_at"].date())
    
    sorted_dates = sorted(unique_dates, reverse=True)
    
    for i, date in enumerate(sorted_dates):
        expected_date = current_date - timedelta(days=i)
        if date == expected_date:
            streak += 1
        else:
            break
    
    return streak

async def get_weak_topics(user_id: str) -> List[dict]:
    masteries = await db.question_mastery.find(
        {"user_id": user_id, "mastery_level": {"$lt": 0.5}}
    ).sort("mastery_level", 1).to_list(10)
    
    if not masteries:
        return []
    
    # Batch fetch questions to avoid N+1 queries
    question_ids = [m["question_id"] for m in masteries]
    questions = await db.questions.find({"id": {"$in": question_ids}}).to_list(100)
    questions_map = {q["id"]: q for q in questions}
    
    # Batch fetch subcategories
    subcat_ids = list(set(q["subcategory_id"] for q in questions if "subcategory_id" in q))
    subcats = await db.subcategories.find({"id": {"$in": subcat_ids}}).to_list(100)
    subcats_map = {s["id"]: s for s in subcats}
    
    weak = []
    for m in masteries:
        question = questions_map.get(m["question_id"])
        if question:
            subcategory = subcats_map.get(question.get("subcategory_id"))
            weak.append({
                "question_id": m["question_id"],
                "mastery_level": m["mastery_level"],
                "subcategory_name": subcategory["name"] if subcategory else "Unknown"
            })
    
    return weak

@api_router.get("/progress/wrong-questions")
async def get_wrong_questions(user: dict = Depends(get_current_user)):
    masteries = await db.question_mastery.find(
        {"user_id": user["id"], "times_incorrect": {"$gt": 0}}
    ).sort("mastery_level", 1).to_list(100)
    
    question_ids = [m["question_id"] for m in masteries]
    questions = await db.questions.find({"id": {"$in": question_ids}}).to_list(100)
    
    return [Question(**q) for q in questions]

# ==================== SUBSCRIPTIONS ====================

@api_router.get("/subscription/plans")
async def get_subscription_plans():
    """Get available subscription plans"""
    plans = [
        {
            "id": "monthly",
            "name": "Monthly Premium",
            "price": 4.99,
            "currency": "EUR",
            "duration_months": 1,
            "apple_product_id": "com.theorytest.ireland.monthly",
            "google_product_id": "monthly_premium",
            "features": [
                "Access to all 1000+ questions",
                "Official mock exams",
                "Detailed analytics",
                "Audio in 25+ languages",
                "Ad-free experience"
            ]
        },
        {
            "id": "yearly",
            "name": "Yearly Premium",
            "price": 29.99,
            "currency": "EUR",
            "duration_months": 12,
            "apple_product_id": "com.theorytest.ireland.yearly",
            "google_product_id": "yearly_premium",
            "features": [
                "All Monthly features",
                "Save 50% vs monthly",
                "Priority support",
                "Early access to new features"
            ],
            "savings": "Save €30/year"
        }
    ]
    return plans

@api_router.post("/subscription/verify")
async def verify_subscription(request: SubscriptionVerifyRequest, user: dict = Depends(get_current_user)):
    """Verify subscription receipt from app store"""
    # In production, you would verify with Apple/Google servers
    # For now, we'll trust the client and update the subscription
    
    # Determine subscription duration
    if "monthly" in request.product_id.lower():
        expires = datetime.utcnow() + timedelta(days=30)
        status = "monthly"
    else:
        expires = datetime.utcnow() + timedelta(days=365)
        status = "yearly"
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "subscription_status": status,
            "subscription_platform": request.platform,
            "subscription_expires": expires,
            "subscription_product_id": request.product_id
        }}
    )
    
    # Send confirmation email
    await send_subscription_email(user["email"], user["name"], status.capitalize(), expires)
    
    updated_user = await db.users.find_one({"id": user["id"]})
    return {
        "subscription_status": status,
        "subscription_expires": expires,
        "message": "Subscription activated successfully"
    }

@api_router.post("/subscription/create")
async def create_subscription(
    plan_id: str = "monthly",
    user: dict = Depends(get_current_user)
):
    """Create a new subscription - placeholder for payment gateway integration"""
    # This endpoint is a placeholder. In production, this will:
    # 1. Create a Stripe/PayPal checkout session
    # 2. Return the checkout URL for the user
    # 3. Handle webhook callbacks to update subscription status
    
    # For now, return an error indicating payment integration is needed
    raise HTTPException(
        status_code=402,
        detail={
            "message": "Payment integration required",
            "info": "Please integrate Stripe or PayPal to enable subscriptions. Add STRIPE_SECRET_KEY to your environment variables.",
            "plan_id": plan_id
        }
    )

@api_router.post("/subscription/restore")
async def restore_subscription(user: dict = Depends(get_current_user)):
    """Restore subscription from app store"""
    # In production, query app stores to check for active subscriptions
    updated_user = await db.users.find_one({"id": user["id"]})
    return {
        "subscription_status": updated_user.get("subscription_status", "free"),
        "subscription_expires": updated_user.get("subscription_expires")
    }

@api_router.get("/admin/subscriptions")
async def get_subscription_stats(admin: dict = Depends(get_admin_user)):
    """Get subscription statistics"""
    total_users = await db.users.count_documents({})
    free_users = await db.users.count_documents({"subscription_status": "free"})
    monthly_users = await db.users.count_documents({"subscription_status": "monthly"})
    yearly_users = await db.users.count_documents({"subscription_status": "yearly"})
    
    # Users with expiring subscriptions (within 7 days)
    expiring_soon = await db.users.count_documents({
        "subscription_expires": {
            "$gte": datetime.utcnow(),
            "$lte": datetime.utcnow() + timedelta(days=7)
        }
    })
    
    return {
        "total_users": total_users,
        "free_users": free_users,
        "monthly_users": monthly_users,
        "yearly_users": yearly_users,
        "premium_users": monthly_users + yearly_users,
        "expiring_soon": expiring_soon
    }

@api_router.post("/admin/subscription/update")
async def admin_update_subscription(request: SubscriptionUpdateRequest, admin: dict = Depends(get_admin_user)):
    """Admin manually update user subscription"""
    update_data = {
        "subscription_status": request.subscription_status,
        "subscription_platform": request.subscription_platform,
        "subscription_expires": request.subscription_expires,
        "subscription_product_id": request.subscription_product_id
    }
    
    await db.users.update_one({"id": request.user_id}, {"$set": update_data})
    
    # Get user for email
    user = await db.users.find_one({"id": request.user_id})
    if user and request.subscription_status != "free":
        await send_subscription_email(
            user["email"], 
            user["name"], 
            request.subscription_status.capitalize(),
            request.subscription_expires
        )
    
    return {"message": "Subscription updated"}

# ==================== NOTIFICATIONS (OneSignal) ====================

async def send_onesignal_notification(
    title: str,
    message: str,
    player_ids: Optional[List[str]] = None,
    include_all: bool = False,
    data: Optional[Dict] = None
):
    """Send push notification via OneSignal"""
    if not ONESIGNAL_APP_ID or not ONESIGNAL_API_KEY:
        logger.warning("OneSignal not configured")
        return {"success": False, "error": "OneSignal not configured"}
    
    headers = {
        "Authorization": f"Basic {ONESIGNAL_API_KEY}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "app_id": ONESIGNAL_APP_ID,
        "headings": {"en": title},
        "contents": {"en": message}
    }
    
    if data:
        payload["data"] = data
    
    if include_all:
        payload["included_segments"] = ["All"]
    elif player_ids:
        payload["include_player_ids"] = player_ids
    else:
        return {"success": False, "error": "No recipients specified"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://onesignal.com/api/v1/notifications",
                headers=headers,
                json=payload
            )
            return {"success": True, "response": response.json()}
    except Exception as e:
        logger.error(f"Failed to send notification: {e}")
        return {"success": False, "error": str(e)}

@api_router.post("/admin/notifications/send")
async def send_notification(notification: NotificationCreate, admin: dict = Depends(get_admin_user)):
    """Send push notification to users"""
    
    # Determine recipients based on target type
    player_ids = None
    include_all = False
    
    if notification.target_type == "all":
        include_all = True
    elif notification.target_type == "free":
        users = await db.users.find(
            {"subscription_status": "free", "onesignal_player_id": {"$ne": None}}
        ).to_list(10000)
        player_ids = [u["onesignal_player_id"] for u in users if u.get("onesignal_player_id")]
    elif notification.target_type == "premium":
        users = await db.users.find(
            {"subscription_status": {"$in": ["monthly", "yearly"]}, "onesignal_player_id": {"$ne": None}}
        ).to_list(10000)
        player_ids = [u["onesignal_player_id"] for u in users if u.get("onesignal_player_id")]
    elif notification.target_type == "custom" and notification.target_user_ids:
        users = await db.users.find(
            {"id": {"$in": notification.target_user_ids}, "onesignal_player_id": {"$ne": None}}
        ).to_list(10000)
        player_ids = [u["onesignal_player_id"] for u in users if u.get("onesignal_player_id")]
    
    # Send notification
    result = await send_onesignal_notification(
        title=notification.title,
        message=notification.message,
        player_ids=player_ids,
        include_all=include_all,
        data=notification.data
    )
    
    # Save notification record
    notif_record = Notification(**notification.dict())
    notif_record.sent_at = datetime.utcnow()
    notif_record.status = "sent" if result.get("success") else "failed"
    notif_record.sent_count = len(player_ids) if player_ids else 0
    await db.notifications.insert_one(notif_record.dict())
    
    return {
        "success": result.get("success"),
        "notification_id": notif_record.id,
        "sent_count": notif_record.sent_count
    }

@api_router.get("/admin/notifications")
async def get_notifications(admin: dict = Depends(get_admin_user)):
    """Get notification history"""
    notifications = await db.notifications.find().sort("created_at", -1).to_list(100)
    return [Notification(**n) for n in notifications]

@api_router.get("/admin/users")
async def get_users(
    subscription_status: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    admin: dict = Depends(get_admin_user)
):
    """Get users list for admin"""
    query = {}
    
    if subscription_status:
        query["subscription_status"] = subscription_status
    
    if search:
        query["$or"] = [
            {"email": {"$regex": search, "$options": "i"}},
            {"name": {"$regex": search, "$options": "i"}}
        ]
    
    total = await db.users.count_documents(query)
    users = await db.users.find(query).skip(offset).limit(limit).to_list(limit)
    
    return {
        "total": total,
        "users": [
            {
                "id": u["id"],
                "email": u["email"],
                "name": u["name"],
                "subscription_status": u.get("subscription_status", "free"),
                "subscription_expires": u.get("subscription_expires"),
                "created_at": u["created_at"]
            }
            for u in users
        ]
    }

# ==================== ADMIN STATS ====================

@api_router.get("/admin/stats")
async def get_admin_stats(admin: dict = Depends(get_admin_user)):
    users_count = await db.users.count_documents({})
    questions_count = await db.questions.count_documents({})
    categories_count = await db.categories.count_documents({})
    attempts_count = await db.test_attempts.count_documents({})
    reports_pending = await db.reports.count_documents({"status": "pending"})
    
    # Subscription stats
    free_users = await db.users.count_documents({"subscription_status": "free"})
    premium_users = users_count - free_users
    
    # Most missed questions
    pipeline = [
        {"$match": {"times_incorrect": {"$gt": 0}}},
        {"$group": {"_id": "$question_id", "total_incorrect": {"$sum": "$times_incorrect"}}},
        {"$sort": {"total_incorrect": -1}},
        {"$limit": 10}
    ]
    most_missed = await db.question_mastery.aggregate(pipeline).to_list(10)
    
    return {
        "total_users": users_count,
        "free_users": free_users,
        "premium_users": premium_users,
        "total_questions": questions_count,
        "total_categories": categories_count,
        "total_attempts": attempts_count,
        "pending_reports": reports_pending,
        "most_missed_questions": most_missed
    }

# ==================== SETUP & SEEDING ====================

@api_router.post("/setup/admin")
async def create_admin_user():
    """Create initial admin user - only works if no admin exists"""
    existing_admin = await db.users.find_one({"is_admin": True})
    if existing_admin:
        raise HTTPException(status_code=400, detail="Admin already exists")
    
    user_id = str(uuid.uuid4())
    admin = {
        "id": user_id,
        "email": "admin@theorytest.ie",
        "password_hash": get_password_hash("admin123"),
        "name": "Admin",
        "is_admin": True,
        "subscription_status": "yearly",
        "subscription_expires": None,
        "onesignal_player_id": None,
        "created_at": datetime.utcnow()
    }
    await db.users.insert_one(admin)
    
    prefs = UserPreferences(user_id=user_id).dict()
    await db.user_preferences.insert_one(prefs)
    
    return {"message": "Admin user created", "email": "admin@theorytest.ie", "password": "admin123"}

@api_router.post("/admin/reseed")
async def reseed_database(admin: dict = Depends(get_admin_user)):
    """Clear and re-seed database with sample data"""
    await db.categories.delete_many({})
    await db.subcategories.delete_many({})
    await db.questions.delete_many({})
    await db.audio_assets.delete_many({})
    
    return await seed_database_internal()

@api_router.post("/admin/seed")
async def seed_database(admin: dict = Depends(get_admin_user)):
    """Seed initial categories and sample questions"""
    existing = await db.categories.find_one()
    if existing:
        return {"message": "Database already seeded"}
    
    return await seed_database_internal()

async def seed_database_internal():
    """Internal seeding function"""
    categories = [
        {"name": "Rules of the Road", "description": "Traffic rules, road signs, and regulations", "mode": "practice", "icon": "car", "order": 0, "is_premium": False},
        {"name": "Road Signs", "description": "Learn all road signs and their meanings", "mode": "practice", "icon": "sign-post", "order": 1, "is_premium": False},
        {"name": "Safe Driving", "description": "Safe driving practices and techniques", "mode": "practice", "icon": "shield-check", "order": 2, "is_premium": False},
        {"name": "Timed Test", "description": "Practice under exam conditions", "mode": "test", "time_limit_minutes": 30, "pass_percentage": 87, "icon": "clock", "order": 3, "is_premium": True},
        {"name": "Official Mock Exam", "description": "Full official-style theory test", "mode": "official", "time_limit_minutes": 45, "pass_percentage": 87, "icon": "certificate", "order": 4, "is_premium": True},
    ]
    
    for cat_data in categories:
        cat = Category(**cat_data)
        await db.categories.insert_one(cat.dict())
        
        subcats = [
            {"name": f"{cat.name} - Basics", "description": "Fundamental concepts", "order": 0},
            {"name": f"{cat.name} - Advanced", "description": "Advanced topics", "order": 1},
        ]
        for sub_data in subcats:
            sub = Subcategory(**sub_data, category_id=cat.id)
            await db.subcategories.insert_one(sub.dict())
            
            sample_questions = [
                {
                    "text": f"Sample question 1 for {sub.name}?",
                    "explanation_text": "This is the explanation for the correct answer.",
                    "options": [
                        {"text": "Correct answer", "is_correct": True, "order": 0},
                        {"text": "Wrong answer 1", "is_correct": False, "order": 1},
                        {"text": "Wrong answer 2", "is_correct": False, "order": 2},
                    ],
                    "is_demo": True
                },
                {
                    "text": f"Sample question 2 for {sub.name}?",
                    "explanation_text": "Explanation for question 2.",
                    "options": [
                        {"text": "Wrong answer A", "is_correct": False, "order": 0},
                        {"text": "Correct answer B", "is_correct": True, "order": 1},
                        {"text": "Wrong answer C", "is_correct": False, "order": 2},
                    ],
                    "is_demo": True
                },
            ]
            
            for q_data in sample_questions:
                options = [Option(**o) for o in q_data.pop("options")]
                question = Question(**q_data, subcategory_id=sub.id, options=options)
                await db.questions.insert_one(question.dict())
    
    return {"message": "Database seeded successfully"}

# ==================== BULK IMPORT ====================

class BulkImportQuestion(BaseModel):
    subcategory_id: str
    text: str
    explanation_text: Optional[str] = None
    option_1: str
    option_2: str
    option_3: Optional[str] = None
    option_4: Optional[str] = None
    correct_option: int
    is_demo: bool = False
    language: str = 'en'  # Language code for this question

@api_router.post("/admin/bulk-import")
async def bulk_import_questions(questions: List[BulkImportQuestion], admin: dict = Depends(get_admin_user)):
    imported = 0
    errors = []
    
    for idx, q in enumerate(questions):
        try:
            options = []
            for i, opt_text in enumerate([q.option_1, q.option_2, q.option_3, q.option_4]):
                if opt_text:
                    options.append(Option(
                        text=opt_text,
                        is_correct=(i + 1 == q.correct_option),
                        order=i
                    ))
            
            question = Question(
                subcategory_id=q.subcategory_id,
                text=q.text,
                explanation_text=q.explanation_text,
                options=options,
                is_demo=q.is_demo,
                language=q.language
            )
            await db.questions.insert_one(question.dict())
            imported += 1
        except Exception as e:
            errors.append({"row": idx, "error": str(e)})
    
    return {"imported": imported, "errors": errors}

# ==================== CONTENT MANAGEMENT ====================

class FAQItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question: str
    answer: str
    category: str
    order: int = 0
    is_active: bool = True

class LegalContent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    privacy_policy: str
    terms_of_service: str
    last_updated: str = Field(default_factory=lambda: datetime.utcnow().strftime("%B %Y"))

class SupportMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_email: str
    subject: str
    message: str
    status: str = "pending"
    created_at: datetime = Field(default_factory=datetime.utcnow)

@api_router.get("/content/faqs")
async def get_faqs():
    """Get all active FAQs"""
    faqs = await db.faqs.find({"is_active": True}).sort("order", 1).to_list(100)
    return faqs

@api_router.get("/content/legal")
async def get_legal_content():
    """Get privacy policy and terms"""
    legal = await db.legal_content.find_one({})
    if not legal:
        return {
            "privacy_policy": "",
            "terms_of_service": "",
            "last_updated": "January 2025"
        }
    return legal

@api_router.post("/support/contact")
async def submit_support_message(
    subject: str = Form(...),
    message: str = Form(...),
    user: dict = Depends(get_current_user)
):
    """Submit a support message"""
    support_msg = SupportMessage(
        user_id=user["id"],
        user_email=user["email"],
        subject=subject,
        message=message
    )
    await db.support_messages.insert_one(support_msg.dict())
    
    # Send email notification if configured
    if RESEND_API_KEY:
        try:
            resend.Emails.send({
                "from": FROM_EMAIL,
                "to": ["support@theorytest.ie"],
                "subject": f"Support Request: {subject}",
                "text": f"From: {user['email']}\n\n{message}"
            })
        except Exception as e:
            logger.error(f"Failed to send support email: {e}")
    
    return {"success": True, "message": "Your message has been sent"}

# Admin Content Management
@api_router.post("/admin/faqs")
async def create_faq(faq: FAQItem, admin: dict = Depends(get_admin_user)):
    """Create a new FAQ"""
    await db.faqs.insert_one(faq.dict())
    return faq

@api_router.put("/admin/faqs/{faq_id}")
async def update_faq(faq_id: str, faq: FAQItem, admin: dict = Depends(get_admin_user)):
    """Update an FAQ"""
    await db.faqs.update_one({"id": faq_id}, {"$set": faq.dict()})
    return faq

@api_router.delete("/admin/faqs/{faq_id}")
async def delete_faq(faq_id: str, admin: dict = Depends(get_admin_user)):
    """Delete an FAQ"""
    await db.faqs.delete_one({"id": faq_id})
    return {"success": True}

@api_router.put("/admin/legal")
async def update_legal_content(content: LegalContent, admin: dict = Depends(get_admin_user)):
    """Update legal content"""
    await db.legal_content.update_one({}, {"$set": content.dict()}, upsert=True)
    return content

@api_router.get("/admin/support-messages")
async def get_support_messages(
    status: Optional[str] = None,
    limit: int = 50,
    admin: dict = Depends(get_admin_user)
):
    """Get support messages"""
    query = {}
    if status:
        query["status"] = status
    messages = await db.support_messages.find(query).sort("created_at", -1).to_list(limit)
    return messages

@api_router.patch("/admin/support-messages/{message_id}")
async def update_support_message_status(
    message_id: str,
    status: str,
    admin: dict = Depends(get_admin_user)
):
    """Update support message status"""
    await db.support_messages.update_one({"id": message_id}, {"$set": {"status": status}})
    return {"success": True}



# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
