#!/bin/bash

# سكريبت لإنشاء حساب مدير النظام الأول

echo "========================================="
echo "إنشاء حساب مدير النظام الأول"
echo "========================================="
echo ""

BACKEND_URL="http://localhost:8001"

# استدعاء API لإنشاء Admin
response=$(curl -s -X POST "$BACKEND_URL/api/auth/create-first-admin" \
  -H "Content-Type: application/json")

# التحقق من النجاح
if echo "$response" | grep -q "تم إنشاء حساب مدير النظام بنجاح"; then
    echo "✅ تم إنشاء حساب مدير النظام بنجاح!"
    echo ""
    echo "📋 بيانات الدخول:"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "$response" | python3 -c "import sys, json; data=json.load(sys.stdin); print(f'''
رقم الجوال: {data['phone']}
البريد: {data['email']}
كلمة المرور: {data['password']}

⚠️ ملاحظة مهمة: {data['note']}
''')"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "🔗 رابط تسجيل الدخول:"
    echo "https://student-attendance-54.preview.emergentagent.com/phone-login"
    echo ""
else
    echo "❌ فشل إنشاء الحساب"
    echo "$response" | python3 -c "import sys, json; print(json.load(sys.stdin).get('detail', 'خطأ غير معروف'))" 2>/dev/null || echo "$response"
fi

echo ""
echo "========================================="
