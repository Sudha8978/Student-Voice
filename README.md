# KIET Student Voice

KIET Student Voice is a Smart Campus Problem Management System and student feedback portal. Students can report campus issues, track complaint status, vote on common problems, and receive notifications, while management can monitor and resolve campus issues.

## Features

- Student registration and login
- Management login
- Submit campus problems
- View and solve problems
- Vote for problems
- Send feedback
- Campus updates and notifications

## Technology

- Frontend: React and Vite
- Backend: Flask
- Database: MySQL

## Requirements

- Node.js
- Python 3
- MySQL

## Setup

### 1. Configure the database

Create a MySQL database. The default database name is `kiet_student_voice`.

Create `backend/.env` and add:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=kiet_student_voice
JWT_SECRET_KEY=change-this-secret
```

### 2. Install backend packages

```powershell
cd backend
python -m pip install -r requirements.txt
```

### 3. Create the management account

```powershell
python create_management.py
```

### 4. Build the frontend

```powershell
cd ..\frotned
npm install
npm run build
```

### 5. Start the application

```powershell
cd ..\backend
python app.py
```

Open `http://127.0.0.1:5000` in the browser.

## Development

To run the frontend separately:

```powershell
cd frotned
npm run dev
```
