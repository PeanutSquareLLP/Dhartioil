const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../apps/web/modules/themes/sas/data');

// App icons mapping (using clean local SVG / PNG icons)
const APP_ICONS = {
  'discuss': '/sas/knowledge-icons/Discuss.svg',
  'calendar-module-overview': '/sas/knowledge-icons/Calendar.svg',
  'dealers': '/sas/knowledge-icons/Dealers.svg',
  'crm-module-overview': '/sas/knowledge-icons/CRM.svg',
  'sample-request': '/sas/knowledge-icons/Sample-Request.png',
  'complaint': '/sas/knowledge-icons/Complaint.png',
  'activity': '/sas/knowledge-icons/Activity.svg',
  'sales': '/sas/knowledge-icons/Sales.svg',
  'purchase': '/sas/knowledge-icons/Purchase.svg',
  'inventory': '/sas/knowledge-icons/Inventory.svg',
  'accounting': '/sas/knowledge-icons/Invoicing-1.svg',
};

function decodeEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&#8230;/g, '...')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .trim();
}

function calculateReadingTime(text) {
  const words = text.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
  const minutes = Math.ceil(words / 200);
  return `${minutes} min read`;
}

function extractHeadings(html) {
  const headings = [];
  const regex = /<h([2-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match;
  let idx = 0;
  while ((match = regex.exec(html)) !== null) {
    const level = parseInt(match[1], 10);
    const rawText = decodeEntities(match[2].replace(/<[^>]+>/g, '').trim());
    if (rawText && !rawText.toLowerCase().includes('table of contents')) {
      const id = 'heading-' + idx + '-' + rawText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      headings.push({
        id,
        text: rawText,
        level,
      });
      idx++;
    }
  }
  return headings;
}

async function syncKnowledge() {
  console.log('🔄 Starting SAS Knowledge Base full sync...');

  // 1. Fetch Knowledge Apps
  console.log('Fetching Knowledge Apps taxonomy...');
  const appsRes = await fetch('https://sas.peanutsquare.com/wp-json/wp/v2/knowledge_app?per_page=100');
  const rawApps = await appsRes.json();
  const knowledgeApps = rawApps.map((a) => ({
    id: a.id,
    name: a.name,
    slug: a.slug,
    count: a.count,
    description: a.description || '',
    icon: APP_ICONS[a.slug] || '/sas/uploads/2024/11/CRM.svg',
  }));
  console.log(`✅ Loaded ${knowledgeApps.length} Knowledge Apps`);

  // 2. Fetch Knowledge Sections
  console.log('Fetching Knowledge Sections taxonomy...');
  const secRes = await fetch('https://sas.peanutsquare.com/wp-json/wp/v2/knowledge_section?per_page=100');
  const rawSec = await secRes.json();
  const knowledgeSections = rawSec.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    count: s.count,
    description: s.description || '',
  }));
  console.log(`✅ Loaded ${knowledgeSections.length} Knowledge Sections`);

  // 3. Fetch all Knowledge Articles
  console.log('Fetching Knowledge Articles from WP REST API...');
  let allArticles = [];
  let page = 1;
  while (true) {
    const res = await fetch(`https://sas.peanutsquare.com/wp-json/wp/v2/knowledge?per_page=100&page=${page}&_embed=1`);
    if (!res.ok) break;
    const items = await res.json();
    if (!Array.isArray(items) || items.length === 0) break;
    allArticles = allArticles.concat(items);
    if (items.length < 100) break;
    page++;
  }
  console.log(`✅ Loaded ${allArticles.length} Knowledge Articles`);

  // Build ID lookup maps
  const appMap = new Map(knowledgeApps.map((a) => [a.id, a]));
  const secMap = new Map(knowledgeSections.map((s) => [s.id, s]));

  // 4. Format knowledge articles
  const formattedArticles = allArticles.map((item) => {
    const title = decodeEntities(item.title?.rendered || item.slug);
    const content = item.content?.rendered || '';
    const excerpt = decodeEntities(item.excerpt?.rendered ? item.excerpt.rendered.replace(/<[^>]+>/g, '').trim() : '');

    const appIds = item.knowledge_app || [];
    const secIds = item.knowledge_section || [];

    const apps = appIds.map((id) => appMap.get(id)).filter(Boolean);
    const sections = secIds.map((id) => secMap.get(id)).filter(Boolean);

    const primaryApp = apps[0] || null;
    const primarySection = sections[0] || null;

    // Featured image
    let featuredImage = null;
    if (item._embedded?.['wp:featuredmedia']?.[0]?.source_url) {
      featuredImage = item._embedded['wp:featuredmedia'][0].source_url;
    }

    // Extract images from content
    const imgMatches = content.match(/<img[^>]+src=["']([^"']+)["']/gi) || [];
    const images = imgMatches.map((tag) => {
      const srcMatch = tag.match(/src=["']([^"']+)["']/i);
      return srcMatch ? srcMatch[1] : '';
    }).filter(Boolean);

    const headings = extractHeadings(content);
    const readingTime = calculateReadingTime(content);

    return {
      id: item.id,
      slug: item.slug,
      title,
      excerpt,
      content,
      featuredImage,
      images,
      apps,
      sections,
      primaryApp,
      primarySection,
      date: item.date,
      modified: item.modified,
      readingTime,
      headings,
    };
  });

  // Write JSON files
  fs.writeFileSync(path.join(DATA_DIR, 'raw-knowledge-apps.json'), JSON.stringify(knowledgeApps, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'raw-knowledge-sections.json'), JSON.stringify(knowledgeSections, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'raw-knowledge.json'), JSON.stringify(formattedArticles, null, 2));

  console.log('🎉 Successfully saved all knowledge data files to', DATA_DIR);
}

syncKnowledge().catch((err) => {
  console.error('❌ Error syncing knowledge base:', err);
  process.exit(1);
});
