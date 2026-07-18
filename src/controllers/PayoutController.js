
const AdvancePayoutService = require('../services/AdvancePayoutService');
const FinalPayoutService = require('../services/FinalPayoutService');
const PayoutRecoveryService = require('../services/PayoutRecoveryService');
const Withdrawal = require('../models/Withdrawal');
const User = require('../models/User');

class PayoutController {
  async processAdvancePayouts(req, res) {
    try {
      const service = new AdvancePayoutService();
      const result = await service.processAdvancePayouts();
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
  async calculateFinalPayout(req, res) {
    try {
      const { userId } = req.params;
      const service = new FinalPayoutService();
      const result = await service.calculateFinalPayout(userId);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  async recoverFailedPayout(req, res) {
    try {
      const { payoutId } = req.params;
      const service = new PayoutRecoveryService();
      const result = await service.recoverFailedPayout(payoutId);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  async withdraw(req, res) {
    try {
      const { userId, amount } = req.body;

      // Validate input
      if (!userId || !amount || amount <= 0) {
        return res.status(400).json({
          success: false,
          error: 'Invalid withdrawal request'
        });
      }

      const user = await User.findOne({ userId });
      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found'
        });
      }

      // Check 24-hour restriction
      if (user.lastWithdrawalAt) {
        const hoursSinceLastWithdrawal = (Date.now() - user.lastWithdrawalAt) / (1000 * 60 * 60);
        if (hoursSinceLastWithdrawal < 24) {
          return res.status(400).json({
            success: false,
            error: `Withdrawal restricted: Only one withdrawal every 24 hours. ${Math.ceil(24 - hoursSinceLastWithdrawal)} hours remaining`
          });
        }
      }

      // Check sufficient balance
      if (user.withdrawableBalance < amount) {
        return res.status(400).json({
          success: false,
          error: `Insufficient balance. Available: ${user.withdrawableBalance}`
        });
      }

      // Process withdrawal
      const withdrawal = new Withdrawal({
        userId,
        amount,
        status: 'processed'
      });

      user.withdrawableBalance -= amount;
      user.lastWithdrawalAt = new Date();
      
      await user.save();
      await withdrawal.save();

      res.status(200).json({
        success: true,
        data: {
          withdrawalId: withdrawal._id,
          amount,
          remainingBalance: user.withdrawableBalance,
          processedAt: new Date()
        }
      });

    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

module.exports = PayoutController;