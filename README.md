# ROXFLOW — Client Content Management & Reporting Software

**Organise. Track. Report. Grow.**  
Developed by **Userox Innovations**.

ROXFLOW is a production-ready MERN + TypeScript web application built for digital marketing and creative agencies to manage clients, monthly social media content calendars, deliverable tracking, visual feed planning, performance reports, invoices, and support tickets across three role-based portals: **Admin**, **Staff**, and **Client**.

---

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS v4, Lucide React, React Router, TanStack Query, Recharts, FullCalendar, dnd-kit, Sonner
- **Backend:** Node.js, Express.js, TypeScript, Mongoose, JWT (HTTP-only cookies), Zod, PDFKit, Multer, Cloudinary, Resend / Nodemailer
- **Database:** MongoDB / MongoDB Atlas

---

## Quick Start (Local Development)

### 1. Environment Setup
Copy `.env.example` to `backend/.env` and configure `MONGODB_URI`, `JWT_SECRET`, and `FRONTEND_URL`:

```bash
cp .env.example backend/.env
```

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Demo Data
```bash
cd backend
npm run seed
```

**Seeded Demo Accounts (Development Only):**
- **Admin:** `admin@userox.com` / `Admin@123` (`/admin/login`)
- **Staff:** `staff@userox.com` / `Staff@123` (`/staff/login`)
- **Client:** `client@aurorabotanicals.com` / `Client@123` (`/client/login`)

### 4. Run Development Servers
In two terminals:
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend && npm run dev
```

### 5. Run Automated Acceptance Tests
```bash
cd backend && npm test
```

---

## Documentation

- [REST API Documentation](./docs/API.md)
- [Database Schemas, Deployment & Testing Guide](./docs/DATABASE_AND_DEPLOYMENT.md)
