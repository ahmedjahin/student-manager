# دليل تفعيل إشعارات WhatsApp

## نظرة عامة

حالياً، النظام يسجل الإشعارات في قاعدة البيانات فقط. لإرسال الإشعارات الفعلية عبر WhatsApp، تحتاج إلى:

1. حساب WhatsApp Business API
2. مكتبة لإرسال الرسائل
3. تحديث كود Backend

## الخيارات المتاحة

### الخيار 1: Twilio WhatsApp API (موصى به)

#### المميزات
- موثوق وسهل الاستخدام
- توثيق شامل
- دعم فني ممتاز

#### الخطوات

1. **إنشاء حساب Twilio**
   - زر https://www.twilio.com/
   - سجل حساب جديد
   - احصل على: Account SID و Auth Token

2. **تفعيل WhatsApp**
   - في لوحة التحكم، اذهب إلى Messaging > Try it Out > Send a WhatsApp message
   - اتبع التعليمات لربط رقم WhatsApp

3. **تثبيت المكتبة**
```bash
cd /app/backend
pip install twilio
```

4. **تحديث ملف البيئة**
```
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
```

5. **تحديث الكود**

أضف دالة لإرسال الرسائل:

```python
from twilio.rest import Client

def send_whatsapp_message(to_number: str, message: str):
    \"\"\"إرسال رسالة WhatsApp عبر Twilio\"\"\"
    try:
        account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
        auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
        from_number = os.environ.get('TWILIO_WHATSAPP_NUMBER')
        
        if not all([account_sid, auth_token, from_number]):
            logger.warning("Twilio credentials not configured")
            return False
        
        client = Client(account_sid, auth_token)
        
        # التأكد من تنسيق الرقم
        if not to_number.startswith('whatsapp:'):
            to_number = f'whatsapp:+{to_number.replace("+", "").replace(" ", "")}'
        
        message_obj = client.messages.create(
            body=message,
            from_=from_number,
            to=to_number
        )
        
        logger.info(f"WhatsApp message sent: {message_obj.sid}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send WhatsApp: {str(e)}")
        return False
```

حدّث endpoint تسجيل الحضور:

```python
@api_router.post("/attendance", response_model=AttendanceLog)
async def create_attendance(attendance: AttendanceCreate, user: User = Depends(get_current_user)):
    await require_role(user, ["admin", "operator"])
    
    student = await db.students.find_one({"student_id": attendance.student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="الطالب غير موجود")
    
    log_id = f"LOG{uuid.uuid4().hex[:8].upper()}"
    log_doc = {
        "log_id": log_id,
        "student_id": attendance.student_id,
        "student_name": student["name"],
        "punch_time": datetime.now(timezone.utc),
        "punch_type": attendance.punch_type,
        "method": attendance.method,
        "recorded_by": user.user_id,
        "device_id": attendance.device_id,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.attendance_logs.insert_one(log_doc)
    
    # إرسال إشعار WhatsApp
    if attendance.punch_type == "CHECK_IN":
        message = f"مرحباً {student['parent_name']}، تم تسجيل حضور الطالب {student['name']} في {datetime.now(timezone.utc).strftime('%H:%M')}"
    else:
        message = f"مرحباً {student['parent_name']}، تم تسجيل انصراف الطالب {student['name']} في {datetime.now(timezone.utc).strftime('%H:%M')}"
    
    # محاولة إرسال الرسالة
    whatsapp_sent = send_whatsapp_message(student["parent_phone"], message)
    
    # حفظ سجل الإشعار
    notification_doc = {
        "notification_id": f"NOT{uuid.uuid4().hex[:8].upper()}",
        "student_id": attendance.student_id,
        "parent_phone": student["parent_phone"],
        "message": message,
        "status": "sent" if whatsapp_sent else "failed",
        "sent_at": datetime.now(timezone.utc) if whatsapp_sent else None,
        "created_at": datetime.now(timezone.utc)
    }
    await db.notifications.insert_one(notification_doc)
    
    return AttendanceLog(**log_doc)
```

### الخيار 2: WhatsApp Business API المباشر

يتطلب:
- حساب Facebook Business Manager
- تطبيق WhatsApp Business مُعتمد
- عملية موافقة من Meta
- تكلفة أعلى

### الخيار 3: Baileys (Node.js)

مكتبة مفتوحة المصدر للاتصال بـ WhatsApp Web.

**ملاحظة**: أقل موثوقية، قد ينتهك شروط خدمة WhatsApp.

## إرسال الإشعارات الجماعية

لإرسال إشعارات للعديد من أولياء الأمور:

