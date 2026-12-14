import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {cleanCompletedRepack, createRepack} from '../lib/repack-host.js';

const id = 'a'.repeat(32);

async function fixture(t) {
  const profile = await mkdtemp(join(tmpdir(), 'dsh-repack-test-'));
  t.after(() => rm(profile, {recursive: true, force: true}));
  const app = join(profile, 'Installed.app');
  const stage = join(profile, '.dsh-liquid-glass-repack');
  const candidate = join(stage, 'Installed.app');
  for (const dir of [app, candidate]) await mkdir(join(dir, 'Contents/Resources'), {recursive: true});
  await writeFile(join(stage, '.ready.json'), JSON.stringify({id, app}));
  await writeFile(join(candidate, 'Contents/Resources/dsh-liquid-glass-repack-id'), id);
  return {app, profile, stage, candidate};
}

test('keeps a pending directory after opening the old App or opening the staged copy directly', async t => {
  const {app, profile, stage, candidate} = await fixture(t);
  await cleanCompletedRepack({app, profile});
  await cleanCompletedRepack({app: candidate, profile});
  assert.ok(await readFile(join(stage, '.ready.json')));
  assert.deepEqual(await createRepack({app, profile}).status(), {phase: 'prepared', app});
});

test('cleans only after the exact replacement is opened from the recorded install path', async t => {
  const {app, profile, stage} = await fixture(t);
  const marker = join(app, 'Contents/Resources/dsh-liquid-glass-repack-id');
  await writeFile(marker, 'b'.repeat(32));
  await cleanCompletedRepack({app, profile});
  assert.ok(await readFile(join(stage, '.ready.json')));
  await writeFile(marker, id + '\n');
  await cleanCompletedRepack({app, profile});
  await assert.rejects(readFile(join(stage, '.ready.json')), {code: 'ENOENT'});
  assert.equal((await readFile(marker, 'utf8')).trim(), id);
  await cleanCompletedRepack({app, profile});
});

test('does not follow a symbolic staging directory when identifying completed work', async t => {
  const {app, profile, stage} = await fixture(t);
  await rm(stage, {recursive: true});
  const other = join(profile, 'other');
  await mkdir(other);
  await symlink(other, stage);
  await writeFile(join(other, '.ready.json'), JSON.stringify({id, app}));
  await writeFile(join(app, 'Contents/Resources/dsh-liquid-glass-repack-id'), id);
  await cleanCompletedRepack({app, profile});
  assert.ok(await readFile(join(other, '.ready.json')));
});

test('preload exposes native controls only in the primary application frame', async () => {
  const {runInNewContext} = await import('node:vm');
  const source = await readFile(new URL('../desktop/bridge.cjs', import.meta.url), 'utf8');
  for (const [isMainFrame, url, allowed] of [
    [true, 'dsh-app://app/', true],
    [false, 'dsh-app://app/', false],
    [true, 'dsh-app://shell/', false],
    [true, 'https://app/', false],
  ]) {
    const exposed = new Map();
    runInNewContext(source, {
      process: {isMainFrame}, location: new URL(url),
      require(name) {
        assert.equal(name, 'electron');
        return {
          contextBridge: {exposeInMainWorld: (key, value) => exposed.set(key, value)},
          ipcRenderer: {invoke: channel => channel},
        };
      },
    });
    assert.equal(exposed.has('dshGlassPilot'), allowed);
    if (allowed) assert.equal(exposed.get('dshGlassPilot').available(), 'dsh-glass-pilot:available');
  }
});

for (const embed of [false, true]) test(`pilot preserves profile migration with embedded plugins = ${embed}`, async t => {
  const {execFileSync} = await import('node:child_process');
  const {fileURLToPath} = await import('node:url');
  const script = fileURLToPath(new URL('../desktop/patch-pilot.mjs', import.meta.url));
  const root = await mkdtemp(join(tmpdir(), 'dsh-profile-patch-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const runtime = join(root, 'dsh/node_modules/@deepseek-ai');
  const cli = join(runtime, 'dsh/lib');
  const host = join(runtime, 'dsh-desktop-host/lib');
  const boot = join(runtime, 'dsh-app-boot/lib');
  const glass = join(root, 'dsh/node_modules/@local/dsh-liquid-glass');
  for (const dir of [cli, host, boot, glass, join(root, 'lib')]) await mkdir(dir, {recursive: true});
  await writeFile(join(runtime, 'dsh/package.json'), '{"dependencies":{}}');
  await writeFile(join(glass, 'package.json'), '{"version":"0.1.0"}');
  const selection = 'dropRetiredBundles(dir, migrateCuaBundle(dir, readProfileManifest(binName, dir), () => resolveBundleDir(binName, "@deepseek-ai/dsh-web-app", installAnchor, dir)))';
  await writeFile(join(boot, 'index.js'), `const bundles = ${selection}.dsh?.profile?.bundles ?? [];`);
  const version = JSON.parse(await readFile(new URL('../desktop/upstream.json', import.meta.url))).version;
  await writeFile(join(root, 'package.json'), JSON.stringify({version}));
  await writeFile(join(root, 'lib/main.js'), [
    'async function main() {',
    'if (app.isPackaged || process.env.DSH_DESKTOP_DEV_APP === "1") app.setAsDefaultProtocolClient("dsh");',
    'if (!enteredWorkspace && needsWelcome({applicationVersion: app.getVersion(),})) {}',
    '}',
  ].join('\n'));
  await writeFile(join(root, 'lib/preload-app.cjs'), '');
  await writeFile(join(host, 'index.js'), 'const profile = loadProfileDirectory("dsh", projectDir, installAnchor);');
  const entry = join(cli, 'profile-boot-differentHash.js');
  const extra = join(cli, 'profile-boot-ambiguous.js');
  await writeFile(entry, 'if (resolvedProfile !== void 0) writeFileSync(join(profile.dir, PROFILE_ROOT_FILENAME), PROFILE_ROOT_CONFIG);');
  await writeFile(extra, '');
  const patch = () => execFileSync(process.execPath, [script, root, String(embed)], {stdio: 'pipe'});
  assert.throws(patch, /exactly one Desktop profile-boot chunk/);
  await rm(extra);
  patch();
  const code = await readFile(join(boot, 'index.js'), 'utf8');
  assert.ok(code.includes(selection));
  assert.equal(code.includes('@local/dsh-liquid-glass'), embed);
  assert.match(await readFile(entry, 'utf8'), /!existsSync\(join\(profile.dir, PROFILE_ROOT_FILENAME\)\)/);
  assert.match(await readFile(join(root, 'lib/preload-app.cjs'), 'utf8'), /dshGlassPilot/);
  assert.equal(JSON.parse(await readFile(join(root, 'package.json'))).main, 'pilot/desktop.mjs');
});
