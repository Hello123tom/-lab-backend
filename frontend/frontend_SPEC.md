Hospital Lab System — Frontend SPEC (ฉบับสมบูรณ์ v2.6)
เอกสารนี้คือแหล่งความจริงหลัก (Single Source of Truth) สำหรับการพัฒนา Frontend โดยอัปเดตเพื่อรองรับระบบ Domain-Driven Reporting API, แก้ไข Data Trap (Enum ภาษา, Payload คืนเงิน), เพิ่ม API Contract การค้นหาคนไข้, และนำฟังก์ชันการออกคิวที่ตกหล่นกลับมา เพื่อให้ระบบทำงานได้ครบวงจร (End-to-End) สอดคล้องกับ Backend (อ้างอิง Schema v2.12)

1. Tech Stack
Core: React (Vite)
UI Library: shadcn/ui + Tailwind CSS
HTTP Client: Axios
State Management: React Context API (สำหรับ Global Auth State)
Routing: React Router v6
Export & Print: xlsx (SheetJS) สำหรับออกรายงาน Excel, react-to-print สำหรับพิมพ์เอกสาร

2. Design System & Typography
Language: UI ทั้งหมดแสดงผลเป็น ภาษาลาว (ยกเว้น Technical Terms เช่น Email, ID, Username, HN Code ให้คงภาษาอังกฤษไว้)
Typography: ใช้ Noto Sans Lao เป็นฟอนต์หลัก
Color Palette: Primary: Navy Blue (#1e3a5f), Background: White (#ffffff) + Gray (#f8fafc), Accent: Light Blue (#3b82f6)
Component Styling: ใช้ Glassmorphism บน Sidebar/Navbar, ฟอร์มไม่มีเส้นขอบหนา, รองรับ Responsive 100%

3. โครงสร้างโปรเจกต์ (Directory Structure)
(โครงสร้างคงเดิม ประกอบด้วยโมดูล /admin, /cashier, และ /technician)

4. State Management (AuthContext)
จัดเก็บข้อมูลยืนยันตัวตนไว้ใน localStorage ด้วยคีย์ lab_auth โครงสร้างดังนี้:
{
  "token": "eyJhbG...",
  "user": {
    "staff_id": 1,
    "staff_code": "ST001",
    "first_name": "สมศักดิ์",
    "last_name": "จัดการดี",
    "permissions": {
      "can_manage_staff": 1,      // ⚠️ อ้างอิงตัวพิมพ์เล็กตาม JWT Payload ของ Backend API
      "can_manage_prices": 1,
      "can_enter_results": 1,
      "can_process_payment": 1,
      "can_view_revenue": 1
    }
  }
}
กฎการควบคุมสิทธิ์อย่างเด็ดขาด (Strict Permission-Based UI): ห้ามผูก Logic กับชื่อ Role ให้ตรวจสอบค่าจาก user.permissions เท่านั้น โดยเขียนโค้ดเปรียบเทียบแบบรัดกุมด้วยตัวเลข (เช่น user.permissions.can_manage_staff === 1) หรือใช้ !! แปลงเป็น Boolean ห้ามเช็คด้วย === true ตรงๆ

5. API Integration & Data Flow
Base URL: import.meta.env.VITE_API_URL
Axios Interceptor Setup: แนบ Authorization: Bearer <token> อัตโนมัติ หากเจอ 401 ให้ Hard Kick ผู้ใช้ไปหน้า /login
Error Handling: แสดง error.response.data.message ผ่าน Toast/Alert เป็นภาษาลาว

6. ข้อกำหนดเชิงตรรกะระบบโรงพยาบาล (Hospital Business Logic)
6.1 การจัดการคนไข้และการสร้าง Order
การค้นหาคนไข้ (PatientSearch.jsx):
- Validation: หน้าบ้านต้องบังคับให้ผู้ใช้พิมพ์คำค้นหา อย่างน้อย 2 ตัวอักษร ก่อนจึงจะกดปุ่มค้นหาได้ (เพื่อป้องกัน HTTP 400 จาก Backend)
- API: ยิง GET /api/patients/search?q=keyword

ฟอร์มลงทะเบียน/แก้ไขคนไข้:
- Validation บังคับกรอก 5 ฟิลด์: ชื่อ, นามสกุล, วันเกิด (YYYY-MM-DD), เพศ
- Data Trap (Enum Language): ตัวเลือกเพศบน UI ให้แสดงเป็นภาษาลาว (ຊາຍ, ຍິງ, ອື່ນໆ) แต่ตอนยิง API Frontend ต้อง Map ค่ากลับเป็นภาษาอังกฤษ ('Male', 'Female', 'Other') เพื่อป้องกัน Database Error จาก Enum ล็อกค่า
- ห้ามส่ง Hn_code หรือ Patient_ID เข้าไปใน Body

การสร้างใบสั่งตรวจ (OrderCreate.jsx):
- บังคับเลือกอย่างน้อย 1 รายการ (test_ids.length > 0) ก่อนยิง POST /api/orders

การออกคิว (Queue Generation):
- Flow บังคับ: ทันทีที่กดบันทึก Order สำเร็จ ระบบต้องแสดง UI ให้เลือก Priority (Normal, Urgent, Emergency)
- API: ยิงไปที่ POST /api/queues พร้อม Body: { "order_id": 1, "priority": "Normal" } เพื่อให้คนไข้มีเลขคิวเข้าสู่กระดานคิวของห้องแล็บ

การยกเลิก Order ทั้งใบ (PatientHistory.jsx):
- กดได้เมื่อ Payment_Status เป็น Unpaid หรือ No Charge และสถานะคิวคือ NULL หรือ Waiting
- API: PATCH /api/orders/:id/cancel
- เมื่อสำเร็จให้ลบรายการออกจากหน้าจอทันที และแสดง Toast ภาษาลาว: "ຍົກເລີກສຳເລັດແລ້ວ ແລະ ລາຍການຖືກຍ້າຍອອກແລ້ວ"

6.2 ระบบควบคุมกระดานคิวและสถานะคิว
- Queue Board Polling: ดึง GET /api/queues/board ทุก 10 วินาที
- UX Pause Rule: ระงับ Polling ชั่วคราวเมื่อเปิด Modal, Input ถูก Focus, หรือฟอร์มเป็น Dirty เพื่อป้องกันหน้าจุกระตุกและข้อมูลพิมพ์ค้างถูกทับ
- เงื่อนไขการเรียกคิว (Waiting → Calling):
  * ต้องมีสิทธิ์ can_enter_results === 1
  * ปุ่มจะถูก Disable หาก payment_status !== 'Paid' && payment_status !== 'No Charge' (ยกเว้น Emergency)
  * API: PATCH /api/queues/:id/call
- Queue State Machine (QueueManage.jsx):
  * Calling: แสดงเฉพาะ [กำลังตรวจ (In Progress)] และ [ยกเลิกคิว]
  * In Progress: เปลี่ยนเป็นแสดง [ตรวจเสร็จสิ้น (Completed)] และ [ยกเลิกคิว]
  * API: PATCH /api/queues/:id/status พร้อมแนบ Body {"status": "..."}

6.3 กฎการทำงานด้านระบบการเงินและคืนเงิน
การทำงานอิงตาม Payment_Status:
- Paid / No Charge: พิมพ์ใบเสร็จ, เรียกคิว, พิมพ์ใบรายงานผลแล็บได้
- Partial (ค้างชำระ): พิมพ์ได้แค่ใบเสร็จชั่วคราว ห้ามเรียกคิว/พิมพ์ผล
- Unpaid / Partial (ฟอร์มรับชำระ):
  * ช่องกรอกจำนวนเงินต้องคำนวณ Default ให้เป็น Total_Amount - Total_Paid อัตโนมัติ
  * API: POST /api/payments
- Refund Due (มียอดเงินที่ต้องคืน):
  * Financial Validation: ห้ามกรอกยอดเงินคืน เกินกว่ายอดชำระทั้งหมด (Total_Paid) เพื่อให้สามารถคืนเงินเต็มจำนวน (Full Refund) กรณียกเลิก Order ทั้งใบได้
  * Data Contract (Refund Payload): ยิง API POST /api/payments/refund โดยต้องส่ง Key ใน Body ให้ตรงตามที่ Backend ระบุเป๊ะๆ ดังนี้:
  {
    "order_id": 1,
    "amount_refunded": 500.00,
    "refund_method": "Cash",
    "remark": "คนไข้ยกเลิกการตรวจ"
  }

6.4 ตัวจำกัดทิศทางสถานะการตรวจแล็บ (Lab Item Status)
ควบคุมผ่าน Item_Status:
- Pending:
  * Collect: ยิง PATCH /api/orders/:id/items/:itemId/collect
  * Cancel: ยิง PATCH /api/orders/:id/items/:itemId/cancel
- Collected (กรอกผลแล็บใหม่):
  * Data Fetching: เรียก GET /api/tests/:testId/parameters เพื่อรับโครงสร้างฟิลด์มาวาด Dynamic Form
  * Data Contract: บันทึกผลยิง POST /api/results (Payload แบบ Nested Array):
  {
    "order_item_id": 1,
    "result_summary": "ข้อความสรุปผล",
    "remark": "หมายเหตุเพิ่มเติม",
    "details": [
      { "parameter_id": 1, "result_value": "ค่าที่กรอก" }
    ]
  }
- Analyzing (อยู่ระหว่างวิเคราะห์/รออนุมัติ):
  * ปุ่มแก้ไขผลตรวจ (Edit Result): Frontend จำเป็นต้องเรียก API ดึงข้อมูลผลตรวจเดิม (เช่น GET /api/results/:result_id) เพื่อนำมาวาดบนช่อง Input ก่อนให้ผู้ใช้แก้ไข และใช้สิทธิ์ยิง PUT /api/results/:result_id (โครงสร้าง Payload เหมือนตอน POST)
  * ปุ่มอนุมัติผลแล็บ (Approve Result): หาก Order มีค่า can_print_result === 0 ให้ Disable ปุ่มอนุมัติทันที และยิง API: PATCH /api/results/:result_id/approve
- Reported (ออกผลสมบูรณ์): ล็อก UI ห้ามแก้ไข ทำได้เพียงพิมพ์ผลแล็บ

7. โมดูลผู้ดูแลระบบ (Admin Module Specifics)
- การเปิด/ปิดสถานะพนักงาน: ให้ยิงไปที่ Endpoint เฉพาะ: PATCH /api/admin/staff/:id/deactivate ห้ามใช้ PUT
- รายงานรายได้ (Revenue Dashboard):
  * ต้องมี Date Range Picker (from, to รูปแบบ YYYY-MM-DD)
  * Initial State: เมื่อโหลดหน้าจอครั้งแรก ให้ Frontend เซ็ตค่าเริ่มต้นของตัวแปรวันที่ทั้งคู่เป็น "วันปัจจุบัน (Today)" เสมอ เพื่อป้องกันการแนบค่า undefined
  * API: GET /api/admin/revenue?from=YYYY-MM-DD&to=YYYY-MM-DD

8. ข้อกำหนดระบบการพิมพ์และการส่งออกข้อมูล (Printing & Export Engine Specs)
8.1 ตรรกะการพิมพ์เอกสารเฉพาะหน้า (Slips & Invoices Printing)
- ส่วนประกอบที่ต้องรองรับ: บัตรคิว (QueueTicket.jsx), ใบแจ้งชำระเงิน (Invoice.jsx), ใบรายงานผลแล็บ (LabResultReport.jsx)
- ข้อกำหนดทางเทคนิค:
  * ให้ใช้ไลบรารี react-to-print ครอบ Component เอกสารที่ต้องการพิมพ์
  * การเขียนสไตล์ CSS ต้องใช้ @media print หรือ Tailwind print: utility class เพื่อซ่อนปุ่มกด (Buttons), Navbar, และ Sidebar ออกไปในขณะพิมพ์
  * ตั้งค่าขนาดหน้ากระดาษ (Paper Size) ให้เหมาะสม: บัตรคิวใช้ขนาดสลิปความร้อน (เช่น 80mm หรือ 58mm) ส่วนใบแจ้งชำระเงินและใบผลตรวจใช้ขนาดมาตรฐาน A4
  * ผู้ใช้สามารถเลือกเซฟเป็นไฟล์ PDF ได้จากหน้าต่างเบราว์เซอร์ (Destination -> Save as PDF) โดยอัตโนมัติ

8.2 ตรรกะการส่งออกตารางรายงาน (Tabular Report Export to Excel/CSV)
- ส่วนประกอบที่ต้องรองรับ: หน้าจอรายงานทั้งหมด 10 รายการในโมดูลผู้ดูแลระบบและการเงิน
- ข้อกำหนดทางเทคนิค:
  * ในหน้าจอรายงานทุกหน้า ต้องมีปุ่ม "ดาวน์โหลดรายงาน (Export to Excel)" แสดงผลอยู่มุมขวาบนของตารางข้อมูลเสมอ
  * เมื่อกดปุ่ม ให้ Frontend นำ Data Array (JSON) ที่ดึงมาจาก API ส่งเข้าฟังก์ชันของไลบรารี xlsx (SheetJS)
  * การล้างข้อมูลก่อน Export (Data Cleaning): ห้ามนำฟิลด์ที่เป็น ID ภายในระบบ (เช่น patient_id, staff_id, created_at) ออกไปแสดงในไฟล์ Excel ให้กรองและเปลี่ยนชื่อหัวตาราง (Headers) เป็นภาษาลาวหรือภาษาอังกฤษที่อ่านง่าย เช่น Hn_code -> รหัสคนไข้ (HN Code), patient_name -> ชื่อและนามสกุลคนไข้, total_amount -> ยอดเงินรวม
  * ตั้งชื่อไฟล์ที่ดาวน์โหลดให้อยู่ในรูปแบบ: ชื่อรายงาน_YYYYMMDD_HHMMSS.xlsx เพื่อป้องกันชื่อไฟล์ซ้ำกัน
- Data Contract (แผนผังการยิง API สำหรับรายงานทั้ง 10 รายการ):
  Frontend ต้องดึงข้อมูลจาก Backend โดยแนบ Parameter `?from=YYYY-MM-DD&to=YYYY-MM-DD` (สำหรับเส้นที่รองรับช่วงเวลา) และตรวจสอบสิทธิ์ `can_view_revenue === 1` ก่อนเรียกใช้งานดังนี้:
  1. รายงานเรียกเข้าตรวจ (Queue History) -> ยิง GET /api/admin/reports/queues
  2. รายงานคนเจ็บรอคิว (Waiting Summary) -> ยิง GET /api/admin/reports/queues
  3. รายงานเรียกข้อมูลสั่งตรวจ (Orders List) -> ยิง GET /api/admin/reports/orders
  4. รายงานผลตรวจภาพรวม (Results Summary) -> ยิง GET /api/admin/reports/orders
  5. รายงานคนเจ็บตามประเภทที่ตรวจ (Patients by Category) -> ยิง GET /api/admin/reports/orders
  6. รายงานข้อมูลคนเจ็บ (Patients List) -> ยิง GET /api/admin/reports/patients
  7. รายงานสถิติคนเจ็บ (Patient Stats) -> ยิง GET /api/admin/reports/patients
  8. รายงานราคาตรวจ (Test Prices) -> ยิง GET /api/tests (Public)
  9. รายงานข้อมูลพนักงาน (Staff List) -> ยิง GET /api/admin/staff (ต้องมีสิทธิ์ can_manage_staff === 1)
  10. รายงานรายรับรวม (Revenue) -> ยิง GET /api/admin/revenue