export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const videoUrl = req.query.url || (req.body && req.body.url);
  if (!videoUrl) {
    return res.status(400).json({ error: 'Link video wajib diisi' });
  }

  try {
    // Jalur 1: TikWM API (Khusus TikTok HD No Watermark)
    if (videoUrl.includes('tiktok.com')) {
      const tikRes = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(videoUrl)}&hd=1`);
      const tikData = await tikRes.json();
      if (tikData && tikData.code === 0 && tikData.data) {
        return res.status(200).json({
          success: true,
          platform: 'TikTok',
          title: tikData.data.title || 'TikTok Video',
          author: tikData.data.author?.nickname || '@creator',
          cover: tikData.data.cover,
          hdUrl: tikData.data.hdplay || tikData.data.play,
          sdUrl: tikData.data.play,
          audioUrl: tikData.data.music
        });
      }
    }

    // Jalur 2: Fallback Universal API (IG, YouTube, X, dll)
    const cobaltRes = await fetch('https://api.cobalt.tools/', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: videoUrl })
    });

    const cobaltData = await cobaltRes.json();
    if (cobaltData && cobaltData.url) {
      return res.status(200).json({
        success: true,
        platform: 'Media',
        title: 'Downloaded Media',
        author: 'Mori Server',
        cover: '',
        hdUrl: cobaltData.url,
        sdUrl: cobaltData.url,
        audioUrl: cobaltData.url
      });
    }

    return res.status(422).json({ error: 'Link tidak didukung atau video bersifat privat.' });
  } catch (err) {
    return res.status(500).json({ error: 'Server gagal memproses link: ' + err.message });
  }
          }
