import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, GraduationCap, Fingerprint, FileBarChart, Users, LogOut, Menu, X, Settings, Bell, KeyRound } from 'lucide-react';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const menuItems = [
  { name: 'لوحة التحكم', path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'operator', 'counselor', 'principal'] },
  { name: 'الطلاب', path: '/students', icon: GraduationCap, roles: ['admin', 'operator', 'counselor'] },
  { name: 'الحضور والغياب', path: '/attendance', icon: Fingerprint, roles: ['admin', 'operator'] },
  { name: 'التقارير', path: '/reports', icon: FileBarChart, roles: ['admin', 'operator', 'counselor', 'principal'] },
  { name: 'المستخدمين', path: '/users', icon: Users, roles: ['admin'] },
  { name: 'لوحة أولياء الأمور', path: '/parent', icon: Users, roles: ['admin', 'parent'] },
];

function Layout({ children, user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      });
      toast.success('تم تسجيل الخروج بنجاح');
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('حدث خطأ أثناء تسجيل الخروج');
    }
  };

  const filteredMenuItems = menuItems.filter(item => 
    item.roles.includes(user?.role || 'operator')
  );

  const getRoleLabel = (role) => {
    const roles = {
      admin: 'مدير النظام',
      operator: 'مشغل النظام',
      counselor: 'موجه طلابي',
      principal: 'مدير المدرسة',
      parent: 'ولي أمر'
    };
    return roles[role] || role;
  };

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      {/* Topbar */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="flex items-center justify-between px-6 h-16">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              data-testid="toggle-sidebar-btn"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <img 
              src="https://customer-assets.emergentagent.com/job_student-attendance-54/artifacts/bbea3hfu_logo.png" 
              alt="Logo" 
              className="h-10"
            />
          </div>

          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" data-testid="notifications-btn">
              <Bell className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-medium text-slate-900" data-testid="user-name">{user?.name}</p>
                <p className="text-xs text-slate-500" data-testid="user-role">{getRoleLabel(user?.role)}</p>
              </div>
              <Avatar data-testid="user-avatar">
                <AvatarImage src={user?.picture} />
                <AvatarFallback className="bg-[#3B5998] text-white">
                  {user?.name?.charAt(0)}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'w-64' : 'w-0'
          } bg-white border-l border-slate-200 transition-all duration-300 overflow-hidden`}
          data-testid="sidebar"
        >
          <nav className="p-4 space-y-2">
            {filteredMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link key={item.path} to={item.path}>
                  <Button
                    variant={isActive ? 'default' : 'ghost'}
                    className={`w-full justify-start gap-3 ${
                      isActive 
                        ? 'bg-[#3B5998] hover:bg-[#2d4373] text-white' 
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                    data-testid={`menu-${item.path.substring(1)}`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="font-medium">{item.name}</span>
                  </Button>
                </Link>
              );
            })}

            <div className="pt-4 border-t border-slate-200 mt-4 space-y-2">
              <Link to="/change-password">
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-3 text-slate-700 hover:bg-slate-100"
                  data-testid="change-password-btn"
                >
                  <KeyRound className="h-5 w-5" />
                  <span className="font-medium">تغيير كلمة المرور</span>
                </Button>
              </Link>
              
              <Button
                variant="ghost"
                className="w-full justify-start gap-3 text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={handleLogout}
                data-testid="logout-btn"
              >
                <LogOut className="h-5 w-5" />
                <span className="font-medium">تسجيل الخروج</span>
              </Button>
            </div>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default Layout;