const mongoose = require("mongoose");

// Define the schema for a stock event.
// This matches the structure of the payload coming from Node-RED.
const stockEventSchema = new mongoose.Schema({
  event: {
    type: String,
    required: true,
  },
  storeId: {
    type: String,
    required: true,
  },
  shelfId: {
    type: String,
    required: true,
  },
  productId: {
    type: String,
    required: false,
  },
  stockName: {
    type: String,
    required: false,
  },
  prevWeight: {
    type: Number,
    required: false,
  },
  newWeight: {
    type: Number,
    required: true,
  },
  logFlag: {
    type: Boolean,
    required: true,
  },
  mishandling: {
    type: Object, // Can be null, or an object with diff and direction
    required: false,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

// Create and export the model
const StockEvent = mongoose.model("StockEvent", stockEventSchema);
module.exports = StockEvent;
