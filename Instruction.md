# CivicSolu — Engineering Instructions

> Specification for Google Antigravity. Treat mandatory requirements as binding; proposals require approval. This is a planned system, not a claim of completed implementation.

## 1. Mission
Build a Rapido-inspired apartment maintenance platform. Authenticated residents post complaints; the main website displays them to authorized viewers; eligible service providers discover requests in their mobile dashboard and accept them. Acceptance exclusively assigns a complaint to a provider, who alone can mark it completed. Synchronize changes across interfaces.

## 2. Mandatory architecture
- Exactly two frontend applications: one shared mobile app and one main website.
- The mobile app has two distinct login entry points (Resident Login and Service Provider Login), with separate role-specific navigation and dashboards, in one codebase and installable app.
- One common Python FastAPI backend and one Supabase PostgreSQL database for both frontends. Do not create separate role-specific backends or databases.
- React.js, Vite and Tailwind CSS for both frontends. Supabase Auth, Storage, Realtime and RLS for cloud services. Capacitor is proposed for Android packaging; confirm target platforms before packaging.
- Use shared API contracts and a single source of truth. Do not replace the stack with Next.js, Express or MongoDB.

## 3. Authentication and roles
Use Supabase Auth for identity and FastAPI for verified authorization. Provide separate resident and provider login screens, using the same identity service. Verify the JWT signature, issuer, audience and expiry using the project's configured signing mechanism. Retrieve trusted role and apartment membership from server-controlled records. Never trust role selection, client metadata or supplied user IDs as authorization. Reject role mismatch; do not silently elevate privileges. Provider accounts require administrator approval; resident membership must be verified. Administrator access is through the website. Logout clears role-specific cached data and subscriptions. Support session restoration and expired-session handling. Keep credentials out of source control.

## 4. Mobile application
### Shared screens
Splash, role selection, role-specific login, password recovery, profile and settings. Provide clear loading, offline, empty and error states. Registration and approval policy must be confirmed before implementation.
### Resident experience
Home dashboard, report complaint, my complaints, complaint details and status timeline, notifications, announcements, profile. Suggested navigation: Home, Complaints, Report, Notifications, Profile. Complaint form: title, category, description, location, optional photo; derive resident and apartment from authenticated membership. Priority is optional and must be validated. Show assigned provider and progress only to authorized viewers.
### Service provider experience
Dashboard, available requests, assigned tasks, task details, work progress, completed history, notifications and profile. Suggested navigation: Home, Requests, My Tasks, Notifications, Profile. Show eligible pending requests with category, authorized location, submission time and Accept action. Once accepted, show Start Work and Mark Completed only for the assigned provider and valid state. Completion notes and evidence are proposed. Do not expose unnecessary resident details before acceptance.

## 5. Main website
Professional landing page explaining CivicSolu, how it works and services; admin login and protected dashboard. Dashboard displays complaints, status, assigned provider, filters, search and summary metrics. Manage residents, providers, categories, apartments, blocks, units and announcements. Public complaint display, if desired, must be anonymized; default to protected complaint details. Confirm intended public visibility before implementation. Analytics must derive from real data, not fabricated metrics.

## 6. Complaint workflow
Pending → Accepted → In Progress → Completed.
1. Resident authenticates and submits complaint via FastAPI.
2. Validate membership, category and fields; store complaint as Pending with no assigned provider.
3. Publish authorized updates to website and eligible providers' dashboards.
4. Provider accepts through FastAPI. Verify identity, active approval, apartment scope, category eligibility and Pending/unassigned state.
5. Atomically assign the first eligible successful accepter. Use a conditional database update or transactional PostgreSQL function; assignment and audit event must commit together. Return HTTP 409 for a competing acceptance. Do not rely on client-side locks.
6. Only the assigned provider may start work and complete the complaint. Verify assignment and state in the same database operation as the update. Return 403 for unauthorized attempts and 409 for invalid transitions.
7. Record status history and notify resident; synchronize authorized views. Re-fetch after reconnect to reconcile missed events.

The core analogy to Rapido is request discovery, acceptance, exclusive assignment and completion. GPS, payments, fares and ride-booking features are out of scope. Administrator reassignment, reopening and resident verification are optional, not part of the initial workflow unless approved.

## 7. Proposed data model
Use UUIDs, timestamps, foreign keys, indexes, constraints and migrations. Suggested tables:
- profiles: auth user ID, name, trusted role (server-managed).
- apartments, blocks, units: apartment hierarchy.
- residents: user ID, apartment/unit membership, verification status.
- service_providers: user ID, apartment membership, approval status.
- categories, provider_categories: eligibility mapping.
- complaints: ID, unique code, resident ID, apartment ID, category ID, title, description, location, status, assigned_provider_id, created/accepted/started/completed/updated timestamps.
- status_history: complaint ID, old/new state, actor ID, timestamp, remarks.
- attachments: complaint ID, uploader, private storage path, type.
- notifications: recipient, complaint ID, message, read state, timestamp.
- announcements: apartment, author, title, content, timestamp.
- assignments: optional historical assignment records if reassignment is approved; enforce one active assignment and consistency with complaints.
Ensure cross-table apartment consistency and valid status/assignment combinations. Use database transactions for critical changes. Define administrator apartment membership explicitly. Review schema before migration.

