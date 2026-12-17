# WedaLink

AI Service Marketplace with Equipment Rental.

## Structure
- backend/  FastAPI REST API + WebSocket chat
- mobile/   React Native (Expo) app for customers and providers
- admin/    PHP web admin panel (WadaLink Control Center)
- ml/       model training workspace
- database/ schema + seed
- docs/

## Local media storage

The backend stores uploaded images in `backend/media` by default. Set
`MEDIA_ROOT` to an absolute path to change the location; the directory is
excluded from Git. These local files are for development and require persistent
storage and backups. Use durable private object storage for production.

## Initial admin account

The admin web app signs in through the backend and only accepts accounts with the `admin` role. To create the first administrator, set `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, and `ADMIN_BOOTSTRAP_PASSWORD` in the backend process environment or an uncommitted `backend/.env` file. Use a unique email and a 12-128 character password. From the `backend/` directory, run:

```powershell
python -m app.scripts.bootstrap_admin
```

The command never prints the password, does not promote existing customer/provider accounts, and is safe to repeat for an existing admin. Remove the bootstrap password from the environment after it completes.
