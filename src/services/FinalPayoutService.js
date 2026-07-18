const Sale = require('../models/Sale');
const User = require('../models/User');
const Payout = require('../models/Payout');

class FinalPayoutService {
  async calculateFinalPayout(userId) {
    try {
      const sales = await Sale.find({
        userId,
        status: { $in: ['approved', 'rejected'] }
      });

      if (sales.length === 0) {
        return { userId, message: 'No reconciled sales found' };
      }

      let totalFinalPayout = 0;
      let totalAdvancePaid = 0;
      const saleDetails = [];

      for (const sale of sales) {
        const advancePaid = sale.advancePaid || 0;
        totalAdvancePaid += advancePaid;

        let finalAdjustment = 0;

        if (sale.status === 'approved') {
          finalAdjustment = sale.earning - advancePaid;
          totalFinalPayout += finalAdjustment;
        } else if (sale.status === 'rejected') {
          finalAdjustment = -advancePaid;
          totalFinalPayout += finalAdjustment;
        }

        sale.finalPayoutAmount = finalAdjustment;
        await sale.save();

        saleDetails.push({
          saleId: sale._id,
          earning: sale.earning,
          advancePaid: advancePaid,
          status: sale.status,
          finalAdjustment: finalAdjustment
        });
      }

      let user = await User.findOne({ userId });
      if (!user) {
        user = new User({ userId, withdrawableBalance: 0 });
        await user.save();
      }

      user.withdrawableBalance += totalFinalPayout;
      if (user.withdrawableBalance < 0) {
        user.withdrawableBalance = 0;
      }
      await user.save();

      const payout = new Payout({
        userId,
        saleIds: sales.map(s => s._id),
        amount: totalFinalPayout,
        type: 'final',
        status: 'completed',
        completedAt: new Date()
      });
      await payout.save();

      return {
        userId,
        totalFinalPayout,
        totalAdvancePaid,
        netPayout: totalFinalPayout,
        saleDetails,
        updatedBalance: user.withdrawableBalance,
        payoutId: payout._id
      };

    } catch (error) {
      throw error;
    }
  }
}

module.exports = FinalPayoutService;