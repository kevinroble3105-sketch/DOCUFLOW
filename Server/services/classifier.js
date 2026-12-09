/**
 * Document auto-classification.
 *
 * 1) Keyword/phrase scoring classifier (pure JavaScript, always available).
 *    Each category has weighted phrases. Score = weight * (1 + ln(occurrences)).
 *    Confidence combines the winner's share of the total score with an
 *    evidence-strength factor, so a document with very little evidence gets
 *    a low confidence even if only one category matched.
 * 2) Optional AI classifier (Anthropic API) used when ANTHROPIC_API_KEY is set.
 *    Any failure falls back to the keyword classifier automatically.
 */
const CATEGORIES = {
  'Certificate of Enrollment': {
    'certificate of enrollment': 6, 'certificate of registration': 5, 'currently enrolled': 5,
    'is enrolled': 4, 'enrolled': 3, 'enrollment': 3, 'registration form': 3, 'official enrollment': 4,
    'school year': 1, 'semester': 1, 'academic year': 1
  },
  'Certificate of Grades': {
    'certificate of grades': 6, 'general weighted average': 5, 'grade point average': 4, 'report card': 4,
    'final grade': 3, 'grades': 3, 'gwa': 4, 'gpa': 3, 'midterm': 1, 'academic standing': 2, 'units': 1, 'subject': 1
  },
  'Transcript of Records (TOR)': {
    'transcript of records': 7, 'official transcript': 5, 'transcript': 4, 'honorable dismissal': 4,
    'credits earned': 3, 'cumulative': 2, 'tor': 2, 'date of admission': 2, 'basis of admission': 3
  },
  'Good Moral Certificate': {
    'good moral': 7, 'moral character': 5, 'character reference': 5, 'no derogatory': 4, 'conduct': 3,
    'disciplinary': 3, 'recommend': 2, 'testimonial': 2, 'behavior': 2, 'integrity': 1, 'character': 1
  },
  'Certificate of Graduation': {
    'certificate of graduation': 7, 'degree conferred': 5, 'completed the requirements': 4, 'graduated': 4,
    'graduation': 4, 'diploma': 4, 'commencement': 3, 'conferred': 3, 'cum laude': 3, 'with honors': 2, 'bachelor of': 2
  },
  'Certificate of Attendance': {
    'certificate of attendance': 7, 'attendance': 4, 'attended': 3, 'participated': 2, 'seminar': 2,
    'workshop': 2, 'days absent': 2, 'training': 1, 'present': 1
  }
};
const FALLBACK = 'Other Documents';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function keywordClassify(text) {
  const clean = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const scores = {};
  for (const [category, phrases] of Object.entries(CATEGORIES)) {
    let score = 0;
    for (const [phrase, weight] of Object.entries(phrases)) {
      const matches = clean.match(new RegExp(`\\b${esc(phrase)}\\b`, 'g'));
      if (matches) score += weight * (1 + Math.log(matches.length));
    }
    scores[category] = score;
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [best, bestScore] = ranked[0];
  const total = ranked.reduce((sum, [, s]) => sum + s, 0);

  if (bestScore < 3) {
    return { category: FALLBACK, confidence: total ? Math.min(30, Math.round(bestScore * 5)) : 0, method: 'keyword', alternatives: [] };
  }
  const share = bestScore / total;
  const strength = Math.min(1, bestScore / 12);
  return {
    category: best,
    confidence: Math.round(share * strength * 10000) / 100,
    method: 'keyword',
    alternatives: ranked.slice(1, 3).filter(([, s]) => s > 0).map(([name, s]) => ({ category: name, score: Math.round(s * 10) / 10 }))
  };
}

async function aiClassify(text) {
  const categories = [...Object.keys(CATEGORIES), FALLBACK];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 100,
      system: 'You classify school documents. Reply with ONLY a JSON object: {"category": <one of the allowed categories>, "confidence": <0-100>}.',
      messages: [{ role: 'user', content: `Allowed categories: ${JSON.stringify(categories)}\n\nDocument text:\n${text.slice(0, 6000)}` }]
    })
  });
  if (!res.ok) throw new Error(`AI API responded ${res.status}`);
  const data = await res.json();
  const parsed = JSON.parse((data.content?.[0]?.text || '').replace(/```json|```/g, '').trim());
  if (!categories.includes(parsed.category)) throw new Error('AI returned unknown category');
  return { category: parsed.category, confidence: Math.max(0, Math.min(100, Number(parsed.confidence) || 0)), method: 'ai', alternatives: [] };
}

async function classify(text) {
  if (process.env.ANTHROPIC_API_KEY && text && text.trim().length > 20) {
    try { return await aiClassify(text); } catch (e) { console.warn('AI classification failed, using keyword fallback:', e.message); }
  }
  return keywordClassify(text);
}

module.exports = { classify, keywordClassify, CATEGORIES, FALLBACK };