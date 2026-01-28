from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Header
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from passlib.context import CryptContext
from jose import JWTError, jwt
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-super-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Create the main app
app = FastAPI(title="Theory Test App API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# ==================== MODELS ====================

# User Models
class UserCreate(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    is_admin: bool = False
    subscription_status: str = "free"
    subscription_expires: Optional[datetime] = None
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Category Models
class CategoryCreate(BaseModel):
    name: str
    description: str
    icon: Optional[str] = None
    is_free: bool = False
    order: int = 0

class CategoryResponse(BaseModel):
    category_id: str
    name: str
    description: str
    icon: Optional[str] = None
    is_free: bool
    order: int
    question_count: int = 0
    created_at: datetime

# Option Model
class OptionCreate(BaseModel):
    text: str
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    is_correct: bool = False

class OptionResponse(BaseModel):
    option_id: str
    text: str
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    is_correct: bool = False

# Question Models
class QuestionCreate(BaseModel):
    category_id: str
    text: str
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: List[OptionCreate]  # 3-4 options
    audio_translations: Optional[Dict[str, str]] = None  # {language_code: audio_base64}

class QuestionResponse(BaseModel):
    question_id: str
    category_id: str
    text: str
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: List[OptionResponse]
    audio_translations: Optional[Dict[str, str]] = None
    created_at: datetime

class QuestionUpdate(BaseModel):
    text: Optional[str] = None
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: Optional[List[OptionCreate]] = None
    audio_translations: Optional[Dict[str, str]] = None

# Answer Model
class AnswerSubmit(BaseModel):
    question_id: str
    selected_option_id: str

class AnswerResponse(BaseModel):
    is_correct: bool
    correct_option_id: str
    explanation: Optional[str] = None

# Progress Models
class UserProgress(BaseModel):
    user_id: str
    category_id: str
    completed_questions: int = 0
    correct_answers: int = 0
    total_attempts: int = 0
    last_question_id: Optional[str] = None
    completed: bool = False

# Settings Model
class UserSettings(BaseModel):
    tts_enabled: bool = True
    uploaded_audio_enabled: bool = True
    selected_language: str = "en"
    auto_play_audio: bool = False

# Session Model (for Google OAuth)
class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

# ==================== HELPER FUNCTIONS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    """Get current user from JWT token or session token"""
    if not authorization:
        return None
    
    try:
        # Handle Bearer token
        if authorization.startswith("Bearer "):
            token = authorization.split(" ")[1]
        else:
            token = authorization
        
        # First try JWT decode
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            user_id = payload.get("sub")
            if user_id:
                user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
                return user
        except JWTError:
            pass
        
        # Then try session token
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if expires_at:
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if expires_at > datetime.now(timezone.utc):
                    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
                    return user
        
        return None
    except Exception as e:
        logging.error(f"Auth error: {e}")
        return None

async def require_auth(authorization: Optional[str] = Header(None)) -> dict:
    """Require authentication - raises error if not authenticated"""
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

async def require_admin(authorization: Optional[str] = Header(None)) -> dict:
    """Require admin authentication"""
    user = await require_auth(authorization)
    if not user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    """Register a new user with email/password"""
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_password = get_password_hash(user_data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "password_hash": hashed_password,
        "picture": None,
        "is_admin": False,
        "subscription_status": "free",
        "subscription_expires": None,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.users.insert_one(user_doc)
    
    # Create default settings
    await db.user_settings.insert_one({
        "user_id": user_id,
        "tts_enabled": True,
        "uploaded_audio_enabled": True,
        "selected_language": "en",
        "auto_play_audio": False
    })
    
    access_token = create_access_token(data={"sub": user_id})
    
    user_response = UserResponse(
        user_id=user_id,
        email=user_data.email,
        name=user_data.name,
        is_admin=False,
        subscription_status="free",
        created_at=user_doc["created_at"]
    )
    
    return TokenResponse(access_token=access_token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin):
    """Login with email/password"""
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user or not verify_password(user_data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(data={"sub": user["user_id"]})
    
    user_response = UserResponse(
        user_id=user["user_id"],
        email=user["email"],
        name=user["name"],
        picture=user.get("picture"),
        is_admin=user.get("is_admin", False),
        subscription_status=user.get("subscription_status", "free"),
        subscription_expires=user.get("subscription_expires"),
        created_at=user["created_at"]
    )
    
    return TokenResponse(access_token=access_token, user=user_response)

@api_router.post("/auth/google/callback")
async def google_auth_callback(session_id: str):
    """Exchange session_id for user data from Emergent Auth"""
    try:
        async with httpx.AsyncClient() as client_http:
            response = await client_http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = response.json()
            
            # Check if user exists
            existing = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
            
            if existing:
                user_id = existing["user_id"]
                user_doc = existing
            else:
                # Create new user
                user_id = f"user_{uuid.uuid4().hex[:12]}"
                user_doc = {
                    "user_id": user_id,
                    "email": user_data["email"],
                    "name": user_data["name"],
                    "picture": user_data.get("picture"),
                    "is_admin": False,
                    "subscription_status": "free",
                    "subscription_expires": None,
                    "created_at": datetime.now(timezone.utc)
                }
                await db.users.insert_one(user_doc)
                
                # Create default settings
                await db.user_settings.insert_one({
                    "user_id": user_id,
                    "tts_enabled": True,
                    "uploaded_audio_enabled": True,
                    "selected_language": "en",
                    "auto_play_audio": False
                })
            
            # Store session
            session_token = user_data["session_token"]
            await db.user_sessions.delete_many({"user_id": user_id})
            await db.user_sessions.insert_one({
                "user_id": user_id,
                "session_token": session_token,
                "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
                "created_at": datetime.now(timezone.utc)
            })
            
            user_response = UserResponse(
                user_id=user_id,
                email=user_doc["email"],
                name=user_doc["name"],
                picture=user_doc.get("picture"),
                is_admin=user_doc.get("is_admin", False),
                subscription_status=user_doc.get("subscription_status", "free"),
                subscription_expires=user_doc.get("subscription_expires"),
                created_at=user_doc.get("created_at", datetime.now(timezone.utc))
            )
            
            return {"session_token": session_token, "user": user_response}
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=500, detail=f"Auth service error: {str(e)}")

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(require_auth)):
    """Get current user info"""
    return UserResponse(
        user_id=current_user["user_id"],
        email=current_user["email"],
        name=current_user["name"],
        picture=current_user.get("picture"),
        is_admin=current_user.get("is_admin", False),
        subscription_status=current_user.get("subscription_status", "free"),
        subscription_expires=current_user.get("subscription_expires"),
        created_at=current_user.get("created_at", datetime.now(timezone.utc))
    )

@api_router.post("/auth/logout")
async def logout(current_user: dict = Depends(require_auth)):
    """Logout user - delete session"""
    await db.user_sessions.delete_many({"user_id": current_user["user_id"]})
    return {"message": "Logged out successfully"}

# ==================== CATEGORY ROUTES ====================

@api_router.post("/categories", response_model=CategoryResponse)
async def create_category(category_data: CategoryCreate, admin: dict = Depends(require_admin)):
    """Create a new category (Admin only)"""
    category_id = f"cat_{uuid.uuid4().hex[:8]}"
    
    category_doc = {
        "category_id": category_id,
        "name": category_data.name,
        "description": category_data.description,
        "icon": category_data.icon,
        "is_free": category_data.is_free,
        "order": category_data.order,
        "question_count": 0,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.categories.insert_one(category_doc)
    return CategoryResponse(**category_doc)

@api_router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(current_user: dict = Depends(get_current_user)):
    """Get all categories"""
    categories = await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return [CategoryResponse(**cat) for cat in categories]

@api_router.get("/categories/{category_id}", response_model=CategoryResponse)
async def get_category(category_id: str):
    """Get a specific category"""
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return CategoryResponse(**category)

@api_router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(category_id: str, category_data: CategoryCreate, admin: dict = Depends(require_admin)):
    """Update a category (Admin only)"""
    result = await db.categories.update_one(
        {"category_id": category_id},
        {"$set": {
            "name": category_data.name,
            "description": category_data.description,
            "icon": category_data.icon,
            "is_free": category_data.is_free,
            "order": category_data.order
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    return CategoryResponse(**category)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, admin: dict = Depends(require_admin)):
    """Delete a category (Admin only)"""
    result = await db.categories.delete_one({"category_id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    # Also delete all questions in this category
    await db.questions.delete_many({"category_id": category_id})
    return {"message": "Category deleted"}

# ==================== QUESTION ROUTES ====================

@api_router.post("/questions", response_model=QuestionResponse)
async def create_question(question_data: QuestionCreate, admin: dict = Depends(require_admin)):
    """Create a new question (Admin only)"""
    # Validate category exists
    category = await db.categories.find_one({"category_id": question_data.category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Validate options (3-4 required, at least one correct)
    if len(question_data.options) < 3 or len(question_data.options) > 4:
        raise HTTPException(status_code=400, detail="Questions must have 3-4 options")
    
    correct_count = sum(1 for opt in question_data.options if opt.is_correct)
    if correct_count != 1:
        raise HTTPException(status_code=400, detail="Exactly one option must be correct")
    
    question_id = f"q_{uuid.uuid4().hex[:10]}"
    
    options = []
    for opt in question_data.options:
        options.append({
            "option_id": f"opt_{uuid.uuid4().hex[:8]}",
            "text": opt.text,
            "image_base64": opt.image_base64,
            "audio_base64": opt.audio_base64,
            "is_correct": opt.is_correct
        })
    
    question_doc = {
        "question_id": question_id,
        "category_id": question_data.category_id,
        "text": question_data.text,
        "description": question_data.description,
        "image_base64": question_data.image_base64,
        "audio_base64": question_data.audio_base64,
        "options": options,
        "audio_translations": question_data.audio_translations or {},
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.questions.insert_one(question_doc)
    
    # Update category question count
    await db.categories.update_one(
        {"category_id": question_data.category_id},
        {"$inc": {"question_count": 1}}
    )
    
    return QuestionResponse(
        question_id=question_id,
        category_id=question_data.category_id,
        text=question_data.text,
        description=question_data.description,
        image_base64=question_data.image_base64,
        audio_base64=question_data.audio_base64,
        options=[OptionResponse(**opt) for opt in options],
        audio_translations=question_data.audio_translations,
        created_at=question_doc["created_at"]
    )

@api_router.get("/questions/category/{category_id}", response_model=List[QuestionResponse])
async def get_questions_by_category(
    category_id: str,
    current_user: dict = Depends(get_current_user),
    authorization: Optional[str] = Header(None)
):
    """Get all questions in a category"""
    # Check if category exists
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Check subscription for non-free categories
    if not category.get("is_free", False):
        if not current_user:
            raise HTTPException(status_code=401, detail="Login required for this category")
        
        subscription_status = current_user.get("subscription_status", "free")
        if subscription_status != "premium":
            raise HTTPException(status_code=403, detail="Premium subscription required")
    
    questions = await db.questions.find({"category_id": category_id}, {"_id": 0}).to_list(1000)
    
    result = []
    for q in questions:
        result.append(QuestionResponse(
            question_id=q["question_id"],
            category_id=q["category_id"],
            text=q["text"],
            description=q.get("description"),
            image_base64=q.get("image_base64"),
            audio_base64=q.get("audio_base64"),
            options=[OptionResponse(**opt) for opt in q["options"]],
            audio_translations=q.get("audio_translations"),
            created_at=q["created_at"]
        ))
    
    return result

@api_router.get("/questions/{question_id}", response_model=QuestionResponse)
async def get_question(question_id: str):
    """Get a specific question"""
    question = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    return QuestionResponse(
        question_id=question["question_id"],
        category_id=question["category_id"],
        text=question["text"],
        description=question.get("description"),
        image_base64=question.get("image_base64"),
        audio_base64=question.get("audio_base64"),
        options=[OptionResponse(**opt) for opt in question["options"]],
        audio_translations=question.get("audio_translations"),
        created_at=question["created_at"]
    )

@api_router.put("/questions/{question_id}", response_model=QuestionResponse)
async def update_question(question_id: str, question_data: QuestionUpdate, admin: dict = Depends(require_admin)):
    """Update a question (Admin only)"""
    question = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    update_fields = {}
    if question_data.text is not None:
        update_fields["text"] = question_data.text
    if question_data.description is not None:
        update_fields["description"] = question_data.description
    if question_data.image_base64 is not None:
        update_fields["image_base64"] = question_data.image_base64
    if question_data.audio_base64 is not None:
        update_fields["audio_base64"] = question_data.audio_base64
    if question_data.audio_translations is not None:
        update_fields["audio_translations"] = question_data.audio_translations
    
    if question_data.options is not None:
        if len(question_data.options) < 3 or len(question_data.options) > 4:
            raise HTTPException(status_code=400, detail="Questions must have 3-4 options")
        
        correct_count = sum(1 for opt in question_data.options if opt.is_correct)
        if correct_count != 1:
            raise HTTPException(status_code=400, detail="Exactly one option must be correct")
        
        options = []
        for opt in question_data.options:
            options.append({
                "option_id": f"opt_{uuid.uuid4().hex[:8]}",
                "text": opt.text,
                "image_base64": opt.image_base64,
                "audio_base64": opt.audio_base64,
                "is_correct": opt.is_correct
            })
        update_fields["options"] = options
    
    if update_fields:
        await db.questions.update_one(
            {"question_id": question_id},
            {"$set": update_fields}
        )
    
    updated = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    return QuestionResponse(
        question_id=updated["question_id"],
        category_id=updated["category_id"],
        text=updated["text"],
        description=updated.get("description"),
        image_base64=updated.get("image_base64"),
        audio_base64=updated.get("audio_base64"),
        options=[OptionResponse(**opt) for opt in updated["options"]],
        audio_translations=updated.get("audio_translations"),
        created_at=updated["created_at"]
    )

@api_router.delete("/questions/{question_id}")
async def delete_question(question_id: str, admin: dict = Depends(require_admin)):
    """Delete a question (Admin only)"""
    question = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    await db.questions.delete_one({"question_id": question_id})
    
    # Update category question count
    await db.categories.update_one(
        {"category_id": question["category_id"]},
        {"$inc": {"question_count": -1}}
    )
    
    return {"message": "Question deleted"}

# ==================== ANSWER & PROGRESS ROUTES ====================

@api_router.post("/answers/submit", response_model=AnswerResponse)
async def submit_answer(answer: AnswerSubmit, current_user: dict = Depends(require_auth)):
    """Submit an answer to a question"""
    question = await db.questions.find_one({"question_id": answer.question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    # Find correct option
    correct_option = None
    selected_option = None
    for opt in question["options"]:
        if opt["is_correct"]:
            correct_option = opt
        if opt["option_id"] == answer.selected_option_id:
            selected_option = opt
    
    if not selected_option:
        raise HTTPException(status_code=400, detail="Invalid option selected")
    
    is_correct = selected_option["is_correct"]
    
    # Update progress
    progress = await db.user_progress.find_one({
        "user_id": current_user["user_id"],
        "category_id": question["category_id"]
    }, {"_id": 0})
    
    if progress:
        update = {
            "$inc": {"total_attempts": 1},
            "$set": {"last_question_id": answer.question_id}
        }
        if is_correct:
            # Check if this question was already answered correctly
            answered_questions = progress.get("answered_questions", [])
            if answer.question_id not in answered_questions:
                update["$inc"]["correct_answers"] = 1
                update["$inc"]["completed_questions"] = 1
                update["$push"] = {"answered_questions": answer.question_id}
        
        await db.user_progress.update_one(
            {"user_id": current_user["user_id"], "category_id": question["category_id"]},
            update
        )
    else:
        progress_doc = {
            "user_id": current_user["user_id"],
            "category_id": question["category_id"],
            "completed_questions": 1 if is_correct else 0,
            "correct_answers": 1 if is_correct else 0,
            "total_attempts": 1,
            "last_question_id": answer.question_id,
            "answered_questions": [answer.question_id] if is_correct else [],
            "completed": False
        }
        await db.user_progress.insert_one(progress_doc)
    
    return AnswerResponse(
        is_correct=is_correct,
        correct_option_id=correct_option["option_id"],
        explanation=question.get("description")
    )

@api_router.get("/progress/{category_id}", response_model=UserProgress)
async def get_progress(category_id: str, current_user: dict = Depends(require_auth)):
    """Get user progress for a category"""
    progress = await db.user_progress.find_one({
        "user_id": current_user["user_id"],
        "category_id": category_id
    }, {"_id": 0})
    
    if not progress:
        return UserProgress(
            user_id=current_user["user_id"],
            category_id=category_id
        )
    
    return UserProgress(**progress)

@api_router.get("/progress", response_model=List[UserProgress])
async def get_all_progress(current_user: dict = Depends(require_auth)):
    """Get all progress for current user"""
    progress_list = await db.user_progress.find(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    return [UserProgress(**p) for p in progress_list]

# ==================== SETTINGS ROUTES ====================

@api_router.get("/settings", response_model=UserSettings)
async def get_settings(current_user: dict = Depends(require_auth)):
    """Get user settings"""
    settings = await db.user_settings.find_one(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    )
    
    if not settings:
        return UserSettings()
    
    return UserSettings(
        tts_enabled=settings.get("tts_enabled", True),
        uploaded_audio_enabled=settings.get("uploaded_audio_enabled", True),
        selected_language=settings.get("selected_language", "en"),
        auto_play_audio=settings.get("auto_play_audio", False)
    )

@api_router.put("/settings", response_model=UserSettings)
async def update_settings(settings_data: UserSettings, current_user: dict = Depends(require_auth)):
    """Update user settings"""
    await db.user_settings.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": settings_data.dict()},
        upsert=True
    )
    return settings_data

# ==================== SUPPORTED LANGUAGES ====================

SUPPORTED_LANGUAGES = [
    # EU Languages
    {"code": "en", "name": "English", "region": "EU"},
    {"code": "de", "name": "German", "region": "EU"},
    {"code": "fr", "name": "French", "region": "EU"},
    {"code": "es", "name": "Spanish", "region": "EU"},
    {"code": "it", "name": "Italian", "region": "EU"},
    {"code": "pt", "name": "Portuguese", "region": "EU"},
    {"code": "nl", "name": "Dutch", "region": "EU"},
    {"code": "pl", "name": "Polish", "region": "EU"},
    {"code": "ro", "name": "Romanian", "region": "EU"},
    {"code": "el", "name": "Greek", "region": "EU"},
    {"code": "cs", "name": "Czech", "region": "EU"},
    {"code": "hu", "name": "Hungarian", "region": "EU"},
    {"code": "sv", "name": "Swedish", "region": "EU"},
    {"code": "da", "name": "Danish", "region": "EU"},
    {"code": "fi", "name": "Finnish", "region": "EU"},
    {"code": "sk", "name": "Slovak", "region": "EU"},
    {"code": "bg", "name": "Bulgarian", "region": "EU"},
    {"code": "hr", "name": "Croatian", "region": "EU"},
    {"code": "sl", "name": "Slovenian", "region": "EU"},
    {"code": "et", "name": "Estonian", "region": "EU"},
    {"code": "lv", "name": "Latvian", "region": "EU"},
    {"code": "lt", "name": "Lithuanian", "region": "EU"},
    # Asian Languages
    {"code": "zh", "name": "Chinese", "region": "Asia"},
    {"code": "ja", "name": "Japanese", "region": "Asia"},
    {"code": "ko", "name": "Korean", "region": "Asia"},
    {"code": "hi", "name": "Hindi", "region": "Asia"},
    {"code": "th", "name": "Thai", "region": "Asia"},
    {"code": "vi", "name": "Vietnamese", "region": "Asia"},
    {"code": "id", "name": "Indonesian", "region": "Asia"},
    {"code": "ms", "name": "Malay", "region": "Asia"},
    {"code": "tl", "name": "Filipino", "region": "Asia"},
    {"code": "bn", "name": "Bengali", "region": "Asia"},
    {"code": "ta", "name": "Tamil", "region": "Asia"},
    {"code": "te", "name": "Telugu", "region": "Asia"},
    {"code": "ur", "name": "Urdu", "region": "Asia"},
    {"code": "ar", "name": "Arabic", "region": "Asia"},
    {"code": "fa", "name": "Persian", "region": "Asia"},
    {"code": "tr", "name": "Turkish", "region": "Asia"},
]

@api_router.get("/languages")
async def get_languages():
    """Get list of supported languages"""
    return SUPPORTED_LANGUAGES

# ==================== ADMIN ROUTES ====================

@api_router.post("/admin/make-admin/{user_id}")
async def make_admin(user_id: str, admin: dict = Depends(require_admin)):
    """Make a user an admin (Admin only)"""
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_admin": True}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User is now an admin"}

@api_router.get("/admin/users", response_model=List[UserResponse])
async def get_all_users(admin: dict = Depends(require_admin)):
    """Get all users (Admin only)"""
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return [UserResponse(
        user_id=u["user_id"],
        email=u["email"],
        name=u["name"],
        picture=u.get("picture"),
        is_admin=u.get("is_admin", False),
        subscription_status=u.get("subscription_status", "free"),
        subscription_expires=u.get("subscription_expires"),
        created_at=u.get("created_at", datetime.now(timezone.utc))
    ) for u in users]

@api_router.post("/admin/set-subscription/{user_id}")
async def set_subscription(user_id: str, status: str = "premium", days: int = 30, admin: dict = Depends(require_admin)):
    """Set user subscription (Admin only)"""
    expires = datetime.now(timezone.utc) + timedelta(days=days) if status == "premium" else None
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {
            "subscription_status": status,
            "subscription_expires": expires
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": f"Subscription set to {status}"}

# ==================== SEED DATA ====================

@api_router.post("/seed-data")
async def seed_data():
    """Seed initial data for testing"""
    # Check if data already exists
    existing_cats = await db.categories.count_documents({})
    if existing_cats > 0:
        return {"message": "Data already seeded"}
    
    # Create categories
    categories = [
        {"category_id": "cat_traffic", "name": "Traffic Signs", "description": "Learn about traffic signs and their meanings", "icon": "🚦", "is_free": True, "order": 1},
        {"category_id": "cat_rules", "name": "Road Rules", "description": "Essential road rules and regulations", "icon": "📋", "is_free": False, "order": 2},
        {"category_id": "cat_safety", "name": "Safety Guidelines", "description": "Safety protocols and guidelines", "icon": "🛡️", "is_free": False, "order": 3},
        {"category_id": "cat_parking", "name": "Parking Rules", "description": "Parking regulations and best practices", "icon": "🅿️", "is_free": False, "order": 4},
        {"category_id": "cat_emergency", "name": "Emergency Procedures", "description": "What to do in emergency situations", "icon": "🚨", "is_free": False, "order": 5},
    ]
    
    for cat in categories:
        cat["question_count"] = 0
        cat["created_at"] = datetime.now(timezone.utc)
        await db.categories.insert_one(cat)
    
    # Create sample questions for the free category
    sample_questions = [
        {
            "question_id": "q_sample_001",
            "category_id": "cat_traffic",
            "text": "What does a red traffic light mean?",
            "description": "A red traffic light indicates that all vehicles must come to a complete stop behind the stop line.",
            "options": [
                {"option_id": "opt_001a", "text": "Stop completely", "is_correct": True},
                {"option_id": "opt_001b", "text": "Slow down and proceed with caution", "is_correct": False},
                {"option_id": "opt_001c", "text": "Speed up to cross quickly", "is_correct": False},
            ],
            "audio_translations": {},
            "created_at": datetime.now(timezone.utc)
        },
        {
            "question_id": "q_sample_002",
            "category_id": "cat_traffic",
            "text": "What does a yellow/amber traffic light indicate?",
            "description": "A yellow light warns that the light is about to change to red. You should prepare to stop unless you're already too close to stop safely.",
            "options": [
                {"option_id": "opt_002a", "text": "Speed up to pass before it turns red", "is_correct": False},
                {"option_id": "opt_002b", "text": "Prepare to stop; light is about to change", "is_correct": True},
                {"option_id": "opt_002c", "text": "Stop immediately", "is_correct": False},
                {"option_id": "opt_002d", "text": "Continue at the same speed", "is_correct": False},
            ],
            "audio_translations": {},
            "created_at": datetime.now(timezone.utc)
        },
        {
            "question_id": "q_sample_003",
            "category_id": "cat_traffic",
            "text": "What does a STOP sign require you to do?",
            "description": "A STOP sign requires vehicles to come to a complete stop at the stop line or before entering the intersection, and proceed only when safe.",
            "options": [
                {"option_id": "opt_003a", "text": "Slow down and proceed if clear", "is_correct": False},
                {"option_id": "opt_003b", "text": "Come to a complete stop and wait", "is_correct": True},
                {"option_id": "opt_003c", "text": "Stop only if other vehicles are present", "is_correct": False},
            ],
            "audio_translations": {},
            "created_at": datetime.now(timezone.utc)
        }
    ]
    
    for q in sample_questions:
        await db.questions.insert_one(q)
    
    # Update question count
    await db.categories.update_one(
        {"category_id": "cat_traffic"},
        {"$set": {"question_count": len(sample_questions)}}
    )
    
    # Create a default admin user
    admin_password = get_password_hash("admin123")
    admin_user = {
        "user_id": "user_admin",
        "email": "admin@theorytest.com",
        "name": "Admin User",
        "password_hash": admin_password,
        "is_admin": True,
        "subscription_status": "premium",
        "subscription_expires": datetime.now(timezone.utc) + timedelta(days=365),
        "created_at": datetime.now(timezone.utc)
    }
    
    existing_admin = await db.users.find_one({"email": "admin@theorytest.com"})
    if not existing_admin:
        await db.users.insert_one(admin_user)
        await db.user_settings.insert_one({
            "user_id": "user_admin",
            "tts_enabled": True,
            "uploaded_audio_enabled": True,
            "selected_language": "en",
            "auto_play_audio": False
        })
    
    return {"message": "Data seeded successfully", "admin_email": "admin@theorytest.com", "admin_password": "admin123"}

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "Theory Test API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
