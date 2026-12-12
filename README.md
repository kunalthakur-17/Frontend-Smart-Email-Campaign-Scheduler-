# MailFlow Frontend (React + Vite + Tailwind CSS)

This folder is completely self-contained and runs the MailFlow web dashboard on `http://localhost:5173`.

---

## 1. Environment Configuration

By default, the frontend connects to the backend at `http://localhost:8000`.
To point it to a different backend URL, copy `.env.example` to `.env`:

```env
VITE_API_URL=http://localhost:8000
```

---

## 2. How to Start the Frontend

### Option A: Docker Mode
Make sure **Docker Desktop** is running, then from `frontend/`:
```powershell
.\start-docker.ps1
```
*(Or `docker compose up --build`)*

### Option B: Local Mode (Node.js / Vite)
From `frontend/`:
```powershell
npm install
.\start-local.ps1
```
*(Or `npm run dev -- --port 5173`)*

Open `http://localhost:5173` in your browser.

---

## 3. Production Build

```powershell
npm run build
```
The compiled bundle is written to `frontend/dist/`.
