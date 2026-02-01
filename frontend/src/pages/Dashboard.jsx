import React, { useState, useEffect } from 'react';
import { Users, UserCheck, UserX, TrendingUp, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats/dashboard`, {
        credentials: 'include'
      });
      
      if (!response.ok) throw new Error('Failed to fetch stats');
      
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل الإحصائيات');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3B5998]"></div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'إجمالي الطلاب',
      value: stats?.total_students || 0,
      icon: Users,
      color: 'bg-blue-500',
      testid: 'total-students-card'
    },
    {
      title: 'الحضور اليوم',
      value: stats?.present_today || 0,
      icon: UserCheck,
      color: 'bg-green-500',
      testid: 'present-today-card'
    },
    {
      title: 'الغياب اليوم',
      value: stats?.absent_today || 0,
      icon: UserX,
      color: 'bg-red-500',
      testid: 'absent-today-card'
    },
    {
      title: 'المتأخرين اليوم',
      value: stats?.late_today || 0,
      icon: Clock,
      color: 'bg-amber-500',
      testid: 'late-today-card'
    },
    {
      title: 'نسبة الحضور',
      value: `${stats?.attendance_rate || 0}%`,
      icon: TrendingUp,
      color: 'bg-purple-500',
      testid: 'attendance-rate-card'
    }
  ];

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">لوحة التحكم</h1>
        <p className="text-slate-600 mt-2">مرحباً بك في نمظام إدارة الحضور والغياب</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="border-slate-200 hover:shadow-lg transition-shadow" data-testid={stat.testid}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600">{stat.title}</p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">{stat.value}</p>
                  </div>
                  <div className={`${stat.color} p-3 rounded-lg`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Activity */}
      <Card className="border-slate-200" data-testid="recent-activity-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            آخر عمليات الحضور
          </CardTitle>
          <CardDescription>سجل الحضور والغياب الأخير</CardDescription>
        </CardHeader>
        <CardContent>
          {stats?.recent_attendance && stats.recent_attendance.length > 0 ? (
            <div className="space-y-4">
              {stats.recent_attendance.map((log, index) => (
                <div 
                  key={index} 
                  className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200"
                  data-testid={`attendance-log-${index}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-2 h-2 rounded-full ${
                      log.punch_type === 'CHECK_IN' ? 'bg-green-500' : 'bg-blue-500'
                    }`}></div>
                    <div>
                      <p className="font-medium text-slate-900">{log.student_name}</p>
                      <p className="text-sm text-slate-600">
                        {log.punch_type === 'CHECK_IN' ? 'حضور' : 'انصراف'}
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-slate-900">
                      {formatTime(log.punch_time)}
                    </p>
                    <p className="text-xs text-slate-500">{log.method}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500">
              <p>لا توجد عمليات حضور حديثة</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default Dashboard;