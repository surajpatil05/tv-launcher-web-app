// Vercel function: YouTube RSS has no CORS headers, so the browser cannot read it directly.
const CHANNEL_ID = 'UCyoXW-Dse7fURq30EWl_CUA';

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&amp;/g, '&');

const isMovie = (title) => /full movie|dubbed movie|डब्ड मूवी/i.test(title);

module.exports = async function handler(req, res) {
  try {
    const feed = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`);
    if (!feed.ok) throw new Error(`YouTube ${feed.status}`);
    const xml = await feed.text();
    const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => ({
      id: entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1],
      title: decode(entry.match(/<title>(.*?)<\/title>/)?.[1] || ''),
      published: entry.match(/<published>(.*?)<\/published>/)?.[1],
    }))
      .filter((v) => v.id && !/#shorts/i.test(v.title))
      // Full movies first; the feed only holds the latest 15 uploads.
      .sort((a, b) => Number(isMovie(b.title)) - Number(isMovie(a.title)));
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ videos });
  } catch (error) {
    console.error(error);
    res.status(502).json({ videos: [] });
  }
};
