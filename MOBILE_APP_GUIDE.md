# دليل إنشاء تطبيق الجوال - نظام الحضور والغياب

## نظرة عامة

هذا الدليل يشرح كيفية إنشاء تطبيق جوال (iOS و Android) لنظام الحضور والغياب باستخدام **React Native**.

## لماذا تطبيق جوال؟

### المميزات الإضافية
✅ **إشعارات فورية (Push Notifications)** - تنبيهات لحظية لأولياء الأمور
✅ **تجربة أفضل** - أسرع وأكثر سلاسة من المتصفح
✅ **عمل أوفلاين** - بعض الميزات تعمل بدون إنترنت
✅ **الوصول السريع** - أيقونة على الشاشة الرئيسية
✅ **تكامل مع النظام** - استخدام كاميرا، موقع، إلخ

---

## الخيارات المتاحة

### الخيار 1: React Native (موصى به) ⭐

#### المميزات
- نفس التقنية (React/JavaScript)
- كود واحد لـ iOS و Android
- أداء ممتاز
- مجتمع كبير ودعم واسع

#### المتطلبات
```bash
# تثبيت Node.js و React Native CLI
npm install -g react-native-cli

# تثبيت Expo (اختياري - أسهل للمبتدئين)
npm install -g expo-cli
```

#### الخطوات

**1. إنشاء المشروع**
```bash
# باستخدام React Native CLI
npx react-native init AttendanceApp

# أو باستخدام Expo (أسهل)
npx create-expo-app AttendanceApp
cd AttendanceApp
```

**2. تثبيت المكتبات الأساسية**
```bash
# Navigation
npm install @react-navigation/native @react-navigation/stack
npm install react-native-screens react-native-safe-area-context

# Push Notifications
npm install @react-native-firebase/app @react-native-firebase/messaging

# API calls
npm install axios

# Icons
npm install react-native-vector-icons

# Calendar
npm install react-native-calendars
```

**3. هيكل التطبيق**
```
AttendanceApp/
├── src/
│   ├── screens/          # الشاشات
│   │   ├── LoginScreen.js
│   │   ├── DashboardScreen.js
│   │   ├── AttendanceScreen.js
│   │   └── AbsentDaysScreen.js
│   ├── components/       # المكونات
│   │   ├── StatCard.js
│   │   ├── AttendanceLog.js
│   │   └── AbsentDay.js
│   ├── services/         # API calls
│   │   └── api.js
│   ├── navigation/       # التنقل
│   │   └── AppNavigator.js
│   └── utils/           # الأدوات
│       └── notifications.js
```

**4. كود مثال - تسجيل الدخول**

```javascript
// src/screens/LoginScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LoginScreen = ({ navigation }) => {
  const [phone, setPhone] = useState('');

  const handleLogin = async () => {
    try {
      // استدعاء API
      const response = await fetch('${BACKEND_URL}/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });
      
      const data = await response.json();
      
      // حفظ token
      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('parentPhone', phone);
      
      navigation.replace('Dashboard');
    } catch (error) {
      alert('خطأ في تسجيل الدخول');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>نظام الحضور والغياب</Text>
      <TextInput
        style={styles.input}
        placeholder="رقم الهاتف"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <TouchableOpacity style={styles.button} onPress={handleLogin}>
        <Text style={styles.buttonText}>دخول</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#F8F9FA',
    direction: 'rtl'
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#3B5998',
    marginBottom: 40,
    textAlign: 'center'
  },
  input: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    textAlign: 'right'
  },
  button: {
    backgroundColor: '#3B5998',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center'
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold'
  }
});

export default LoginScreen;
```

**5. كود مثال - لوحة التحكم**

```javascript
// src/screens/DashboardScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DashboardScreen = () => {
  const [students, setStudents] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const phone = await AsyncStorage.getItem('parentPhone');
      const token = await AsyncStorage.getItem('token');
      
      const response = await fetch(
        `${BACKEND_URL}/api/parent/students?parent_phone=${phone}`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );
      
      const data = await response.json();
      setStudents(data);
    } catch (error) {
      console.error(error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStudents();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>أبنائي</Text>
      <FlatList
        data={students}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        renderItem={({ item }) => (
          <View style={styles.studentCard}>
            <Text style={styles.studentName}>{item.name}</Text>
            <Text style={styles.studentGrade}>{item.grade} - {item.section}</Text>
          </View>
        )}
        keyExtractor={item => item.student_id}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    padding: 20,
    direction: 'rtl'
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 20,
    textAlign: 'right'
  },
  studentCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3
  },
  studentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    textAlign: 'right'
  },
  studentGrade: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 4,
    textAlign: 'right'
  }
});

export default DashboardScreen;
```

**6. إعداد Push Notifications**

