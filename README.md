# Textify

A cross-platform mobile chat application built with **React Native**, **Expo**, and **Expo Router** (JavaScript). Designed with a clean, backend-ready state layer, local persistence, media attachments, and local notifications.

## Features

- **Conversations & Search**: Filter by `All` / `Unread`, search by name, handle, or message text, and start new chats from synced contacts or custom names.
- **Responsive Navigation**: Stack navigation (`src/screens/`) on mobile and a two-pane split layout on tablets/web.
- **Remote Sync & Local Persistence**:
  - Fetches remote contacts from JSONPlaceholder (`src/services/chat-api.js`) with loading indicators, pull-to-refresh, and error/retry handling.
  - Persists conversations, messages, drafts, and the last-opened chat in `AsyncStorage` using `JSON.stringify` / `JSON.parse`.
- **Real-Time Message Lifecycle**:
  - Optimistic UI tracking `Sending...` → `Sent` → `Delivered` → `Failed · Tap to retry`.
  - `AppState`-aware polling and reconnect re-sync with message deduplication.
  - Interactive **Online / Offline** toggle pill to test offline failures and retry flows.
- **Camera & Gallery Media**:
  - Requests camera and photo library permissions before launching `expo-image-picker`, with graceful fallback notices and a Settings link if denied.
  - Displays a local media preview bar before sending and distinguishes temporary local URIs from synced remote references.
- **Local Notifications & Deep-Linking**:
  - Requests notification permissions on startup and schedules local alerts for incoming replies only when the user is not already viewing that conversation.
  - Tapping a notification navigates directly to the corresponding chat screen.
- **Light & Dark Mode**: Automatic theme support via `src/constants/theme.js`.

## Project Structure

```text
src/
├── app/                    # Expo Router routes (_layout.jsx, index.jsx, chat/[id].jsx)
├── screens/                # Screen components (conversations-screen.jsx, chat-screen.jsx)
├── components/
│   ├── chat/               # Chat UI (conversation-list, chat-room, message-bubble, avatar, etc.)
│   ├── themed-text.jsx
│   └── themed-view.jsx
├── context/
│   └── chat-context.jsx    # Backend-ready state, AsyncStorage sync, polling, lifecycle
├── services/
│   ├── chat-api.js         # Remote fetch, media upload helper, AsyncStorage helpers
│   ├── chat-data.json      # Initial sample users, conversations, and messages
│   └── notifications.js    # Local notification permissions & alert scheduling
├── hooks/                  # Theme & color-scheme hooks
├── constants/theme.js      # Light/dark color tokens & spacing
└── utils/                  # Time formatting & user display helpers
```

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start the development server**

   ```bash
   npx expo start
   ```

   From the Expo CLI menu, press `a` for Android, `i` for iOS, or `w` for Web.

## Building an Android APK on Expo.dev (EAS Build)

The project is pre-configured with [`eas.json`](./eas.json) (`preview` profile builds an installable `.apk`) and `android.package` (`com.textify.app`) in [`app.json`](./app.json).

1. **Install EAS CLI and log in**

   ```bash
   npm install -g eas-cli
   eas login
   ```

2. **Link the project to your Expo.dev account** (first time only)

   ```bash
   eas init
   ```

3. **Build the Android APK**

   ```bash
   npm run build:apk
   ```

   *(Equivalent to `eas build -p android --profile preview`.)*

   Once the cloud build finishes on [expo.dev](https://expo.dev), download or scan the QR code to install the `.apk` directly on an Android device.

4. **Build a Play Store App Bundle (`.aab`)**

   ```bash
   npm run build:android
   ```

## Connecting a Custom Backend

All API, storage, and real-time sync logic is isolated in [`src/services/chat-api.js`](./src/services/chat-api.js) and [`src/context/chat-context.jsx`](./src/context/chat-context.jsx). To connect your own REST API or WebSocket server, replace `fetchRemoteContacts`, `uploadMediaAttachment`, and the simulated delivery/reply handlers in `ChatContext` without modifying any UI screens or components.
