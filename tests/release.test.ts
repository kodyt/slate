import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateReleaseConfig } from '../scripts/release-config';
import { createRemoteProvider } from '../src/data/remote';

// Assert the intended public identity independently of the config. No network calls.
const projectId = 'a3babfaa-0348-4ccc-843a-c8a21a12e4c7';
const otherProject = '47720895-4295-4188-9e2e-0c3b08ffadc1';
const valid = {
  IOS_BUNDLE_IDENTIFIER: 'com.kodytakada.slate',
  EXPO_PUBLIC_SCHEDULE_URL: 'https://slate-kodytakada--api.expo.app',
  EXPO_PUBLIC_PRIVACY_URL: 'https://slate-kodytakada.expo.app/privacy',
  EXPO_PUBLIC_SUPPORT_URL: 'https://slate-kodytakada.expo.app/support',
} as const;

function rejectsField(key: keyof typeof valid, value: string | undefined) {
  const errors = validateReleaseConfig({ ...valid, [key]: value }, projectId);
  assert.ok(errors.some(message => message.includes(key)), `${key} should reject ${value}`);
  assert.ok(!errors.join(' ').includes('synthetic-secret'), 'Error leaked a configuration value');
}

test('release validation accepts an HTTPS schedule origin and public policy and support pages', () => {
  assert.deepEqual(validateReleaseConfig(valid), []);
  assert.doesNotThrow(() => createRemoteProvider(valid.EXPO_PUBLIC_SCHEDULE_URL));
});

test('otherwise valid identities and HTTPS endpoints from other projects are rejected', () => {
  rejectsField('IOS_BUNDLE_IDENTIFIER', 'com.slatefan.slate');
  assert.ok(validateReleaseConfig(valid, otherProject).length);
  rejectsField('EXPO_PUBLIC_SCHEDULE_URL', 'https://slatefan--api.expo.app');
  rejectsField('EXPO_PUBLIC_SCHEDULE_URL', valid.EXPO_PUBLIC_SCHEDULE_URL + '/schedule');
  rejectsField('EXPO_PUBLIC_PRIVACY_URL', 'https://slatefan.expo.app/privacy');
  rejectsField('EXPO_PUBLIC_SUPPORT_URL', 'https://slatefan.expo.app/support');
  rejectsField('EXPO_PUBLIC_PRIVACY_URL', valid.EXPO_PUBLIC_SUPPORT_URL);
  rejectsField('EXPO_PUBLIC_SUPPORT_URL', valid.EXPO_PUBLIC_PRIVACY_URL);
});

test('missing and blank inputs identify every required setting', () => {
  const errors = validateReleaseConfig({}, projectId);
  for (const key of Object.keys(valid) as (keyof typeof valid)[]) {
    assert.ok(errors.some(message => message.includes(key)));
    for (const missing of [undefined, '', '   ']) rejectsField(key, missing);
  }
});

test('release identities cannot be malformed or placeholders', () => {
  for (const id of ['slate', 'com..slate', 'com.sl ate.app', 'com.app_name.slate', 'com.example.slate', 'com.slatefan.*', 'local.slate.simulator']) {
    rejectsField('IOS_BUNDLE_IDENTIFIER', id);
  }
  for (const id of ['', 'not-a-uuid', '00000000-0000-0000-0000-000000000000', projectId + '-extra']) {
    assert.ok(validateReleaseConfig(valid, id).length);
  }
});

test('release URLs cannot point to development hosts, use plaintext or contain credentials', () => {
  for (const key of ['EXPO_PUBLIC_SCHEDULE_URL', 'EXPO_PUBLIC_PRIVACY_URL', 'EXPO_PUBLIC_SUPPORT_URL'] as const) {
    for (const url of [
      'http://slatefan.com', 'file:///tmp/slate', 'https://localhost:8787', 'https://127.1',
      'https://10.1.2.3', 'https://172.31.0.2:8787', 'https://192.168.1.10', 'https://[::1]',
      'https://mac.local', 'https://api.example.com', 'https://user:synthetic-secret@slatefan.com',
      'https://slatefan.com?key=synthetic-secret',
    ]) rejectsField(key, url);
  }
});

test('schedule config cannot pass a URL the mobile provider would reject or misroute', () => {
  for (const value of [
    '/schedule', 'https://api.slatefan.com/schedule', 'https://api.slatefan.com/path/..',
    'https:api.slatefan.com', 'https://api.slatefan.com#synthetic-secret', 'https://api.slatefan.com:65536',
  ]) rejectsField('EXPO_PUBLIC_SCHEDULE_URL', value);
});

test('the device uses Slate’s own schedule server and no Expo public credentials', () => {
  rejectsField('EXPO_PUBLIC_SCHEDULE_URL', 'https://api.balldontlie.io');
  for (const name of ['EXPO_PUBLIC_BALLDONTLIE_API_KEY', 'EXPO_PUBLIC_AUTH_TOKEN']) {
    const errors = validateReleaseConfig({ ...valid, [name]: 'synthetic-secret' }, projectId);
    assert.ok(errors.length);
    assert.ok(!errors.join(' ').includes('synthetic-secret'));
  }
});

