# CODEX dashboard setup

## Firebase Console — rules to paste

### Firestore Database → Rules

Paste the full contents of the repository file `firestore.rules`. It protects:
- `projects`: public read only for published projects; authenticated Owner/Admin/Editor writes; Owner/Admin deletes.
- `settings/portfolio`: public read; Owner/Admin writes.
- `analyticsEvents`: public clients may create validated, non-identifying visit events; only Owner/Admin can read; nobody can edit or delete events from the client.

### Storage → Rules

Paste the full contents of the repository file `storage.rules`. It allows public image reads, but only an authenticated user can upload to their own `project-images/{uid}/` folder. Uploads are limited to JPG, PNG, WEBP, AVIF or GIF and 5 MB. SVG uploads are blocked.

### Publish via Firebase CLI

From the repository root, select project `codex-dashboard-bd0b2` and run:

```bash
firebase use codex-dashboard-bd0b2
firebase deploy --only firestore:rules,storage
```

## App Check — important for analytics protection

The analytics collection accepts public create-only events so the public portfolio can count views and project-link clicks. Firestore Rules validate event shape, but cannot reliably stop automated spam on their own.

Before enforcing App Check:
1. Firebase Console → App Check → register the web app.
2. Choose reCAPTCHA v3 (or reCAPTCHA Enterprise) and configure the authorized portfolio and dashboard domains.
3. Add Firebase App Check initialization to both `portfolio-data.js` and `admin.js` using the generated public site key.
4. Test the portfolio and dashboard with App Check metrics first.
5. Then enable enforcement for Cloud Firestore and Cloud Storage.

Do not enable enforcement before adding the client initialization; otherwise legitimate clients may be blocked.

## Vercel — secure account creation

Set `FIREBASE_SERVICE_ACCOUNT_JSON` in Vercel Environment Variables to the full Firebase Admin service-account JSON. Mark it Sensitive. Never commit the JSON to GitHub or share it in chat.

`CODEX_OWNER_UID` must match the Owner Firebase Authentication UID. The account creation endpoint checks Owner identity, token revocation, recent authentication (10 minutes), and strong passwords.

## What the analytics counts mean

- Portfolio visitors are approximate unique browser IDs, not verified people.
- Per-project visitors count unique browsers that clicked the project link from the CODEX portfolio.
- These are outbound clicks, not actual visitor counts inside the external project websites. To measure each external site's real traffic, install a separate analytics tag on each site's own code or connect its analytics provider.
- Analytics starts counting after the updated Firestore rules are published. It is not retroactive.

## Notes

- Password changes require the current password and Firebase re-authentication.
- Dashboard inactivity timeout is client-side convenience, not a replacement for server-side authentication.
- The Owner UID is intentionally checked in both the API and Firestore rules. If the Owner account changes, update the UID in both places.
