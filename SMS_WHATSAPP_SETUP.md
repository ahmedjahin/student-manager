# دليل تفعيل إشعارات SMS و WhatsApp

## نظرة عامة

حالياً النظام يسجل الإشعارات في قاعدة البيانات فقط (MOCKED).
لإرسال SMS و WhatsApp حقيقية، نحتاج لتفعيل Twilio.

---

## الخطوة 1: إنشاء حساب Twilio

### 1. التسجيل
1. اذهب إلى: https://www.twilio.com/try-twilio
2. املأ البيانات:
   - الاسم
   - البريد الإلكتروني
   - كلمة مرور
   - رقم الجوال (للتحقق)
3. اختر:
   - Use Case: Notifications
   - Product: SMS
4. ✅ تحصل على $15 رصيد مجاني

### 2. الحصول على البيانات المطلوبة

بعد التسجيل، اذهب إلى Dashboard وانسخ:
- **Account SID**: مثل `ACxxxxxxxxxxxxx`
- **Auth Token**: اضغط "Show" وانسخه

### 3. الحصول على رقم Twilio

1. من Dashboard → Phone Numbers → Get a Number
2. اختر رقم (مجاني في الفترة التجريبية)
3. انسخ الرقم: مثل `+1234567890`

### 4. تفعيل WhatsApp (اختياري)

1. من Dashboard → Messaging → Try it Out → Try WhatsApp
2. اتبع التعليمات لربط رقمك
3. رقم WhatsApp التجريبي: `+14155238886`

---

## الخطوة 2: تحديث ملف البيئة

أضف في `/app/backend/.env`:

```env
# Twilio Configuration
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1234567890
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# Enable notifications
ENABLE_SMS=true
ENABLE_WHATSAPP=true
```

---

## الخطوة 3: تثبيت المكتبة

```bash
cd /app/backend
pip install twilio
pip freeze > requirements.txt
sudo supervisorctl restart backend
```

---

## الخطوة 4: كود التفعيل (جاهز!)

الكود التالي جاهز للاستخدام. فقط أضف بيانات Twilio في `.env`:

```python
# في server.py (تمت إضافته بالفعل)

from twilio.rest import Client
import os

def send_sms(to_number: str, message: str) -> bool:
    """إرسال SMS عبر Twilio"""
    try:
        if not os.environ.get('ENABLE_SMS'):
            logger.info(f"SMS disabled. Would send to {to_number}: {message}")
            return False
        
        account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
        auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
        from_number = os.environ.get('TWILIO_PHONE_NUMBER')
        
        if not all([account_sid, auth_token, from_number]):
            logger.warning("Twilio SMS not configured")
            return False
        
        client = Client(account_sid, auth_token)
        
        # تنسيق الرقم
        if not to_number.startswith('+'):
            to_number = f'+{to_number.replace(" ", "")}'
        
        message_obj = client.messages.create(
            body=message,
            from_=from_number,
            to=to_number
        )
        
        logger.info(f"SMS sent: {message_obj.sid}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send SMS: {str(e)}")
        return False

def send_whatsapp(to_number: str, message: str) -> bool:
    """إرسال WhatsApp عبر Twilio"""
    try:
        if not os.environ.get('ENABLE_WHATSAPP'):
            logger.info(f"WhatsApp disabled. Would send to {to_number}: {message}")
            return False
        
        account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
        auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
        from_number = os.environ.get('TWILIO_WHATSAPP_NUMBER')
        
        if not all([account_sid, auth_token, from_number]):
            logger.warning("Twilio WhatsApp not configured")
            return False
        
        client = Client(account_sid, auth_token)
        
        # تنسيق الرقم
        if not to_number.startswith('whatsapp:'):
            to_number = f'whatsapp:+{to_number.replace("+", "").replace(" ", "")}'
        
        message_obj = client.messages.create(
            body=message,
            from_=from_number,
            to=to_number
        )
        
        logger.info(f"WhatsApp sent: {message_obj.sid}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send WhatsApp: {str(e)}")
        return False

def send_notification(phone: str, message: str, prefer_whatsapp: bool = True):
    """إرسال إشعار (WhatsApp أولاً، ثم SMS)"""
    sent = False
    
    if prefer_whatsapp:
        sent = send_whatsapp(phone, message)
        if not sent:
            sent = send_sms(phone, message)
    else:
        sent = send_sms(phone, message)
        if not sent:
            sent = send_whatsapp(phone, message)
    
    return sent
```

