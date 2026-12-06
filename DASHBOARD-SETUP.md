# CODEX dashboard setup

## One-time Firebase setup

1. In Firebase Console, open **Storage → Get started** if Storage has not been initialized.
2. Publish the repository rules with Firebase CLI from the repository root:
   `firebase deploy --only firestore:rules,storage`
   The project must be selected as `codex-dashboard-bd0b2`.
3. In Firebase Console → Project settings → Service accounts, generate a private key for the Firebase Admin SDK. Keep this JSON private; never commit it or send it in chat.
4. In Vercel → Project Settings → Environment Variables, add:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: the entire service-account JSON as one value; mark it Sensitive and enable Production, Preview and Development.
   - `CODEX_OWNER_UID`: already configured from the Firebase Authentication user shown by the owner.
5. Redeploy the Vercel project after adding the service-account variable.

## Dashboard features

- Project image picker uploads images to Firebase Storage (5 MB maximum).
- Appearance preferences are saved in this browser.
- Portfolio settings are stored in Firestore at `settings/portfolio` and read by the public portfolio.
- Password changes re-authenticate the signed-in user before updating the password.
- Account creation is available only to the Owner through `/api/admin/users`; new accounts receive an `editor` or `admin` custom claim.

The Owner UID is intentionally checked in both the API and Firestore rules. If the primary Firebase Auth account is ever replaced, update the UID in `firestore.rules` and Vercel's `CODEX_OWNER_UID` environment variable together.
