const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 6 * 1024 * 1024;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,200}$/;

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return '';
}

module.exports = async function mybakulImage(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const fileId = String((req.query && (req.query.id || req.query.fileId)) || '').trim();
  if (!FILE_ID_RE.test(fileId)) return res.status(400).json({ error: 'Invalid photo ID' });

  const candidates = [
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&authuser=0&confirm=t`
  ];

  let lastStatus = 502;
  for (const url of candidates) {
    try {
      const upstream = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          'User-Agent': 'Mozilla/5.0 (compatible; MyAnjemBakulImageProxy/1.0)'
        }
      });
      lastStatus = upstream.status;
      if (!upstream.ok) continue;

      const declaredType = String(upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const declaredLength = Number(upstream.headers.get('content-length') || 0);
      if (declaredLength > MAX_BYTES) return res.status(413).json({ error: 'Photo exceeds size limit' });

      const data = Buffer.from(await upstream.arrayBuffer());
      if (!data.length || data.length > MAX_BYTES) return res.status(413).json({ error: 'Photo exceeds size limit or is empty' });

      // Verify file signatures. Never relay Drive's HTML login/error pages as images.
      const imageType = detectImageType(data);
      if (!imageType || !ALLOWED_TYPES.has(imageType)) continue;
      if (declaredType && declaredType !== 'application/octet-stream' && !declaredType.startsWith('image/')) continue;

      res.setHeader('Content-Type', imageType);
      res.setHeader('Content-Length', String(data.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      if (req.method === 'HEAD') return res.status(200).end();
      return res.status(200).send(data);
    } catch (error) {
      // Try the second official Drive download URL if the first one fails.
    }
  }

  if (lastStatus === 404 || lastStatus === 403) {
    return res.status(lastStatus).json({ error: 'Foto tidak dapat diakses. Pastikan file profil dibagikan Anyone with the link — Viewer.' });
  }
  return res.status(502).json({ error: 'Google Drive tidak mengembalikan file gambar yang valid.' });
};