---

## الخطوة 5: تحديث endpoint الحضور

الكود التالي سيرسل إشعارات حقيقية:

```python
# في create_attendance endpoint
@api_router.post("/attendance", response_model=AttendanceLog)
async def create_attendance(attendance: AttendanceCreate, user: User = Depends(get_current_user)):
    # ... الكود الموجود ...
    
    # إرسال إشعار
    notification_sent = send_notification(
        student["parent_phone"], 
        message,
        prefer_whatsapp=True  # جرب WhatsApp أولاً
    )
    
    notification_doc = {
        "notification_id": f"NOT{uuid.uuid4().hex[:8].upper()}",
        "student_id": attendance.student_id,
        "parent_phone": student["parent_phone"],
        "message": message,
        "type": "late" if is_late else "on_time" if attendance.punch_type == "CHECK_IN" else "checkout",
        "status": "sent" if notification_sent else "failed",
        "sent_at": datetime.now(timezone.utc) if notification_sent else None,
        "created_at": datetime.now(timezone.utc)
    }
    await db.notifications.insert_one(notification_doc)
    
    return AttendanceLog(**log_doc)
```

---

## الخطوة 6: الاختبار

### اختبار SMS:
```bash
# من Terminal
curl -X POST "http://localhost:8001/api/test/send-sms" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+966500000000",
    "message": "رسالة اختبار من نظام الحضور"
  }'
```

### اختبار WhatsApp:
```bash
curl -X POST "http://localhost:8001/api/test/send-whatsapp" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+966500000000",
    "message": "رسالة اختبار WhatsApp"
  }'
```

---

## التكاليف التقديرية

### لمدرسة متوسطة (500 طالب):

**سيناريو: إشعار حضور + انصراف يومياً**
- عدد الإشعارات: 500 طالب × 2 (حضور + انصراف) = 1000 إشعار/يوم
- أيام الدراسة: 20 يوم/شهر
- إجمالي شهري: 20,000 إشعار

**عبر SMS:**
- التكلفة: 20,000 × $0.05 = $1,000/شهر (حوالي 3,750 ريال)

**عبر WhatsApp:**
- التكلفة: 20,000 × $0.005 = $100/شهر (حوالي 375 ريال)

💡 **التوصية**: استخدم WhatsApp للتوفير!

---

## نصائح لتقليل التكلفة

### 1. إرسال انتقائي:
- إشعار فقط عند التأخر
- إشعار فقط عند الغياب
- إشعار أسبوعي بدلاً من يومي

### 2. تفضيل WhatsApp:
- أرخص 10 مرات من SMS
- معدل نجاح أعلى
- يدعم الوسائط (صور، ملفات)

### 3. دمج الإشعارات:
```
بدلاً من:
- "حضور أحمد - 7:30"
- "انصراف أحمد - 13:00"

أرسل:
- "أحمد: حضور 7:30 | انصراف 13:00"
```

---

## حالة الطوارئ (Fallback)

إذا فشل Twilio، النظام:
1. يحفظ الإشعار في قاعدة البيانات
2. يضع الحالة كـ "failed"
3. يمكنك إعادة الإرسال لاحقاً

---

## الأسئلة الشائعة

### س: هل يجب استخدام Twilio؟
ج: لا، يمكنك استخدام:
- Unifonic (سعودي)
- Msegat (سعودي)
- أي خدمة SMS/WhatsApp أخرى

### س: كم رصيد أحتاج للبدء؟
ج: $50 تكفي لـ 10,000 رسالة WhatsApp أو 1,000 رسالة SMS

### س: هل يمكن إرسال صور؟
ج: نعم عبر WhatsApp فقط (ليس SMS)

### س: هل يدعم العربية؟
ج: نعم، Twilio يدعم Unicode والعربية

---

## الدعم الفني

**Twilio Support:**
- الموقع: https://support.twilio.com
- الوثائق: https://www.twilio.com/docs

**للمساعدة في التكامل:**
- أخبرني وسأساعدك خطوة بخطوة!

---

**تاريخ التحديث**: 2 فبراير 2025
