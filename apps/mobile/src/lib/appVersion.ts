import Constants from "expo-constants";

// The version this build was made with (APP_VERSION from CI, see app.config.js), e.g. "1.1.0"
// or "1.0.1-next+b255331", so you can check which release a phone or the web site runs.
export const appVersion = Constants.expoConfig?.version ?? "";
