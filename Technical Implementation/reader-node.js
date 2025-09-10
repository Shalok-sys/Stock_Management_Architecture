// reader-node.js
// Listens to barcode scans (with anomaly logic + mishandling) AND correction actions.
// - Barcode scans: 50% chance to update data.json with add/remove bias, or mishandling
// - Correction actions: directly update data.json with fixed weights (no notices, no anomalies)
// Usage: node reader-node.js

const mqtt = require("mqtt");
const fs = require("fs");
const path = require("path");

const BROKER = "mqtt://broker.hivemq.com:1883";
const client = mqtt.connect(BROKER);
const DATA_FILE = path.join(__dirname, "data.json");

const BARCODE_TOPIC = "/smartmart/+/+/barcode";
const NOTICE_TOPIC = "/reader/update";
const CORRECTION_TOPIC = "/smartmart/correction-action";

function readDb() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (e) {
    // if missing, return empty structure
    return {};
  }
}
function writeDb(obj) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2));
}

client.on("connect", () => {
  console.log("Reader node connected to MQTT");
  client.subscribe([BARCODE_TOPIC, CORRECTION_TOPIC], (err) => {
    if (err) console.error("Subscribe error:", err);
    else console.log("Subscribed to", BARCODE_TOPIC, "and", CORRECTION_TOPIC);
  });
});

client.on("message", (topic, message) => {
  if (topic === CORRECTION_TOPIC) {
    handleCorrection(message);
  } else if (topic.startsWith("/smartmart/") && topic.endsWith("/barcode")) {
    handleBarcode(topic, message);
  }
});

// Handle barcode scan messages (anomaly + mishandling simulation)
function handleBarcode(topic, message) {
  let scan;
  try {
    scan = JSON.parse(message.toString());
  } catch (e) {
    console.error("Invalid JSON in barcode message:", e.message);
    return;
  }

  const parts = topic.split("/").filter(Boolean); // ["smartmart", storeId, shelfId, "barcode"]
  const storeId = parts[1];
  const shelfId = parts[2];
  const productId = scan.productId || "unknown";

  const unitWeightG = scan.unitWeightG || 0;
  const stockName = scan.stockName || "Unknown";

  // load db
  const db = readDb();
  if (!db[storeId]) db[storeId] = {};
  if (!db[storeId][shelfId]) {
    db[storeId][shelfId] = {
      stock_latest_weight: 0,
      stockName,
      lastUpdated: null,
    };
  }

  // Decide whether to update (50% chance)
  const willUpdate = Math.random() < 0.5;

  let updateInfo = { updated: false, reason: null };
  const currentWeight = db[storeId][shelfId].stock_latest_weight || 0;

  if (willUpdate) {
    // Randomly choose anomaly type
    const anomalyType = Math.random();

    let change = 0;

    if (anomalyType < 0.8) {
      // 70% of updates = normal add/remove with bias
      const sign = Math.random() < 0.6 ? -1 : 1;

      if (sign === -1) {
        if (currentWeight >= unitWeightG) {
          change = -1 * unitWeightG;
          updateInfo.reason = "simulated_removal";
          updateInfo.updated = true;
        } else {
          updateInfo.reason = "skipped_removal_low_stock";
        }
      } else {
        change = unitWeightG;
        updateInfo.reason = "simulated_add";
        updateInfo.updated = true;
      }
    } else {
      // 30% of updates = mishandling anomaly
      // e.g. wrong weight not matching ±unitWeight
      const mishandleFactor = Math.random() * 0.8 + 0.2; // between 0.2 and 1.0
      const sign = Math.random() < 0.5 ? -1 : 1;
      change = Math.floor(unitWeightG * mishandleFactor) * sign;

      // Ensure it doesn't exactly equal ±unitWeight
      if (Math.abs(change) === unitWeightG) {
        change = change + sign * 50; // small offset to keep it anomalous
      }

      // Avoid negative total stock
      if (currentWeight + change < 0) {
        change = 0;
        updateInfo.reason = "skipped_mishandling_low_stock";
      } else {
        updateInfo.reason = "simulated_mishandling";
        updateInfo.updated = true;
      }
    }

    const newWeight = currentWeight + change;

    if (updateInfo.updated && change !== 0) {
      db[storeId][shelfId].stock_latest_weight = newWeight;
      db[storeId][shelfId].stockName = stockName;
      db[storeId][shelfId].lastUpdated = new Date().toISOString();

      try {
        writeDb(db);
        console.log(
          `data.json UPDATED for ${storeId}/${shelfId}: ${newWeight}g (${updateInfo.reason})`
        );
      } catch (e) {
        updateInfo.updated = false;
        updateInfo.reason = "write_error";
        console.error("Failed to write data.json:", e.message);
      }
    } else if (!updateInfo.updated) {
      console.log(
        `Reader skipped update for ${storeId}/${shelfId}: ${updateInfo.reason}`
      );
    }
  } else {
    updateInfo.updated = false;
    updateInfo.reason = "skipped_by_reader"; // deliberate skip
    console.log(`Reader skipped update for ${storeId}/${shelfId}`);
  }

  // ALWAYS publish a notice so stock node will act regardless
  const notice = {
    ts: new Date().toISOString(),
    storeId,
    shelfId,
    productId,
    updated: updateInfo.updated,
    reason: updateInfo.reason,
    lastUpdated: db[storeId][shelfId].lastUpdated || null,
    productName: stockName,
    weightUnit: unitWeightG,
  };

  client.publish(NOTICE_TOPIC, JSON.stringify(notice), { qos: 1 }, (err) => {
    if (err) console.error("Publish notice error:", err);
  });
  console.log("Published /reader/update:", notice);
}

// Handle correction-action messages (only correction logic runs)
function handleCorrection(message) {
  let payload;
  try {
    payload = JSON.parse(message.toString());
  } catch (e) {
    console.error("Invalid JSON in correction-action:", e.message);
    return;
  }

  // Expects payload to have an 'events' key containing the array
  const events = payload.events;
  if (!Array.isArray(events)) {
    console.warn("Correction payload is not an array, skipping...");
    return;
  }

  let db = readDb();
  let updatedCount = 0;

  events.forEach((evt) => {
    // Extracting all relevant fields, including 'mishandling'
    const { storeId, shelfId, mishandling, timestamp } = evt;

    // Check if store and shelf exist in the database to get the latest weight
    if (!db[storeId] || !db[storeId][shelfId]) {
      console.warn(
        `Database entry for ${storeId}/${shelfId} not found, skipping correction.`
      );
      return;
    }

    // The key change: calculate the corrected weight from the current DB weight, not the newWeight from the event
    const { diff = 0, direction = 0 } = mishandling || {};
    const currentDbWeight = db[storeId][shelfId].stock_latest_weight || 0;
    const fixedWeight = currentDbWeight - direction * diff;

    // Update the database with the newly calculated fixedWeight
    db[storeId][shelfId].stock_latest_weight = fixedWeight;
    db[storeId][shelfId].lastUpdated = timestamp || new Date().toISOString();
    updatedCount++;

    console.log(
      `Corrected ${storeId}/${shelfId} -> weight=${fixedWeight}, time=${db[storeId][shelfId].lastUpdated}`
    );
  });

  try {
    writeDb(db);
    console.log(
      `data.json corrected successfully. ${updatedCount} shelves updated.`
    );
  } catch (err) {
    console.error("Failed to write data.json:", err.message);
  }
}
