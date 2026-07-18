// tests/payout.test.js
const mongoose = require('mongoose');
const { expect } = require('chai');
const AdvancePayoutService = require('../src/services/AdvancePayoutService');
const FinalPayoutService = require('../src/services/FinalPayoutService');
const ReconciliationService = require('../src/services/ReconciliationService');
const PayoutRecoveryService = require('../src/services/PayoutRecoveryService');
const User = require('../src/models/User');
const Sale = require('../src/models/Sale');
const Payout = require('../src/models/Payout');

describe('Payout Management System', () => {
  before(async () => {
    await mongoose.connect('mongodb://localhost:27017/payout_test');
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Sale.deleteMany({});
    await Payout.deleteMany({});
  });

  describe('Advance Payout Service', () => {
    it('should process advance payouts correctly', async () => {
      // Create test user
      const user = new User({ userId: 'john_doe', withdrawableBalance: 0 });
      await user.save();

      // Create test sales
      const sales = [
        new Sale({ userId: 'john_doe', brand: 'brand_1', earning: 40, status: 'pending' }),
        new Sale({ userId: 'john_doe', brand: 'brand_1', earning: 40, status: 'pending' })
      ];
      await Sale.insertMany(sales);

      // Process advance payouts
      const service = new AdvancePayoutService();
      const result = await service.processAdvancePayouts();

      // Verify
      expect(result.results).to.have.length(1);
      expect(result.results[0].advanceAmount).to.equal(8); // 10% of 80

      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(8);

      const updatedSales = await Sale.find({ userId: 'john_doe' });
      updatedSales.forEach(sale => {
        expect(sale.advancePaid).to.equal(4);
        expect(sale.advancePaidAt).to.not.be.null;
      });
    });

    it('should not process advance payout twice for same sale', async () => {
      const user = new User({ userId: 'john_doe', withdrawableBalance: 0 });
      await user.save();

      const sale = new Sale({ userId: 'john_doe', brand: 'brand_1', earning: 100, status: 'pending' });
      await sale.save();

      const service = new AdvancePayoutService();
      
      // First run
      await service.processAdvancePayouts();
      
      // Second run
      const result = await service.processAdvancePayouts();
      
      expect(result.message).to.include('No pending sales eligible');
      
      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(10); // Only once
    });
  });

  describe('Reconciliation Service', () => {
    it('should reconcile sales to approved or rejected', async () => {
      const user = new User({ userId: 'john_doe' });
      await user.save();

      const sale = new Sale({ 
        userId: 'john_doe', 
        brand: 'brand_1', 
        earning: 100, 
        status: 'pending' 
      });
      await sale.save();

      const service = new ReconciliationService();
      const result = await service.reconcileSales([
        { saleId: sale._id, status: 'approved' }
      ]);

      expect(result.reconciledSales).to.have.length(1);
      expect(result.reconciledSales[0].status).to.equal('approved');
      
      const updatedSale = await Sale.findById(sale._id);
      expect(updatedSale.status).to.equal('approved');
      expect(updatedSale.reconciledAt).to.not.be.null;
    });
  });

  describe('Final Payout Service', () => {
    it('should calculate final payout correctly for approved sale', async () => {
      const user = new User({ userId: 'john_doe', withdrawableBalance: 0 });
      await user.save();

      const sale = new Sale({
        userId: 'john_doe',
        brand: 'brand_1',
        earning: 30,
        status: 'pending'
      });
      await sale.save();

      // Process advance
      const advanceService = new AdvancePayoutService();
      await advanceService.processAdvancePayouts();

      // Reconcile as approved
      const reconcileService = new ReconciliationService();
      await reconcileService.reconcileSales([
        { saleId: sale._id, status: 'approved' }
      ]);

      // Calculate final payout
      const finalService = new FinalPayoutService();
      const result = await finalService.calculateFinalPayout('john_doe');

      expect(result.totalFinalPayout).to.equal(27); // 30 - 3
      expect(result.totalAdvancePaid).to.equal(3);
      
      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(27);
    });

    it('should adjust for rejected sale', async () => {
      const user = new User({ userId: 'john_doe', withdrawableBalance: 0 });
      await user.save();

      const sale = new Sale({
        userId: 'john_doe',
        brand: 'brand_1',
        earning: 50,
        status: 'pending'
      });
      await sale.save();

      // Process advance
      const advanceService = new AdvancePayoutService();
      await advanceService.processAdvancePayouts();

      // Reconcile as rejected
      const reconcileService = new ReconciliationService();
      await reconcileService.reconcileSales([
        { saleId: sale._id, status: 'rejected' }
      ]);

      // Calculate final payout
      const finalService = new FinalPayoutService();
      const result = await finalService.calculateFinalPayout('john_doe');

      expect(result.totalFinalPayout).to.equal(-5); // Negative adjustment
      
      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(0); // Balance can't go negative
    });
  });

  describe('Payout Recovery Service', () => {
    it('should recover failed payout to user balance', async () => {
      const user = new User({ userId: 'john_doe', withdrawableBalance: 100 });
      await user.save();

      const payout = new Payout({
        userId: 'john_doe',
        amount: 50,
        type: 'final',
        status: 'failed'
      });
      await payout.save();

      const service = new PayoutRecoveryService();
      const result = await service.recoverFailedPayout(payout._id);

      expect(result.recoveredAmount).to.equal(50);
      
      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(150);
      
      const recoveredPayout = await Payout.findById(payout._id);
      expect(recoveredPayout.isRecovered).to.be.true;
      expect(recoveredPayout.recoveredAt).to.not.be.null;
    });

    it('should prevent recovery of already recovered payout', async () => {
      const user = new User({ userId: 'john_doe', withdrawableBalance: 100 });
      await user.save();

      const payout = new Payout({
        userId: 'john_doe',
        amount: 50,
        type: 'final',
        status: 'failed',
        isRecovered: true
      });
      await payout.save();

      const service = new PayoutRecoveryService();
      
      try {
        await service.recoverFailedPayout(payout._id);
        throw new Error('Should have thrown error');
      } catch (error) {
        expect(error.message).to.include('already been recovered');
      }
    });
  });

  describe('Withdrawal Restrictions', () => {
    it('should restrict withdrawals to one per 24 hours', async () => {
      const user = new User({ 
        userId: 'john_doe', 
        withdrawableBalance: 100,
        lastWithdrawalAt: new Date(Date.now() - 12 * 60 * 60 * 1000) // 12 hours ago
      });
      await user.save();

      const controller = new PayoutController();
      const req = {
        body: { userId: 'john_doe', amount: 50 }
      };
      const res = {
        status: function(code) {
          this.statusCode = code;
          return this;
        },
        json: function(data) {
          this.data = data;
        }
      };

      await controller.withdraw(req, res);
      
      expect(res.statusCode).to.equal(400);
      expect(res.data.error).to.include('Withdrawal restricted');
    });

    it('should allow withdrawal after 24 hours', async () => {
      const user = new User({ 
        userId: 'john_doe', 
        withdrawableBalance: 100,
        lastWithdrawalAt: new Date(Date.now() - 25 * 60 * 60 * 1000) // 25 hours ago
      });
      await user.save();

      const controller = new PayoutController();
      const req = {
        body: { userId: 'john_doe', amount: 50 }
      };
      const res = {
        status: function(code) {
          this.statusCode = code;
          return this;
        },
        json: function(data) {
          this.data = data;
        }
      };

      await controller.withdraw(req, res);
      
      expect(res.statusCode).to.equal(200);
      expect(res.data.success).to.be.true;
      
      const updatedUser = await User.findOne({ userId: 'john_doe' });
      expect(updatedUser.withdrawableBalance).to.equal(50);
    });
  });
});