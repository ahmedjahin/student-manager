import React, { useState, useEffect } from 'react';
import { Calendar, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function ParentDashboard() {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [absentDays, setAbsentDays] = useState(null);
  const [loading, setLoading] = useState(true);

  // For demo: using a fixed parent phone (in production, get from user session)
  const parentPhone = '+966500000000';

  useEffect(() => {
    fetchParentStudents();
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      fetchStudentAttendance();
      fetchAbsentDays();
    }
  }, [selectedStudent]);

  const fetchParentStudents = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/parent/students?parent_phone=${parentPhone}`, {
        credentials: 'include'
      });
      
      if (!response.ok) throw new Error('Failed to fetch students');
      
      const data = await response.json();
      setStudents(data);
      if (data.length > 0) {
        setSelectedStudent(data[0]);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل بيانات الطلاب');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentAttendance = async () => {
    if (!selectedStudent) return;

    try {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const startDate = firstDay.toISOString();
      const endDate = now.toISOString();

      const response = await fetch(
        `${BACKEND_URL}/api/parent/student/${selectedStudent.student_id}/attendance?start_date=${startDate}&end_date=${endDate}`,
        { credentials: 'include' }
      );
      
      if (!response.ok) throw new Error('Failed to fetch attendance');
      
      const data = await response.json();
      setAttendanceData(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل بيانات الحضور');
    }
  };

  const fetchAbsentDays = async () => {
    if (!selectedStudent) return;

    try {
      const response = await fetch(
        `${BACKEND_URL}/api/parent/student/${selectedStudent.student_id}/absent-days`,
        { credentials: 'include' }
      );
      
      if (!response.ok) throw new Error('Failed to fetch absent days');
      
      const data = await response.json();
      setAbsentDays(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل أيام الغياب');
    }
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-SA');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3B5998]"></div>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">لا توجد بيانات طلاب مرتبطة بهذا الحساب</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="parent-dashboard">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">لوحة أولياء الأمور</h1>
        <p className="text-slate-600 mt-2">متابعة حضور وغياب الأبناء</p>
      </div>

      {/* Student Selector */}
      {students.length > 1 && (
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex gap-2 overflow-x-auto">
              {students.map((student) => (
                <button
                  key={student.student_id}
                  onClick={() => setSelectedStudent(student)}
                  className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap ${
                    selectedStudent?.student_id === student.student_id
                      ? 'bg-[#3B5998] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  data-testid={`select-student-${student.student_id}`}
                >
                  {student.name}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      {attendanceData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-slate-200" data-testid="total-days-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">إجمالي الأيام</p>
                  <p className="text-3xl font-bold text-slate-900 mt-2">{attendanceData.stats.total_days}</p>
                </div>
                <Calendar className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200" data-testid="present-days-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">أيام الحضور</p>
                  <p className="text-3xl font-bold text-green-600 mt-2">{attendanceData.stats.present_days}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200" data-testid="absent-days-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">أيام الغياب</p>
                  <p className="text-3xl font-bold text-red-600 mt-2">{attendanceData.stats.absent_days}</p>
                </div>
                <AlertCircle className="h-8 w-8 text-red-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200" data-testid="late-days-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">أيام التأخر</p>
                  <p className="text-3xl font-bold text-amber-600 mt-2">{attendanceData.stats.late_days}</p>
                </div>
                <Clock className="h-8 w-8 text-amber-500" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Absent Days List */}
      {absentDays && absentDays.absent_dates.length > 0 && (
        <Card className="border-slate-200" data-testid="absent-days-list">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-500" />
              أيام الغياب
            </CardTitle>
            <CardDescription>
              قائمة الأيام التي غاب فيها الطالب خلال الشهر الحالي
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {absentDays.absent_dates.map((date, index) => (
                <div
                  key={index}
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-center"
                  data-testid={`absent-date-${index}`}
                >
                  <p className="text-sm font-medium text-red-900">{formatDate(date)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Attendance */}
      {attendanceData && attendanceData.attendance_logs.length > 0 && (
        <Card className="border-slate-200" data-testid="recent-attendance">
          <CardHeader>
            <CardTitle>سجل الحضور الأخير</CardTitle>
            <CardDescription>آخر 10 سجلات حضور</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {attendanceData.attendance_logs.slice(0, 10).map((log, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${
                    log.is_late
                      ? 'bg-amber-50 border-amber-200'
                      : log.punch_type === 'CHECK_IN'
                      ? 'bg-green-50 border-green-200'
                      : 'bg-blue-50 border-blue-200'
                  }`}
                  data-testid={`attendance-log-${index}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900">
                        {log.punch_type === 'CHECK_IN' ? 'حضور' : 'انصراف'}
                        {log.is_late && (
                          <span className="text-amber-600 mr-2">
                            (متأخر {log.late_by_minutes} دقيقة)
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-slate-600 mt-1">
                        {formatDate(log.punch_time)} - {formatTime(log.punch_time)}
                      </p>
                    </div>
                    <div className="text-left">
                      <span className="text-xs px-2 py-1 rounded bg-white border border-slate-200">
                        {log.method}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default ParentDashboard;
