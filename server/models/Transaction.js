const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  cashier_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  payment_method: { type: String, enum: ['Cash', 'PromptPay'], required: true },
  amount_paid: { type: Number, required: true },
  slip_verified: { type: Boolean, default: true },
}, { timestamps: true });

transactionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);