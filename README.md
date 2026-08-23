# Practical 6: Full Stack Integration (React + Node.js + Express + MongoDB)

**Course:** Advanced Web Development Frameworks (ITUE301)  
**Department:** B.Tech (IT/CE/CSE/AIML) - Charotar University of Science and Technology (CHARUSAT)  
**Objective:** To wire the React frontend to the Node/Express/MongoDB backend into a fully functional, synchronized full-stack application.

---

## 🏗️ Full-Stack Architecture & Data Flow

```text
┌────────────────────────────────────────────────────────┐
│                   React Frontend                       │
│              (Vite on localhost:5173)                  │
│                                                        │
│  [StatsBar] ──► [TaskForm] ──► [TaskList / TaskItem]   │
│       ▲               ▲                 ▲              │
│       │               │                 │              │
│       └───────────────┼─────────────────┘              │
│                       ▼                                │
│       [src/api.js] (Central API Client)                │
│       [Toast Alerts] & [ConfirmModal Dialog]           │
└───────────────────────┬────────────────────────────────┘
                        │ HTTP JSON requests with CORS
                        ▼
┌────────────────────────────────────────────────────────┐
│                   Express Backend                      │
│             (Node on localhost:5001/5000)              │
│                                                        │
│  [cors()] ──► [express.json()] ──► [Request Logger]   │
│                                           │            │
│                                           ▼            │
│                              [Mongoose Task Model]     │
└───────────────────────────────────────┬────────────────┘
                                        │ Mongoose ODM Wire Protocol
                                        ▼
┌────────────────────────────────────────────────────────┐
│                   MongoDB Database                     │
│                (Collection: 'tasks')                   │
└────────────────────────────────────────────────────────┘

Flow: UI Form → POST /tasks → MongoDB Document Saved → Optimistic/Sync UI Update
```

---

## 📁 Repository Structure

```text
task-manager-api/
├── .env                  # Backend environment config (PORT=5001, MONGO_URI)
├── .env.example          # Environment template
├── .gitignore            # Excludes node_modules, .env, .DS_Store
├── package.json          # Root scripts (start, dev, client, test)
├── server.js             # Express REST API server with MongoDB connection
├── models/
│   └── Task.js           # Mongoose Task schema (with enum & pre-save hook)
├── test.js               # Automated backend test suite (15/15 tests)
├── README.md             # Complete practical documentation
│
└── client/               # React 18+ Frontend (Vite)
    ├── package.json      # Frontend dependencies
    ├── vite.config.js    # Vite configuration & dev proxy
    ├── index.html        # HTML shell with Google Fonts
    └── src/
        ├── main.jsx      # React root DOM mount
        ├── App.jsx       # Main application container & state management
        ├── index.css     # Glassmorphic CSS design system & animations
        ├── api.js        # Centralized API service for backend communication
        └── components/
            ├── TaskForm.jsx      # Task creation form with priority selector
            ├── TaskList.jsx      # Responsive task list with search & filter
            ├── TaskItem.jsx      # Task card with toggle, edit, and delete
            ├── ConfirmModal.jsx  # Deletion confirmation modal (Supplementary 2)
            ├── Toast.jsx         # Action toast notifications (Supplementary 3)
            └── StatsBar.jsx      # Live task metrics & counters
```

---

## 🚀 How to Run the Full-Stack Application

### 1. Prerequisites
- Node.js (v18+) & npm
- MongoDB (Running locally on default port `27017` or MongoDB Atlas URI in `.env`)

### 2. Install All Dependencies
```bash
# Install backend dependencies
npm install

# Install frontend dependencies
npm --prefix client install
```

### 3. Start Backend & Frontend Servers
You can run both servers simultaneously:

- **Terminal 1 (Backend Server):**
  ```bash
  npm run dev
  ```
  *Backend will run at: `http://localhost:5001`*

- **Terminal 2 (React Frontend):**
  ```bash
  npm run client
  ```
  *Frontend will run at: `http://localhost:5173`*

---

## 🎯 Supplementary Problems Implemented

### 1. Optimistic UI Updates on Task Creation
- When the user submits a new task via `TaskForm`, the app instantly renders the task with a temporary ID in the list before waiting for the network response.
- If the server responds with an error (e.g. database down, validation failure), the UI automatically rolls back and displays a red error toast.

### 2. Confirmation Dialog on Task Deletion (`ConfirmModal.jsx`)
- Prevents accidental deletions by prompting the user with a styled modal before executing `DELETE /tasks/:id`.

### 3. Real-Time Toast Notifications (`Toast.jsx`)
- Displays animated floating banners (Success 🟢 or Error 🔴) for create, update, and delete actions with automated dismiss timers.

---

## 💡 Key Questions & Viva Analysis

### 1. What changes are required on the backend (CORS) to allow the React dev server to call the Express API?
> **Answer:** Web browsers enforce the **Same-Origin Policy**, blocking client-side JavaScript from fetching resources from a different origin (e.g., origin `http://localhost:5173` calling `http://localhost:5001`). To resolve this, the backend installs and enables the `cors` package:
> ```javascript
> const cors = require('cors');
> app.use(cors());
> ```
> This sends `Access-Control-Allow-Origin: *` headers, instructing the browser to permit cross-origin HTTP requests from the React dev server.

### 2. Why should the UI re-fetch or update local state after a successful POST/PUT/DELETE rather than assuming success silently?
> **Answer:** 
> 1. **Server-Generated Fields:** The backend generates fields such as `_id`, `createdAt`, default values (e.g. `completed: false`), and triggers pre-save hooks (like string trimming).
> 2. **Single Source of Truth:** Updating state with the exact database response prevents client-server state drift, ensuring what the user sees in the UI strictly mirrors the MongoDB database.

### 3. What is the risk of not handling errors on write operations (POST/PUT/DELETE) the same way as read operations (GET)?
> **Answer:** If write operations fail silently without user feedback:
> - The user falsely assumes their data was persisted.
> - The UI shows phantom data until page refresh.
> - The user loses critical data with no notification or opportunity to retry.
