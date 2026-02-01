import React from 'react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function Login() {
  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{
        backgroundImage: `url('https://images.unsplash.com/photo-1758611228434-7b5b697abd0a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1MDZ8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBzY2hvb2wlMjBidWlsZGluZyUyMGV4dGVyaW9yfGVufDB8fHx8MTc2OTkzMzI2MHww&ixlib=rb-4.1.0&q=85')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }}
      data-testid="login-page"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-[#3B5998]/90 to-slate-900/90"></div>
      
      <div className="relative z-10 w-full max-w-md mx-4">
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-8 border border-slate-200/50">
          <div className="text-center mb-8">
            <img 
              src="https://customer-assets.emergentagent.com/job_student-attendance-54/artifacts/bbea3hfu_logo.png" 
              alt="Logo" 
              className="h-16 mx-auto mb-4"
              data-testid="login-logo"
            />
            <h1 className="text-3xl font-bold text-slate-900 mb-2">مرحباً بك</h1>
            <p className="text-slate-600">نظام الحضور والغياب للطلاب</p>
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full bg-white hover:bg-slate-50 text-slate-700 font-medium py-3 px-6 rounded-lg border border-slate-300 shadow-sm flex items-center justify-center gap-3 transition-all hover:shadow-md active:scale-95"
            data-testid="google-login-btn"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M19.8055 10.2292C19.8055 9.55134 19.7505 8.86795 19.6323 8.19922H10.2002V12.0492H15.6014C15.3773 13.2911 14.656 14.3898 13.6026 15.0876V17.5866H16.825C18.7172 15.8449 19.8055 13.2728 19.8055 10.2292Z" fill="#4285F4"/>
              <path d="M10.2002 20.0006C12.9515 20.0006 15.2664 19.1151 16.8287 17.5867L13.6063 15.0877C12.7096 15.6979 11.5521 16.043 10.2039 16.043C7.54336 16.043 5.28711 14.2831 4.48711 11.9092H1.16602V14.4819C2.76086 17.6509 6.30961 20.0006 10.2002 20.0006Z" fill="#34A853"/>
              <path d="M4.48273 11.9088C3.99106 10.6669 3.99106 9.33396 4.48273 8.09209V5.51953H1.16539C-0.388202 8.60209 -0.388202 12.3988 1.16539 15.4813L4.48273 11.9088Z" fill="#FBBC04"/>
              <path d="M10.2002 3.95805C11.6261 3.93555 13.0044 4.47805 14.036 5.45888L16.893 2.60305C15.1797 0.990633 12.9295 0.0821328 10.2002 0.108633C6.30961 0.108633 2.76086 2.45805 1.16602 5.63138L4.48336 8.20394C5.27898 5.82555 7.53898 3.95805 10.2002 3.95805Z" fill="#EA4335"/>
            </svg>
            <span>تسجيل الدخول بواسطة Google</span>
          </button>

          <div className="mt-6 text-center">
            <p className="text-xs text-slate-500">
              بتسجيل الدخول، أنت توافق على شروط الخدمة وسياسة الخصوصية
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-white/80 text-sm">
            © 2025 شركة الأندلس التعليمية. جميع الحقوق محفوظة.
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;