## 8. Proposed API contracts
Prefix `/api/v1`. Use typed Pydantic schemas and consistent errors; paginate list endpoints. Derive actor identity from verified token.

| Method | Path | Purpose |
|---|---|---|
| GET | /me | Verified identity and role |
| POST | /complaints | Resident creates complaint |
| GET | /complaints/me | Resident's complaints |
| GET | /complaints/{id} | Authorized details |
| GET | /provider/available | Eligible pending complaints |
| GET | /provider/tasks | Assigned tasks |
| POST | /complaints/{id}/accept | Atomic acceptance |
| POST | /complaints/{id}/start | Start assigned work |
| POST | /complaints/{id}/complete | Complete assigned work |
| GET | /admin/complaints | Scoped complaint monitoring |
| GET | /admin/dashboard | Scoped metrics |
| GET | /notifications | Own notifications |
| PATCH | /notifications/{id}/read | Mark own notification read |
| GET | /announcements | Scoped announcements |

Add administrative CRUD endpoints as required. Register static routes before conflicting dynamic routes. Document via OpenAPI. Use 401 for invalid authentication, 403 for forbidden actions, 404 where appropriate, 409 for conflicts, and validation errors for invalid input.

## 9. Security and synchronization
- RLS on exposed tables; test resident, provider and administrator policies independently. Enforce apartment isolation and category eligibility. Deny direct client writes to critical complaint state and role fields.
- FastAPI validates every critical mutation. If using privileged database credentials, explicitly enforce authorization because service-role access bypasses RLS. Keep privileged keys server-only. Restrict execution of privileged SQL functions and set safe search paths.
- Supabase Realtime subscriptions must expose only authorized records; never broadcast private data globally. If a pending request disappears from eligibility after acceptance, invalidate/refetch the available list. Realtime is not background push; FCM is optional.
- Private storage buckets, scoped access, file type/size checks and short-lived signed URLs where needed. No sensitive data in logs. Configure CORS for known origins, HTTPS in deployment, rate limits and secure environment variables.
- Persist notifications and audit records; avoid duplicate events on retries. No mock authentication or fake success responses in production.

## 10. Professional visual direction
Use a cohesive civic-service SaaS identity: deep navy #14243A, teal #087F82, light slate #F5F7FA, white surfaces, dark readable text. Use semantic status colors with labels and icons, never color alone. Inter or a similar accessible sans-serif, consistent 8px spacing rhythm, restrained shadows, rounded 10–14px surfaces, Lucide icons. Avoid excessive gradients, glassmorphism, decorative clutter and copied Rapido branding. Responsive website and mobile-first layouts; support keyboard navigation, visible focus, accessible contrast and 44px minimum touch targets. Respect safe areas and reduced motion. Build reusable components and shared design tokens. See Professional_UI_Prompt.md for detailed design direction.

## 11. Proposed repository structure
```text
CivicSolu/
  mobile-app/       # one app, resident and provider routes
  main-website/     # public information and protected admin
  backend/          # one FastAPI service
    app/
      routers/
      schemas/
      services/
      dependencies/
      core/
    tests/
  supabase/
    migrations/
    seed.sql
  shared/           # shared contracts/design tokens if useful
  Instruction.md
  Professional_UI_Prompt.md
  README.md
```
Inspect existing workspace before changing structure. Preserve working code and avoid unnecessary rewrites.

## 12. Implementation phases
1. Inspect workspace; identify prerequisites, existing code and unresolved requirements. Present plan for approval before coding.
2. Scaffold shared backend, two frontends, environment examples, migrations and auth policies.
3. Implement role-specific login and protected routes.
4. Build resident submission and tracking, provider discovery/acceptance/completion, and website monitoring as one end-to-end vertical slice.
5. Add realtime, notifications, attachments and approved management features.
6. Apply consistent design system and accessibility; test responsive layouts.
7. Run tests, document setup and deployment, and package mobile app if approved.

## 13. Acceptance tests / definition of done
- Resident login and provider login operate in the same installed app; role mismatch and unauthenticated requests are rejected.
- Resident posts complaint; authorized website and eligible provider dashboard show it.
- Two concurrent acceptance requests result in exactly one assigned provider; losing request receives conflict.
- Unassigned provider cannot start or complete complaint even with a crafted API request.
- Assigned provider starts and completes; resident and website reflect status; history records actor and time.
- Cross-apartment and unrelated category access is denied; direct database writes cannot bypass authorization.
- Refresh/reconnect restores correct state; logout removes previous account data.
- Forms validate, errors are actionable, responsive screens and keyboard navigation work.
- Build, lint and relevant backend/database/integration tests pass. Report actual commands and results; explicitly identify tests not run. No placeholder functionality represented as complete.

## 14. Agent operating rules
Do not invent credentials, claim tests passed without running them, deploy to production, delete data or execute destructive migrations without approval. Use local/test environments and synthetic seed data. Provide `.env.example` with placeholders only. Keep README setup steps reproducible. Ask before changing mandatory architecture. Report changed files, decisions, blockers and remaining work after each phase.

## 15. Decisions requiring confirmation
Mobile packaging/platforms; public versus protected complaint visibility; account registration and approval policy; single or multiple apartment support; whether providers must start work before completion (proposed yes); optional completion evidence, reassignment and background push. Defaults above are proposals, not confirmed features. Prioritize the core workflow over optional AI, payments or advanced analytics.
