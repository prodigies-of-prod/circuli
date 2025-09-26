const TrustScoreService = require('../services/trustScoreService');

const getMyTrustScore = async (req, res) => {
  try {
    const userId = req.user.id;
    const page = req.query.page || 1;
    const limit = req.query.limit || 50;

    const data = await TrustScoreService.getTrustScore(userId, page, limit);
    if (!data) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching trust score:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch trust score' });
  }
};

module.exports = {
  getMyTrustScore
};
