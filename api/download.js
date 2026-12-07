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
    // 1. JALUR KHUSUS TIKTOK (TikWM HD No Watermark)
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

    // 2. JALUR KHUSUS INSTAGRAM (Reels / Post / Video)
    if (videoUrl.includes('instagram.com')) {
      // Bersihkan parameter tracking (?igsh=...) agar link bersih
      const cleanIgUrl = videoUrl.split('?')[0];

      // Jalur IG A: FastDL / SnapInsta Public Endpoint
      try {
        const igRes = await fetch('https://v3.igdownloader.app/api/ajaxSearch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: new URLSearchParams({ q: cleanIgUrl, t: 'media', lang: 'en' }).toString()
        });
        const igJson = await igRes.json();
        if (igJson && igJson.data) {
          const videoMatch = igJson.data.match(/href="(https:\/\/[^"]+\.mp4[^"]*)"/i) ||
                             igJson.data.match(/href="(https:\/\/d\.rapidcdn\.app[^"]+)"/i);
          const thumbMatch = igJson.data.match(/<img[^>]+src="([^"]+)"/i);

          if (videoMatch && videoMatch[1]) {
            const dlLink = videoMatch[1].replace(/&amp;/g, '&');
            return res.status(200).json({
              success: true,
              platform: 'Instagram',
              title: 'Instagram Reels',
              author: '@instagram',
              cover: thumbMatch ? thumbMatch[1].replace(/&amp;/g, '&') : '',
              hdUrl: dlLink,
              sdUrl: dlLink,
              audioUrl: dlLink
            });
          }
        }
      } catch (e) {
        // Lanjut ke jalur cadangan jika Jalur A gagal
      }

      // Jalur IG B: Cobalt Community Instance
      const cobaltInstances = [
        'https://cobalt-api.kwiatekmiki.com/',
        'https://api.cobalt.tools/'
      ];

      for (const endpoint of cobaltInstances) {
        try {
          const cRes = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'User-Agent': 'Mozilla/5.0'
            },
            body: JSON.stringify({ url: cleanIgUrl })
          });
          const cData = await cRes.json();
          if (cData && cData.url) {
            return res.status(200).json({
              success: true,
              platform: 'Instagram',
              title: 'Instagram Media',
              author: '@instagram',
              cover: '',
              hdUrl: cData.url,
              sdUrl: cData.url,
              audioUrl: cData.url
            });
          }
        } catch (e) {}
      }
    }

    // 3. JALUR UNIVERSAL (YouTube, X/Twitter, Threads, dll)
    const fallbackEndpoints = [
      'https://cobalt-api.kwiatekmiki.com/',
      'https://api.cobalt.tools/'
    ];

    for (const endpoint of fallbackEndpoints) {
      try {
        const univRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ url: videoUrl })
        });
        const univData = await univRes.json();
        if (univData && univData.url) {
          return res.status(200).json({
            success: true,
            platform: 'Media',
            title: 'Downloaded Media',
            author: 'Mori Server',
            cover: '',
            hdUrl: univData.url,
            sdUrl: univData.url,
            audioUrl: univData.url
          });
        }
      } catch (e) {}
    }

    return res.status(422).json({ error: 'Link tidak didukung, akun privat, atau server sedang sibuk.' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
        }
