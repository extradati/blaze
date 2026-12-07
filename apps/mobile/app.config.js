// Builds on top of app.json. Picks dev or prod app identity from environment variables
// set by CI (see .github/workflows/android.yml and deploy-web.yml). Without them you get the dev app, so a local
// build never replaces the prod app on a phone.
//
//   APP_VARIANT        "production" -> "Blaze" (extradati.blaze); anything else -> "Blaze Dev"
//   APP_VERSION        version shown to users, e.g. "1.1.0" or "1.0.0-pr12+a1b2c3d"
//   APP_BUILD_NUMBER   Android versionCode; must go up with every build (android.yml run number + 100)

module.exports = ({ config }) => {
  const prod = process.env.APP_VARIANT === "production";
  const id = prod ? "extradati.blaze" : "extradati.blaze.dev";
  const buildNumber = Number(process.env.APP_BUILD_NUMBER) || undefined;

  return {
    ...config,
    name: prod ? "Blaze" : "Blaze Dev",
    scheme: prod ? "blaze" : "blaze-dev",
    version: process.env.APP_VERSION || config.version,
    ios: { ...config.ios, bundleIdentifier: id },
    android: { ...config.android, package: id, versionCode: buildNumber },
  };
};
