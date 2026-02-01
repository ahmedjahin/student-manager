from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Response, Cookie, Query
from fastapi.responses import JSONResponse, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict, field_validator
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os
import logging
import uuid
import httpx
import pandas as pd
import io
from bson import ObjectId
import hashlib
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "مرحباً - نظام الحضور والغياب للطلاب", "status": "working"}

# Constants
SESSION_EXPIRY_DAYS = 7
EMERGENT_AUTH_URL = os.environ.get('EMERGENT_AUTH_URL', 'https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data')

# Models
class UserRole(BaseModel):
    name: str  # admin, operator, counselor, principal, parent

class User(BaseModel):
    user_id: str
    email: EmailStr
    name: str
    picture: Optional[str] = None
    role: str = "operator"  # admin, operator, counselor, principal, parent
    phone: Optional[str] = None
    password_hash: Optional[str] = None
    has_changed_password: bool = False
    created_at: datetime

class PhoneLoginRequest(BaseModel):
    phone: str
    password: str

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

class SessionData(BaseModel):
    session_id: str

class Student(BaseModel):
    student_id: str
    name: str
    grade: str
    section: str
    parent_name: str
    parent_phone: str
    parent_email: Optional[EmailStr] = None
    zk_uid: Optional[int] = None
    is_active: bool = True
    created_at: datetime
    updated_at: datetime

class StudentCreate(BaseModel):
    name: str
    grade: str
    section: str
    parent_name: str
    parent_phone: str
    parent_email: Optional[EmailStr] = None

class AttendanceLog(BaseModel):
    log_id: str
    student_id: str
    student_name: str
    punch_time: datetime
    punch_type: str  # CHECK_IN, CHECK_OUT
    method: str  # FINGERPRINT, FACE, CARD, MANUAL
    is_late: bool = False  # True if checked in after 7:30 AM
    late_by_minutes: int = 0  # Minutes late
    recorded_by: Optional[str] = None
    device_id: Optional[str] = None
    created_at: datetime

class AttendanceCreate(BaseModel):
    student_id: str
    punch_type: str
    method: str = "MANUAL"
    device_id: Optional[str] = None

class DeviceConfig(BaseModel):
    device_id: str
    device_name: str
    device_ip: str
    device_type: str = "ZKTeco uFace 800"
    is_active: bool = True
    created_at: datetime

class AttendanceReport(BaseModel):
    student_id: str
    student_name: str
    grade: str
    section: str
    total_days: int
    present_days: int
    absent_days: int
    attendance_rate: float
    last_attendance: Optional[datetime] = None

class NotificationLog(BaseModel):
    notification_id: str
    student_id: str
    parent_phone: str
    message: str
    status: str  # sent, failed, pending
    sent_at: Optional[datetime] = None
    created_at: datetime

