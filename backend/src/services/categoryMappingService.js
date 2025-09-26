const db = require('../config/database');

/**
 * Map array of suggested category strings to an existing categories.id in DB.
 * Returns category id or null if no reasonable match.
 * Matching strategy:
 * 1) exact case-insensitive match
 * 2) substring match (suggested contains db category or db contains suggested)
 * 3) token overlap scoring (simple heuristic)
 */
async function mapCategoryToId(suggestedCategories = []) {
  try {
    if (!Array.isArray(suggestedCategories) || suggestedCategories.length === 0) return null;

    const rows = await db('categories').select('id', 'name');
    if (!rows || rows.length === 0) return null;

    const dbCats = rows.map(r => ({ id: r.id, name: r.name, lower: r.name.toLowerCase() }));

    // 1) exact match
    for (const s of suggestedCategories) {
      const low = s.toLowerCase();
      const found = dbCats.find(c => c.lower === low);
      if (found) return found.id;
    }

    // 2) substring match
    for (const s of suggestedCategories) {
      const low = s.toLowerCase();
      const found = dbCats.find(c => low.includes(c.lower) || c.lower.includes(low));
      if (found) return found.id;
    }

    // 3) token overlap scoring
    const tokenize = str => str.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const suggestionsTokens = suggestedCategories.map(s => tokenize(s));

    let best = { id: null, score: 0 };
    for (const dbc of dbCats) {
      const dbTokens = tokenize(dbc.name);
      let totalScore = 0;
      for (const toks of suggestionsTokens) {
        const overlap = toks.filter(t => dbTokens.includes(t)).length;
        totalScore += overlap;
      }
      if (totalScore > best.score) best = { id: dbc.id, score: totalScore };
    }

    return best.score > 0 ? best.id : null;
  } catch (error) {
    console.error('categoryMappingService error:', error.message || error);
    return null;
  }
}

module.exports = { mapCategoryToId };
