
const ReconciliationService = require('../services/ReconciliationService');
const Sale = require('../models/Sale');

class AdminController {
  
  async reconcileSales(req, res) {
    try {
      const { sales } = req.body;
      
      if (!sales || !Array.isArray(sales)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid request: sales array required'
        });
      }

      // Validate each sale
      for (const item of sales) {
        if (!item.saleId || !['approved', 'rejected'].includes(item.status)) {
          return res.status(400).json({
            success: false,
            error: `Invalid status for sale ${item.saleId}`
          });
        }
      }

      const service = new ReconciliationService();
      const result = await service.reconcileSales(sales);
      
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

  
  async getSales(req, res) {
    try {
      const { userId, status } = req.query;
      const filter = {};
      
      if (userId) filter.userId = userId;
      if (status) filter.status = status;

      const sales = await Sale.find(filter)
        .sort({ createdAt: -1 })
        .limit(100);

      res.status(200).json({
        success: true,
        data: sales
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

module.exports = AdminController;