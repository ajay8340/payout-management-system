const Sale = require('../models/Sale');
const Payout = require('../models/Payout');
const User = require('../models/User');

class AdvancePayoutService {
  async processAdvancePayouts() {
    try {
      const pendingSales = await Sale.find({
        status: 'pending',
        advancePaid: { $eq: 0 }
      });

      if (pendingSales.length === 0) {
        return { message: 'No pending sales eligible for advance payout' };
      }

      const salesByUser = this.groupSalesByUser(pendingSales);
      const results = [];

      for (const [userId, sales] of Object.entries(salesByUser)) {
        const totalEarnings = sales.reduce((sum, sale) => sum + sale.earning, 0);
        const advanceAmount = totalEarnings * 0.10;

        let user = await User.findOne({ userId });
        if (!user) {
          user = new User({ userId, withdrawableBalance: 0 });
          await user.save();
        }

        user.withdrawableBalance += advanceAmount;
        await user.save();

        for (const sale of sales) {
          sale.advancePaid = sale.earning * 0.10;
          sale.advancePaidAt = new Date();
          await sale.save();
        }

        const payout = new Payout({
          userId,
          saleIds: sales.map(s => s._id),
          amount: advanceAmount,
          type: 'advance',
          status: 'completed',
          completedAt: new Date()
        });
        await payout.save();

        results.push({
          userId,
          totalEarnings,
          advanceAmount,
          saleCount: sales.length,
          payoutId: payout._id
        });
      }

      return {
        message: 'Advance payouts processed successfully',
        results
      };

    } catch (error) {
      throw error;
    }
  }

  groupSalesByUser(sales) {
    return sales.reduce((acc, sale) => {
      if (!acc[sale.userId]) acc[sale.userId] = [];
      acc[sale.userId].push(sale);
      return acc;
    }, {});
  }
}

module.exports = AdvancePayoutService;