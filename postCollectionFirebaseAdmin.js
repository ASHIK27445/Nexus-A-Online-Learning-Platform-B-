const admin = require("firebase-admin");
const fs = require("node:fs");

function initializeFirebaseAdminAuth() {
  if (admin.apps.length) return admin.auth();

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  if (serviceAccountJson) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(serviceAccountJson);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON.");
    }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  } else if (serviceAccountPath) {
    if (!fs.existsSync(serviceAccountPath)) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_PATH does not point to a readable file.");
    }
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
    } catch {
      throw new Error("The Firebase service-account file must contain valid JSON.");
    }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    admin.initializeApp({ credential: admin.credential.applicationDefault() });
  } else {
    return null;
  }

  return admin.auth();
}

module.exports = { initializeFirebaseAdminAuth };
