const { bundleIdentifier, validateReleaseConfig } = require('./scripts/release-config');

module.exports = ({ config }) => {
  const env = process.env;
  const release = env.EAS_BUILD_PROFILE === 'production' || env.SLATE_RELEASE === '1';
  const simulator = !release && (env.EAS_BUILD_PROFILE === 'simulator' || env.SLATE_SIMULATOR === '1');
  if (release) {
    const errors = validateReleaseConfig(
      env, config.extra?.eas?.projectId ?? '', config.owner ?? '', config.slug ?? '',
    );
    if (errors.length) throw new Error(errors.join('\n'));
  }

  const appId = simulator ? 'local.slate.simulator' : bundleIdentifier;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['expo-widgets', {
        bundleIdentifier: appId + '.widgets',
        groupIdentifier: 'group.' + appId,
        enablePushNotifications: false,
        widgets: [{
          name: 'SlateNextGame',
          displayName: 'Next game',
          description: 'See the next tipoff, with your favorite teams first.',
          ios: { initialLayout: './src/widgets/layouts.tsx', supportedFamilies: ['systemSmall', 'systemMedium'] },
        }],
      }],
    ],
    ios: {
      ...config.ios,
      bundleIdentifier: appId,
      ...(release && {
        appleTeamId: 'LJ26R8H763',
        infoPlist: {
          ...config.ios?.infoPlist,
          NSAppTransportSecurity: {
            NSAllowsArbitraryLoads: false,
            NSAllowsLocalNetworking: false,
          },
        },
      }),
    },
    extra: {
      ...config.extra,
      simulatorDemo: simulator,
    },
  };
};
