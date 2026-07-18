const Sale = require('../models/Sale');

class ReconciliationService {
  async reconcileSales(reconciledSales) {
    try {
      const results = [];

      for (const item of reconciledSales) {
        const sale = await Sale.findById(item.saleId);
        
        if (!sale) {
          throw new Error(`Sale ${item.saleId} not found`);
        }

        if (sale.status !== 'pending') {
          throw new Error(`Sale ${item.saleId} already reconciled`);
        }

        sale.status = item.status;
        sale.reconciledAt = new Date();
        await sale.save();

        results.push({
          saleId: sale._id,
          userId: sale.userId,
          status: sale.status,
          earning: sale.earning,
          advancePaid: sale.advancePaid
        });
      }

      return {
        message: 'Sales reconciled successfully',
        reconciledSales: results
      };

    } catch (error) {
      throw error;
    }
  }
}

module.exports = ReconciliationService;