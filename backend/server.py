from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Header
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Literal
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from passlib.context import CryptContext
from jose import JWTError, jwt
import random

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

# Category Models - Now with parent_id for subcategories and mode
class CategoryCreate(BaseModel):
    name: str
    description: str
    icon: Optional[str] = None
    is_free: bool = False
    order: int = 0
    parent_id: Optional[str] = None  # For subcategories
    mode: Literal["practice", "test", "official_test"] = "practice"  # Category mode

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    is_free: Optional[bool] = None
    order: Optional[int] = None
    mode: Optional[Literal["practice", "test", "official_test"]] = None

class CategoryResponse(BaseModel):
    category_id: str
    name: str
    description: str
    icon: Optional[str] = None
    is_free: bool
    order: int
    parent_id: Optional[str] = None
    mode: str = "practice"
    question_count: int = 0
    subcategory_count: int = 0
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
    category_id: str  # Should be a subcategory or leaf category
    text: str
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: List[OptionCreate]  # 3-4 options
    audio_translations: Optional[Dict[str, str]] = None
    order: int = 0

class QuestionResponse(BaseModel):
    question_id: str
    category_id: str
    text: str
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: List[OptionResponse]
    audio_translations: Optional[Dict[str, str]] = None
    order: int = 0
    created_at: datetime

class QuestionUpdate(BaseModel):
    text: Optional[str] = None
    description: Optional[str] = None
    image_base64: Optional[str] = None
    audio_base64: Optional[str] = None
    options: Optional[List[OptionCreate]] = None
    audio_translations: Optional[Dict[str, str]] = None
    order: Optional[int] = None

# Official Test Models - Full tests that can be randomly selected
class OfficialTestCreate(BaseModel):
    name: str
    description: Optional[str] = None
    category_id: str  # Must be an official_test category
    time_limit_minutes: Optional[int] = None  # Optional time limit
    questions: List[QuestionCreate]  # Full list of questions for this test

class OfficialTestResponse(BaseModel):
    test_id: str
    name: str
    description: Optional[str] = None
    category_id: str
    time_limit_minutes: Optional[int] = None
    question_count: int
    created_at: datetime

class OfficialTestDetailResponse(BaseModel):
    test_id: str
    name: str
    description: Optional[str] = None
    category_id: str
    time_limit_minutes: Optional[int] = None
    questions: List[QuestionResponse]
    created_at: datetime

# Test Session Models - For tracking user's test attempts
class TestSessionCreate(BaseModel):
    test_id: Optional[str] = None  # For official tests
    category_id: str  # For regular test mode categories
    mode: str  # "test" or "official_test"

class TestAnswer(BaseModel):
    question_id: str
    selected_option_id: str

class TestSubmission(BaseModel):
    session_id: str
    answers: List[TestAnswer]

class TestResultQuestion(BaseModel):
    question_id: str
    question_text: str
    selected_option_id: Optional[str]
    selected_option_text: Optional[str]
    correct_option_id: str
    correct_option_text: str
    is_correct: bool

class TestResult(BaseModel):
    session_id: str
    total_questions: int
    correct_answers: int
    wrong_answers: int
    unanswered: int
    score_percentage: float
    questions: List[TestResultQuestion]
    completed_at: datetime

# Answer Model for practice mode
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
        if authorization.startswith("Bearer "):
            token = authorization.split(" ")[1]
        else:
            token = authorization
        
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            user_id = payload.get("sub")
            if user_id:
                user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
                return user
        except JWTError:
            pass
        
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
    user = await get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

async def require_admin(authorization: Optional[str] = Header(None)) -> dict:
    user = await require_auth(authorization)
    if not user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

async def get_category_hierarchy(category_id: str) -> List[dict]:
    """Get full category hierarchy (parents and children)"""
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        return []
    
    # Get all subcategories
    subcategories = await db.categories.find(
        {"parent_id": category_id}, 
        {"_id": 0}
    ).sort("order", 1).to_list(1000)
    
    return subcategories

