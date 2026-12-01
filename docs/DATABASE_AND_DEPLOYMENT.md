# ROXFLOW — Database Architecture, Deployment & Testing Guide

## 1. MongoDB Collections (17 Collections)

1. **`users`** — Admin, Staff, and Client login accounts (`role`, `invitationStatus`, `mustChangePassword`, `tokenVersion`, `failedLoginAttempts`, `lockUntil`).
2. **`clients`** — Client business profiles, unique `clientCode`, package & deliverable targets, service cycle dates, `assignedStaff[]`, `showGrowthSummaryToClient`.
3. **`ClientAssignments`** — Dedicated staff-to-client assignment records (`roleTitle`, `isPrimary`, `assignedBy`).
4. **`clientservicecycles`** — Month-by-month configurable service cycle dates, deliverable targets, and invoice dates (`{ clientId, year, month }` unique index).
5. **`contentcalendars`** — Monthly calendar headers (`{ clientId, year, month }` unique index).
6. **`contentitems`** — Individual scheduled deliverables with `contentCode`, `contentType`, `publishingDate`, `publishingStatus` (`NOT_POSTED | POSTED`), `publishedUrl`, creative URLs.
7. **`specialdays`** — Festivals, holidays, anniversaries, and campaign dates per client/month.
8. **`feedplans`** — 3-column Instagram visual feed layout (`items[]` ordered by drag-and-drop), separate from publishing status.
9. **`ClientGrowthRecords`** — Historical monthly Instagram growth metrics & month-over-month comparison data (`{ clientId, reportingMonth, reportingYear }` unique index).
10. **`performancereports`** — Monthly analytics (`accountPerformance`, `engagement`, `contentPerformance`, `observations`, `screenshots`, `status`).
11. **`tickets`** — Support tickets with unique `ticketNumber` (`ROX-YYYY-XXXX`), `category`, `priority`, `status`.
12. **`ticketmessages`** — Threaded replies and `isInternalNote` (never returned to `CLIENT` role).
13. **`invoices`** — Monthly billing records linked to `clientId` and `serviceCycleId`, with payment status and PDF reference.
14. **`notifications`** — In-app notification records for tickets, reports, calendars, and invoices.
15. **`activitylogs`** — Audit trail of key system actions.
16. **`Invitations`** — Hashed one-time Staff & Client activation tokens (72-hour expiry).
17. **`PasswordResetTokens`** — Hashed one-time password reset tokens (1-hour expiry).

---

## 2. Deployment Instructions

### Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Copy the connection string into `MONGODB_URI`.

### Backend (Railway)
1. Create a new Railway service pointing to `/backend`.
2. Build Command: `npm run build`
3. Start Command: `npm start`
4. Set environment variables from `.env.example`:
   - `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL` (your Vercel URL), `NODE_ENV=production`
   - Optional: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - Optional: `RESEND_API_KEY` or `SMTP_*`, `WHATSAPP_ENABLED=true` + WhatsApp Cloud API tokens.

### Frontend (Vercel)
1. Create a new Vercel project pointing to `/frontend`.
2. Build Command: `npm run build`
3. Output Directory: `dist`
4. Environment Variable: `VITE_API_URL=https://<your-railway-backend-domain>/api`

---

## 3. Automated Testing

The backend integration suite (`backend/src/tests/roxflow.e2e.test.ts`) uses **Vitest**, **Supertest**, and **mongodb-memory-server** to verify all 18 acceptance criteria (`TEST 1` through `TEST 18`), including:
- Client creation, deliverable targets, and automatic metrics calculation
- Content calendar creation, filtering, and PDF export
- Performance report creation, Admin publishing, and PDF export
- Ticket creation, Staff/Admin inbox visibility, internal note isolation from clients
- Invoice upload & client access
- Strict cross-client isolation (`403 Forbidden` when Client B requests Client A resources)
- Multi-month historical data persistence

Run with:
```bash
cd backend && npm test
```

---

## 4. Admin Bootstrap & User Onboarding

1. **First-Run Admin Bootstrap (No Hardcoded Credentials):**
   ```powershell
   cd backend
   $env:ADMIN_BOOTSTRAP_EMAIL="your-admin@company.com"
   $env:ADMIN_BOOTSTRAP_PASSWORD="YourStrongPassword123!"
   npm run bootstrap:admin
   ```
2. **Creating Staff:** Log in as Admin → **Staff** (`/admin/staff`) → **Add Staff Member**. Leave the password blank to generate an invitation link (`/accept-invitation?token=...`) or set an initial password.
3. **Creating Clients & Assignments:** Log in as Admin → **Clients** (`/admin/clients`) → **Add Client** to create the client workspace, portal login, and invitation link. Use **Assignments** (`/admin/assignments`) to manage Primary Account Managers and team roles.

---

## 5. Backup & Recovery (MongoDB Atlas)

- **Automated Backups:** Enable Continuous Cloud Backup or Daily Snapshots in MongoDB Atlas (`Cluster → Backup`).
- **Manual Export (`mongodump`):**
  ```bash
  mongodump --uri="$MONGODB_URI" --out=./backups/roxflow-$(date +%F)
  ```
- **Restore (`mongorestore`):**
  ```bash
  mongorestore --uri="$MONGODB_URI" --drop ./backups/roxflow-YYYY-MM-DD
  ```
