export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const videoUrl = req.query.url || (req.body && req.body.url);
  if (!videoUrl) return res.status(400).json({ error: 'Link video wajib diisi' });

  try {
    // 1. TIKTOK (TikWM HD No Watermark - Langsung Simpan)
    if (videoUrl.includes('tiktok.com')) {
      const tikRes = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(videoUrl)}&hd=1`);
      const tikData = await tikRes.json();
      if (tikData && tikData.code === 0 && tikData.data) {
        return res.status(200).json({
          success: true,
          platform: 'TikTok',
          title: tikData.data.title || 'TikTok Video',
          cover: tikData.data.cover,
          hdUrl: tikData.data.hdplay || tikData.data.play,
          sdUrl: tikData.data.play,
          audioUrl: tikData.data.music
        });
      }
    }

    // 2. TWITTER / X (fxtwitter Direct MP4)
    if (videoUrl.includes('twitter.com') || videoUrl.includes('x.com')) {
      const tweetId = videoUrl.match(/status\/(\d+)/)?.[1];
      if (tweetId) {
        const fxRes = await fetch(`https://api.fxtwitter.com/status/${tweetId}`);
        const fxData = await fxRes.json();
        const vid = fxData?.tweet?.media?.videos?.[0];
        if (vid && vid.url) {
          return res.status(200).json({
            success: true,
            platform: 'Twitter / X',
            title: fxData.tweet.text?.slice(0, 45) || `X_${tweetId}`,
            cover: vid.thumbnail_url || '',
            hdUrl: vid.url,
            sdUrl: vid.url,
            audioUrl: vid.url
          });
        }
      }
    }

    // 3. INSTAGRAM (Bersihkan ?igsh= + Direct Bridge Fallback)
    if (videoUrl.includes('instagram.com')) {
      const cleanIg = videoUrl.split('?')[0];
      const shortcode = cleanIg.match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/)?.[2] || 'Reels';
      const bridgeUrl = `https://fastdl.app/en?url=${encodeURIComponent(cleanIg)}`;

      return res.status(200).json({
        success: true,
        platform: 'Instagram',
        title: `Instagram_${shortcode}`,
        cover: '',
        hdUrl: bridgeUrl,
        sdUrl: bridgeUrl,
        audioUrl: bridgeUrl
      });
    }

    return res.status(422).json({ error: 'Platform belum didukung.' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
}
