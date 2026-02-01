# دليل ربط جهاز البصمة ZKTeco uFace 800

## نظرة عامة

هذا الدليل يشرح كيفية ربط جهاز البصمة ZKTeco uFace 800 الفعلي بالنظام.

## المتطلبات الأساسية

1. جهاز ZKTeco uFace 800 متصل بالشبكة
2. معرفة عنوان IP الخاص بالجهاز
3. كلمة مرور الجهاز (إن وجدت)
4. الجهاز والخادم على نفس الشبكة المحلية

## خطوات الربط

### 1. التحقق من اتصال الجهاز

```bash
# اختبار الاتصال بالجهاز
ping 192.168.1.106
```

يجب أن ترى ردود من الجهاز.

### 2. تثبيت المكتبات المطلوبة

المكتبة `pyzk` مثبتة بالفعل في `requirements.txt`. للتأكد:

```bash
cd /app/backend
pip install pyzk
```

### 3. تحديث ملف البيئة

أضف عنوان IP الجهاز في `/app/backend/.env`:

```
ZKTECO_DEVICE_IP=192.168.1.106
ZKTECO_DEVICE_PORT=4370
ZKTECO_DEVICE_PASSWORD=0
ZKTECO_DEVICE_TIMEOUT=10
```

### 4. تحديث كود Backend

الكود الحالي في `/app/backend/server.py` يحتوي على endpoint محاكى:

```python
@api_router.post("/devices/sync")
async def sync_device(user: User = Depends(get_current_user)):
    await require_role(user, ["admin", "operator"])
    # MOCKED - Replace with real implementation
    return {
        "message": "تم مزامنة البيانات بنجاح (وضع محاكاة)",
        "records_synced": 0
    }
```

لتفعيل الربط الحقيقي، قم بتعديله إلى:

```python
@api_router.post("/devices/sync")
async def sync_device(user: User = Depends(get_current_user)):
    await require_role(user, ["admin", "operator"])
    
    try:
        from zk import ZK
        
        # قراءة إعدادات الجهاز من متغيرات البيئة
        device_ip = os.environ.get('ZKTECO_DEVICE_IP')
        device_port = int(os.environ.get('ZKTECO_DEVICE_PORT', 4370))
        device_password = int(os.environ.get('ZKTECO_DEVICE_PASSWORD', 0))
        device_timeout = int(os.environ.get('ZKTECO_DEVICE_TIMEOUT', 10))
        
        if not device_ip:
            raise HTTPException(status_code=400, detail="لم يتم تكوين عنوان IP للجهاز")
        
        # الاتصال بالجهاز
        zk = ZK(device_ip, port=device_port, timeout=device_timeout, password=device_password)
        conn = zk.connect()
        
        # جلب سجلات الحضور
        attendances = conn.get_attendance()
        
        synced_count = 0
        for attendance in attendances:
            # البحث عن الطالب بـ zk_uid
            student = await db.students.find_one({"zk_uid": attendance.user_id}, {"_id": 0})
            
            if student:
                # التحقق من عدم تكرار السجل
                existing = await db.attendance_logs.find_one({
                    "student_id": student["student_id"],
                    "punch_time": attendance.timestamp
                }, {"_id": 0})
                
                if not existing:
                    # إنشاء سجل حضور جديد
                    log_id = f"LOG{uuid.uuid4().hex[:8].upper()}"
                    log_doc = {
                        "log_id": log_id,
                        "student_id": student["student_id"],
                        "student_name": student["name"],
                        "punch_time": attendance.timestamp,
                        "punch_type": "CHECK_IN" if attendance.punch == 0 else "CHECK_OUT",
                        "method": "FINGERPRINT",
                        "recorded_by": None,
                        "device_id": device_ip,
                        "created_at": datetime.now(timezone.utc)
                    }
                    
                    await db.attendance_logs.insert_one(log_doc)
                    synced_count += 1
                    
                    # إرسال إشعار WhatsApp
                    if attendance.punch == 0:
                        message = f"مرحباً {student['parent_name']}، تم تسجيل حضور الطالب {student['name']}"
                    else:
                        message = f"مرحباً {student['parent_name']}، تم تسجيل انصراف الطالب {student['name']}"
                    
                    notification_doc = {
                        "notification_id": f"NOT{uuid.uuid4().hex[:8].upper()}",
                        "student_id": student["student_id"],
                        "parent_phone": student["parent_phone"],
                        "message": message,
                        "status": "pending",
                        "created_at": datetime.now(timezone.utc)
                    }
                    await db.notifications.insert_one(notification_doc)
        
        # قطع الاتصال
        conn.disconnect()
        
        return {
            "message": f"تم مزامنة {synced_count} سجل بنجاح",
            "records_synced": synced_count,
            "device_ip": device_ip
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"خطأ في الاتصال بالجهاز: {str(e)}")
```

