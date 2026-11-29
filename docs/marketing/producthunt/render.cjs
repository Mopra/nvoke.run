// Renders the gallery frames to PNG. From the repo root:
//   apps/desktop/node_modules/.bin/electron docs/marketing/producthunt/render.cjs docs/marketing/producthunt/render.json
// render.json: { scale, theme, jobs: [{ url, out, w, h, ready?, delay?, show?, keepUA? }] }
/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, nativeTheme } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const jobsFile = path.resolve(process.argv[process.argv.length - 1]);
const spec = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
for (const j of spec.jobs) {
  j.out = path.resolve(path.dirname(jobsFile), j.out);
  if (!/^(https?|file):/.test(j.url)) {
    const [file, query] = j.url.split("?");
    j.url = pathToFileURL(path.resolve(path.dirname(jobsFile), file)).href + (query ? `?${query}` : "");
  }
}
app.commandLine.appendSwitch('force-device-scale-factor', String(spec.scale || 1));
app.commandLine.appendSwitch('hide-scrollbars');

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  nativeTheme.themeSource = spec.theme || 'light';
  for (const job of spec.jobs) {
    const win = new BrowserWindow({
      show: !!job.show,
      x: 20,
      y: 20,
      width: job.w,
      height: job.h,
      useContentSize: true,
      webPreferences: { sandbox: true, contextIsolation: true },
    });
    if (!job.keepUA) win.webContents.setUserAgent(win.webContents.getUserAgent().replace(/Electron\/\S+ /, ''));
    try {
      await win.loadURL(job.url);
    } catch (e) {
      console.log('load warn', job.url, e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (job.ready) {
      const r = await win.webContents.executeJavaScript(job.ready, true);
      if (r !== undefined) console.log('ready', path.basename(job.out), JSON.stringify(r).slice(0, 1200));
    }
    await new Promise((r) => setTimeout(r, job.delay ?? 600));
    const img = await win.webContents.capturePage();
    fs.mkdirSync(path.dirname(job.out), { recursive: true });
    fs.writeFileSync(job.out, img.toPNG());
    console.log('wrote', path.basename(job.out), img.getSize());
    win.destroy();
  }
  app.quit();
});
