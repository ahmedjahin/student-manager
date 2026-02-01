import React, { useState, useEffect } from 'react';
import { FileBarChart, Download, Calendar } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function Reports() {
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [grades, setGrades] = useState([]);
  const [sections, setSections] = useState([]);

  useEffect(() => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    setStartDate(firstDay.toISOString().split('T')[0]);
    setEndDate(today.toISOString().split('T')[0]);
  }, []);

  const fetchReport = async () => {
    if (!startDate || !endDate) {
      toast.error('يرجى اختيار التواريخ');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/reports/attendance?start_date=${startDate}T00:00:00&end_date=${endDate}T23:59:59`,
        { credentials: 'include' }
      );

      if (!response.ok) throw new Error('Failed to fetch report');

      const data = await response.json();
      setReport(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل التقرير');
    } finally {
      setLoading(false);
    }
  };

  const exportReport = () => {
    if (report.length === 0) {
      toast.error('لا توجد بيانات للتصدير');
      return;
    }

    let csv = 'رقم الطالب,الاسم,الصف,الفصل,إجمالي الأيام,أيام الحضور,أيام الغياب,نسبة الحضور\n';
    
    report.forEach(row => {
      csv += `${row.student_id},${row.student_name},${row.grade},${row.section},${row.total_days},${row.present_days},${row.absent_days},${row.attendance_rate}%\n`;
    });

    const blob = new Blob(["\ufeff" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `attendance_report_${startDate}_${endDate}.csv`;
    link.click();
    
    toast.success('تم تصدير التقرير بنجاح');
  };

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">التقارير</h1>
        <p className="text-slate-600 mt-2">تقارير الحضور والغياب الشاملة</p>
      </div>

      {/* Filters */}
      <Card className="border-slate-200" data-testid="report-filters">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            فلترة التقرير
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px] space-y-2">
              <Label htmlFor="start_date">من تاريخ</Label>
              <Input
                id="start_date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid="start-date-input"
              />
            </div>
            <div className="flex-1 min-w-[200px] space-y-2">
              <Label htmlFor="end_date">إلى تاريخ</Label>
              <Input
                id="end_date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                data-testid="end-date-input"
              />
            </div>
            <Button 
              onClick={fetchReport} 
              disabled={loading}
              className="bg-[#3B5998] hover:bg-[#2d4373]"
              data-testid="generate-report-btn"
            >
              {loading ? 'جاري التحميل...' : 'إنشاء التقرير'}
            </Button>
            {report.length > 0 && (
              <Button 
                onClick={exportReport} 
                variant="outline"
                data-testid="export-report-btn"
              >
                <Download className="h-4 w-4 ml-2" />
                تصدير CSV
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Report Results */}
      {report.length > 0 && (
        <Card className="border-slate-200" data-testid="report-results">
          <CardHeader>
            <CardTitle>نتائج التقرير</CardTitle>
            <CardDescription>إجمالي: {report.length} طالب</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">رقم الطالب</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الاسم</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الصف</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الفصل</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">إجمالي الأيام</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الحضور</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الغياب</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">النسبة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.map((row, index) => (
                    <tr key={row.student_id} className="hover:bg-slate-50" data-testid={`report-row-${index}`}>
                      <td className="px-4 py-3 text-sm text-slate-900">{row.student_id}</td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{row.student_name}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{row.grade}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{row.section}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{row.total_days}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          {row.present_days}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          {row.absent_days}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          row.attendance_rate >= 90 ? 'bg-green-100 text-green-800' :
                          row.attendance_rate >= 75 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {row.attendance_rate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default Reports;