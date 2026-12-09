const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '../apps/web/public/sas/knowledge-icons');
if (!fs.existsSync(ICONS_DIR)) {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
}

async function fetchLiveIcons() {
  const res = await fetch('https://sas.peanutsquare.com/knowledge/');
  const html = await res.text();

  // Find all category / app card blocks
  console.log('--- Analyzing Knowledge Hub HTML ---');
  
  // Search for image URLs in the page
  const regex = /<img[^>]+src=["']([^"']+)["'][^>]*alt=["']([^"']*)["'][^>]*>|<img[^>]+alt=["']([^"']*)["'][^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match;
  const foundIcons = [];

  while ((match = regex.exec(html)) !== null) {
    const src = match[1] || match[4];
    const alt = match[2] || match[3] || '';
    if (src && (src.endsWith('.svg') || src.endsWith('.png') || src.endsWith('.jpg') || src.endsWith('.webp') || src.includes('uploads'))) {
      foundIcons.push({ src, alt });
    }
  }

  console.log('Found icons:', foundIcons);

  // Let's also check taxonomy metadata or download each image
  for (const item of foundIcons) {
    try {
      const url = item.src.startsWith('http') ? item.src : `https://sas.peanutsquare.com${item.src}`;
      const filename = path.basename(url.split('?')[0]);
      console.log(`Downloading ${url} -> ${filename}`);
      const imgRes = await fetch(url);
      if (imgRes.ok) {
        const buffer = Buffer.from(await imgRes.arrayBuffer());
        fs.writeFileSync(path.join(ICONS_DIR, filename), buffer);
        console.log(` Saved ${filename} (${buffer.length} bytes)`);
      }
    } catch (e) {
      console.error(`Failed to download ${item.src}:`, e.message);
    }
  }
}

fetchLiveIcons().catch(console.error);
