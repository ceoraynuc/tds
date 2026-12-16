# TDS phone app

One Expo (React Native) codebase for iOS and Android. It uses native tabs (SF Symbols on iOS, Material on Android),
large-title navigation, haptics, a wallet-style pass with QR code, and the camera to check delegates in at the desk.

## Screens

- **Discover**: search, city filter, conferences starting soon, every open conference
- **Conference**: dates, seat price, seats left, venue, committees, schedule, reviews, save, register
- **Register**: delegate details, three committee choices in order, payment method, referral code, then the payment page
- **Passes**: one card per seat with its QR code; tap for the full pass
- **Inbox**: messages with the host or TDS team, and updates
- **Profile**: payments, saved conferences, help, settings, sign out, and **Check in** for host team members

## Run it

```bash
npm install
EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-address>:3000 npx expo start
```

Scan the QR code with Expo Go, or press `i` / `a` for a simulator. The website must be running (`npm run dev` in the repository root).
`EXPO_PUBLIC_DEMO=0` hides the one-tap demo sign-ins.

## Builds

- **Without any account**: the "Phone app builds" GitHub Action makes an Android APK and an iOS simulator app on GitHub's runners. Run it from the Actions tab and give it the website address.
- **For the stores**: `npx eas build --profile production --platform all`, then `npx eas submit`. This needs an Expo account, an Apple Developer account and a Google Play developer account, which only the owner can set up. Profiles are in `eas.json`; update `EXPO_PUBLIC_API_URL` there to the live address.

Bundle ID / package name: `pk.tds.app`. Deep links use the `tds://` scheme (payment returns land on `tds://payment/<id>`).
