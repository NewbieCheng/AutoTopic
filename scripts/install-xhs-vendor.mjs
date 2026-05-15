import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const vendorDir = path.join(root, 'vendor');
const repoDir = path.join(vendorDir, 'XHS_ALL_IN_ONE');
const repoUrl = 'https://github.com/cv-cat/XHS_ALL_IN_ONE.git';
const commit = '4eb334fa7ee6c387a2966f2dcc6b89cfd8c0c678';

await fs.mkdir(vendorDir, { recursive: true });

try {
  await fs.access(path.join(repoDir, '.git'));
  run('git', ['-C', repoDir, 'fetch', '--depth', '1', 'origin', commit]);
} catch {
  run('git', ['clone', '--filter=blob:none', repoUrl, repoDir]);
}

run('git', ['-C', repoDir, 'checkout', commit]);
await fs.writeFile(
  path.join(vendorDir, 'XHS_ALL_IN_ONE_COMMIT.txt'),
  `${repoUrl}\nmaster commit: ${commit}\n`,
  'utf8'
);

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}`);
  }
}
