import { chromium } from 'playwright';
import fs from 'fs/promises';
import path from 'path';

async function scrape() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const baseUrl = 'https://quotes.toscrape.com/';

  console.log('Navigating to:', baseUrl);
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });

  const allQuotes = [];

  let pageIndex = 1;
  while (true) {
    console.log(`Scraping page ${pageIndex}...`);

    const quotesOnPage = await page.$$eval('.quote', (nodes) =>
      nodes.map((q) => ({
        text: q.querySelector('.text')?.innerText.trim() || '',
        author: q.querySelector('.author')?.innerText.trim() || '',
        tags: Array.from(q.querySelectorAll('.tags .tag')).map((t) =>
          t.innerText.trim()
        ),
      }))
    );

    allQuotes.push(...quotesOnPage);

    const nextButton = await page.$('.pager .next a');
    if (!nextButton) {
      break;
    }

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
      nextButton.click(),
    ]);

    pageIndex++;
  }

  console.log(`Total quotes collected: ${allQuotes.length}`);

  const header = ['Text', 'Author', 'Tags'];
  const rows = [header.join(',')];

  for (const q of allQuotes) {
    const textSafe = `"${q.text.replace(/"/g, '""')}"`;
    const authorSafe = `"${q.author.replace(/"/g, '""')}"`;
    const tagsSafe = `"${q.tags.join('|').replace(/"/g, '""')}"`;
    rows.push([textSafe, authorSafe, tagsSafe].join(','));
  }

  const csvContent = rows.join('\n');

  const outPath = path.join(process.cwd(), 'quotes_export.csv');
  await fs.writeFile(outPath, csvContent, 'utf8');

  console.log('Saved CSV to:', outPath);

  await browser.close();
}

scrape().catch((err) => {
  console.error('Error during scraping:', err);
  process.exit(1);
});
