# CivicSolu Flutter Mobile App (`mobil-app-flutter`)

Flutter & Dart recreation of `mobile-app` with the glassmorphism poster UI, matching the existing FastAPI backend (`backend/`) and Supabase auth/realtime contracts.

## Features
- **Glassmorphism Poster UI**: Full-bleed high-rise backdrop (`assets/images/mobile-bg.jpg`), real `BackdropFilter` frosted panels, specular edge highlights, sun (`#FFE27A`) and leaf (`#B7F26B`) accents, floating pill bottom navigation.
- **Role-gated Auth**: Resident Login, Service Provider Login, Service Provider Signup (with apartment & category selection), Forgot Password.
- **Resident Flow**: Home quick tiles (`All Complaints`, `Maintenance Calendar`, `My Complaints`, `Announcements`), `My Complaints` / `All Complaints` toggle with search & status filters, **`Me too`** toggle on shared neighbor complaints (joined complaints sync into `My Complaints`), Report Complaint with photo upload, Confirm Fix / Reopen Issue, 5-star ratings & feedback, status timeline.
- **Service Provider Flow**: Home summary & push prompt, Available Requests feed with category filters and 409 conflict guard, Active / Completed Tasks with resident ratings, Start Work, Complete Request with notes and optional completion photo.
- **Shared Features**: i18n (`English`, `தமிழ்`, `हिन्दी`) with Language Editor in Profile, Preventive Maintenance Calendar, Announcements, Notifications with unread badge, Supabase Realtime sync, Android `POST_NOTIFICATIONS` permission and device push token registration (`POST /me/push-tokens`).

## Setup & Run
1. Install the [Flutter SDK](https://docs.flutter.dev/get-started/install) (`>=3.4.0` Dart SDK) and ensure `flutter` is on `PATH`.
2. From `mobil-app-flutter/`, generate full platform runner/Gradle wrapper files if needed (preserving `lib/`, `assets/`, `pubspec.yaml`, and `android/app/src/main/AndroidManifest.xml`):
   ```bash
   flutter create . --platforms=android
   ```
3. Fetch packages and verify:
   ```bash
   flutter pub get
   flutter analyze
   flutter test
   ```
4. Run on an Android emulator or device:
   ```bash
   flutter run
   ```
   > **Note**: On Android emulators, `localhost` in `.env` automatically falls back to `10.0.2.2` when contacting the FastAPI backend.

5. Build a debug/release APK:
   ```bash
   flutter build apk --release
   ```
