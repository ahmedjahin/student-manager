import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Phone, Lock } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function PhoneLogin() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/phone-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ phone, password })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'فشل تسجيل الدخول');
      }

      const data = await response.json();
      
      if (data.needs_password_change) {
        toast.info('يُنصح بتغيير كلمة المرور الافتراضية');
      }
      
      toast.success('تم تسجيل الدخول بنجاح');
      
      // Navigate based on role
      if (data.user.role === 'parent') {
        navigate('/parent', { replace: true, state: { user: data.user } });
      } else {
        navigate('/dashboard', { replace: true, state: { user: data.user } });
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{
        backgroundImage: `url('https://images.unsplash.com/photo-1758611228434-7b5b697abd0a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1MDZ8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBzY2hvb2wlMjBidWlsZGluZyUyMGV4dGVyaW9yfGVufDB8fHx8MTc2OTkzMzI2MHww&ixlib=rb-4.1.0&q=85')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }}
      data-testid="phone-login-page"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-[#3B5998]/90 to-slate-900/90"></div>
      
      <div className="relative z-10 w-full max-w-md mx-4">
        <Card className="bg-white/95 backdrop-blur-md border-slate-200/50">
          <CardHeader className="text-center">
            <img 
              src="https://customer-assets.emergentagent.com/job_student-attendance-54/artifacts/bbea3hfu_logo.png" 
              alt="Logo" 
              className="h-16 mx-auto mb-4"
              data-testid="phone-login-logo"
            />
            <CardTitle className="text-2xl font-bold text-slate-900">تسجيل الدخول</CardTitle>
            <CardDescription>أدخل رقم الجوال وكلمة المرور</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  رقم الجوال
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+966500000000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  className="text-right"
                  data-testid="phone-input"
                  dir="ltr"
                />
                <p className="text-xs text-slate-500">مثال: +966500000000</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  كلمة المرور
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="أدخل كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="text-right pl-10"
                    data-testid="password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    data-testid="toggle-password-btn"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-slate-500">كلمة المرور الافتراضية: Aa123456</p>
              </div>

              <Button
                type="submit"
                className="w-full bg-[#3B5998] hover:bg-[#2d4373]"
                disabled={loading}
                data-testid="phone-login-btn"
              >
                {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
              </Button>

              <div className="text-center pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-sm text-[#3B5998] hover:underline"
                  data-testid="google-login-link"
                >
                  تسجيل الدخول عبر Google
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="mt-6 text-center">
          <p className="text-white/80 text-sm">
            © 2025 شركة الأندلس التعليمية. جميع الحقوق محفوظة.
          </p>
        </div>
      </div>
    </div>
  );
}

export default PhoneLogin;
