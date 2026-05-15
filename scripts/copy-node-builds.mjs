import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const distNode = path.join(root, 'dist-node');
const distElectron = path.join(root, 'dist-electron');
const distCli = path.join(root, 'dist-cli');

await fs.mkdir(distElectron, { recursive: true });
await fs.mkdir(distCli, { recursive: true });

await copyIfExists(path.join(distNode, 'electron', 'main.js'), path.join(distElectron, 'main.js'));
await copyIfExists(path.join(distNode, 'electron', 'preload.js'), path.join(distElectron, 'preload.js'));
await copyIfExists(path.join(distNode, 'cli', 'cli.js'), path.join(distCli, 'cli.js'));
await copyDirIfExists(path.join(root, 'src', 'core', 'xhs', 'static'), path.join(distElectron, 'xhs', 'static'));
await copyDirIfExists(path.join(root, 'src', 'core', 'xhs', 'static'), path.join(distCli, 'xhs', 'static'));

try {
  await fs.chmod(path.join(distCli, 'cli.js'), 0o755);
} catch {
  // Windows does not need executable bits.
}

async function copyIfExists(from, to) {
  try {
    await fs.copyFile(from, to);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to copy ${from} to ${to}: ${message}`);
  }
}

async function copyDirIfExists(from, to) {
  try {
    await fs.cp(from, to, { recursive: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to copy ${from} to ${to}: ${message}`);
  }
}
