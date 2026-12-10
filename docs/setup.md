# LocalFix Local Setup Guide

## 1. Database Setup (MySQL)
Run the schema and seed SQL files in MySQL:
```sql
SOURCE database/schema.sql;
SOURCE database/seed.sql;
```

## 2. Backend (`server/`)
1. Copy `server/.env.example` to `server/.env` and fill in your MySQL credentials and `JWT_SECRET`.
2. Install dependencies and start the API server:
```bash
cd server
npm install
npm run dev
```
Health check: `http://localhost:5000/api/health`

## 3. Frontend (`client/`)
1. Install dependencies and start Vite:
```bash
cd client
npm install
npm run dev
```
App runs at `http://localhost:5173`.
