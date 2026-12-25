import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  dedupeAndRankWebResults,
  extractCleanSearchQuery,
  parseGoogleNewsRssXml,
  parseSearxngHtmlResults,
  parseSearxngJsonResults,
  stripHtmlTags,
} from './webSearch.ts';

describe('open webSearch module', () => {
  it('strips double-escaped HTML entities cleanly without leaving raw markup tags', () => {
    assert.equal(stripHtmlTags('بيان &amp;lt;b&amp;gt;أحكام الصيام&amp;lt;/b&amp;gt; بالتفصيل'), 'بيان أحكام الصيام بالتفصيل');
  });

  it('parses SearXNG open-web HTML results across arbitrary domains', () => {
    const html = `
      <article class="result result-default category-general">
        <a href="https://ayatulkursi.org/arabic/" class="url_header"><div class="url_wrapper"><span>ayatulkursi.org</span></div></a>
        <h3><a href="https://ayatulkursi.org/arabic/" rel="noreferrer"><span class="highlight">آية الكرسي</span> والتفسير</a></h3>
        <p class="content">شرح وتفسير <span class="highlight">آية الكرسي</span> بالتفصيل</p>
      </article>
      <article class="result result-default category-general">
        <a href="https://www.islamweb.net/ar/fatwa/26873/" class="url_header"></a>
        <h3><a href="https://www.islamweb.net/ar/fatwa/26873/">شروط وجوب الصيام - إسلام ويب</a></h3>
        <p class="content">أولاً: البلوغ والعقل والإسلام والقدرة</p>
      </article>
    `;
    const parsed = parseSearxngHtmlResults(html);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].url, 'https://ayatulkursi.org/arabic/');
    assert.equal(parsed[0].title, 'آية الكرسي والتفسير');
    assert.equal(parsed[0].snippet, 'شرح وتفسير آية الكرسي بالتفصيل');
    assert.equal(parsed[1].url, 'https://www.islamweb.net/ar/fatwa/26873/');
  });

  it('parses SearXNG JSON and Google News RSS items cleanly', () => {
    const jsonParsed = parseSearxngJsonResults({
      results: [
        { url: 'https://dorar.net/tafseer/1', title: '<b>الدرر السنية</b>', content: 'موسوعة التفسير' },
      ],
    });
    assert.equal(jsonParsed.length, 1);
    assert.equal(jsonParsed[0].title, 'الدرر السنية');

    const newsXml = `<rss><channel><item><title>آخر أخبار التقنية - BBC</title><link>https://news.google.com/rss/articles/123</link><source url="https://www.bbc.com">BBC Arabic</source></item></channel></rss>`;
    const newsParsed = parseGoogleNewsRssXml(newsXml);
    assert.equal(newsParsed.length, 1);
    assert.equal(newsParsed[0].snippet, 'المصدر: BBC Arabic');
  });

  it('extracts concise real web queries from prompt-architect boilerplate', () => {
    const raw = `السياق الفعلي الحي للمستخدم الآن:\n- التاريخ الميلادي الفعلي الآن: 2026-12-21\nالمطلوب الآن:\n1) امسح الويب عن أبرز ما يحدث فعلياً في العالم اليوم`;
    const q = extractCleanSearchQuery(raw);
    assert.equal(q.includes('أخبار العالم اليوم'), true);
    assert.equal(q.includes('2026'), true);
  });

  it('deduplicates URLs and prioritizes diverse domains over single-site flooding', () => {
    const items = dedupeAndRankWebResults([
      { title: 'W1', url: 'https://example.com/1', snippet: 's1' },
      { title: 'W2', url: 'https://example.com/2', snippet: 's2' },
      { title: 'W3', url: 'https://example.com/3', snippet: 's3' },
      { title: 'W1 dup', url: 'https://example.com/1', snippet: 'dup' },
      { title: 'B', url: 'https://islamqa.info/ar/1', snippet: 's4' },
      { title: 'C', url: 'https://www.aljazeera.net/news', snippet: 's5' },
    ], 4);
    assert.equal(items.length, 4);
    assert.equal(items.some(x => x.url === 'https://islamqa.info/ar/1'), true);
    assert.equal(items.some(x => x.url === 'https://www.aljazeera.net/news'), true);
  });
});
