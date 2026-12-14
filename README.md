# RoleWeave – Career Intelligence & Opportunity Platform

RoleWeave is a full-stack career management and intelligence platform built with a React frontend, a Node.js + Express backend coordinator, a Python + FastAPI internal intelligence service, and MongoDB Atlas.

## Project Structure

```text
RoleWeave/
├── client/                # React + Vite + Tailwind CSS v4 + React Router + Axios
├── server/                # Node.js + Express API coordinator & Mongoose layer
├── intelligence-service/  # Python + FastAPI internal intelligence service
└── docs/                  # Architecture & milestone documentation
```

## Quick Start (Windows PowerShell)

### 1. Frontend (`client/`)

```powershell
cd client
npm install
npm run dev
```

### 2. Express Backend (`server/`)

```powershell
cd server
npm install
Copy-Item .env.example .env
# Set INTERNAL_SERVICE_TOKEN (and MONGODB_URI when available) in server\.env
npm run dev
```

### 3. FastAPI Intelligence Service (`intelligence-service/`)

```powershell
cd intelligence-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Set INTERNAL_SERVICE_TOKEN to match server\.env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Documentation

* [Backend Foundation Documentation](docs/backend-foundation.md)