```python
@api_router.post("/notifications/bulk-send")
async def send_bulk_notifications(
    grade: Optional[str] = None,
    section: Optional[str] = None,
    message_template: str = None,
    user: User = Depends(get_current_user)
):
    await require_role(user, ["admin", "principal"])
    
    # بناء الاستعلام
    query = {"is_active": True}
    if grade:
        query["grade"] = grade
    if section:
        query["section"] = section
    
    students = await db.students.find(query, {"_id": 0}).to_list(1000)
    
    sent_count = 0
    failed_count = 0
    
    for student in students:
        # تخصيص الرسالة
        message = message_template.format(
            parent_name=student["parent_name"],
            student_name=student["name"],
            grade=student["grade"],
            section=student["section"]
        )
        
        # إرسال الرسالة
        success = send_whatsapp_message(student["parent_phone"], message)
        
        if success:
            sent_count += 1
        else:
            failed_count += 1
        
        # حفظ السجل
        notification_doc = {
            "notification_id": f"NOT{uuid.uuid4().hex[:8].upper()}",
            "student_id": student["student_id"],
            "parent_phone": student["parent_phone"],
            "message": message,
            "status": "sent" if success else "failed",
            "sent_at": datetime.now(timezone.utc) if success else None,
            "created_at": datetime.now(timezone.utc)
        }
        await db.notifications.insert_one(notification_doc)
        
        # تأخير صغير لتجنب حد السرعة
        await asyncio.sleep(0.5)
    
    return {
        "message": f"تم إرسال {sent_count} رسالة بنجاح، فشل {failed_count}",
        "sent": sent_count,
        "failed": failed_count,
        "total": len(students)
    }
```

## قوالب الرسائل

قوالب مقترحة للرسائل:

### حضور
```
مرحباً {parent_name}،
تم تسجيل حضور الطالب {student_name} ({grade}-{section})
الوقت: {time}
التاريخ: {date}
```

### انصراف
```
مرحباً {parent_name}،
تم تسجيل انصراف الطالب {student_name} ({grade}-{section})
الوقت: {time}
التاريخ: {date}
```

### غياب
```
عزيزي {parent_name}،
نود إعلامكم بأن الطالب {student_name} ({grade}-{section})
غائب اليوم {date}
للاستفسار: 0XX-XXX-XXXX
```

### تنبيه غياب متكرر
```
عزيزي {parent_name}،
نود لفت انتباهكم إلى أن الطالب {student_name}
تغيب {absent_days} يوم خلال الشهر الحالي
نأمل التواصل مع المدرسة
```

## اختبار الإشعارات

أضف endpoint للاختبار:

```python
@api_router.post("/notifications/test")
async def test_whatsapp_notification(
    phone_number: str,
    message: str,
    user: User = Depends(get_current_user)
):
    await require_role(user, ["admin"])
    
    success = send_whatsapp_message(phone_number, message)
    
    return {
        "success": success,
        "message": "تم إرسال رسالة الاختبار" if success else "فشل إرسال رسالة الاختبار",
        "phone": phone_number
    }
```

اختبار من Terminal:

```bash
curl -X POST "http://localhost:8001/api/notifications/test" \
  -H "Content-Type: application/json" \
  -H "Cookie: session_token=YOUR_TOKEN" \
  -d '{
    "phone_number": "+966XXXXXXXXX",
    "message": "هذه رسالة اختبار من نظام الحضور والغياب"
  }'
```

## معالجة الأخطاء

نصائح لمعالجة الأخطاء الشائعة:

```python
def send_whatsapp_message(to_number: str, message: str):
    try:
        # ... كود الإرسال
        
    except TwilioRestException as e:
        if e.code == 21608:
            logger.error(f"Unverified number: {to_number}")
        elif e.code == 63016:
            logger.error(f"Template not approved")
        else:
            logger.error(f"Twilio error {e.code}: {e.msg}")
        return False
        
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        return False
```

## الحدود والتكاليف

### Twilio
- الحساب التجريبي: 1$ رصيد مجاني
- الأسعار: ~$0.005 لكل رسالة (يختلف حسب الدولة)
- حد السرعة: 1 رسالة في الثانية (افتراضياً)

### نصائح لتقليل التكلفة
1. إرسال الإشعارات المهمة فقط
2. دمج الإشعارات (مثلاً: تقرير يومي بدلاً من إشعار لكل حدث)
3. استخدام الرسائل القصيرة
4. تفعيل خيار "إلغاء الاشتراك" لأولياء الأمور

## الامتثال والخصوصية

تأكد من:
- ✅ الحصول على موافقة أولياء الأمور
- ✅ توفير خيار إلغاء الاشتراك
- ✅ عدم إرسال رسائل تسويقية
- ✅ حماية أرقام الهواتف
- ✅ الامتثال لقوانين الخصوصية المحلية

---

للدعم الفني، راجع:
- توثيق Twilio: https://www.twilio.com/docs/whatsapp
- مجتمع Twilio: https://support.twilio.com/
