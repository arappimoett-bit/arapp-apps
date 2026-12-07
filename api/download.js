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
    // 1. TIKTOK (TikWM HD No Watermark)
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

    // 2. INSTAGRAM (Direct Embed + GraphQL + Meta Crawler Bypass)
    if (videoUrl.includes('instagram.com')) {
      const shortcodeMatch = videoUrl.match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
      const shortcode = shortcodeMatch ? shortcodeMatch[2] : null;

      if (!shortcode) {
        return res.status(400).json({ error: 'Format link Instagram tidak valid.' });
      }

      // Metode A: Instagram Public Embed Page (Paling stabil & jarang diblokir IP Vercel)
      try {
        const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
        const embedRes = await fetch(embedUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
          }
        });
        const html = await embedRes.text();

        // Ekstrak URL video MP4 dari JSON tersembunyi di halaman embed
        const videoUrlMatch = html.match(/"video_url":"([^"]+)"/) ||
                              html.match(/src="(https:\/\/[^"]+\.mp4[^"]*)"/);
        const coverMatch = html.match(/"display_url":"([^"]+)"/) ||
                           html.match(/class="EmbeddedMediaImage"[^>]+src="([^"]+)"/);
        const userMatch = html.match(/"username":"([^"]+)"/);

        if (videoUrlMatch && videoUrlMatch[1]) {
          const cleanVideo = JSON.parse(`"${videoUrlMatch[1]}"`).replace(/&amp;/g, '&');
          const cleanCover = coverMatch ? JSON.parse(`"${coverMatch[1]}"`).replace(/&amp;/g, '&') : '';
          return res.status(200).json({
            success: true,
            platform: 'Instagram',
            title: `Instagram_${shortcode}`,
            author: userMatch ? `@${userMatch[1]}` : '@instagram',
            cover: cleanCover,
            hdUrl: cleanVideo,
            sdUrl: cleanVideo,
            audioUrl: cleanVideo
          });
        }
      } catch (e) {}

      // Metode B: Instagram GraphQL API Endpoint
      try {
        const gqlParams = new URLSearchParams({
          av: '0',
          __d: 'www',
          __user: '0',
          __a: '1',
          dpr: '1',
          fb_api_caller_class: 'RelayModern',
          fb_api_req_friendly_name: 'PolarisPostActionLoadPostQueryQuery',
          variables: JSON.stringify({ shortcode }),
          doc_id: '10015901848480474'
        });

        const gqlRes = await fetch('https://www.instagram.com/api/graphql', {
          method: 'POST',
          headers: {
            'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-IG-App-ID': '936619743392459',
            'X-FB-LSD': 'AVqbxe3J_YA',
            'Sec-Fetch-Site': 'same-origin'
          },
          body: gqlParams.toString()
        });

        const gqlData = await gqlRes.json();
        const media = gqlData?.data?.xdt_shortcode_media;
        if (media && media.video_url) {
          return res.status(200).json({
            success: true,
            platform: 'Instagram',
            title: media.edge_media_to_caption?.edges?.[0]?.node?.text?.slice(0, 45) || `IG_${shortcode}`,
            author: media.owner?.username ? `@${media.owner.username}` : '@instagram',
            cover: media.display_url || '',
            hdUrl: media.video_url,
            sdUrl: media.video_url,
            audioUrl: media.video_url
          });
        }
      } catch (e) {}

      // Metode C: Meta Crawler OpenGraph Fallback
      try {
        const ogRes = await fetch(`https://www.instagram.com/reel/${shortcode}/`, {
          headers: {
            'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
          }
        });
        const ogHtml = await ogRes.text();
        const ogVideo = ogHtml.match(/property="og:video"\s+content="([^"]+)"/i) ||
                        ogHtml.match(/property="og:video:secure_url"\s+content="([^"]+)"/i);
        const ogImage = ogHtml.match(/property="og:image"\s+content="([^"]+)"/i);

        if (ogVideo && ogVideo[1]) {
          const finalUrl = ogVideo[1].replace(/&amp;/g, '&');
          return res.status(200).json({
            success: true,
            platform: 'Instagram',
            title: `Instagram_${shortcode}`,
            author: '@instagram',
            cover: ogImage ? ogImage[1].replace(/&amp;/g, '&') : '',
            hdUrl: finalUrl,
            sdUrl: finalUrl,
            audioUrl: finalUrl
          });
        }
      } catch (e) {}

      return res.status(422).json({ error: 'Reels gagal diambil (pastikan akun IG bersifat publik, bukan privat).' });
    }

    // 3. PLATFORM LAIN (X/Twitter via fxtwitter, dll)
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
            author: `@${fxData.tweet.author?.screen_name || 'user'}`,
            cover: vid.thumbnail_url || '',
            hdUrl: vid.url,
            sdUrl: vid.url,
            audioUrl: vid.url
          });
        }
      }
    }

    return res.status(422).json({ error: 'Platform belum didukung atau video bersifat privat.' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error: ' + err.message });
  }
          }
            