async def count_questions_recursive(category_id: str) -> int:
    """Count questions in category and all subcategories"""
    # Count direct questions
    direct_count = await db.questions.count_documents({"category_id": category_id})
    
    # Get subcategories
    subcategories = await db.categories.find({"parent_id": category_id}, {"category_id": 1}).to_list(1000)
    
    # Recursively count
    total = direct_count
    for sub in subcategories:
        total += await count_questions_recursive(sub["category_id"])
    
    return total

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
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
    try:
        async with httpx.AsyncClient() as client_http:
            response = await client_http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = response.json()
            
            existing = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
            
            if existing:
                user_id = existing["user_id"]
                user_doc = existing
            else:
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
                
                await db.user_settings.insert_one({
                    "user_id": user_id,
                    "tts_enabled": True,
                    "uploaded_audio_enabled": True,
                    "selected_language": "en",
                    "auto_play_audio": False
                })
            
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
    await db.user_sessions.delete_many({"user_id": current_user["user_id"]})
    return {"message": "Logged out successfully"}

# ==================== CATEGORY ROUTES ====================

@api_router.post("/categories", response_model=CategoryResponse)
async def create_category(category_data: CategoryCreate, admin: dict = Depends(require_admin)):
    """Create a new category or subcategory"""
    # Validate parent if provided
    if category_data.parent_id:
        parent = await db.categories.find_one({"category_id": category_data.parent_id}, {"_id": 0})
        if not parent:
            raise HTTPException(status_code=404, detail="Parent category not found")
    
    category_id = f"cat_{uuid.uuid4().hex[:8]}"
    
    category_doc = {
        "category_id": category_id,
        "name": category_data.name,
        "description": category_data.description,
        "icon": category_data.icon,
        "is_free": category_data.is_free,
        "order": category_data.order,
        "parent_id": category_data.parent_id,
        "mode": category_data.mode,
        "question_count": 0,
        "subcategory_count": 0,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.categories.insert_one(category_doc)
    
    # Update parent's subcategory count
    if category_data.parent_id:
        await db.categories.update_one(
            {"category_id": category_data.parent_id},
            {"$inc": {"subcategory_count": 1}}
        )
    
    return CategoryResponse(**category_doc)

@api_router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(
    parent_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get categories. If parent_id is provided, get subcategories of that parent."""
    query = {"parent_id": parent_id}  # None for root categories
    categories = await db.categories.find(query, {"_id": 0}).sort("order", 1).to_list(1000)
    
    result = []
    for cat in categories:
        # Count questions recursively
        question_count = await count_questions_recursive(cat["category_id"])
        subcategory_count = await db.categories.count_documents({"parent_id": cat["category_id"]})
        
        result.append(CategoryResponse(
            category_id=cat["category_id"],
            name=cat["name"],
            description=cat["description"],
            icon=cat.get("icon"),
            is_free=cat.get("is_free", False),
            order=cat.get("order", 0),
            parent_id=cat.get("parent_id"),
            mode=cat.get("mode", "practice"),
            question_count=question_count,
            subcategory_count=subcategory_count,
            created_at=cat["created_at"]
        ))
    
    return result

@api_router.get("/categories/{category_id}", response_model=CategoryResponse)
async def get_category(category_id: str):
    """Get a specific category with its details"""
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    question_count = await count_questions_recursive(category_id)
    subcategory_count = await db.categories.count_documents({"parent_id": category_id})
    
    return CategoryResponse(
        category_id=category["category_id"],
        name=category["name"],
        description=category["description"],
        icon=category.get("icon"),
        is_free=category.get("is_free", False),
        order=category.get("order", 0),
        parent_id=category.get("parent_id"),
        mode=category.get("mode", "practice"),
        question_count=question_count,
        subcategory_count=subcategory_count,
        created_at=category["created_at"]
    )

@api_router.get("/categories/{category_id}/subcategories", response_model=List[CategoryResponse])
async def get_subcategories(category_id: str):
    """Get subcategories of a category"""
    subcategories = await db.categories.find(
        {"parent_id": category_id}, 
        {"_id": 0}
    ).sort("order", 1).to_list(1000)
    
    result = []
    for cat in subcategories:
        question_count = await count_questions_recursive(cat["category_id"])
        subcategory_count = await db.categories.count_documents({"parent_id": cat["category_id"]})
        
        result.append(CategoryResponse(
            category_id=cat["category_id"],
            name=cat["name"],
            description=cat["description"],
            icon=cat.get("icon"),
            is_free=cat.get("is_free", False),
            order=cat.get("order", 0),
            parent_id=cat.get("parent_id"),
            mode=cat.get("mode", "practice"),
            question_count=question_count,
            subcategory_count=subcategory_count,
            created_at=cat["created_at"]
        ))
    
    return result

@api_router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(category_id: str, category_data: CategoryUpdate, admin: dict = Depends(require_admin)):
    """Update a category"""
    update_fields = {}
    if category_data.name is not None:
        update_fields["name"] = category_data.name
    if category_data.description is not None:
        update_fields["description"] = category_data.description
    if category_data.icon is not None:
        update_fields["icon"] = category_data.icon
    if category_data.is_free is not None:
        update_fields["is_free"] = category_data.is_free
    if category_data.order is not None:
        update_fields["order"] = category_data.order
    if category_data.mode is not None:
        update_fields["mode"] = category_data.mode
    
    if update_fields:
        result = await db.categories.update_one(
            {"category_id": category_id},
            {"$set": update_fields}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Category not found")
    
    return await get_category(category_id)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, admin: dict = Depends(require_admin)):
    """Delete a category and all its subcategories and questions"""
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Recursively delete subcategories
    async def delete_recursive(cat_id: str):
        subcategories = await db.categories.find({"parent_id": cat_id}, {"category_id": 1}).to_list(1000)
        for sub in subcategories:
            await delete_recursive(sub["category_id"])
        
        await db.questions.delete_many({"category_id": cat_id})
        await db.official_tests.delete_many({"category_id": cat_id})
        await db.categories.delete_one({"category_id": cat_id})
    
    await delete_recursive(category_id)
    
    # Update parent's subcategory count
    if category.get("parent_id"):
        await db.categories.update_one(
            {"category_id": category["parent_id"]},
            {"$inc": {"subcategory_count": -1}}
        )
    
    return {"message": "Category and all subcategories deleted"}

# ==================== QUESTION ROUTES ====================

@api_router.post("/questions", response_model=QuestionResponse)
async def create_question(question_data: QuestionCreate, admin: dict = Depends(require_admin)):
    """Create a new question"""
    category = await db.categories.find_one({"category_id": question_data.category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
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
        "order": question_data.order,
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
        order=question_data.order,
        created_at=question_doc["created_at"]
    )

@api_router.get("/questions/category/{category_id}", response_model=List[QuestionResponse])
async def get_questions_by_category(
    category_id: str,
    include_subcategories: bool = False,
    current_user: dict = Depends(get_current_user),
    authorization: Optional[str] = Header(None)
):
    """Get all questions in a category"""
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
    
    # Get questions from this category
    if include_subcategories:
        # Get all category IDs recursively
        async def get_all_category_ids(cat_id: str) -> List[str]:
            ids = [cat_id]
            subcats = await db.categories.find({"parent_id": cat_id}, {"category_id": 1}).to_list(1000)
            for sub in subcats:
                ids.extend(await get_all_category_ids(sub["category_id"]))
            return ids
        
        all_category_ids = await get_all_category_ids(category_id)
        questions = await db.questions.find(
            {"category_id": {"$in": all_category_ids}}, 
            {"_id": 0}
        ).sort("order", 1).to_list(10000)
    else:
        questions = await db.questions.find(
            {"category_id": category_id}, 
            {"_id": 0}
        ).sort("order", 1).to_list(10000)
    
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
            order=q.get("order", 0),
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
        order=question.get("order", 0),
        created_at=question["created_at"]
    )

@api_router.put("/questions/{question_id}", response_model=QuestionResponse)
async def update_question(question_id: str, question_data: QuestionUpdate, admin: dict = Depends(require_admin)):
    """Update a question"""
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
    if question_data.order is not None:
        update_fields["order"] = question_data.order
    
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
    
    return await get_question(question_id)

@api_router.delete("/questions/{question_id}")
async def delete_question(question_id: str, admin: dict = Depends(require_admin)):
    """Delete a question"""
    question = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    await db.questions.delete_one({"question_id": question_id})
    
    await db.categories.update_one(
        {"category_id": question["category_id"]},
        {"$inc": {"question_count": -1}}
    )
    
    return {"message": "Question deleted"}

# ==================== OFFICIAL TEST ROUTES ====================

@api_router.post("/official-tests", response_model=OfficialTestResponse)
async def create_official_test(test_data: OfficialTestCreate, admin: dict = Depends(require_admin)):
    """Create a new official test with questions"""
    category = await db.categories.find_one({"category_id": test_data.category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    if category.get("mode") != "official_test":
        raise HTTPException(status_code=400, detail="Category must be in official_test mode")
    
    test_id = f"test_{uuid.uuid4().hex[:10]}"
    
    # Create questions for this test
    questions = []
    for q_data in test_data.questions:
        if len(q_data.options) < 3 or len(q_data.options) > 4:
            raise HTTPException(status_code=400, detail="Each question must have 3-4 options")
        
        correct_count = sum(1 for opt in q_data.options if opt.is_correct)
        if correct_count != 1:
            raise HTTPException(status_code=400, detail="Each question must have exactly one correct option")
        
        question_id = f"q_{uuid.uuid4().hex[:10]}"
        options = []
        for opt in q_data.options:
            options.append({
                "option_id": f"opt_{uuid.uuid4().hex[:8]}",
                "text": opt.text,
                "image_base64": opt.image_base64,
                "audio_base64": opt.audio_base64,
                "is_correct": opt.is_correct
            })
        
        questions.append({
            "question_id": question_id,
            "text": q_data.text,
            "description": q_data.description,
            "image_base64": q_data.image_base64,
            "audio_base64": q_data.audio_base64,
            "options": options,
            "audio_translations": q_data.audio_translations or {},
            "order": q_data.order
        })
    
    test_doc = {
        "test_id": test_id,
        "name": test_data.name,
        "description": test_data.description,
        "category_id": test_data.category_id,
        "time_limit_minutes": test_data.time_limit_minutes,
        "questions": questions,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.official_tests.insert_one(test_doc)
    
    return OfficialTestResponse(
        test_id=test_id,
        name=test_data.name,
        description=test_data.description,
        category_id=test_data.category_id,
        time_limit_minutes=test_data.time_limit_minutes,
        question_count=len(questions),
        created_at=test_doc["created_at"]
    )

@api_router.get("/official-tests/category/{category_id}", response_model=List[OfficialTestResponse])
async def get_official_tests_by_category(category_id: str, admin: dict = Depends(require_admin)):
    """Get all official tests for a category (admin only)"""
    tests = await db.official_tests.find({"category_id": category_id}, {"_id": 0}).to_list(1000)
    
    return [OfficialTestResponse(
        test_id=t["test_id"],
        name=t["name"],
        description=t.get("description"),
        category_id=t["category_id"],
        time_limit_minutes=t.get("time_limit_minutes"),
        question_count=len(t.get("questions", [])),
        created_at=t["created_at"]
    ) for t in tests]

@api_router.get("/official-tests/{test_id}", response_model=OfficialTestDetailResponse)
async def get_official_test(test_id: str, admin: dict = Depends(require_admin)):
    """Get official test details (admin only)"""
    test = await db.official_tests.find_one({"test_id": test_id}, {"_id": 0})
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    
    return OfficialTestDetailResponse(
        test_id=test["test_id"],
        name=test["name"],
        description=test.get("description"),
        category_id=test["category_id"],
        time_limit_minutes=test.get("time_limit_minutes"),
        questions=[QuestionResponse(
            question_id=q["question_id"],
            category_id=test["category_id"],
            text=q["text"],
            description=q.get("description"),
            image_base64=q.get("image_base64"),
            audio_base64=q.get("audio_base64"),
            options=[OptionResponse(**opt) for opt in q["options"]],
            audio_translations=q.get("audio_translations"),
            order=q.get("order", 0),
            created_at=test["created_at"]
        ) for q in test.get("questions", [])],
        created_at=test["created_at"]
    )

@api_router.delete("/official-tests/{test_id}")
async def delete_official_test(test_id: str, admin: dict = Depends(require_admin)):
    """Delete an official test"""
    result = await db.official_tests.delete_one({"test_id": test_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Test not found")
    return {"message": "Official test deleted"}

@api_router.get("/official-tests/random/{category_id}")
async def get_random_official_test(
    category_id: str,
    current_user: dict = Depends(require_auth)
):
    """Get a random official test from a category"""
    category = await db.categories.find_one({"category_id": category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    if category.get("mode") != "official_test":
        raise HTTPException(status_code=400, detail="This category is not for official tests")
    
    # Check subscription
    if not category.get("is_free", False):
        subscription_status = current_user.get("subscription_status", "free")
        if subscription_status != "premium":
            raise HTTPException(status_code=403, detail="Premium subscription required")
    
    # Get all tests for this category
    tests = await db.official_tests.find({"category_id": category_id}, {"_id": 0}).to_list(1000)
    
    if not tests:
        raise HTTPException(status_code=404, detail="No tests available in this category")
    
    # Select a random test
    selected_test = random.choice(tests)
    
    # Create a test session
    session_id = f"session_{uuid.uuid4().hex[:12]}"
    session_doc = {
        "session_id": session_id,
        "user_id": current_user["user_id"],
        "test_id": selected_test["test_id"],
        "category_id": category_id,
        "mode": "official_test",
        "started_at": datetime.now(timezone.utc),
        "questions": selected_test["questions"],
        "time_limit_minutes": selected_test.get("time_limit_minutes"),
        "answers": [],
        "completed": False
    }
    
    await db.test_sessions.insert_one(session_doc)
    
    # Return questions without correct answers for the user
    questions_for_user = []
    for q in selected_test["questions"]:
        questions_for_user.append({
            "question_id": q["question_id"],
            "text": q["text"],
            "description": q.get("description"),
            "image_base64": q.get("image_base64"),
            "audio_base64": q.get("audio_base64"),
            "options": [{"option_id": opt["option_id"], "text": opt["text"], 
                        "image_base64": opt.get("image_base64"), 
                        "audio_base64": opt.get("audio_base64")} 
                       for opt in q["options"]],
            "audio_translations": q.get("audio_translations")
        })
    
    return {
        "session_id": session_id,
        "test_name": selected_test["name"],
        "time_limit_minutes": selected_test.get("time_limit_minutes"),
        "questions": questions_for_user
    }

# ==================== TEST SESSION ROUTES ====================

@api_router.post("/test-sessions/start")
async def start_test_session(
    session_data: TestSessionCreate,
    current_user: dict = Depends(require_auth)
):
    """Start a new test session for regular test mode categories"""
    category = await db.categories.find_one({"category_id": session_data.category_id}, {"_id": 0})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    if category.get("mode") not in ["test", "practice"]:
        raise HTTPException(status_code=400, detail="Use official-tests endpoint for official test categories")
    
    # Check subscription
    if not category.get("is_free", False):
        subscription_status = current_user.get("subscription_status", "free")
        if subscription_status != "premium":
            raise HTTPException(status_code=403, detail="Premium subscription required")
    
    # Get questions for this category (including subcategories)
    async def get_all_category_ids(cat_id: str) -> List[str]:
        ids = [cat_id]
        subcats = await db.categories.find({"parent_id": cat_id}, {"category_id": 1}).to_list(1000)
        for sub in subcats:
            ids.extend(await get_all_category_ids(sub["category_id"]))
        return ids
    
    all_category_ids = await get_all_category_ids(session_data.category_id)
    questions = await db.questions.find(
        {"category_id": {"$in": all_category_ids}}, 
        {"_id": 0}
    ).sort("order", 1).to_list(10000)
    
    if not questions:
        raise HTTPException(status_code=404, detail="No questions available")
    
    session_id = f"session_{uuid.uuid4().hex[:12]}"
    session_doc = {
        "session_id": session_id,
        "user_id": current_user["user_id"],
        "category_id": session_data.category_id,
        "mode": category.get("mode", "test"),
        "started_at": datetime.now(timezone.utc),
        "questions": questions,
        "answers": [],
        "completed": False
    }
    
    await db.test_sessions.insert_one(session_doc)
    
    # Return questions without correct answers
    questions_for_user = []
    for q in questions:
        questions_for_user.append({
            "question_id": q["question_id"],
            "text": q["text"],
            "description": q.get("description"),
            "image_base64": q.get("image_base64"),
            "audio_base64": q.get("audio_base64"),
            "options": [{"option_id": opt["option_id"], "text": opt["text"],
                        "image_base64": opt.get("image_base64"),
                        "audio_base64": opt.get("audio_base64")} 
                       for opt in q["options"]],
            "audio_translations": q.get("audio_translations")
        })
    
    return {
        "session_id": session_id,
        "mode": category.get("mode", "test"),
        "questions": questions_for_user
    }

@api_router.post("/test-sessions/{session_id}/submit", response_model=TestResult)
async def submit_test_session(
    session_id: str,
    submission: TestSubmission,
    current_user: dict = Depends(require_auth)
):
    """Submit answers for a test session and get results"""
    session = await db.test_sessions.find_one({
        "session_id": session_id,
        "user_id": current_user["user_id"]
    }, {"_id": 0})
    
    if not session:
        raise HTTPException(status_code=404, detail="Test session not found")
    
    if session.get("completed"):
        raise HTTPException(status_code=400, detail="Test already completed")
    
    questions = session.get("questions", [])
    answers_map = {a.question_id: a.selected_option_id for a in submission.answers}
    
    results = []
    correct_count = 0
    wrong_count = 0
    unanswered_count = 0
    
    for q in questions:
        question_id = q["question_id"]
        selected_option_id = answers_map.get(question_id)
        
        # Find correct option
        correct_option = None
        selected_option = None
        for opt in q["options"]:
            if opt["is_correct"]:
                correct_option = opt
            if opt["option_id"] == selected_option_id:
                selected_option = opt
        
        is_correct = selected_option_id == correct_option["option_id"] if selected_option_id else False
        
        if selected_option_id is None:
            unanswered_count += 1
        elif is_correct:
            correct_count += 1
        else:
            wrong_count += 1
        
        results.append(TestResultQuestion(
            question_id=question_id,
            question_text=q["text"],
            selected_option_id=selected_option_id,
            selected_option_text=selected_option["text"] if selected_option else None,
            correct_option_id=correct_option["option_id"],
            correct_option_text=correct_option["text"],
            is_correct=is_correct
        ))
    
    # Mark session as completed
    completed_at = datetime.now(timezone.utc)
    await db.test_sessions.update_one(
        {"session_id": session_id},
        {"$set": {
            "completed": True,
            "completed_at": completed_at,
            "answers": [a.dict() for a in submission.answers],
            "results": {
                "correct": correct_count,
                "wrong": wrong_count,
                "unanswered": unanswered_count
            }
        }}
    )
    
    total_questions = len(questions)
    score_percentage = (correct_count / total_questions * 100) if total_questions > 0 else 0
    
    return TestResult(
        session_id=session_id,
        total_questions=total_questions,
        correct_answers=correct_count,
        wrong_answers=wrong_count,
        unanswered=unanswered_count,
        score_percentage=round(score_percentage, 1),
        questions=results,
        completed_at=completed_at
    )

# ==================== PRACTICE MODE ANSWER ROUTE ====================

@api_router.post("/answers/submit", response_model=AnswerResponse)
async def submit_answer(answer: AnswerSubmit, current_user: dict = Depends(require_auth)):
    """Submit an answer in practice mode"""
    question = await db.questions.find_one({"question_id": answer.question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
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

# ==================== PROGRESS & SETTINGS ROUTES ====================

@api_router.get("/progress/{category_id}", response_model=UserProgress)
async def get_progress(category_id: str, current_user: dict = Depends(require_auth)):
    progress = await db.user_progress.find_one({
        "user_id": current_user["user_id"],
        "category_id": category_id
    }, {"_id": 0})
    
    if not progress:
        return UserProgress(user_id=current_user["user_id"], category_id=category_id)
    
    return UserProgress(**progress)

@api_router.get("/progress", response_model=List[UserProgress])
async def get_all_progress(current_user: dict = Depends(require_auth)):
    progress_list = await db.user_progress.find(
        {"user_id": current_user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    return [UserProgress(**p) for p in progress_list]

@api_router.get("/settings", response_model=UserSettings)
async def get_settings(current_user: dict = Depends(require_auth)):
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
    await db.user_settings.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": settings_data.dict()},
        upsert=True
    )
    return settings_data

# ==================== LANGUAGES ====================

SUPPORTED_LANGUAGES = [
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
    {"code": "zh", "name": "Chinese", "region": "Asia"},
    {"code": "ja", "name": "Japanese", "region": "Asia"},
    {"code": "ko", "name": "Korean", "region": "Asia"},
    {"code": "hi", "name": "Hindi", "region": "Asia"},
    {"code": "th", "name": "Thai", "region": "Asia"},
    {"code": "vi", "name": "Vietnamese", "region": "Asia"},
    {"code": "id", "name": "Indonesian", "region": "Asia"},
    {"code": "ar", "name": "Arabic", "region": "Asia"},
    {"code": "tr", "name": "Turkish", "region": "Asia"},
]

@api_router.get("/languages")
async def get_languages():
    return SUPPORTED_LANGUAGES

# ==================== ADMIN ROUTES ====================

@api_router.post("/admin/make-admin/{user_id}")
async def make_admin(user_id: str, admin: dict = Depends(require_admin)):
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_admin": True}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User is now an admin"}

@api_router.get("/admin/users", response_model=List[UserResponse])
async def get_all_users(admin: dict = Depends(require_admin)):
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
    """Seed initial data with hierarchical categories"""
    existing_cats = await db.categories.count_documents({})
    if existing_cats > 0:
        return {"message": "Data already seeded"}
    
    # Create main categories
    categories = [
        {
            "category_id": "cat_traffic",
            "name": "Traffic Signs",
            "description": "Learn about traffic signs and their meanings",
            "icon": "traffic-light",
            "is_free": True,
            "order": 1,
            "parent_id": None,
            "mode": "practice",
            "question_count": 0,
            "subcategory_count": 2,
            "created_at": datetime.now(timezone.utc)
        },
        {
            "category_id": "cat_rules",
            "name": "Road Rules",
            "description": "Essential road rules and regulations",
            "icon": "document-text",
            "is_free": False,
            "order": 2,
            "parent_id": None,
            "mode": "test",
            "question_count": 0,
            "subcategory_count": 0,
            "created_at": datetime.now(timezone.utc)
        },
        {
            "category_id": "cat_official",
            "name": "Official Style Test",
            "description": "Take randomized official-style tests",
            "icon": "ribbon",
            "is_free": False,
            "order": 3,
            "parent_id": None,
            "mode": "official_test",
            "question_count": 0,
            "subcategory_count": 0,
            "created_at": datetime.now(timezone.utc)
        },
    ]
    
    # Subcategories for Traffic Signs
    subcategories = [
        {
            "category_id": "cat_warning_signs",
            "name": "Warning Signs",
            "description": "Signs that warn about hazards ahead",
            "icon": "warning",
            "is_free": True,
            "order": 1,
            "parent_id": "cat_traffic",
            "mode": "practice",
            "question_count": 0,
            "subcategory_count": 0,
            "created_at": datetime.now(timezone.utc)
        },
        {
            "category_id": "cat_regulatory_signs",
            "name": "Regulatory Signs",
            "description": "Signs that show traffic rules",
            "icon": "stop",
            "is_free": True,
            "order": 2,
            "parent_id": "cat_traffic",
            "mode": "practice",
            "question_count": 0,
            "subcategory_count": 0,
            "created_at": datetime.now(timezone.utc)
        },
    ]
    
    for cat in categories + subcategories:
        await db.categories.insert_one(cat)
    
    # Sample questions for Warning Signs subcategory
    sample_questions = [
        {
            "question_id": "q_sample_001",
            "category_id": "cat_warning_signs",
            "text": "What does a red traffic light mean?",
            "description": "A red traffic light indicates that all vehicles must come to a complete stop behind the stop line.",
            "options": [
                {"option_id": "opt_001a", "text": "Stop completely", "is_correct": True},
                {"option_id": "opt_001b", "text": "Slow down and proceed with caution", "is_correct": False},
                {"option_id": "opt_001c", "text": "Speed up to cross quickly", "is_correct": False},
            ],
            "audio_translations": {},
            "order": 1,
            "created_at": datetime.now(timezone.utc)
        },
        {
            "question_id": "q_sample_002",
            "category_id": "cat_warning_signs",
            "text": "What does a yellow/amber traffic light indicate?",
            "description": "A yellow light warns that the light is about to change to red.",
            "options": [
                {"option_id": "opt_002a", "text": "Speed up to pass before it turns red", "is_correct": False},
                {"option_id": "opt_002b", "text": "Prepare to stop; light is about to change", "is_correct": True},
                {"option_id": "opt_002c", "text": "Stop immediately", "is_correct": False},
                {"option_id": "opt_002d", "text": "Continue at the same speed", "is_correct": False},
            ],
            "audio_translations": {},
            "order": 2,
            "created_at": datetime.now(timezone.utc)
        },
    ]
    
    # Questions for Regulatory Signs
    regulatory_questions = [
        {
            "question_id": "q_sample_003",
            "category_id": "cat_regulatory_signs",
            "text": "What does a STOP sign require you to do?",
            "description": "A STOP sign requires vehicles to come to a complete stop.",
            "options": [
                {"option_id": "opt_003a", "text": "Slow down and proceed if clear", "is_correct": False},
                {"option_id": "opt_003b", "text": "Come to a complete stop and wait", "is_correct": True},
                {"option_id": "opt_003c", "text": "Stop only if other vehicles are present", "is_correct": False},
            ],
            "audio_translations": {},
            "order": 1,
            "created_at": datetime.now(timezone.utc)
        },
    ]
    
    for q in sample_questions + regulatory_questions:
        await db.questions.insert_one(q)
    
    # Create sample official test
    official_test = {
        "test_id": "test_sample_001",
        "name": "Sample Official Test 1",
        "description": "A sample official-style test",
        "category_id": "cat_official",
        "time_limit_minutes": 30,
        "questions": [
            {
                "question_id": "q_off_001",
                "text": "What is the speed limit in a residential area unless otherwise posted?",
                "description": "Residential areas typically have lower speed limits for safety.",
                "options": [
                    {"option_id": "opt_off_001a", "text": "30 mph", "is_correct": True},
                    {"option_id": "opt_off_001b", "text": "45 mph", "is_correct": False},
                    {"option_id": "opt_off_001c", "text": "55 mph", "is_correct": False},
                ],
                "order": 1
            },
            {
                "question_id": "q_off_002",
                "text": "When should you use your turn signal?",
                "description": "Turn signals should be used to indicate lane changes and turns.",
                "options": [
                    {"option_id": "opt_off_002a", "text": "Only when other cars are present", "is_correct": False},
                    {"option_id": "opt_off_002b", "text": "At least 100 feet before turning", "is_correct": True},
                    {"option_id": "opt_off_002c", "text": "Only at intersections", "is_correct": False},
                    {"option_id": "opt_off_002d", "text": "Turn signals are optional", "is_correct": False},
                ],
                "order": 2
            },
        ],
        "created_at": datetime.now(timezone.utc)
    }
    await db.official_tests.insert_one(official_test)
    
    # Create admin user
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
    return {"message": "Theory Test API", "version": "2.0.0"}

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

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
