const db = require('../config/database');

class TrustScoreService {
  // Calculate or return stored trust score; for now we use stored value
  // Return stored trust score and paginated events
  static async getTrustScore(userId, page = 1, limit = 50) {
    const user = await db('users').where({ id: userId }).first();
    if (!user) return null;

    const parsedPage = Math.max(1, parseInt(String(page), 10) || 1);
    const parsedLimit = Math.max(1, Math.min(200, parseInt(String(limit), 10) || 50));
    const offset = (parsedPage - 1) * parsedLimit;

    // Total count for pagination
    const totalResult = await db('trust_score_events')
      .where({ user_id: userId })
      .count('* as count')
      .first();

    const total = Number(totalResult?.count || 0);

    const events = await db('trust_score_events')
      .where({ user_id: userId })
      .orderBy('created_at', 'desc')
      .limit(parsedLimit)
      .offset(offset);

    return {
      trust_score: user.trust_score ?? 50,
      events,
      pagination: {
        page: parsedPage,
        per_page: parsedLimit,
        total,
        total_pages: Math.ceil(total / parsedLimit)
      }
    };
  }

  // Apply an event (e.g., called from other parts of the system when rentals complete or disputes occur)
  static async applyEvent(userId, eventType, scoreChange, note = null) {
    // Create event
    await db('trust_score_events').insert({
      user_id: userId,
      event_type: eventType,
      score_change: scoreChange,
      note
    });

    // Update user's score with bounds [0,100]
    const user = await db('users').where({ id: userId }).first();
    if (!user) return null;

    let newScore = (user.trust_score ?? 50) + scoreChange;
    if (newScore > 100) newScore = 100;
    if (newScore < 0) newScore = 0;

    const [updatedUser] = await db('users')
      .where({ id: userId })
      .update({ trust_score: newScore })
      .returning('*');

    return updatedUser;
  }
}

module.exports = TrustScoreService;
