# QuikChex FastAPI Backend (`ELC_KANINFO` SQL Server)

This FastAPI service connects directly to your existing **`ELC_KANINFO`** Microsoft SQL Server database without altering any existing tables or schemas.

## Mapped Tables in `ELC_KANINFO`
- **Authentication & Roles**: `Login.Signup`, `Authentication.LoginDetails`, `Login.Users`, `dbo.auth_user`, `Login.UserInRole`, `Login.Roles`, `Config.UserRoleMapping`
- **Employees**: `ED.EmployeeMaster` (with `dbo.Employee` fallback)
- **Clients**: `Master.CompanyMaster` (`CompanyCode`, `CompanyText`, `IsActive`)
- **Projects**: `dbo.ProjectManagement_Projects`
- **Team Assignments**: `dbo.ProjectManagement_ProjectTeam`
- **Milestones**: `dbo.ProjectManagement_Milestones`
- **Tasks**: `dbo.ProjectManagement_Tasks`
- **Notifications**: `comman.NotificationAlert` (+ `/ws/notifications` WebSocket)

## Run Locally on Windows (Next to `localhost\MSSQLSERVER01`)

1. Install Python dependencies:
   ```bash
   cd backend
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Configure environment variables:
   ```bash
   copy .env.example .env
   ```
   Verify `MSSQL_SERVER=localhost\MSSQLSERVER01` and `MSSQL_DATABASE=ELC_KANINFO` in `.env` (and add your frontend origin to `CORS_ORIGINS` if running from a hosted URL).
3. Start FastAPI:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. Verify database connectivity:
   Open `http://localhost:8000/api/health`
5. Connect the React frontend:
   Set `VITE_API_BASE_URL=http://localhost:8000` (or your HTTPS tunnel URL if connecting from the cloud preview).
