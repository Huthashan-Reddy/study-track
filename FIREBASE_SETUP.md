# Enable cross-device sync with Firebase

The app uses Firebase Authentication for login and Cloud Firestore for shared
topics and separate progress. Firestore listeners keep signed-in browsers up to
date as soon as the server receives a change.

## One-time Firebase setup

1. Create a Firebase project at https://console.firebase.google.com/.
2. Add a Web app to that project and copy its `apiKey`, `authDomain`,
   `projectId`, and `appId`.
3. In **Authentication → Sign-in method**, enable **Email/Password**.
4. In **Authentication → Users**, create exactly these two users:
   - Email `user1@studyduo.app` for the app username `SH`
   - Email `user2@studyduo.app` for the app username `HS`

   These email addresses are Firebase's internal account identifiers; people
   sign into the app using `SH` or `HS`. Set the account passwords in Firebase
   Authentication. The app does not create accounts or store passwords.
5. Create a **Cloud Firestore** database.
6. Publish the rules from [`firestore.rules`](./firestore.rules) in
   **Firestore → Rules**. Do not use test mode or public read/write rules.
7. Put the Firebase Web app values in `.env` (not `.env.example`). The local
   `.env` is ignored by Git; keep it that way.
8. From the project folder, install dependencies and start the app:

   ```sh
   npm install
   npm start
   ```

9. To use the app on both your laptop and phone, deploy it to a public URL. For
   Firebase Hosting, install the CLI and sign in:

   ```sh
   npm install --global firebase-tools
   firebase login
   firebase init hosting
   ```

   Select the existing Firebase project, use `build` as the public directory,
   and enable the single-page-app rewrite. If asked whether to overwrite
   `build/index.html`, choose **No**. Then build and deploy:

   ```sh
   npm run build
   firebase deploy --only hosting
   ```

   Open the deployed URL on both devices, and sign in as `SH` on one and
   `HS` on the other. A local development server on a laptop is not
   automatically reachable from a phone. If you use a custom domain, add it
   to **Authentication → Settings → Authorized domains**.

## Existing local data

When Firestore is first initialized, the app seeds it from the local browser
data of the first account that signs in. After that, Firestore is authoritative
and data is shared across devices. If each device has different unsynced local
changes, preserve/export the data you want before the first sign-in.

The Firebase Web config is public client configuration, not a server secret.
Firestore rules and the two pre-created Firebase Auth users protect the data.
Do not enable public account registration unless the security rules and account
model are deliberately redesigned.
