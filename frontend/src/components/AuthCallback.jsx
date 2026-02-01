import React, { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processSession = async () => {
      try {
        const hash = location.hash;
        const params = new URLSearchParams(hash.substring(1));
        const session_id = params.get('session_id');

        if (!session_id) {
          toast.error('رمز الجلسة غير موجود');
          navigate('/login', { replace: true });
          return;
        }

        const response = await fetch(`${BACKEND_URL}/api/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ session_id })
        });

        if (!response.ok) {
          throw new Error('فشل إنشاء الجلسة');
        }

        const data = await response.json();
        toast.success('تم تسجيل الدخول بنجاح');
        navigate('/dashboard', { replace: true, state: { user: data.user } });
      } catch (error) {
        console.error('Auth error:', error);
        toast.error('حدث خطأ أثناء تسجيل الدخول');
        navigate('/login', { replace: true });
      }
    };

    processSession();
  }, [navigate, location]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#3B5998] mx-auto"></div>
        <p className="mt-6 text-xl font-medium text-slate-700">جاري تسجيل الدخول...</p>
        <p className="mt-2 text-sm text-slate-500">الرجاء الانتظار</p>
      </div>
    </div>
  );
}

export default AuthCallback;