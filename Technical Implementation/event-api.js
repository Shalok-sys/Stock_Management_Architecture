const mongoose = require("mongoose");
const express = require("express");
const axios = require("axios");
const app = express();
const cors = require("cors");
const port = 3000;
const StockEvent = require("./models/event");

// Your MongoDB connection string. This should be replaced with your actual URI.
// The provided URI is for example only.
const serveraddress =
  "mongodb+srv://romeo:8NF9BTNLzl6mdDtE@sit314.ywafb7x.mongodb.net/?retryWrites=true&w=majority&appName=sit314";

// Connect to MongoDB
mongoose
  .connect(serveraddress)
  .then(() => console.log("Connected to MongoDB successfully!"))
  .catch((err) => console.error("Could not connect to MongoDB:", err));

// Middleware to parse JSON bodies from incoming requests
app.use(express.json());
app.use(cors());

// Main route to check if the API is running
app.get("/", (req, res) => {
  res.send("SmartMart Stock Events API is running.");
});

// GET route to retrieve all stock events
app.get("/events", async (req, res) => {
  try {
    const events = await StockEvent.find({});
    res.status(200).json(events);
  } catch (err) {
    res.status(500).send({ error: err.message });
  }
});

// POST route to submit a new stock event
app.post("/events", async (req, res) => {
  try {
    // Create a new StockEvent document from the request body
    const newStockEvent = new StockEvent({
      event: req.body.event,
      storeId: req.body.storeId,
      shelfId: req.body.shelfId,
      productId: req.body.productId,
      stockName: req.body.stockName,
      prevWeight: req.body.prevWeight,
      newWeight: req.body.newWeight,
      logFlag: req.body.logFlag,
      mishandling: req.body.mishandling,
    });

    // Save the new document to the database
    const savedDoc = await newStockEvent.save();
    console.log("Saving Stock Event to Database:", savedDoc);
    res
      .status(201)
      .json({ message: "Event added successfully", event: savedDoc });
  } catch (err) {
    console.error("Failed to save event to database:", err.message);
    res.status(400).send({
      error: "Invalid data or failed to save event",
      details: err.message,
    });
  }
});

// New DELETE route to clear all events
app.delete("/events/clear", async (req, res) => {
  try {
    const result = await StockEvent.deleteMany({});
    res.status(200).json({
      message: "All events deleted successfully.",
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error("Failed to delete events:", err.message);
    res
      .status(500)
      .send({ error: "Failed to delete events", details: err.message });
  }
});

// GET route to retrieve all events for a specific shelf ID
app.get("/events/shelf/:shelfId", async (req, res) => {
  try {
    const { shelfId } = req.params;
    const events = await StockEvent.find({ shelfId: shelfId }).sort({
      timestamp: -1,
    });
    if (events.length === 0) {
      return res.status(404).send({ error: "No events found for this shelf" });
    }
    res.status(200).json(events);
  } catch (err) {
    res.status(500).send({
      error: "Failed to retrieve events for shelf",
      details: err.message,
    });
  }
});

// GET route to retrieve the latest stock weight for each shelf
app.get("/latest-weights", async (req, res) => {
  try {
    const latestWeights = await StockEvent.aggregate([
      {
        $sort: { timestamp: -1 }, // Sort by timestamp descending to get the latest first
      },
      {
        $group: {
          _id: "$shelfId", // Group by the shelf ID
          latestEvent: { $first: "$$ROOT" }, // Get the first (latest) document for each group
        },
      },
      {
        $replaceRoot: { newRoot: "$latestEvent" }, // Replace the root with the latest document
      },
      {
        $sort: { timestamp: -1 }, // Re-sort the final results by timestamp
      },
    ]);
    res.status(200).json(latestWeights);
  } catch (err) {
    console.error("Failed to retrieve latest weights:", err.message);
    res.status(500).send({
      error: "Failed to retrieve latest weights",
      details: err.message,
    });
  }
});

// GET route to retrieve all mishandled events
app.get("/events/mishandled", async (req, res) => {
  try {
    const mishandledEvents = await StockEvent.find({ logFlag: true });
    res.status(200).json(mishandledEvents);
  } catch (err) {
    res.status(500).send({
      error: "Failed to retrieve mishandled events",
      details: err.message,
    });
  }
});

app.post("/fix-mishandling", async (req, res) => {
  try {
    const mishandlingEvents = req.body; // expects an array
    if (!Array.isArray(mishandlingEvents)) {
      return res
        .status(400)
        .json({ error: "Input must be an array of events" });
    }

    // Collect IDs of events to update
    const idsToUpdate = mishandlingEvents.map((evt) => evt._id).filter(Boolean);
    if (idsToUpdate.length === 0) {
      return res.status(400).json({ error: "No valid _id provided" });
    }

    // Update each event
    const updatePromises = mishandlingEvents.map((evt) => {
      const { diff = 0, direction = 0 } = evt.mishandling || {};
      const fixedWeight = (evt.newWeight || 0) - direction * diff;

      return StockEvent.updateOne(
        { _id: evt._id },
        {
          $set: {
            newWeight: fixedWeight,
            logFlag: false,
            mishandling: null,
            event: "fixed_mishandling",
          },
        }
      );
    });

    const results = await Promise.all(updatePromises);

    const updatedEvents = await StockEvent.find({ _id: { $in: idsToUpdate } });

    // Send the mishandled events to Node-RED for further processing to the data.json file
    await axios.post(
      "http://127.0.0.1:1880/fix-mishandling", // Node-RED HTTP In endpoint
      { events: mishandlingEvents }
    );

    res.json({
      success: true,
      modifiedCount: results.reduce(
        (acc, r) => acc + (r.modifiedCount || 0),
        0
      ),
      updatedEvents,
    });
  } catch (error) {
    console.error("Error fixing mishandling events:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(port, () => {
  console.log(`SmartMart Stock Events API listening on port ${port}`);
});
