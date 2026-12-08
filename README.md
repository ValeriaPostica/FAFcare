# FAFCare

FAFCare is an application with:

- a React + Vite frontend;
- a Node.js + Express backend;
- a PostgreSQL database;
- authentication for patients, doctors, and administrators.

## 1. Setup
### Docker setup

Install and start [Docker Desktop](https://www.docker.com/products/docker-desktop/), then open PowerShell in the project root, the folder containing `docker-compose.yml`:

```powershell
docker compose up --build -d
```

Open [http://localhost:5174](http://localhost:5174).

The application uses this internal flow:

```text
browser -> frontend/Nginx -> backend/Express -> PostgreSQL
```

The frontend is available at port `5174`. Nginx is the only service published to the host; it forwards `/api` requests to the backend inside Docker. The backend and PostgreSQL are not exposed directly to the host.

For Docker, follow this section and skip steps 2–7: Compose initializes the schema and demo data automatically. Steps 2–7 describe running the backend and frontend natively against a PostgreSQL server on your machine.

#### Daily Docker workflow

You do not need to stop and start the containers every time. If Docker Desktop and the containers are still running, open [http://localhost:5174](http://localhost:5174). After restarting the computer or Docker Desktop, run:

```powershell
docker compose up -d
```

Use `--build` after changing a Dockerfile, `docker-compose.yml`, dependencies, Vite configuration, or source code included in the production image:

```powershell
docker compose up --build -d
```

#### Docker commands

```powershell
# check container status
docker compose ps

# follow logs from all services
docker compose logs -f

# follow only backend logs
docker compose logs -f backend

# stop containers and keep the database volume
docker compose down

# start existing containers again
docker compose up -d

# stop containers and delete the database volume
# use this only when you want a completely fresh database
docker compose down -v
docker compose up --build -d
```

`docker compose down` does not delete the PostgreSQL data. `docker compose down -v` deletes the local database volume, so the schema and demo data are recreated on the next startup.

Default Docker database credentials are:

```text
Database: fafcare
User: postgres
Password: postgres
PostgreSQL port: 5432 (internal to Docker; not published to the host)
Frontend URL: http://localhost:5174
```

Seeded demo accounts use unique deterministic demo passwords. The Compose defaults are suitable for local development only. Do not use them in production. To override them, create a root `.env` file next to `docker-compose.yml`:

```env
POSTGRES_PASSWORD=your-local-password
SEED_PASSWORD=your-demo-password
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:5174
ALLOW_TEST_OTP_RESPONSE=false
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
```

`JWT_SECRET` is mandatory for Docker startup and must be long, random, and private. Do not commit `.env` to Git.

Configure SMTP in this root `.env` for MFA email delivery. The test OTP response option is for local native development only and is not enabled in the production Docker image.

#### Docker troubleshooting

If a port is already in use, change the host side of the mapping in `docker-compose.yml`. For example, change `5174:80` to `5175:80`, then open `http://localhost:5175`.

If the frontend or API does not respond, inspect the logs:

```powershell
docker compose ps
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
```

If the database was created incorrectly or you need to reimport all demo data, recreate the volume:

```powershell
docker compose down -v
docker compose up --build -d
```

For native development only, install PostgreSQL and remember the password you choose for the `postgres` user. Keep the default port:

```text
5432
```

You do not need `psql` in your PATH if you use pgAdmin.

## 2. Create the PostgreSQL database (native setup)

### Recommended method: pgAdmin

1. Open **pgAdmin 4** from the Windows Start menu.
2. Enter the **Master Password**, if pgAdmin asks for it.
3. Expand **Servers** on the left.
4. Select the installed PostgreSQL server, for example **PostgreSQL 16**.
5. Enter the `postgres` password chosen during installation.
6. Right-click **Databases**.
7. Select **Create -> Database...**.
8. In the **Database** field, enter exactly:

```text
fafcare
```

9. Set **Owner** to `postgres`.
10. Click **Save**.

If no server is listed in pgAdmin:

1. Right-click **Servers** -> **Register** -> **Server...**.
2. In the **General** tab, set **Name** to `Local PostgreSQL`.
3. In the **Connection** tab, enter:

```text
Host name/address: localhost
Port: 5432
Maintenance database: postgres
Username: postgres
Password: your PostgreSQL password
```

4. Click **Save**, then create the `fafcare` database as described above.

## 3. Run the SQL schema

The schema creates the `users`, `patients`, `doctors`, `specialties`, `doctor_schedules`, `appointments`, `conversations`, `messages`, and `medical_records` tables. `conversations` and `messages` are reserved for future messaging; the current app does not seed or expose them through API routes.

In pgAdmin:

1. Right-click the `fafcare` database.
2. Select **Query Tool**.
3. Open `backend/src/config/schema.sql` in VS Code.
4. Copy the entire file.
5. Paste it into Query Tool.
6. Click **Execute** or press `F5`.
7. Confirm the success message, then refresh **Schemas -> public -> Tables**.

## 4. Configure the backend

Open a terminal in the project root and run:

```powershell
cd backend
npm install
copy .env.example .env
```

Open `backend/.env` and replace `YOUR_POSTGRES_PASSWORD` with your own PostgreSQL password. Every developer can use a different password because `.env` is local and is not committed:

```env
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/fafcare?sslmode=disable
PORT=5000
SEED_PASSWORD=Password123!
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=2h
CLIENT_URL=http://localhost:5173
ALLOW_TEST_OTP_RESPONSE=false
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
PGSSLMODE=disable
```

If your password contains URL characters such as `@`, `:`, `/`, or `#`, URL-encode them in `DATABASE_URL`. For example, `pa@ss` becomes `pa%40ss`. Do not commit `.env` to Git.

For MFA email delivery, configure the SMTP variables. With SMTP configured, the OTP is sent to
the user's email and is not returned by the API. For local native testing only, you may set
`ALLOW_TEST_OTP_RESPONSE=true` to receive the OTP in the API response; never enable this in production.

## 5. Import the CSV data

From the `backend` folder, run:

```powershell
node src/config/seed.js
```

The final output should be:

```text
Seed completed. Test password: Password123!
```

The seed script:

- reads the files from the `data` folder;
- inserts data in foreign-key order;
- creates users for patients and doctors;
- creates the administrator account;
- hashes passwords with `bcrypt`;
- assigns each seeded patient a unique deterministic demo password in the format `SEED_PASSWORD-<patient CSV id>-Patient!`;
- can be run again without duplicating the main records.

The current CSV files do not include blood type, allergies, or chronic conditions. For the demo environment, `seed.js` generates deterministic sample values for those fields for every patient. These values are test data, not real medical information, and existing non-empty values are preserved.

The conversations and messages tables are reserved for future messaging and are not populated by the seed script.

## 6. Start the backend

In a terminal, run:

```powershell
cd backend
npm run dev
```

For native setup, the backend should be available directly at:

```text
http://localhost:5000
```

In Docker, access the API through Nginx at `http://localhost:5174/api`; the backend port is not published to the host. For native setup, quickly verify it in a browser:

```text
http://localhost:5000/api/health
```

The expected response is:

```json
{"status":"ok"}
```

Keep this terminal open.

## 7. Start the frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the address shown by Vite, usually:

```text
http://localhost:5173
```

The frontend automatically calls the API at `http://localhost:5000/api`. To use a different backend address, create `frontend/.env` with:

```env
VITE_API_URL=http://localhost:5000/api
```

## 8. Test accounts

### Patient

```text
Email: tatiana.braga1@example.md
Password: Password123!-Patient-1!
```

Seeded patients use a unique password based on their CSV `id`. For example, patient `id=2` uses
`Password123!-Patient-2!`. After the password, the login flow requires a 6-digit MFA code. Configure SMTP to deliver the code.
For local native testing only, `ALLOW_TEST_OTP_RESPONSE=true` returns it in the API response. A
production deployment must deliver it through the configured email provider.
For local demo logins only, set `NODE_ENV=development` and `ALLOW_EXAMPLE_DOMAIN_MFA_BYPASS=true`
in the root `.env` for Docker or `backend/.env` for native development. This lets `@example.md` and
`@example.com` accounts sign in after password verification without an OTP; production always
requires MFA.

After signing in, you should see the patient dashboard, the patient's appointments, and the option to book an appointment.

### Doctor

```text
Email: doctor.1@fafcare.local
Password: Password123!-Doctor-1!
```

After signing in, you should see the doctor dashboard and the appointments assigned to that doctor.

Doctor emails are generated by the seed script in the format `doctor.N@fafcare.local`, where `N` is the doctor's ID from `doctors.csv`.

### Administrator

```text
Email: admin@fafcare.com
Password: Password123!-Admin!
```

After signing in, you should see the administrator dashboard with account and appointment summaries.

The administrator dashboard shows totals for all registered accounts and appointments. Upcoming
appointments are future pending or confirmed appointments; cancelled appointments are counted
separately. The accounts view lists active accounts. Administrators can search and filter both
views and confirm pending appointments. Confirmation does not change a doctor's schedule slot.

To test all roles, click **Log out** after each test and sign in with the next account.

## 9. Test booking as a patient

1. Sign in with the patient account.
2. Click **Book appointment**.
3. Select a medical specialty.
4. Select a doctor.
5. Choose a date and time.
6. Click **Confirm appointment**.
7. Open **Appointments** and verify the new appointment.

The appointment is sent through the API with `patient_id`, `doctor_id`, and `schedule_slot_id`, then saved in PostgreSQL.

## 10. Useful commands

```powershell
# backend
cd backend
npm install
npm run dev

# reimport the data
node src/config/seed.js

# frontend, in a second terminal
cd frontend
npm install
npm run dev

# verify the frontend build
npm run build
```

Ports used:

```text
Docker frontend/Nginx: 5174
Native frontend/Vite: 5173
Native backend API: 5000
Native PostgreSQL: 5432
```

In Docker, PostgreSQL and the backend use internal container ports `5432` and `5000`; only Nginx is published to the host.

## 11. Authorized live API security checks

### Postman

Import `postman/fafcare_render_security_collection.json` and
`postman/fafcare_render_environment.json`, then select **FAFcare Render Security Audit**.
Run only the **Read-only checks** folder first. For patient ownership tests, enter the dedicated
test patient's email and password as local Postman environment values, set `start_patient_login`
to `yes`, send **Patient login**,
and, if required, enter the emailed code as `patient_otp` and run **Verify MFA when required**.
Set `other_patient_id` to a different dedicated test patient's ID, then run the two patient
ownership requests in order. To test expiration, set `expired_jwt` to a genuinely expired token
signed by the deployment. Missing prerequisites cause those optional requests to be skipped.
The runner may show a skipped request without a response; that does not mean `base_url` was
lost. Check the Postman Console for the specific missing prerequisite. The first three requests
and the optional requests all use the same `base_url` environment variable. When email MFA is
required, send **Patient login** on its own. It clears any previously entered code and resets
`start_patient_login` to `no`. Enter the new
email code in `patient_otp`, then send **Verify MFA when required** within five minutes without
running login again. After verification, leave `start_patient_login` set to `no` so the runner
reuses the verified session for the ownership checks.

For missing MFA emails on Render, check the recipient's spam folder and the mail provider's
delivery logs. If using Brevo, configure `BREVO_API_KEY` and set `SMTP_FROM` to a verified sender
on the Render backend. Otherwise configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
`SMTP_PASSWORD`, and `SMTP_FROM` there (`SMTP_PASS` is also supported for existing setups).

The **Additional legacy security checks** folder includes input-validation and patient/admin
authorization checks. Its authenticated checks require the own-patient control to succeed.
The original collection's successful booking and medical-record creation tests are deliberately
excluded from the live collection; they modify data.

The optional appointment ownership request sends a cancellation. It can modify the appointment if
authorization is broken: only use an explicitly authorized disposable fixture, set its ID as
`other_appointment_id`, and set `allow_test_appointment_update` to `yes`. Leave it `no` otherwise.
Set `allow_otp_rate_test` to `yes` and run the OTP folder separately in Postman's Collection Runner.
It sends up to six invalid requests and can temporarily block others sharing the same rate-limit
bucket. The check passes if `429` occurs on any attempt; an early 429 confirms limiting is active,
but does not establish the exact threshold. If all six responses are 401, the check fails because
the limiter did not trigger within the expected window. If you stop the runner early, clear the
collection variable `otp_attempt` before retrying.
Do not share or commit tokens, credentials, OTPs, or unsanitized Postman exports.

### Node and ZAP

Run these checks only against a deployment you are authorized to test. The audit sends up to six
invalid OTP verification requests, which may temporarily rate-limit other users sharing your IP.
The JSON report in `reports` contains statuses and headers, not tokens or patient identifiers.

```powershell
$env:AUDIT_BASE_URL = 'https://your-backend.onrender.com'
node .\scripts\live-api-audit.mjs
```

For a patient ownership check, set `AUDIT_PATIENT_JWT`, `AUDIT_OWN_PATIENT_ID`, and
`AUDIT_OTHER_PATIENT_ID` in the terminal to values from dedicated test accounts. For the expiration
check, set `AUDIT_EXPIRED_JWT` to a genuinely expired token signed by the deployment. Never commit
these values. Without them, the checks are marked skipped. Appointment ownership testing also
requires dedicated fixtures and is not performed by this script.

To run the passive ZAP baseline and generate timestamped HTML, JSON, and PDF reports without
overwriting prior results, start Docker Desktop and run:

```powershell
.\scripts\zap-render-scan.ps1
```

ZAP baseline uses passive scanning and a spider, but still makes requests to the live service.
The script requires the ZAP and Pandoc Docker images, preserves ZAP's exit code (2 indicates
warnings), and does not suppress alerts from the old local scan. Use `-Target` to select another
authorized HTTPS origin. Review the reports before sharing them.