# Helper functions
def hash_password(password: str) -> str:
    """Hash password using SHA256"""
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against hash"""
    return hash_password(plain_password) == hashed_password

async def get_current_user(session_token: Optional[str] = Cookie(None), authorization: Optional[str] = None) -> User:
    """Get current user from session token (cookie or header)"""
    token = session_token
    if not token and authorization:
        if authorization.startswith("Bearer "):
            token = authorization.replace("Bearer ", "")
    
    if not token:
        raise HTTPException(status_code=401, detail="غير مصرح - لم يتم العثور على رمز الجلسة")
    
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="جلسة غير صالحة")
    
    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="انتهت صلاحية الجلسة")
    
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    return User(**user)

async def require_role(user: User, allowed_roles: List[str]):
    """Check if user has required role"""
    if user.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="غير مصرح - صلاحيات غير كافية")

# Auth endpoints
@api_router.post("/auth/phone-login")
async def phone_login(data: PhoneLoginRequest, response: Response):
    """Login with phone number and password"""
    # Find user by phone
    user = await db.users.find_one({"phone": data.phone}, {"_id": 0})
    
    # If user doesn't exist, create parent account with default password
    if not user:
        # Check if this phone belongs to a parent
        student = await db.students.find_one({"parent_phone": data.phone}, {"_id": 0})
        if not student:
            raise HTTPException(status_code=404, detail="رقم الهاتف غير مسجل في النظام")
        
        # Create parent account with default password
        default_password = "Aa123456"
        if data.password != default_password:
            raise HTTPException(status_code=401, detail="كلمة المرور الافتراضية غير صحيحة. استخدم: Aa123456")
        
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        new_user = {
            "user_id": user_id,
            "email": f"{data.phone}@parent.school",
            "name": student["parent_name"],
            "phone": data.phone,
            "role": "parent",
            "password_hash": hash_password(default_password),
            "has_changed_password": False,
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(new_user)
        user = new_user
    else:
        # Verify password
        if not user.get("password_hash"):
            # First time login - set default password
            default_password = "Aa123456"
            if data.password != default_password:
                raise HTTPException(status_code=401, detail="كلمة المرور الافتراضية غير صحيحة. استخدم: Aa123456")
            
            await db.users.update_one(
                {"user_id": user["user_id"]},
                {"$set": {
                    "password_hash": hash_password(default_password),
                    "has_changed_password": False
                }}
            )
        else:
            if not verify_password(data.password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="كلمة المرور غير صحيحة")
    
    # Create session
    session_token = f"session_{uuid.uuid4().hex}"
    session_doc = {
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=SESSION_EXPIRY_DAYS),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=SESSION_EXPIRY_DAYS * 24 * 60 * 60
    )
    
    updated_user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {
        "user": updated_user,
        "needs_password_change": not updated_user.get("has_changed_password", False)
    }

@api_router.post("/auth/create-first-admin")
async def create_first_admin():
    """Create first admin user - only works if no admin exists"""
    # Check if any admin exists
    admin_exists = await db.users.find_one({"role": "admin"}, {"_id": 0})
    if admin_exists:
        raise HTTPException(status_code=400, detail="يوجد مدير نظام بالفعل")
    
    # Create default admin account
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    admin_user = {
        "user_id": user_id,
        "email": "admin@school.local",
        "name": "مدير النظام",
        "phone": "+966500000000",
        "role": "admin",
        "password_hash": hash_password("Aa123456"),
        "has_changed_password": False,
        "created_at": datetime.now(timezone.utc)
    }
    await db.users.insert_one(admin_user)
    
    return {
        "message": "تم إنشاء حساب مدير النظام بنجاح",
        "email": "admin@school.local",
        "phone": "+966500000000",
        "password": "Aa123456",
        "note": "يُرجى تغيير كلمة المرور فوراً"
    }

@api_router.post("/auth/change-password")
async def change_password(data: ChangePasswordRequest, user: User = Depends(get_current_user)):
    """Change user password"""
    current_user = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
    
    if not current_user.get("password_hash"):
        raise HTTPException(status_code=400, detail="لم يتم تعيين كلمة مرور")
    
    # Verify old password
    if not verify_password(data.old_password, current_user["password_hash"]):
        raise HTTPException(status_code=401, detail="كلمة المرور القديمة غير صحيحة")
    
    # Validate new password
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="كلمة المرور يجب أن تكون 6 أحرف على الأقل")
    
    # Update password
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "password_hash": hash_password(data.new_password),
            "has_changed_password": True
        }}
    )
    
    return {"message": "تم تغيير كلمة المرور بنجاح"}

@api_router.post("/auth/session")
async def create_session(data: SessionData, response: Response):
    """Exchange session_id for user data and create session"""
    try:
        async with httpx.AsyncClient() as client:
            headers = {"X-Session-ID": data.session_id}
            auth_response = await client.get(EMERGENT_AUTH_URL, headers=headers, timeout=10.0)
            
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="فشل التحقق من الجلسة")
            
            user_data = auth_response.json()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"خطأ في الاتصال بخدمة المصادقة: {str(e)}")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    email = user_data.get("email")
    
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": user_data.get("name"),
                "picture": user_data.get("picture")
            }}
        )
    else:
        # New users get "parent" role by default
        # Admin must change their role manually
        new_user = {
            "user_id": user_id,
            "email": email,
            "name": user_data.get("name"),
            "picture": user_data.get("picture"),
            "role": "parent",  # Default role for new users
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(new_user)
    
    session_token = user_data.get("session_token") or f"session_{uuid.uuid4().hex}"
    session_doc = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=SESSION_EXPIRY_DAYS),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=SESSION_EXPIRY_DAYS * 24 * 60 * 60
    )
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user}

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current user info"""
    return user

@api_router.post("/auth/logout")
async def logout(response: Response, user: User = Depends(get_current_user), session_token: Optional[str] = Cookie(None)):
    """Logout and clear session"""
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "تم تسجيل الخروج بنجاح"}