```javascript
// src/utils/notifications.js
import messaging from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';

// طلب إذن الإشعارات
export const requestUserPermission = async () => {
  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (enabled) {
    console.log('Authorization status:', authStatus);
    getFCMToken();
  }
};

// الحصول على FCM Token
export const getFCMToken = async () => {
  try {
    const fcmToken = await messaging().getToken();
    if (fcmToken) {
      console.log('FCM Token:', fcmToken);
      await AsyncStorage.setItem('fcmToken', fcmToken);
      
      // إرسال Token للـ Backend
      const token = await AsyncStorage.getItem('token');
      await fetch(`${BACKEND_URL}/api/parent/register-device`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ fcm_token: fcmToken })
      });
    }
  } catch (error) {
    console.error('Error getting FCM token:', error);
  }
};

// معالجة الإشعارات الواردة
export const setupNotificationHandlers = () => {
  // عندما يكون التطبيق في المقدمة
  messaging().onMessage(async remoteMessage => {
    console.log('Foreground notification:', remoteMessage);
    // عرض الإشعار
  });

  // عندما يكون التطبيق في الخلفية
  messaging().setBackgroundMessageHandler(async remoteMessage => {
    console.log('Background notification:', remoteMessage);
  });
};
```

**7. إعداد Firebase (للإشعارات)**

1. اذهب إلى https://console.firebase.google.com/
2. أنشئ مشروع جديد
3. أضف تطبيق iOS
4. أضف تطبيق Android
5. حمّل ملفات التكوين:
   - `google-services.json` لـ Android
   - `GoogleService-Info.plist` لـ iOS

**8. تشغيل التطبيق**

```bash
# iOS
npx react-native run-ios

# Android
npx react-native run-android

# Expo
expo start
```

---

### الخيار 2: Progressive Web App (PWA)

#### المميزات
- أسهل وأسرع في التطوير
- لا يحتاج App Store أو Play Store
- يعمل على جميع المنصات

#### الخطوات

**1. إضافة Service Worker**
```javascript
// public/service-worker.js
self.addEventListener('install', (event) => {
  console.log('Service Worker installing.');
});

self.addEventListener('push', (event) => {
  const data = event.data.json();
  self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/logo192.png'
  });
});
```

**2. تحديث manifest.json**
```json
{
  "short_name": "حضور",
  "name": "نظام الحضور والغياب",
  "icons": [
    {
      "src": "logo192.png",
      "type": "image/png",
      "sizes": "192x192"
    },
    {
      "src": "logo512.png",
      "type": "image/png",
      "sizes": "512x512"
    }
  ],
  "start_url": ".",
  "display": "standalone",
  "theme_color": "#3B5998",
  "background_color": "#ffffff"
}
```

**3. تفعيل في index.html**
```html
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#3B5998" />
```

---

## تحديثات Backend للتطبيق

### 1. API endpoint لتسجيل FCM Token

```python
# في server.py
@api_router.post("/parent/register-device")
async def register_parent_device(
    fcm_token: str,
    user: User = Depends(get_current_user)
):
    """Register parent device for push notifications"""
    # حفظ FCM token في قاعدة البيانات
    await db.parent_devices.update_one(
        {"user_id": user.user_id},
        {"$set": {
            "fcm_token": fcm_token,
            "updated_at": datetime.now(timezone.utc)
        }},
        upsert=True
    )
    
    return {"message": "تم تسجيل الجهاز بنجاح"}
```

### 2. دالة إرسال Push Notifications

```python
# في server.py
import firebase_admin
from firebase_admin import credentials, messaging

# تهيئة Firebase Admin
cred = credentials.Certificate("firebase-service-account.json")
firebase_admin.initialize_app(cred)

async def send_push_notification(fcm_token: str, title: str, body: str):
    """Send push notification to device"""
    try:
        message = messaging.Message(
            notification=messaging.Notification(
                title=title,
                body=body
            ),
            token=fcm_token
        )
        
        response = messaging.send(message)
        logger.info(f"Push notification sent: {response}")
        return True
    except Exception as e:
        logger.error(f"Failed to send push: {str(e)}")
        return False
```

### 3. تحديث endpoint الحضور

```python
# إرسال إشعار عند تسجيل الحضور
device = await db.parent_devices.find_one(
    {"parent_phone": student["parent_phone"]},
    {"_id": 0}
)

if device and device.get("fcm_token"):
    await send_push_notification(
        device["fcm_token"],
        "تسجيل حضور",
        message
    )
```

---

## الجدول الزمني المقترح

| المرحلة | المدة | الوصف |
|---------|------|-------|
| الإعداد | 1-2 أيام | إنشاء المشروع وتثبيت المكتبات |
| الشاشات الأساسية | 3-5 أيام | Login, Dashboard, Attendance |
| Push Notifications | 2-3 أيام | Firebase، FCM، Backend |
| التصميم | 2-3 أيام | UI/UX، RTL، الألوان |
| الاختبار | 2-3 أيام | iOS، Android، التكامل |
| النشر | 1-2 أيام | App Store، Play Store |

**الإجمالي**: 2-3 أسابيع

---

## هل تريد مني إنشاء التطبيق؟

يمكنني البدء فوراً في تطوير تطبيق الجوال باستخدام React Native مع جميع الميزات:

✅ تسجيل دخول أولياء الأمور
✅ عرض الطلاب المرتبطين
✅ إحصائيات الحضور والغياب
✅ قائمة أيام الغياب
✅ إشعارات فورية
✅ سجل التأخر
✅ تصميم عربي RTL

فقط أخبرني وسأبدأ! 🚀
