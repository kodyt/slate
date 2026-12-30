const app = require('../app.json').expo;
const bundleIdentifier = 'com.kodytakada.slate';
const productionUrls = {
  EXPO_PUBLIC_SCHEDULE_URL: 'https://slate-kodytakada--api.expo.app',
  EXPO_PUBLIC_PRIVACY_URL: 'https://slate-kodytakada.expo.app/privacy',
  EXPO_PUBLIC_SUPPORT_URL: 'https://slate-kodytakada.expo.app/support',
};

// Check exact public values so a valid but unrelated project or host cannot ship.
function validateReleaseConfig(env, projectId = app.extra?.eas?.projectId, owner = app.owner, slug = app.slug) {
  const errors = [];
  if (env.IOS_BUNDLE_IDENTIFIER !== bundleIdentifier)
    errors.push('IOS_BUNDLE_IDENTIFIER must be ' + bundleIdentifier + '.');
  if (projectId !== 'a3babfaa-0348-4ccc-843a-c8a21a12e4c7')
    errors.push('app.json extra.eas.projectId must match the personal Slate project.');
  if (owner !== 'kt-2102' || slug !== 'slate')
    errors.push('app.json owner and slug must match @kt-2102/slate.');
  for (const [name, expected] of Object.entries(productionUrls)) {
    if (env[name] !== expected) errors.push(name + ' must be ' + expected + '.');
  }
  if (Object.keys(env).some(key => /^EXPO_PUBLIC_.*(?:BALLDONTLIE|BDL_KEY|API_KEY|SECRET|TOKEN|PASSWORD|PRIVATE_KEY)/i.test(key) && env[key])) {
    errors.push('Remove credentials from EXPO_PUBLIC_ variables. Mobile bundles are public.');
  }
  return errors;
}

module.exports = { bundleIdentifier, validateReleaseConfig };

if (require.main === module) {
  const errors = validateReleaseConfig(process.env);
  if (errors.length) {
    console.error('Slate release configuration is incomplete.\n' + errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Release configuration matches @kt-2102/slate. Verify account ownership and public endpoints separately.');
  }
}
