import fs from 'node:fs';

const buildContent = fs.readFileSync('build.mjs', 'utf8');
const urlPattern = /https:\/\/[^\s"'`),>]+/g;
const urls = new Set(buildContent.match(urlPattern) || []);

const filteredUrls = Array.from(urls).filter((url) => {
  try {
    const { hostname } = new URL(url);
    return hostname.endsWith('refugesite.com') || hostname.endsWith('web.app');
  } catch {
    return false;
  }
});

const checks = filteredUrls.map(async (url) => {
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    const location = response.headers.get('location') || '';
    const ok = response.status === 200 && !location.includes('l.ink');
    return { row: `| ${url} | ${response.status} ${ok ? 'PASS' : 'FAIL'} | ${location} |`, ok };
  } catch (error) {
    return { row: `| ${url} | ERR FAIL | ${error.message} |`, ok: false };
  }
});

Promise.all(checks).then((results) => {
  console.log('| URL | Status | Location |');
  console.log('| --- | ------ | -------- |');
  for (const r of results) console.log(r.row);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
});
