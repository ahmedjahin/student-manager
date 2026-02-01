import React, { useState, useEffect } from 'react';
import { Plus, Upload, Search, Edit2, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

function Students() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    grade: '',
    section: '',
    parent_name: '',
    parent_phone: '',
    parent_email: ''
  });

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/students`, {
        credentials: 'include'
      });
      
      if (!response.ok) throw new Error('Failed to fetch students');
      
      const data = await response.json();
      setStudents(data);
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحميل بيانات الطلاب');
    } finally {
      setLoading(false);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      if (!response.ok) throw new Error('Failed to add student');

      toast.success('تم إضافة الطالب بنجاح');
      setShowAddDialog(false);
      setFormData({
        name: '',
        grade: '',
        section: '',
        parent_name: '',
        parent_phone: '',
        parent_email: ''
      });
      fetchStudents();
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل إضافة الطالب');
    }
  };

  const handleEditStudent = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/students/${editingStudent.student_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      if (!response.ok) throw new Error('Failed to update student');

      toast.success('تم تحديث بيانات الطالب بنجاح');
      setShowEditDialog(false);
      setEditingStudent(null);
      setFormData({
        name: '',
        grade: '',
        section: '',
        parent_name: '',
        parent_phone: '',
        parent_email: ''
      });
      fetchStudents();
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل تحديث بيانات الطالب');
    }
  };

  const handleDeleteStudent = async (studentId, studentName) => {
    if (!window.confirm(`هل أنت متأكد من حذف الطالب ${studentName}؟`)) {
      return;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/students/${studentId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (!response.ok) throw new Error('Failed to delete student');

      toast.success('تم حذف الطالب بنجاح');
      fetchStudents();
    } catch (error) {
      console.error('Error:', error);
      toast.error('فشل حذف الطالب');
    }
  };

  const openEditDialog = (student) => {
    setEditingStudent(student);
    setFormData({
      name: student.name,
      grade: student.grade,
      section: student.section,
      parent_name: student.parent_name,
      parent_phone: student.parent_phone,
      parent_email: student.parent_email || ''
    });
    setShowEditDialog(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${BACKEND_URL}/api/students/upload`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail);
      }

      const result = await response.json();
      toast.success(result.message);
      fetchStudents();
    } catch (error) {
      console.error('Error:', error);
      toast.error(error.message || 'فشل رفع الملف');
    }

    e.target.value = '';
  };

  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.student_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.grade.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3B5998]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="students-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">إدارة الطلاب</h1>
          <p className="text-slate-600 mt-2">إدارة بيانات الطلاب ورفع البيانات</p>
        </div>

        <div className="flex gap-3">
          <label htmlFor="file-upload">
            <Button variant="outline" asChild data-testid="upload-excel-btn">
              <span className="cursor-pointer flex items-center gap-2">
                <Upload className="h-4 w-4" />
                رفع Excel
              </span>
            </Button>
          </label>
          <input
            id="file-upload"
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />

          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button className="bg-[#3B5998] hover:bg-[#2d4373]" data-testid="add-student-btn">
                <Plus className="h-4 w-4 ml-2" />
                إضافة طالب
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]" dir="rtl">
              <DialogHeader>
                <DialogTitle>إضافة طالب جديد</DialogTitle>
                <DialogDescription>
                  قم بإدخال بيانات الطالب وولي الأمر
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddStudent} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">اسم الطالب</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    className="text-right"
                    data-testid="student-name-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="grade">الصف</Label>
                    <Input
                      id="grade"
                      value={formData.grade}
                      onChange={(e) => setFormData({...formData, grade: e.target.value})}
                      required
                      className="text-right"
                      data-testid="grade-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="section">الفصل</Label>
                    <Input
                      id="section"
                      value={formData.section}
                      onChange={(e) => setFormData({...formData, section: e.target.value})}
                      required
                      className="text-right"
                      data-testid="section-input"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="parent_name">اسم ولي الأمر</Label>
                  <Input
                    id="parent_name"
                    value={formData.parent_name}
                    onChange={(e) => setFormData({...formData, parent_name: e.target.value})}
                    required
                    className="text-right"
                    data-testid="parent-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="parent_phone">رقم هاتف ولي الأمر</Label>
                  <Input
                    id="parent_phone"
                    value={formData.parent_phone}
                    onChange={(e) => setFormData({...formData, parent_phone: e.target.value})}
                    required
                    className="text-right"
                    data-testid="parent-phone-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="parent_email">بريد ولي الأمر (اختياري)</Label>
                  <Input
                    id="parent_email"
                    type="email"
                    value={formData.parent_email}
                    onChange={(e) => setFormData({...formData, parent_email: e.target.value})}
                    className="text-right"
                    data-testid="parent-email-input"
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" className="bg-[#3B5998] hover:bg-[#2d4373]" data-testid="submit-student-btn">
                    إضافة
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Edit Dialog */}
          <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
            <DialogContent className="sm:max-w-[500px]" dir="rtl">
              <DialogHeader>
                <DialogTitle>تعديل بيانات الطالب</DialogTitle>
                <DialogDescription>
                  قم بتعديل بيانات الطالب {editingStudent?.name}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleEditStudent} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">اسم الطالب</Label>
                  <Input
                    id="edit-name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    className="text-right"
                    data-testid="edit-student-name-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-grade">الصف</Label>
                    <Input
                      id="edit-grade"
                      value={formData.grade}
                      onChange={(e) => setFormData({...formData, grade: e.target.value})}
                      required
                      className="text-right"
                      data-testid="edit-grade-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-section">الفصل</Label>
                    <Input
                      id="edit-section"
                      value={formData.section}
                      onChange={(e) => setFormData({...formData, section: e.target.value})}
                      required
                      className="text-right"
                      data-testid="edit-section-input"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-parent_name">اسم ولي الأمر</Label>
                  <Input
                    id="edit-parent_name"
                    value={formData.parent_name}
                    onChange={(e) => setFormData({...formData, parent_name: e.target.value})}
                    required
                    className="text-right"
                    data-testid="edit-parent-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-parent_phone">رقم هاتف ولي الأمر</Label>
                  <Input
                    id="edit-parent_phone"
                    value={formData.parent_phone}
                    onChange={(e) => setFormData({...formData, parent_phone: e.target.value})}
                    required
                    className="text-right"
                    data-testid="edit-parent-phone-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-parent_email">بريد ولي الأمر (اختياري)</Label>
                  <Input
                    id="edit-parent_email"
                    type="email"
                    value={formData.parent_email}
                    onChange={(e) => setFormData({...formData, parent_email: e.target.value})}
                    className="text-right"
                    data-testid="edit-parent-email-input"
                  />
                </div>
                <DialogFooter>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setShowEditDialog(false)}
                  >
                    إلغاء
                  </Button>
                  <Button type="submit" className="bg-[#3B5998] hover:bg-[#2d4373]" data-testid="submit-edit-student-btn">
                    حفظ التعديلات
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search */}
      <Card className="border-slate-200">
        <CardContent className="p-6">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input
              placeholder="ابحث عن طالب..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10 text-right"
              data-testid="search-students-input"
            />
          </div>
        </CardContent>
      </Card>

      {/* Students List */}
      <Card className="border-slate-200" data-testid="students-list">
        <CardHeader>
          <CardTitle>قائمة الطلاب</CardTitle>
          <CardDescription>إجمالي: {filteredStudents.length} طالب</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredStudents.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <p>لا توجد بيانات</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">رقم الطالب</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">كود البصمة</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الاسم</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الصف</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الفصل</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">ولي الأمر</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">رقم الهاتف</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-slate-700">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((student, index) => (
                    <tr key={student.student_id} className="hover:bg-slate-50" data-testid={`student-row-${index}`}>
                      <td className="px-4 py-3 text-sm text-slate-900">{student.student_id}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                          {student.zk_uid || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-slate-900">{student.name}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{student.grade}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{student.section}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{student.parent_name}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{student.parent_phone}</td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(student)}
                            className="text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                            data-testid={`edit-student-${index}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteStudent(student.student_id, student.name)}
                            className="text-red-600 hover:text-red-800 hover:bg-red-50"
                            data-testid={`delete-student-${index}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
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

export default Students;