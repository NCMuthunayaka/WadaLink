# WedaLink mobile app

Customer + provider app (Expo, TypeScript).

## Run with Expo Go and the local API

A physical phone cannot use `localhost` to reach the development computer. Both
the phone and computer must be on the same Wi-Fi network, and the API must
listen on the computer's network interface.

1. In `mobile`, optionally copy `.env.example` to `.env`. On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. The app detects the Expo development host for local API requests. If you
   need to set `EXPO_PUBLIC_API_URL` manually, use the computer's Wi-Fi IPv4
   address from `ipconfig`, for example
   `http://10.0.0.25:8000/api/v1`. Do not use `localhost` on a physical phone
   or a VirtualBox/VM adapter address such as `192.168.56.1`.

3. Start the backend from `backend` and bind it to all interfaces:

   ```powershell
   .\.venv\Scripts\Activate.ps1
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

   If Windows Firewall prompts, allow Python on the private network. Keep the
   backend process running.

4. On the phone, open `http://<YOUR_PC_WIFI_IP>:8000/health` in a browser. It
   should return a healthy response. If it does not, check the IP, Wi-Fi
   network, firewall, and backend bind address before trying the app.

5. In `mobile`, restart Expo so it reads the new environment values, then scan
   its QR code:

   ```powershell
   npm run start -- --clear
   ```

For an Android emulator instead of a physical phone, the host computer is
usually reachable at `10.0.2.2`; you can set that address in `.env` if needed.

## Build an APK for other devices

An APK includes `EXPO_PUBLIC_API_URL` and the Google OAuth client IDs from the
build environment. Do not use the development address (`10.0.2.2`, localhost,
or a computer's private Wi-Fi IP) for an APK shared across devices or networks.
Deploy the API at a public HTTPS URL first, set `EXPO_PUBLIC_API_URL` to that
URL ending in `/api/v1` in the EAS `preview` or `production` environment, and
build a new APK. The Expo config rejects a release build with a local, missing,
or non-HTTPS API URL.

For Google sign-in, register an Android OAuth client in Google Cloud Console
with package name `com.wedalink.mobile` and the SHA-1 fingerprint of the key
that signs the APK. Configure its client ID in
`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, and configure the matching allowed
audience on the backend as `GOOGLE_ANDROID_CLIENT_ID`. Keep
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `GOOGLE_WEB_CLIENT_ID` aligned as well.
If EAS signs the APK, use the fingerprint for the EAS Android build keystore.
Rebuild after changing these values.

## Maps and location

The request form lets customers pin the service location or use the device's
current location. To use Google map tiles in native builds, set
`GOOGLE_MAPS_API_KEY` in `mobile/.env` or the build environment. Restrict the
key to this app's Android/iOS identifiers and the required Maps SDKs; it is
embedded in the native app and must not be committed. Rebuild/reinstall the
native app after changing the key. Without it, the platform's default map and
GPS selection remain available. Location permission is requested only when
the user taps **Use my current location**.

## Image uploads

Request, equipment, and provider profile photos are uploaded to the API. The
backend stores files locally under `backend/media` by default (override with
`MEDIA_ROOT`). This directory is ignored by Git and should be persisted/backed
up for local deployments. Local filesystem storage is for development; use
durable private object storage before production deployment.
