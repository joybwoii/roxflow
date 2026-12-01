# ROXFLOW REST API Documentation

Base URL: `/api`  
Authentication: HTTP-only cookie (`roxflow_token`) or `Authorization: Bearer <token>` header.

---

## Authentication (`/api/auth`)
- `POST /api/auth/login` — Authenticate user (`{ email, password, expectedRole? }`)
- `POST /api/auth/logout` — Clear authentication cookie
- `GET /api/auth/me` — Get current authenticated user
- `PATCH /api/auth/profile` — Update name, phone, designation, or password

## Staff Management (`/api/users`)
- `GET /api/users/staff` — List staff & admin accounts (`ADMIN`, `STAFF`)
- `POST /api/users/staff` — Create staff account (`ADMIN`)
- `PATCH /api/users/staff/:id` — Update staff account or active status (`ADMIN`)

## Client Management (`/api/clients`)
- `GET /api/clients/overview/summary?month=&year=&staffId=&clientId=` — Admin/Staff dashboard summary & client progress table
- `GET /api/clients` — List accessible clients (role-scoped)
- `POST /api/clients` — Create client + portal user + initial service cycle (`ADMIN`, `STAFF`)
- `GET /api/clients/:id` — Get client details (client-isolated)
- `PATCH /api/clients/:id` — Update client details (`ADMIN`, `STAFF`)
- `GET /api/clients/:id/metrics?month=&year=` — Calculate monthly deliverables, posted, pending, completion %, and billing summary
- `GET /api/clients/:id/cycles` — List monthly service cycles
- `PUT /api/clients/:id/cycles` — Configure/update a specific month's service cycle

## Content Calendars & Posting Tracker (`/api/calendars`)
- `GET /api/calendars/:clientId/:year/:month` — Get calendar metadata, content items (filterable by `contentType`, `publishingStatus`), special days, and metrics
- `POST /api/calendars` — Create or update monthly calendar metadata (`ADMIN`, `STAFF`)
- `POST /api/calendars/items` — Add content entry (`ADMIN`, `STAFF`)
- `PATCH /api/calendars/items/:itemId` — Update content entry (`ADMIN`, `STAFF`)
- `PATCH /api/calendars/items/:itemId/status` — Mark `POSTED` or `NOT_POSTED` with `publishedUrl` & `actualPublishedAt` (`ADMIN`, `STAFF`)
- `DELETE /api/calendars/items/:itemId` — Delete content entry (`ADMIN`, `STAFF`)
- `POST /api/calendars/special-days` — Add special day (`ADMIN`, `STAFF`)
- `DELETE /api/calendars/special-days/:id` — Delete special day (`ADMIN`, `STAFF`)
- `GET /api/calendars/:clientId/:year/:month/pdf` — Download branded Monthly Content Calendar PDF

## Feed Planner (`/api/feed-plans`)
- `GET /api/feed-plans/:clientId/:year/:month` — Get 3-column feed layout
- `PUT /api/feed-plans` — Save reordered 3-column feed layout (`ADMIN`, `STAFF`)

## Performance Reports (`/api/reports`)
- `GET /api/reports` — List reports (Clients see `PUBLISHED` only)
- `GET /api/reports/:id` — Get single report
- `POST /api/reports` — Create or update report (`DRAFT`, `SUBMITTED`, `PUBLISHED`)
- `PATCH /api/reports/:id/status` — Approve or publish report (`ADMIN` for formal approval/publish)
- `GET /api/reports/:id/pdf` — Download branded Performance Report PDF

## Document Sharing & Integrations (`/api/sharing`)
- `POST /api/sharing/whatsapp` — Prepare WhatsApp Click-to-Chat link (with signed PDF URL) or send via WhatsApp Business Cloud API (`ADMIN`, `STAFF`)
- `POST /api/sharing/email` — Email actual generated PDF attachment to client via Resend/SMTP (`ADMIN`, `STAFF`)
- `GET /api/sharing/history` — View Document Sharing History (`ADMIN`: all, `STAFF`: assigned clients)
- `GET /api/sharing/download?token=...` — Signed, client-scoped PDF download endpoint
- `GET /api/sharing/settings` & `PUT /api/sharing/settings` — Admin-only Email & WhatsApp integration settings (secrets masked)

## Tickets (`/api/tickets`)
- `GET /api/tickets` — List tickets (role-scoped)
- `POST /api/tickets` — Raise a new ticket (auto-generates `ROX-YYYY-XXXX` ID and notifies Admin + assigned Staff)
- `GET /api/tickets/:id` — Get ticket & message thread (filters out `isInternalNote: true` for `CLIENT`)
- `POST /api/tickets/:id/messages` — Reply or add internal note
- `PATCH /api/tickets/:id` — Update status, priority, or assigned staff (`ADMIN`, `STAFF`)

## Invoices (`/api/invoices`)
- `GET /api/invoices` — List invoices (role-scoped)
- `GET /api/invoices/:id` — Get single invoice
- `POST /api/invoices` — Upload/create invoice (`ADMIN`, `STAFF`)
- `PATCH /api/invoices/:id` — Update invoice payment status or details (`ADMIN`, `STAFF`)

## Notifications & Files
- `GET /api/notifications` — List user notifications & unread count
- `PATCH /api/notifications/:id/read` — Mark notification as read
- `POST /api/notifications/read-all` — Mark all notifications as read
- `POST /api/files/upload` — Upload image, video, or PDF (Cloudinary or protected local storage)
- `GET /api/files/:folder/:filename` — Authenticated file download/view
