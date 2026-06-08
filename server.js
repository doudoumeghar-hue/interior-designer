require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GOOGLE_AI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=${API_KEY}`;

app.use(express.json({ limit: '25mb' }));
app.use(express.static('public'));
fs.mkdirSync('uploads', { recursive: true });
app.use('/uploads', express.static('uploads'));

// ─── Prompt builder ────────────────────────────────────────────────────────────

function buildPrompt(options) {
  const styles = {
    scandinave:    'Scandinavian minimalist: light teak L-sofa with S armchairs, warm grey cushions, ornamental grasses in white planters, clean geometric lines',
    mediterraneen: 'Mediterranean Provençal: deep rattan corner sofa with terracotta and cobalt blue cushions, potted olive tree, lavender, bougainvillea on railings, warm Edison string lights',
    contemporain:  'Contemporary modern: sleek powder-coated aluminium and teak furniture with dark anthracite cushions, architectural ornamental plants, premium minimal design',
    industriel:    'Industrial chic: matte black aluminium furniture with teak slats, raw concrete planters, black bamboo grove, forest green accents',
    boheme:        'Bohemian eclectic: rattan furniture with colorful jewel-tone mix-and-match cushions, macramé throws, wildflowers, lush layered tropical plants',
    japandi:       'Japandi zen: minimalist dark walnut furniture, natural linen cushions, black bamboo, smooth river stones, meditative calm',
  };

  const colors = {
    neutre:     'warm white, greige, sand and natural wood tones',
    terracotta: 'warm terracotta, burnt sienna, dusty rose and cream',
    bleu:       'crisp white and cobalt blue Mediterranean tones with sandy accents',
    vert:       'forest green, sage, olive and warm earth tones',
    noir:       'matte black, dark charcoal and natural teak contrast',
    pastel:     'soft blush pink, powder blue, sage green pastels',
  };

  const furniture = {
    canape_l:      'an L-shaped sectional sofa with two S armchairs and a side extendable dining table',
    salon_complet: 'a complete lounge set: 3-seat sofa, two armchairs, coffee table, and a separate extendable dining table',
    table_haute:   'a tall outdoor bar table with four bar stools as the centrepiece',
    table_manger:  'a large extendable outdoor dining table with six matching chairs',
  };

  const extras = [];
  if (options.bbq)        extras.push('an outdoor BBQ grill station tucked in one corner');
  if (options.parasol)    extras.push('a large cantilever parasol providing shade');
  if (options.mur_vegetal) extras.push('lush artificial green wall panels covering the brick wall and around the French doors');
  if (options.rangement)  extras.push('a slim outdoor garden storage cabinet against the side privacy panel');
  if (options.plantes)    extras.push('natural potted flowering shrubs and ornamental grasses arranged in planters');
  if (options.eclairage)  extras.push('warm Edison string lights strung overhead and subtle floor lighting');

  const styleStr = styles[options.style] || styles.contemporain;
  const colorStr = colors[options.color] || colors.neutre;
  const furnitureStr = furniture[options.furniture] || furniture.canape_l;

  return `Transform this empty terrace into a fully furnished and styled outdoor living space. KEEP UNCHANGED: the grey tiled floor, all walls, French sliding glass doors, steel railings, dark grey privacy side panel, and all surrounding architecture — do NOT alter any structural elements.

Add ${furnitureStr} in ${styleStr} style. Color palette: ${colorStr}.${extras.length ? ' Also include: ' + extras.join(', ') + '.' : ''}

Style the result to look like a professional staged terrace shoot from an Architectural Digest outdoor feature. Beautiful natural daylight. Empty of people.`;
}

// ─── Generate endpoint ─────────────────────────────────────────────────────────

app.post('/api/generate', async (req, res) => {
  try {
    if (!API_KEY) return res.status(500).json({ error: 'Clé API non configurée.' });

    const { imageBase64, options = {} } = req.body;
    if (!imageBase64) return res.status(400).json({ error: 'Aucune image fournie.' });

    const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const imageData = match ? match[2] : imageBase64;

    const prompt = buildPrompt(options);

    const geminiRes = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [
          { inline_data: { mime_type: mimeType, data: imageData } },
          { text: prompt },
        ]}],
        generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
      }),
    });

    const data = await geminiRes.json();

    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({ error: data.error?.message || 'Erreur API Gemini.' });
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(p => p.inlineData);

    if (!imagePart) {
      const reason = data.candidates?.[0]?.finishReason;
      return res.status(500).json({ error: `Aucune image générée (${reason || 'raison inconnue'}).` });
    }

    const filename = `design_${Date.now()}.png`;
    const filepath = path.join('uploads', filename);
    fs.writeFileSync(filepath, Buffer.from(imagePart.inlineData.data, 'base64'));

    res.json({ imageUrl: `/uploads/${filename}`, prompt });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🌿 Terrace Designer → http://localhost:${PORT}\n`);
});
