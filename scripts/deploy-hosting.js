// Deploy only the hosting export. Keep the upstream key out of the repository,
// command line, mobile builds, shared EAS environments and deployment logs.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseEnv } = require('node:util');

const root = path.resolve(path.dirname(process.argv[1]), '..');
const projectId = 'a3babfaa-0348-4ccc-843a-c8a21a12e4c7';
const publicFiles = ['index.html', 'privacy.html', 'slate.css', 'support.html'];

class DeploymentError extends Error {}

function deploy() {
  process.umask(0o077);
  const { name, slug, owner, extra, version } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
  if (extra?.eas?.projectId !== projectId || owner !== 'kt-2102' || slug !== 'slate')
    throw new DeploymentError('Unexpected Expo project. Check app.json.');

  const env = { ...process.env };
  delete env.BALLDONTLIE_API_KEY;
  const build = spawnSync(process.execPath, ['scripts/build-hosting.js'], {
    env, cwd: root, stdio: 'inherit',
  });
  if (build.status !== 0) throw new DeploymentError('Hosting build failed.');

  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-deploy-'));
  try {
    const dist = path.join(stage, 'dist');
    fs.cpSync(path.join(root, 'dist', 'hosting'), dist, { recursive: true });
    const client = path.join(dist, 'client');
    const files = fs.readdirSync(client, { withFileTypes: true });
    if (files.length !== publicFiles.length || files.some(file => !file.isFile() || !publicFiles.includes(file.name)))
      throw new DeploymentError('Expected exactly the four approved Slate public assets.');

    const config = { expo: { name, slug, owner, version, extra: { eas: { projectId } } } };
    fs.writeFileSync(path.join(stage, 'app.json'), JSON.stringify(config));
    fs.copyFileSync(path.join(root, 'package.json'), path.join(stage, 'package.json'));
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(stage, 'node_modules'), 'dir');

    const source = path.join(os.homedir(), '.config', 'slate', 'server.env');
    const info = fs.lstatSync(source);
    if (!info.isFile() || (info.mode & 0o077) !== 0)
      throw new DeploymentError('Use a private regular server.env file with mode 0600.');
    const key = parseEnv(fs.readFileSync(source, 'utf8')).BALLDONTLIE_API_KEY;
    if (!key || !/^[A-Za-z0-9_.-]{8,256}$/.test(key))
      throw new DeploymentError('Missing or invalid server key.');
    for (const file of fs.readdirSync(dist, { recursive: true, withFileTypes: true })) {
      if (file.isDirectory()) continue;
      if (!file.isFile() || fs.readFileSync(path.join(file.parentPath, file.name)).includes(key))
        throw new DeploymentError('Unexpected file or embedded credential in hosting export.');
    }

    // Expo CLI reads .env.production when preparing the server manifest.
    // Redirect its temporary deployment tarballs into the same private folder.
    fs.writeFileSync(path.join(stage, '.env.production'), 'BALLDONTLIE_API_KEY=' + key + '\n', {
      mode: 0o600, flag: 'wx',
    });
    const result = spawnSync('eas', [
      'deploy', '--prod', '--alias', 'api', '--no-source-maps', '--non-interactive', '--dev-domain', 'slate-kodytakada',
    ], { cwd: stage, env: { ...env, TMPDIR: stage }, stdio: 'pipe' });
    // Never relay raw CLI output. Errors may include deployment tokens.
    if (result.status !== 0) throw new DeploymentError('Expo Hosting deployment failed. Check eas whoami and the Expo dashboard.');
    console.log('Verify the API at https://slate-kodytakada--api.expo.app/schedule');
    console.log('Verify the pages at https://slate-kodytakada.expo.app/privacy and https://slate-kodytakada.expo.app/support');
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

try {
  deploy();
} catch (error) {
  console.error(error instanceof DeploymentError ? error.message : 'Check the hosting files and private server configuration.');
  process.exitCode = 1;
}
