import React, { useState, useEffect } from 'react';
import { UserCheck, UserX, RefreshCw, Fingerprint } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function Attendance() {
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRecordDialog, setShowRecordDialog] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [punchType, setPunchType] = useState('CHECK_IN');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [studentsRes, logsRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/students`, { credentials: 'include' }),
        fetch(`${BACKEND_URL}/api/attendance`, { credentials: 'include' })
      ]);

      if (!studentsRes.ok || !logsRes.ok) throw new Error('Failed to fetch data');

      const studentsData = await studentsRes.json();
      const logsData = await logsRes.json();

      setStudents(studentsData);
      setLogs(logsData);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordAttendance = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(`${BACKEND_URL}/api/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          student_id: selectedStudent,
          punch_type: punchType,
          method: 'MANUAL'
        })
      });

      if (!response.ok) throw new Error('Failed to record attendance');

      toast.success('تم تسجيل الحضور بنجاح');
      setShowRecordDialog(false);
      setSelectedStudent('');
      setPunchType('CHECK_IN');
      fetchData();
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تسجيل الحضور');
    }
  };

  const handleSyncDevice = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/devices/sync`, {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) throw new Error('Failed to sync');

      const result = await response.json();
      toast.info(result.message);
      fetchData();
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل مزامنة البيانات');
    }
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('ar-SA');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3B5998]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="attendance-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">إدارة الحضور</h1>
          <p className="text-slate-600 mt-2">تسجيل ومتابعة حضور الطلاب</p>
        </div>

        <div className="flex gap-3">
          <Button 
            variant="outline" 
            onClick={handleSyncDevice}
            data-testid="sync-device-btn"
          >
            <RefreshCw className="h-4 w-4 ml-2" />
            مزامنة البصمة
          </Button>

          <Dialog open={showRecordDialog} onOpenChange={setShowRecordDialog}>
            <DialogTrigger asChild>
              <Button className="bg-[#3B5998] hover:bg-[#2d4373]" data-testid="record-attendance-btn">
                <Fingerprint className="h-4 w-4 ml-2" />
                تسجيل يدوي
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[400px]" dir="rtl">
              <DialogHeader>
                <DialogTitle>تسجيل حضور</DialogTitle>
                <DialogDescription>
                  قم باختيار الطالب ونوع الحضور
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleRecordAttendance} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="student">الطالب</Label>
                  <Select value={selectedStudent} onValueChange={setSelectedStudent} required>
                    <SelectTrigger className="text-right" data-testid="select-student">
                      <SelectValue placeholder="اختر طالب" />
                    </SelectTrigger>
                    <SelectContent>
                      {students.map(student => (
                        <SelectItem key={student.student_id} value={student.student_id}>
                          {student.name} - {student.grade} {student.section}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="punch_type">نوع الحضور</Label>
                  <Select value={punchType} onValueChange={setPunchType}>
                    <SelectTrigger className="text-right" data-testid="select-punch-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CHECK_IN">حضور</SelectItem>
                      <SelectItem value="CHECK_OUT">انصراف</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="submit" className="bg-[#3B5998] hover:bg-[#2d4373]" data-testid="submit-attendance-btn">
                    تسجيل
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Attendance Logs */}
      <Card className="border-slate-200" data-testid="attendance-logs">
        <CardHeader>
          <CardTitle>سجل الحضور</CardTitle>
          <CardDescription>إجمالي: {logs.length} سجل</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <p>لا توجد سجلات</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">رقم الطالب</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الاسم</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">النوع</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الوقت</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الطريقة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((log, index) => (
                    <tr key={log.log_id} className="hover:bg-slate-50" data-testid={`log-row-${index}`}>
                      <td className="px-4 py-3 text-sm text-slate-900">{log.student_id}</td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{log.student_name}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          log.punch_type === 'CHECK_IN' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {log.punch_type === 'CHECK_IN' ? 'حضور' : 'انصراف'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{formatTime(log.punch_time)}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{log.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default Attendance;