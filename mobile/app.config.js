/* ROW DEV, BESIDE THE STORE APP (owner, 2026-12-11: "have the row session set up a row dev"; the
 * flow: "try changes in ROW Dev, then publish the same code to production"). app.json is the store
 * app, as Apple has it. A build made with APP_VARIANT=dev (eas.json: the development and preview
 * profiles) is ROW Dev instead: its own bundle id, so it installs next to the store app rather than
 * over it; its own name and icon, so the two are told apart on the home screen. Everything else, the
 * runtime version and the update address included, is the store app's, so the same code reaches
 * both: ROW Dev on the preview channel, the store app on production. The URL scheme stays
 * `rowtember` (the site's sign-in hands back to rowtember://auth); each app's sign-in sheet
 * catches its own answer. iOS only: the Android package stays, since google-services.json names it. */
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== "dev") return config;
  return {
    ...config,
    name: "ROW Dev",
    ios: {
      ...config.ios,
      bundleIdentifier: "com.rowtember.app.dev",
      icon: "./assets/icon-dev.png",
    },
  };
};