### 5. تسجيل الطلاب على الجهاز

لربط الطلاب بالجهاز، يجب تسجيل بصماتهم. أضف endpoint جديد:

```python
@api_router.post("/students/{student_id}/enroll")
async def enroll_student_biometric(
    student_id: str,
    user: User = Depends(get_current_user)
):
    await require_role(user, ["admin", "operator"])
    
    student = await db.students.find_one({"student_id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    try:
        from zk import ZK
        
        device_ip = os.environ.get('ZKTECO_DEVICE_IP')
        if not device_ip:
            raise HTTPException(status_code=400, detail="لم يتم تكوين عنوان IP للجهاز")
        
        zk = ZK(device_ip, port=4370, timeout=10)
        conn = zk.connect()
        
        # توليد zk_uid فريد إذا لم يكن موجوداً
        if not student.get("zk_uid"):
            # الحصول على أكبر zk_uid موجود
            all_students = await db.students.find({}, {"_id": 0, "zk_uid": 1}).to_list(1000)
            max_uid = max([s.get("zk_uid", 0) for s in all_students]) + 1
            
            # تحديث الطالب
            await db.students.update_one(
                {"student_id": student_id},
                {"$set": {"zk_uid": max_uid}}
            )
            student["zk_uid"] = max_uid
        
        # تسجيل المستخدم على الجهاز
        conn.set_user(
            uid=student["zk_uid"],
            name=student["name"],
            privilege=0,  # مستخدم عادي
            password='',
            group_id='',
            user_id=student["student_id"]
        )
        
        conn.disconnect()
        
        return {
            "message": "تم تسجيل الطالب على الجهاز بنجاح",
            "student_id": student_id,
            "zk_uid": student["zk_uid"],
            "note": "يرجى تسجيل بصمة الطالب على الجهاز مباشرة"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"خطأ في التسجيل: {str(e)}")
```

### 6. المزامنة التلقائية (اختياري)

لمزامنة تلقائية كل 5 دقائق، استخدم APScheduler:

```python
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import logging

logger = logging.getLogger(__name__)
scheduler = AsyncIOScheduler()

async def auto_sync_devices():
    """مزامنة تلقائية لأجهزة البصمة"""
    try:
        device_ip = os.environ.get('ZKTECO_DEVICE_IP')
        if not device_ip:
            return
        
        from zk import ZK
        
        zk = ZK(device_ip, port=4370, timeout=10)
        conn = zk.connect()
        attendances = conn.get_attendance()
        
        synced_count = 0
        for attendance in attendances:
            student = await db.students.find_one({"zk_uid": attendance.user_id}, {"_id": 0})
            if student:
                # معالجة السجل كما في الكود السابق
                synced_count += 1
        
        conn.disconnect()
        logger.info(f"Auto-sync completed: {synced_count} records")
        
    except Exception as e:
        logger.error(f"Auto-sync error: {str(e)}")

@app.on_event("startup")
async def start_scheduler():
    # مزامنة كل 5 دقائق
    scheduler.add_job(auto_sync_devices, 'interval', minutes=5)
    scheduler.start()
    logger.info("Auto-sync scheduler started")

@app.on_event("shutdown")
async def shutdown_scheduler():
    scheduler.shutdown()
```

### 7. اختبار الاتصال

بعد التحديثات، قم بإعادة تشغيل Backend:

```bash
sudo supervisorctl restart backend
```

ثم اختبر الاتصال:

```bash
curl -X POST "http://localhost:8001/api/devices/sync" \
  -H "Cookie: session_token=YOUR_SESSION_TOKEN"
```

## استكشاف الأخطاء

### خطأ: Connection refused
- تأكد من أن الجهاز قيد التشغيل
- تأكد من صحة عنوان IP
- تأكد من أن المنفذ 4370 غير محظور

### خطأ: Timeout
- زد قيمة `ZKTECO_DEVICE_TIMEOUT`
- تأكد من استقرار الشبكة

### خطأ: Authentication failed
- تحقق من كلمة مرور الجهاز
- بعض الأجهزة تتطلب تفعيل اتصالات الطرف الثالث

## معلومات إضافية

### مواصفات جهاز ZKTeco uFace 800
- السعة: 3000 وجه، 4000 بصمة
- سجلات الحضور: 100,000
- الاتصال: TCP/IP، USB، Wi-Fi (اختياري)
- المنفذ الافتراضي: 4370

### مكتبة pyzk
- التوثيق: https://pyzk.readthedocs.io/
- GitHub: https://github.com/fananimi/pyzk

## الدعم الفني

للمساعدة في الربط:
- راجع دليل جهاز ZKTeco
- تواصل مع الدعم الفني للمدرسة
