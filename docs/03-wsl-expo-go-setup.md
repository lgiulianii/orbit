# WSL + Expo Go Setup (iPhone)

## Networking target
- Backend runs in WSL on `0.0.0.0:8000`.
- Expo runs in WSL on LAN mode.
- iPhone reaches both via Windows host LAN IP.

## 1. Run backend with LAN bind

```bash
cd backend
python scripts/run.py
```

Ensure `.env` has:
- `APP_HOST=0.0.0.0`

## 2. Run Expo in LAN mode

```bash
cd frontend
npm run start
```

## 3. Set API URL for iPhone reachability

`frontend/.env`

```env
EXPO_PUBLIC_API_BASE_URL=http://<WINDOWS_LAN_IP>:8000/api/v1
```

## 4. Firewall and WSL considerations
- Allow inbound TCP on 8000 and Expo ports (19000/19001/8081).
- Keep iPhone and host on same Wi-Fi subnet.
- If direct WSL access fails, use Windows portproxy:

```powershell
netsh interface portproxy add v4tov4 listenport=8000 listenaddress=0.0.0.0 connectport=8000 connectaddress=<WSL_IP>
```

## 5. iOS requirements
- Install Expo Go.
- Grant Local Network permission.
- Grant Location permissions when prompted.

## 6. Strict tracking stop policy
The app stops tracking immediately when app is backgrounded or terminated. This matches product decision #4.
