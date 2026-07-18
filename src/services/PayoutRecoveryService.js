const Payout = require('../models/Payout');
const User = require('../models/User');

class PayoutRecoveryService {
  /**
   * Recover failed payout amount back to user's balance
   * @param {string} payoutId - ID of the failed payout
   */
  async recoverFailedPayout(payoutId) {
    const session = await Payout.startSession();
    session.startTransaction();

    try {
      const payout = await Payout.findById(payoutId).session(session);
      
      if (!payout) {
        throw new Error(`Payout ${payoutId} not found`);
      }

      // Check if payout is eligible for recovery
      const failedStatuses = ['failed', 'cancelled', 'rejected'];
      if (!failedStatuses.includes(payout.status)) {
        throw new Error(`Payout ${payoutId} is not in a recoverable state`);
      }

      // Check if already recovered
      if (payout.isRecovered) {
        throw new Error(`Payout ${payoutId} has already been recovered`);
      }

      // Check if payout type is valid for recovery
      if (payout.type === 'advance') {
        throw new Error('Advance payouts cannot be recovered');
      }

      // Get user
      const user = await User.findOne({ userId: payout.userId }).session(session);
      if (!user) {
        throw new Error(`User ${payout.userId} not found`);
      }

      // Credit amount back to user's withdrawable balance
      user.withdrawableBalance += payout.amount;
      await user.save({ session });

      // Mark payout as recovered
      payout.isRecovered = true;
      payout.recoveredAt = new Date();
      await payout.save({ session });

      // Create recovery payout record
      const recoveryPayout = new Payout({
        userId: payout.userId,
        saleIds: payout.saleIds,
        amount: payout.amount,
        type: 'recovery',
        status: 'completed',
        completedAt: new Date()
      });
      await recoveryPayout.save({ session });

      await session.commitTransaction();

      return {
        message: 'Failed payout recovered successfully',
        payoutId: payout._id,
        recoveredAmount: payout.amount,
        userId: payout.userId,
        updatedBalance: user.withdrawableBalance,
        recoveryPayoutId: recoveryPayout._id
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async recoverAllFailedPayouts() {
    const failedPayouts = await Payout.find({
      status: { $in: ['failed', 'cancelled', 'rejected'] },
      isRecovered: false
    });

    const results = [];

    for (const payout of failedPayouts) {
      try {
        const result = await this.recoverFailedPayout(payout._id);
        results.push(result);
      } catch (error) {
        results.push({
          payoutId: payout._id,
          error: error.message
        });
      }
    }

    return {
      message: 'Failed payout recovery process completed',
      results
    };
  }
}

module.exports = PayoutRecoveryService;