// Use a clean process so local Expo credentials cannot influence guard tests.
function resolveApp(env: Record<string, string>, overrides = {}) {
  return spawnSync(process.execPath, ['-e', `
    const configure = require('./app.config.js');
    const app = require('./app.json').expo;
    Object.assign(app, ${JSON.stringify(overrides)});
    const config = configure({ config: app });
    console.log(JSON.stringify(config));
  `], { env: { NODE_ENV: 'production', ...env }, encoding: 'utf8' });
}

test('release resolution rejects an absent or incorrect personal project, slug or owner', () => {
  for (const overrides of [
    { owner: 'another-account' }, { owner: null }, { slug: 'other-app' },
    { extra: { eas: { projectId: otherProject } } }, { extra: {} },
  ]) {
    const result = resolveApp({ ...valid, SLATE_RELEASE: '1' }, overrides);
    assert.notEqual(result.status, 0, JSON.stringify(overrides));
    assert.match(result.stderr, /project|owner|slug/i);
  }
});

test('TestFlight builds use store distribution, remote build numbers and the release guard', () => {
  const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
  assert.equal(eas.cli.appVersionSource, 'remote');
  assert.equal(eas.submit.production.ios.ascAppId, '6853177635');
  assert.equal(eas.submit.production.ios.appleTeamId, 'LJ26R8H763');
  const profile = eas.build.production;
  assert.equal(profile.distribution, 'store');
  assert.equal(profile.environment, 'production');
  assert.equal(profile.env.SLATE_RELEASE, '1');
  assert.equal(profile.autoIncrement, true);
  assert.equal(profile.ios.buildConfiguration, 'Release');
  assert.ok(!profile.ios.simulator);
});

test('store and simulator profile flags cannot bypass the release guard', () => {
  for (const flag of ['EAS_BUILD_PROFILE', 'SLATE_RELEASE']) {
    const result = resolveApp({ [flag]: flag === 'EAS_BUILD_PROFILE' ? 'production' : '1',
      SLATE_SIMULATOR: '1', EXPO_PUBLIC_SCHEDULE_URL: 'https://synthetic-secret@slatefan.com' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /EXPO_PUBLIC_SCHEDULE_URL/);
    assert.doesNotMatch(result.stderr, /synthetic-secret/);
  }
  const simulator = resolveApp({ ...valid, EAS_BUILD_PROFILE: 'simulator' });
  assert.equal(simulator.status, 0, simulator.stderr);
  const preview = JSON.parse(simulator.stdout);
  assert.equal(preview.extra.simulatorDemo, true);
  assert.equal(preview.ios.bundleIdentifier, 'local.slate.simulator');
  const production = resolveApp({ ...valid, EAS_PROJECT_ID: 'untrusted', EAS_BUILD_PROFILE: 'production', SLATE_SIMULATOR: '1' });
  assert.equal(production.status, 0, production.stderr);
  const app = JSON.parse(production.stdout);
  assert.equal(app.extra.simulatorDemo, false);
  assert.equal(app.owner, 'kt-2102');
  assert.equal(app.slug, 'slate');
  assert.equal(app.extra.eas.projectId, projectId);
  assert.equal(app.ios.bundleIdentifier, valid.IOS_BUNDLE_IDENTIFIER);
  assert.equal(app.ios.appleTeamId, 'LJ26R8H763');
  assert.equal(preview.ios.appleTeamId, undefined);
  assert.notEqual(preview.ios.bundleIdentifier, app.ios.bundleIdentifier);
  assert.equal(app.ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads, false);
});

test('the EAS archive excludes Git history and local signing inputs', () => {
  const rules = readFileSync('.easignore', 'utf8').split(/\r?\n/);
  // The Git archiver checks the literal directory name before copying metadata.
  for (const rule of ['.git', '.env*', '*.p8', '*.p12', '*.mobileprovision', 'credentials.json', 'server/']) {
    assert.ok(rules.includes(rule), 'Missing EAS exclusion for ' + rule);
  }
});

test('widget bundles and shared groups are specific to the active app identity', () => {
  for (const [profile, id] of [
    ['simulator', 'local.slate.simulator'],
    ['production', valid.IOS_BUNDLE_IDENTIFIER],
  ]) {
    const result = resolveApp({ ...valid, EAS_BUILD_PROFILE: profile });
    assert.equal(result.status, 0, result.stderr);
    const config = JSON.parse(result.stdout);
    const widgets = config.plugins.find((plugin: unknown) =>
      Array.isArray(plugin) && plugin[0] === 'expo-widgets');
    assert.ok(widgets);
    assert.equal(widgets[1].bundleIdentifier, id + '.widgets');
    assert.equal(widgets[1].groupIdentifier, 'group.' + id);
    assert.equal(widgets[1].enablePushNotifications, false);
    assert.equal(widgets[1].widgets[0].name, 'SlateNextGame');
    assert.deepEqual(widgets[1].widgets[0].ios.supportedFamilies, ['systemSmall', 'systemMedium']);
  }
});
