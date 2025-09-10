// stock.js
// Subscribes to /reader/update, reads data.json for the exact storeId/shelfId,
// and ALWAYS publishes the stock snapshot to the stock topic.
// Usage: node stock-sim.js

const mqtt = require("mqtt");
const fs = require("fs");
const path = require("path");

const BROKER = "mqtt://broker.hivemq.com:1883";
const client = mqtt.connect(BROKER);
const DATA_FILE = path.join(__dirname, "data.json");
const SUB_NOTICE = "/reader/update";

// Helper to safely read data.json
function readDb() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (e) {
    return {};
  }
}

client.on("connect", () => {
  console.log("stock node connected to MQTT");
  client.subscribe(SUB_NOTICE, (err) => {
    if (err) console.error("Subscribe error:", err);
    else console.log("Subscribed to", SUB_NOTICE);
  });
});

client.on("message", (topic, message) => {
  if (topic !== SUB_NOTICE) return;

  let notice;
  try {
    notice = JSON.parse(message.toString());
  } catch (e) {
    console.error("Invalid JSON in notice:", e.message);
    return;
  }
  const {
    storeId,
    shelfId,
    updated,
    reason,
    productId,
    productName,
    weightUnit,
  } = notice;
  const db = readDb();

  const topicOut = `/smartmart/${storeId}/${shelfId}/stock`;

  if (!db[storeId] || !db[storeId][shelfId]) {
    // Construct stock payload
    const payload = {
      ts: new Date().toISOString(),
      storeId,
      shelfId,
      productId,
      productName,
      weightUnit,
      stockName: shelf.stockName || null,
      stock_latest_weight:
        shelf.stock_latest_weight != null ? shelf.stock_latest_weight : null,
      location: shelfId,
      updated,
      reason: reason || null,
      lastUpdated: shelf.lastUpdated || lastUpdated || null,
    };
    client.publish(topicOut, JSON.stringify(payload), { qos: 1, retain: true });
    console.log("stock (noData) →", topicOut, payload);
    return;
  }

  const shelf = db[storeId][shelfId];

  // Construct stock payload — always published, even when notice.updated === false
  // Construct stock payload
  const payload = {
    ts: new Date().toISOString(),
    storeId,
    shelfId,
    productId,
    productName,
    weightUnit,
    stockName: shelf.stockName || null,
    stock_latest_weight:
      shelf.stock_latest_weight != null ? shelf.stock_latest_weight : null,
    location: shelfId,
    updated,
    reason: reason || null,
    lastUpdated: shelf.lastUpdated || lastUpdated || null,
  };

  client.publish(
    topicOut,
    JSON.stringify(payload),
    { qos: 1, retain: true },
    (err) => {
      if (err) console.error("Publish stock error:", err);
    }
  );
  console.log("stock →", topicOut, payload);
});
