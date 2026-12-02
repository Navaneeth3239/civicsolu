# CivicSolu — Professional Website and Mobile UI Prompt

Act as a senior product designer and frontend engineer. Read Instruction.md first. Design and implement a polished, coherent civic-service product using React.js, Vite and Tailwind CSS, connected to the common FastAPI backend and Supabase. Preserve the Rapido-inspired acceptance workflow, but create an original CivicSolu brand. Build working interfaces, not merely screenshots or static mockups.

## Visual identity
Use a premium, restrained civic-tech SaaS theme: deep navy (#14243A), teal (#087F82), off-white/slate (#F5F7FA), white surfaces and accessible dark text. Use Inter or a similar sans-serif, clear typographic hierarchy, 8px spacing rhythm, subtle borders and shadows, 10–14px corner radii, consistent Lucide icons. Create a simple original CivicSolu wordmark. Use semantic status chips with readable labels: Pending (amber), Accepted (blue), In Progress (indigo), Completed (green). Verify contrast. Avoid neon, excessive gradients, glassmorphism, oversized headings and unnecessary animation. Use shared tokens and components across web and mobile.

## Main website
Create a responsive landing page with navigation, a clear headline explaining apartment maintenance, concise how-it-works section (Report → Accept → Resolve), service categories, and a clear login entry. Use purposeful illustrations or imagery only if needed; no fake testimonials or statistics. Protect private complaint information.

Create a desktop-first admin dashboard with collapsible sidebar, top bar, search, notification entry and profile menu. Include summary cards, complaint table with status, category, location (authorized), assigned provider and date, filters, pagination, complaint detail drawer with timeline, and management pages for residents, providers, apartments, categories and announcements. Charts should be readable and driven by real API data. On small screens, adapt tables into usable cards or horizontal scrolling where appropriate.

## Single mobile app — two login experiences
Create ONE mobile app, not two separate projects. Design a welcoming role selection screen with two distinct actions: Resident Login and Service Provider Login. Use consistent branding on both login screens, with role-specific copy, password visibility toggle, recovery, validation and accessible inputs. Verify actual role after login; role selection is not authorization.

### Resident dashboard
Use a friendly mobile-first home screen with a prominent Report Complaint action, summary of own requests, recent activity and announcements. Bottom navigation: Home, Complaints, Report, Notifications, Profile. Build a short complaint form with category selection, title, description, location and optional image preview. Provide clear submission feedback and a detail page with status timeline, assigned provider when available, and progress updates.

### Provider dashboard
Use a practical task-focused layout inspired by on-demand service apps. Display available requests, assigned tasks and completed history. Request cards show category, title, authorized location, time and clear Accept button. After acceptance, show assigned task details and Start Work / Mark Completed actions only when authorized. Provide confirmation for completion, optional notes/evidence if approved, and a clear conflict message if another provider accepts first. Bottom navigation: Home, Requests, My Tasks, Notifications, Profile.

## Interaction and quality
Use real API integration for login, complaint creation, acceptance and completion. Subscribe to authorized realtime updates and refresh after reconnect. Include skeleton loading, empty states, offline messaging, retry controls, validation, success feedback and permission errors. Disable duplicate submissions while pending. Never simulate successful mutations when the backend fails. Use accessible labels, keyboard focus, reduced motion, safe-area padding and at least 44px touch targets. Test mobile widths around 360–430px and desktop widths around 1024–1440px.

## Deliverables
First present a concise design plan, page map, component inventory and proposed design tokens. Wait for approval before implementation. Then implement reusable layouts, responsive pages and connected workflows in phases. Do not change the mandatory architecture or add unapproved features. Report actual test results, changed files and unresolved issues. Use synthetic data only for clearly labeled development previews. The final experience must look like a professional, production-oriented civic service product, with a single mobile app and a complementary website.
