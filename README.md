# Employee Management System

## Local development

Requirements: Node.js and an accessible MongoDB Atlas cluster.

1. If `server/.env` does not exist, copy `server/.env.example` to `server/.env`; otherwise edit the existing file.
2. Set `MONGO_URI` to the Atlas connection string.
3. Replace `JWT_SECRET` with a private random value at least 32 characters long.
4. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the seeded administrator. The password must be at least 8 characters. Do not commit `server/.env`.
5. In one terminal, start the API:

   ```powershell
   cd .\server
   npm.cmd run server
   ```

6. In a second terminal, start the client:

   ```powershell
   cd .\client
   npm.cmd run dev
   ```

7. Open the Vite URL shown in the client terminal. The API health check is `http://localhost:4000/api/health`.

The Admin portal uses the credentials configured in `server/.env`. Employees register themselves from the Employee portal, and each new registration waits for Admin or HR Manager approval before the employee can sign in. Approving a registration adds the employee to the directory; rejecting it prevents sign-in. Rejected applicants can submit a new registration with the same email. Employees choose their own passwords; Admins do not issue passwords. An existing Admin can promote an approved, active employee account to Admin from the employee directory; the promoted user must sign out and sign in through the Admin portal. The administrator must sign in once to initialize the HR demo data.

## Backend overview

- Authentication uses bcrypt password hashes and signed bearer tokens.
- Employee registration is pending by default; only Admin or HR Manager can approve or reject it.
- Only an existing Admin can promote an approved, active employee account to Admin; Admin registration is not public.
- Employee update and delete endpoints require an Admin or HR Manager role; approvals are handled through the registration review endpoints.
- The HR state API persists the current app modules in MongoDB. Employee accounts receive a restricted state view and can submit their own attendance and leave changes.
- The current app is a local university demo. Payroll calculations and several workflow rules still originate in the client state store; this setup is not intended for production HR or payroll data.
