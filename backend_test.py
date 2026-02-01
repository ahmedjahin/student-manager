#!/usr/bin/env python3
"""
Backend API Testing for Arabic RTL Student Attendance System
Tests all endpoints including auth, students, attendance, reports, and device sync
"""

import requests
import sys
import json
from datetime import datetime, timezone
import time

class AttendanceSystemTester:
    def __init__(self, base_url="https://student-attendance-54.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f" (Expected: {expected_status})"
                try:
                    error_data = response.json()
                    details += f" - {error_data.get('detail', 'No error details')}"
                except:
                    details += f" - {response.text[:100]}"

            self.log_test(name, success, details)
            
            return success, response.json() if success and response.text else {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication Endpoints...")
        
        # Test auth/me without token (should fail)
        self.run_test(
            "Auth Me (No Token)",
            "GET",
            "auth/me",
            401
        )

        # Mock session creation (since we can't do real Google auth in testing)
        # This would normally require a real session_id from Google auth
        print("⚠️  Note: Real Google Auth testing requires manual session_id")
        
        return True

    def test_students_endpoints(self):
        """Test student management endpoints"""
        print("\n👨‍🎓 Testing Student Endpoints...")
        
        # Test get students (should work without auth for testing)
        success, students_data = self.run_test(
            "Get Students",
            "GET", 
            "students",
            200
        )

        # Test create student
        student_data = {
            "name": "أحمد محمد علي",
            "grade": "الصف الأول",
            "section": "أ",
            "parent_name": "محمد علي أحمد",
            "parent_phone": "+966501234567",
            "parent_email": "parent@example.com"
        }
        
        success, created_student = self.run_test(
            "Create Student",
            "POST",
            "students",
            201,
            data=student_data
        )

        if success and created_student:
            student_id = created_student.get('student_id')
            
            # Test get specific student
            self.run_test(
                "Get Specific Student",
                "GET",
                f"students/{student_id}",
                200
            )

            # Test update student
            updated_data = student_data.copy()
            updated_data['grade'] = "الصف الثاني"
            
            self.run_test(
                "Update Student",
                "PUT",
                f"students/{student_id}",
                200,
                data=updated_data
            )

            return student_id
        
        return None

    def test_attendance_endpoints(self, student_id=None):
        """Test attendance management endpoints"""
        print("\n📋 Testing Attendance Endpoints...")
        
        # Test get attendance logs
        self.run_test(
            "Get Attendance Logs",
            "GET",
            "attendance",
            200
        )

        if student_id:
            # Test create attendance record
            attendance_data = {
                "student_id": student_id,
                "punch_type": "CHECK_IN",
                "method": "MANUAL"
            }
            
            success, attendance_log = self.run_test(
                "Create Attendance Record",
                "POST",
                "attendance",
                201,
                data=attendance_data
            )

            # Test get attendance with filters
            today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
            self.run_test(
                "Get Attendance with Date Filter",
                "GET",
                f"attendance?start_date={today}T00:00:00&end_date={today}T23:59:59",
                200
            )

    def test_reports_endpoints(self):
        """Test reporting endpoints"""
        print("\n📊 Testing Reports Endpoints...")
        
        # Test attendance report
        today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
        self.run_test(
            "Get Attendance Report",
            "GET",
            f"reports/attendance?start_date={today}T00:00:00&end_date={today}T23:59:59",
            200
        )

    def test_dashboard_endpoints(self):
        """Test dashboard statistics"""
        print("\n📈 Testing Dashboard Endpoints...")
        
        self.run_test(
            "Get Dashboard Stats",
            "GET",
            "stats/dashboard",
            200
        )

    def test_device_endpoints(self):
        """Test device management (mocked)"""
        print("\n🔧 Testing Device Endpoints...")
        
        self.run_test(
            "Get Devices",
            "GET",
            "devices",
            200
        )

        self.run_test(
            "Sync Device (Mocked)",
            "POST",
            "devices/sync",
            200
        )

    def test_notifications_endpoints(self):
        """Test notification endpoints"""
        print("\n🔔 Testing Notification Endpoints...")
        
        self.run_test(
            "Get Notifications",
            "GET",
            "notifications",
            200
        )

    def run_all_tests(self):
        """Run comprehensive backend testing"""
        print("🚀 Starting Backend API Testing for Arabic RTL Student Attendance System")
        print(f"🌐 Testing against: {self.base_url}")
        print("=" * 80)

        try:
            # Test authentication
            self.test_auth_endpoints()
            
            # Test students (core functionality)
            student_id = self.test_students_endpoints()
            
            # Test attendance
            self.test_attendance_endpoints(student_id)
            
            # Test reports
            self.test_reports_endpoints()
            
            # Test dashboard
            self.test_dashboard_endpoints()
            
            # Test devices
            self.test_device_endpoints()
            
            # Test notifications
            self.test_notifications_endpoints()

        except Exception as e:
            print(f"❌ Critical error during testing: {str(e)}")

        # Print summary
        print("\n" + "=" * 80)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        print(f"✅ Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.tests_passed < self.tests_run:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if not result['success']:
                    print(f"  - {result['test']}: {result['details']}")

        return self.tests_passed == self.tests_run

def main():
    """Main test execution"""
    tester = AttendanceSystemTester()
    success = tester.run_all_tests()
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())