# Student endpoints
@api_router.get("/students", response_model=List[Student])
async def get_students(
    skip: int = 0,
    limit: int = 100,
    user: User = Depends(get_current_user)
):
    """Get all students with pagination"""
    students = await db.students.find({}, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    return students

@api_router.post("/students", response_model=Student)
async def create_student(student: StudentCreate, user: User = Depends(get_current_user)):
    """Create new student with auto-generated ZK UID"""
    await require_role(user, ["admin", "operator"])
    
    student_id = f"STU{uuid.uuid4().hex[:8].upper()}"
    
    # Auto-generate ZK UID (sequential number)
    # Get highest existing UID
    all_students = await db.students.find({}, {"_id": 0, "zk_uid": 1}).sort("zk_uid", -1).limit(1).to_list(1)
    next_uid = 1
    if all_students and all_students[0].get("zk_uid"):
        next_uid = all_students[0]["zk_uid"] + 1
    
    student_doc = {
        "student_id": student_id,
        **student.model_dump(),
        "zk_uid": next_uid,
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.students.insert_one(student_doc)
    return Student(**student_doc)

@api_router.post("/students/upload")
async def upload_students(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    """Upload students from Excel file with auto-generated ZK UIDs"""
    await require_role(user, ["admin", "operator"])
    
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="يجب أن يكون الملف من نوع Excel")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        
        required_columns = ['name', 'grade', 'section', 'parent_name', 'parent_phone']
        if not all(col in df.columns for col in required_columns):
            raise HTTPException(status_code=400, detail=f"الملف يجب أن يحتوي على الأعمدة: {', '.join(required_columns)}")
        
        # Get highest existing UID
        all_students = await db.students.find({}, {"_id": 0, "zk_uid": 1}).sort("zk_uid", -1).limit(1).to_list(1)
        next_uid = 1
        if all_students and all_students[0].get("zk_uid"):
            next_uid = all_students[0]["zk_uid"] + 1
        
        students_added = 0
        for _, row in df.iterrows():
            student_id = f"STU{uuid.uuid4().hex[:8].upper()}"
            student_doc = {
                "student_id": student_id,
                "name": str(row['name']),
                "grade": str(row['grade']),
                "section": str(row['section']),
                "parent_name": str(row['parent_name']),
                "parent_phone": str(row['parent_phone']),
                "parent_email": str(row.get('parent_email', '')),
                "zk_uid": next_uid,
                "is_active": True,
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            }
            await db.students.insert_one(student_doc)
            students_added += 1
            next_uid += 1
        
        return {"message": f"تم إضافة {students_added} طالب بنجاح"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"خطأ في معالجة الملف: {str(e)}")

@api_router.get("/students/{student_id}", response_model=Student)
async def get_student(student_id: str, user: User = Depends(get_current_user)):
    """Get student by ID"""
    student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    return Student(**student)

@api_router.put("/students/{student_id}", response_model=Student)
async def update_student(student_id: str, student: StudentCreate, user: User = Depends(get_current_user)):
    """Update student"""
    await require_role(user, ["admin", "operator"])
    
    result = await db.students.update_one(
        {"student_id": student_id},
        {"$set": {
            **student.model_dump(),
            "updated_at": datetime.now(timezone.utc)
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    updated_student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    return Student(**updated_student)

@api_router.delete("/students/{student_id}")
async def delete_student(student_id: str, user: User = Depends(get_current_user)):
    """Delete student"""
    await require_role(user, ["admin"])
    
    result = await db.students.delete_one({"student_id": student_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    return {"message": "تم حذف الطالب بنجاح"}

# Attendance endpoints
@api_router.get("/attendance", response_model=List[AttendanceLog])
async def get_attendance(
    student_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    user: User = Depends(get_current_user)
):
    """Get attendance logs with pagination"""
    query = {}
    if student_id:
        query["student_id"] = student_id
    if start_date or end_date:
        query["punch_time"] = {}
        if start_date:
            query["punch_time"]["$gte"] = datetime.fromisoformat(start_date)
        if end_date:
            query["punch_time"]["$lte"] = datetime.fromisoformat(end_date)
    
    logs = await db.attendance_logs.find(query, {"_id": 0}).sort("punch_time", -1).skip(skip).limit(limit).to_list(limit)
    return logs

@api_router.post("/attendance", response_model=AttendanceLog)
async def create_attendance(attendance: AttendanceCreate, user: User = Depends(get_current_user)):
    """Create attendance record with late detection"""
    await require_role(user, ["admin", "operator"])
    
    student = await db.students.find_one({"student_id": attendance.student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    log_id = f"LOG{uuid.uuid4().hex[:8].upper()}"
    punch_time = datetime.now(timezone.utc)
    
    # Calculate if late (after 7:30 AM)
    is_late = False
    late_by_minutes = 0
    
    if attendance.punch_type == "CHECK_IN":
        # Get local time for school (assuming Saudi Arabia timezone UTC+3)
        local_time = punch_time + timedelta(hours=3)
        school_start_time = local_time.replace(hour=7, minute=30, second=0, microsecond=0)
        
        if local_time > school_start_time:
            is_late = True
            time_diff = local_time - school_start_time
            late_by_minutes = int(time_diff.total_seconds() / 60)
    
    log_doc = {
        "log_id": log_id,
        "student_id": attendance.student_id,
        "student_name": student["name"],
        "punch_time": punch_time,
        "punch_type": attendance.punch_type,
        "method": attendance.method,
        "is_late": is_late,
        "late_by_minutes": late_by_minutes,
        "recorded_by": user.user_id,
        "device_id": attendance.device_id,
        "created_at": punch_time
    }
    
    await db.attendance_logs.insert_one(log_doc)
    
    # Send notification
    if attendance.punch_type == "CHECK_IN":
        if is_late:
            message = f"مرحباً {student['parent_name']}، تم تسجيل حضور الطالب {student['name']} متأخراً بـ {late_by_minutes} دقيقة (الوقت: {local_time.strftime('%H:%M')})"
        else:
            message = f"مرحباً {student['parent_name']}، تم تسجيل حضور الطالب {student['name']} في الوقت المحدد (الوقت: {local_time.strftime('%H:%M')})"
    else:
        local_time = punch_time + timedelta(hours=3)
        message = f"مرحباً {student['parent_name']}، تم تسجيل انصراف الطالب {student['name']} في {local_time.strftime('%H:%M')}"
    
    notification_doc = {
        "notification_id": f"NOT{uuid.uuid4().hex[:8].upper()}",
        "student_id": attendance.student_id,
        "parent_phone": student["parent_phone"],
        "message": message,
        "type": "late" if is_late else "on_time" if attendance.punch_type == "CHECK_IN" else "checkout",
        "status": "pending",
        "created_at": punch_time
    }
    await db.notifications.insert_one(notification_doc)
    
    return AttendanceLog(**log_doc)

# Reports endpoints
@api_router.get("/reports/attendance")
async def get_attendance_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    grade: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    user: User = Depends(get_current_user)
):
    """Get attendance report using optimized aggregation"""
    
    # Calculate total days
    if start_date and end_date:
        start = datetime.fromisoformat(start_date)
        end = datetime.fromisoformat(end_date)
        total_days = (end - start).days + 1
    else:
        total_days = 30
    
    # Build match stage for attendance logs
    match_stage = {}
    if start_date or end_date:
        match_stage["punch_time"] = {}
        if start_date:
            match_stage["punch_time"]["$gte"] = datetime.fromisoformat(start_date)
        if end_date:
            match_stage["punch_time"]["$lte"] = datetime.fromisoformat(end_date)
    
    # Build student match
    student_match = {"is_active": True}
    if grade:
        student_match["grade"] = grade
    
    # Aggregation pipeline to calculate attendance stats
    pipeline = [
        {"$match": student_match},
        {
            "$lookup": {
                "from": "attendance_logs",
                "let": {"student_id": "$student_id"},
                "pipeline": [
                    {
                        "$match": {
                            "$expr": {"$eq": ["$student_id", "$$student_id"]},
                            **({
                                "punch_time": match_stage["punch_time"]
                            } if "punch_time" in match_stage else {}),
                            "punch_type": "CHECK_IN"
                        }
                    },
                    {
                        "$group": {
                            "_id": {
                                "$dateToString": {
                                    "format": "%Y-%m-%d",
                                    "date": "$punch_time"
                                }
                            }
                        }
                    },
                    {"$count": "days"}
                ],
                "as": "attendance_days"
            }
        },
        {
            "$project": {
                "_id": 0,
                "student_id": 1,
                "student_name": "$name",
                "grade": 1,
                "section": 1,
                "present_days": {
                    "$ifNull": [
                        {"$arrayElemAt": ["$attendance_days.days", 0]},
                        0
                    ]
                }
            }
        },
        {
            "$addFields": {
                "total_days": total_days,
                "absent_days": {"$subtract": [total_days, "$present_days"]},
                "attendance_rate": {
                    "$round": [
                        {
                            "$multiply": [
                                {"$divide": ["$present_days", total_days]},
                                100
                            ]
                        },
                        2
                    ]
                }
            }
        },
        {"$skip": skip},
        {"$limit": limit}
    ]
    
    report = await db.students.aggregate(pipeline).to_list(limit)
    return report

@api_router.get("/reports/student/{student_id}")
async def get_student_report(student_id: str, user: User = Depends(get_current_user)):
    """Get individual student report"""
    student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    logs = await db.attendance_logs.find({"student_id": student_id}, {"_id": 0}).sort("punch_time", -1).to_list(1000)
    
    return {
        "student": student,
        "attendance_logs": logs,
        "total_records": len(logs)
    }

# Dashboard stats
@api_router.get("/stats/dashboard")
async def get_dashboard_stats(user: User = Depends(get_current_user)):
    """Get dashboard statistics using optimized aggregation"""
    total_students = await db.students.count_documents({"is_active": True})
    
    # Today's attendance using aggregation
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    # Use aggregation to count distinct students who checked in today
    pipeline = [
        {
            "$match": {
                "punch_time": {"$gte": today_start, "$lt": today_end},
                "punch_type": "CHECK_IN"
            }
        },
        {
            "$group": {
                "_id": "$student_id"
            }
        },
        {
            "$count": "present_count"
        }
    ]
    
    result = await db.attendance_logs.aggregate(pipeline).to_list(1)
    present_today = result[0]["present_count"] if result else 0
    
    # Count late students today
    late_today = await db.attendance_logs.count_documents({
        "punch_time": {"$gte": today_start, "$lt": today_end},
        "punch_type": "CHECK_IN",
        "is_late": True
    })
    
    absent_today = total_students - present_today
    attendance_rate = (present_today / total_students * 100) if total_students > 0 else 0
    
    # Recent attendance
    recent_logs = await db.attendance_logs.find({}, {"_id": 0}).sort("punch_time", -1).limit(10).to_list(10)
    
    return {
        "total_students": total_students,
        "present_today": present_today,
        "absent_today": absent_today,
        "late_today": late_today,
        "attendance_rate": round(attendance_rate, 2),
        "recent_attendance": recent_logs
    }

# Device management (mock)
@api_router.get("/devices")
async def get_devices(user: User = Depends(get_current_user)):
    """Get all devices"""
    devices = await db.devices.find({}, {"_id": 0}).to_list(100)
    return devices

@api_router.post("/devices/sync")
async def sync_device(user: User = Depends(get_current_user)):
    """Mock device sync - in real implementation, this would connect to ZKTeco device"""
    await require_role(user, ["admin", "operator"])
    
    # Mock: Return success message
    # In real implementation, this would use ZKTeco SDK to fetch data
    return {
        "message": "تم مزامنة البيانات بنجاح (وضع محاكاة)",
        "records_synced": 0,
        "note": "لربط جهاز البصمة الفعلي، يرجى توفير عنوان IP للجهاز"
    }

# Notifications
@api_router.get("/notifications")
async def get_notifications(user: User = Depends(get_current_user)):
    """Get notification logs"""
    notifications = await db.notifications.find({}, {"_id": 0}).sort("created_at", -1).limit(100).to_list(100)
    return notifications

# Users management
@api_router.get("/users")
async def get_users(user: User = Depends(get_current_user)):
    """Get all users"""
    await require_role(user, ["admin"])
    users = await db.users.find({}, {"_id": 0}).to_list(100)
    return users

class UpdateUserRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    role: Optional[str] = None

class UpdateRoleRequest(BaseModel):
    role: str

class ParentStudentLink(BaseModel):
    student_id: str
    parent_phone: str

# Parent endpoints
@api_router.get("/parent/students")
async def get_parent_students(parent_phone: str, user: User = Depends(get_current_user)):
    """Get students linked to parent phone number"""
    students = await db.students.find({"parent_phone": parent_phone}, {"_id": 0}).to_list(100)
    return students

@api_router.get("/parent/student/{student_id}/attendance")
async def get_student_attendance_for_parent(
    student_id: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get student attendance history for parents"""
    student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    # Build query
    query = {"student_id": student_id}
    if start_date or end_date:
        query["punch_time"] = {}
        if start_date:
            query["punch_time"]["$gte"] = datetime.fromisoformat(start_date)
        if end_date:
            query["punch_time"]["$lte"] = datetime.fromisoformat(end_date)
    
    logs = await db.attendance_logs.find(query, {"_id": 0}).sort("punch_time", -1).limit(100).to_list(100)
    
    # Calculate stats
    total_days = 30
    if start_date and end_date:
        start = datetime.fromisoformat(start_date)
        end = datetime.fromisoformat(end_date)
        total_days = (end - start).days + 1
    
    present_days = len(set([log["punch_time"].date() for log in logs if log["punch_type"] == "CHECK_IN"]))
    absent_days = total_days - present_days
    late_days = len([log for log in logs if log.get("is_late", False)])
    
    return {
        "student": student,
        "attendance_logs": logs,
        "stats": {
            "total_days": total_days,
            "present_days": present_days,
            "absent_days": absent_days,
            "late_days": late_days,
            "attendance_rate": round((present_days / total_days * 100) if total_days > 0 else 0, 2)
        }
    }

@api_router.get("/parent/student/{student_id}/absent-days")
async def get_student_absent_days(
    student_id: str,
    month: Optional[int] = None,
    year: Optional[int] = None,
    user: User = Depends(get_current_user)
):
    """Get list of absent days for a student"""
    student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    # Default to current month
    now = datetime.now(timezone.utc)
    target_month = month or now.month
    target_year = year or now.year
    
    # Get first and last day of month
    first_day = datetime(target_year, target_month, 1, tzinfo=timezone.utc)
    if target_month == 12:
        last_day = datetime(target_year + 1, 1, 1, tzinfo=timezone.utc) - timedelta(days=1)
    else:
        last_day = datetime(target_year, target_month + 1, 1, tzinfo=timezone.utc) - timedelta(days=1)
    
    # Get all check-in logs for the month
    logs = await db.attendance_logs.find({
        "student_id": student_id,
        "punch_type": "CHECK_IN",
        "punch_time": {"$gte": first_day, "$lte": last_day}
    }, {"_id": 0}).to_list(100)
    
    # Get unique dates with attendance
    present_dates = set([log["punch_time"].date() for log in logs])
    
    # Generate all school days (assuming Monday-Thursday, Saturday-Sunday are school days in Saudi)
    all_days = []
    current = first_day.date()
    while current <= last_day.date():
        # Skip Fridays (weekday 4)
        if current.weekday() != 4:
            all_days.append(current)
        current += timedelta(days=1)
    
    # Find absent days
    absent_dates = [day for day in all_days if day not in present_dates]
    
    return {
        "student": student,
        "month": target_month,
        "year": target_year,
        "total_school_days": len(all_days),
        "present_days": len(present_dates),
        "absent_days": len(absent_dates),
        "absent_dates": [str(date) for date in absent_dates]
    }

@api_router.put("/users/{user_id}")
async def update_user(
    user_id: str,
    user_data: UpdateUserRequest,
    current_user: User = Depends(get_current_user)
):
    """Update user details"""
    await require_role(current_user, ["admin"])
    
    # Build update dict with only provided fields
    update_dict = {}
    if user_data.name:
        update_dict["name"] = user_data.name
    if user_data.email:
        update_dict["email"] = user_data.email
    if user_data.phone:
        update_dict["phone"] = user_data.phone
    if user_data.role:
        allowed_roles = ["admin", "operator", "counselor", "principal", "parent"]
        if user_data.role not in allowed_roles:
            raise HTTPException(status_code=400, detail="دور غير صالح")
        update_dict["role"] = user_data.role
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="لا توجد بيانات للتحديث")
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    updated_user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"message": "تم تحديث المستخدم بنجاح", "user": updated_user}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(get_current_user)):
    """Delete user"""
    await require_role(current_user, ["admin"])
    
    # Prevent deleting self
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="لا يمكنك حذف حسابك الخاص")
    
    result = await db.users.delete_one({"user_id": user_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    # Delete user sessions
    await db.user_sessions.delete_many({"user_id": user_id})
    
    return {"message": "تم حذف المستخدم بنجاح"}

@api_router.put("/users/{user_id}/role")
async def update_user_role(
    user_id: str, 
    role_data: UpdateRoleRequest,
    current_user: User = Depends(get_current_user)
):
    """Update user role"""
    await require_role(current_user, ["admin"])
    
    allowed_roles = ["admin", "operator", "counselor", "principal", "parent"]
    if role_data.role not in allowed_roles:
        raise HTTPException(status_code=400, detail="دور غير صالح")
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"role": role_data.role}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    
    return {"message": "تم تحديث الدور بنجاح", "new_role": role_data.role}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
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