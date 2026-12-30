import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { writeWorker } from '../offline/build';

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
};

/** The built game on an address of its own, where a test publishes other versions and takes the network away. */
export class Site {
  private readonly folder = mkdtempSync(join(tmpdir(), 'carry-one-'));
  private server: Server | undefined;
  private port = 0;
  /** What was asked for since the last `forget`, without the address of the game. */
  asked: string[] = [];

  get address(): string {
    return `http://localhost:${this.port}/carry-one/`;
  }

  /** A version that says its name in the page, or that shows nothing. */
  publish(name: string, { isBroken = false } = {}): void {
    cpSync('dist', this.folder, { recursive: true, force: true });
    const assets = join(this.folder, 'assets');
    const built = readdirSync('dist/assets').find((file) => file.endsWith('.js')) as string;
    for (const file of readdirSync(assets)) if (file.endsWith('.js') && file !== built) rmSync(join(assets, file));
    const code = isBroken ? '' : readFileSync(join(assets, built), 'utf8');
    writeFileSync(join(assets, built), `document.documentElement.dataset.version = '${name}';\n${code}`);
    renameSync(join(assets, built), join(assets, `index-${name}.js`));
    const page = join(this.folder, 'index.html');
    writeFileSync(page, readFileSync(page, 'utf8').replace(built, `index-${name}.js`));
    writeWorker(this.folder);
  }

  /** As when the page of another version comes with the worker of this one. */
  damagePage(): void {
    const page = join(this.folder, 'index.html');
    writeFileSync(page, `${readFileSync(page, 'utf8')}<!-- another -->`);
  }

  publishWorker(code: string): void {
    writeFileSync(join(this.folder, 'sw.js'), code);
  }

  async open(): Promise<void> {
    this.server = createServer((request, response) => {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      const name = pathname.replace(/^\/carry-one\//, '') || 'index.html';
      this.asked.push(name);
      const file = join(this.folder, name);
      if (!pathname.startsWith('/carry-one/') || !existsSync(file)) return void response.writeHead(404).end();
      // As GitHub Pages does.
      response.writeHead(200, { 'content-type': types[extname(name)] ?? 'text/plain', 'cache-control': 'max-age=600' });
      response.end(readFileSync(file));
    });
    await new Promise<void>((resolve) => this.server?.listen(this.port, 'localhost', resolve));
    this.port = (this.server.address() as AddressInfo).port;
  }

  /** From here on nothing answers. */
  async close(): Promise<void> {
    this.server?.closeAllConnections();
    await new Promise((resolve) => (this.server === undefined ? resolve(null) : this.server.close(resolve)));
    this.server = undefined;
  }

  async remove(): Promise<void> {
    await this.close();
    rmSync(this.folder, { recursive: true });
  }
}
