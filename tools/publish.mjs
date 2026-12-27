/* Publishes the project from this computer. Started by Publish.cmd.
   Order matters: keep this computer's changes, fetch newer updates from GitHub, then build and test the result, then push. */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, quiet) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' });
const git = (...a) => run('git', a).status === 0;
const ask = (...a) => (run('git', a, true).stdout || '').trim();
const stop = text => { console.log('\n' + text); process.exit(1); };
/* "Claude outputs" stays on this computer but never goes into the public project. It is left out after every add, so fetching cannot delete it either. */
const save = message => { if (!git('add', '-A')) stop('Git could not read the changes. Nothing was published.'); run('git', ['rm', '-r', '-q', '--cached', '--ignore-unmatch', 'Claude outputs'], true); if (ask('status', '--porcelain') && !git('commit', '-q', '-m', message)) stop('Git could not save the changes. Nothing was published.'); };

if (!existsSync(join(root, '.git'))) stop('This folder is not a Git repository yet. Follow "First time" in README.md once, then use this file.');
if (existsSync(join(root, '.git', 'rebase-merge')) || existsSync(join(root, '.git', 'rebase-apply'))) stop('An earlier update was left half done. Ask Claude to look at it. Nothing was published.');
const version = () => JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const message = process.argv.slice(2).join(' ').trim() || `Brilliant Chess ${version()}`;

save(message);

console.log('Fetching newer updates from GitHub...');
if (!git('pull', '--rebase')) {
  const clash = existsSync(join(root, '.git', 'rebase-merge')) || existsSync(join(root, '.git', 'rebase-apply'));
  if (clash) git('rebase', '--abort');
  stop(clash ? 'GitHub has a different version of the same files. Your files are unchanged and nothing was published. Ask Claude to sort it out.' : 'GitHub could not be reached. Nothing was published. Check the connection and try again.');
}

console.log('Building...');
if (run(process.execPath, [join('tools', 'build.mjs')]).status !== 0) stop('The build failed. Nothing was published.');
console.log('Testing...');
if (spawnSync('npm test', { cwd: root, shell: true, stdio: 'inherit' }).status !== 0) stop('Tests failed. Nothing was published.');
save(message);

if (!ask('log', '--oneline', '@{u}..HEAD')) { console.log('\nGitHub already has everything. There was nothing new to publish.'); process.exit(0); }
if (!git('push')) stop('The push failed. Read the message above.');
console.log('\nPublished. GitHub Pages needs a minute or two, then reopen the app twice.');
