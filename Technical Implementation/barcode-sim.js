// barcode-sim.js
// Publishes random barcode scan events.

const mqtt = require("mqtt");
const client = mqtt.connect("mqtt://broker.hivemq.com:1883");

const STORE_ID = "store-1"; // Imagine the mart to have a single store

// Simple catalog: maps each product to a fixed shelf/location.
const catalog = [
  {
    productId: "SKU-1001",
    name: "Sourdough Bread",
    category: "Bakery",
    expiryDays: 3,
    unitWeightG: 800,
    stockName: "Bread Shelf",
    shelfId: "Aisle-1-S01",
  },
  {
    productId: "SKU-1002",
    name: "Organic Milk 2L",
    category: "Dairy",
    expiryDays: 10,
    unitWeightG: 2100,
    stockName: "Dairy Fridge",
    shelfId: "Aisle-2-S05",
  },
  {
    productId: "SKU-1003",
    name: "Free-Range Eggs (12)",
    category: "Eggs",
    expiryDays: 14,
    unitWeightG: 700,
    stockName: "Egg Shelf",
    shelfId: "Aisle-3-S03",
  },
];

client.on("connect", () => {
  console.log("barcode-sim connected to MQTT");

  // Publish a random scan every x seconds
  setInterval(() => {
    const p = catalog[Math.floor(Math.random() * catalog.length)];

    const payload = {
      ts: new Date().toISOString(),
      storeId: STORE_ID,
      shelfId: p.shelfId,
      productId: p.productId,
      unitWeightG: p.unitWeightG,
      stockName: p.stockName,
    };
    const topic = `/smartmart/${STORE_ID}/${p.shelfId}/barcode`;
    client.publish(topic, JSON.stringify(payload), { qos: 1 });
    console.log("BARCODE →", topic, payload);
  }, 30000);
});
