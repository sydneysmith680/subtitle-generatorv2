// api/enhance.js - Vercel Serverless Function
export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  // Handle preflight request
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { transcription, style } = req.body;

    if (!transcription || !Array.isArray(transcription)) {
      return res.status(400).json({ error: 'Invalid transcription data' });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ 
        error: 'ANTHROPIC_API_KEY not configured in Vercel environment variables' 
      });
    }

    console.log('Enhancing subtitles with style:', style);

    const stylePrompts = {
      bold_modern: 'Add strategic emojis and make text punchy for Instagram',
      minimal: 'Keep it clean and simple, minimal emojis',
      animated: 'Add exciting emojis and energetic language',
      neon: 'Add cool tech-themed emojis and modern slang',
      retro: 'Add retro emojis (🌈✨💫) and nostalgic vibes',
      emoji: 'Add LOTS of relevant emojis throughout'
    };

    const prompt = stylePrompts[style] || stylePrompts.bold_modern;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'content-type': 'application/json',
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages: [{
          role: 'user',
          content: `${prompt}. Keep the timing exactly the same. Return ONLY a JSON array:

${JSON.stringify(transcription)}

Return format: [{"start": 0.0, "end": 2.5, "text": "enhanced text with emojis"}]`
        }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Anthropic API error:', errorData);
      // Return original transcription as fallback
      return res.status(200).json({ enhanced: transcription });
    }

    const data = await response.json();
    const content = data.content[0].text;
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    
    if (jsonMatch) {
      const enhanced = JSON.parse(jsonMatch[0]);
      console.log('Enhancement complete');
      return res.status(200).json({ enhanced });
    } else {
      return res.status(200).json({ enhanced: transcription });
    }

  } catch (error) {
    console.error('Enhancement error:', error);
    // Return original transcription as fallback
    return res.status(200).json({ enhanced: req.body.transcription });
  }
}
