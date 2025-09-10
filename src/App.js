import React, { useState, useEffect } from "react";

const API_BASE_URL = "http://localhost:3000";

function App() {
  const [allEvents, setAllEvents] = useState([]);
  const [latestWeights, setLatestWeights] = useState([]);
  const [mishandledEvents, setMishandledEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [clearing, setClearing] = useState(false); // New state for clearing
  const [activeTab, setActiveTab] = useState("events");

  // Filters for events
  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [aisleFilter, setAisleFilter] = useState("all");
  const [fixingStatus, setFixingStatus] = useState({});

  // SVG for a checkmark icon
  const checkmarkIcon = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="w-3 h-3 mr-1"
      viewBox="0 0 20 20"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
        clipRule="evenodd"
      />
    </svg>
  );

  // Fetch all events
  const fetchAllEvents = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/events`);
      const data = await response.json();
      setAllEvents(data);
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  };

  // Fetch latest weights
  const fetchLatestWeights = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/latest-weights`);
      const data = await response.json();
      setLatestWeights(data);
    } catch (error) {
      console.error("Error fetching latest weights:", error);
    }
  };

  // Fetch mishandled events
  const fetchMishandledEvents = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/events/mishandled`);
      const data = await response.json();
      setMishandledEvents(data);
    } catch (error) {
      console.error("Error fetching mishandled events:", error);
    }
  };

  // Fix mishandled events
  const fixMishandledEvents = async () => {
    setLoading(true);
    setResolving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/fix-mishandling`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(mishandledEvents),
      });

      if (response.ok) {
        // Create status tracking for visual feedback
        const statusMap = {};
        mishandledEvents.forEach((event) => {
          const originalWeight = event.newWeight;
          const { diff = 0, direction = 0 } = event.mishandling || {};
          const fixedWeight = originalWeight - direction * diff;

          statusMap[event._id] = {
            fixed: true,
            originalWeight,
            fixedWeight,
            difference: direction * diff,
          };
        });

        setFixingStatus(statusMap);

        // Wait for 5 seconds before refreshing data
        setTimeout(() => {
          fetchMishandledEvents();
          fetchAllEvents();
          fetchLatestWeights();
          setResolving(false);
        }, 5000);
      }
    } catch (error) {
      console.error("Error fixing mishandled events:", error);
      setResolving(false);
    } finally {
      setLoading(false);
    }
  };

  // New function to clear all events
  const clearAllEvents = async () => {
    setClearing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/events/clear`, {
        method: "DELETE",
      });

      if (response.ok) {
        // Wait for a second before refreshing to give visual feedback
        setTimeout(() => {
          setAllEvents([]);
          setLatestWeights([]);
          setMishandledEvents([]);
          setClearing(false);
        }, 1000);
      }
    } catch (error) {
      console.error("Error clearing events:", error);
      setClearing(false);
    }
  };

  useEffect(() => {
    fetchAllEvents();
    fetchLatestWeights();
    fetchMishandledEvents();
  }, []);

  // Get unique event types and aisles for filtering
  const eventTypes = [...new Set(allEvents.map((event) => event.event))];
  const aisles = [...new Set(allEvents.map((event) => event.shelfId))];

  // Filter events based on selected filters
  const filteredEvents = allEvents.filter((event) => {
    const eventMatch =
      eventTypeFilter === "all" || event.event === eventTypeFilter;
    const aisleMatch = aisleFilter === "all" || event.shelfId === aisleFilter;
    return eventMatch && aisleMatch;
  });

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatWeight = (weight) => {
    if (weight === null || weight === undefined) return "N/A";
    return `${weight.toLocaleString()} g`;
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            SmartMart Stock Events Dashboard
          </h1>
          <p className="text-gray-600">
            Monitor and manage stock events across all store locations
          </p>
        </header>

        {/* Tab Navigation */}
        <div className="mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {[
                { id: "events", label: "All Events", icon: "" },
                { id: "weights", label: "Latest Weights", icon: "" },
                { id: "mishandled", label: "Mishandled Events", icon: "" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-4 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* All Events Section */}
        {activeTab === "events" && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-semibold text-gray-800">
                All Stock Events
              </h2>
              <div className="flex space-x-2">
                <button
                  onClick={fetchAllEvents}
                  className="flex items-center px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                >
                  Refresh
                </button>
                <button
                  onClick={clearAllEvents}
                  disabled={clearing}
                  className="flex items-center px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors disabled:opacity-50"
                >
                  {clearing ? (
                    <>
                      <div className="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Clearing...
                    </>
                  ) : (
                    "Clear All Events"
                  )}
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="mb-4 flex gap-4 items-center">
              <div className="flex items-center">
                <span className="text-sm font-medium text-gray-700 mr-2">
                  Filters:
                </span>
              </div>

              <select
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value)}
                className="border rounded px-3 py-1 text-sm"
              >
                <option value="all">All Event Types</option>
                {eventTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                value={aisleFilter}
                onChange={(e) => setAisleFilter(e.target.value)}
                className="border rounded px-3 py-1 text-sm"
              >
                <option value="all">All Aisles</option>
                {aisles.map((aisle) => (
                  <option key={aisle} value={aisle}>
                    {aisle}
                  </option>
                ))}
              </select>

              <span className="text-sm text-gray-500">
                Showing {filteredEvents.length} of {allEvents.length} events
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full table-auto">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Event
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Store ID
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Shelf ID
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Product
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Previous Weight
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      New Weight
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Timestamp
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium text-gray-500">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map((event) => (
                    <tr key={event._id} className="border-t hover:bg-gray-50">
                      <td className="px-4 py-2 text-sm font-medium text-gray-900">
                        {event.event}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {event.storeId}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {event.shelfId}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {event.stockName}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {formatWeight(event.prevWeight)}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {formatWeight(event.newWeight)}
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-700">
                        {formatDate(event.timestamp)}
                      </td>
                      <td className="px-4 py-2 text-sm">
                        {event.logFlag ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Flagged
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Normal
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Latest Weights Section */}
        {activeTab === "weights" && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-semibold text-gray-800">
                Latest Shelf Weights
              </h2>
              <button
                onClick={fetchLatestWeights}
                className="flex items-center px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {latestWeights.map((weight) => (
                <div
                  key={weight._id}
                  className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-lg text-gray-800">
                      {weight.stockName}
                    </h3>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        weight.logFlag
                          ? "bg-red-100 text-red-800"
                          : "bg-green-100 text-green-800"
                      }`}
                    >
                      {weight.logFlag ? "Flagged" : "Normal"}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-1">
                    Shelf: {weight.shelfId}
                  </p>
                  <p className="text-sm text-gray-600 mb-1">
                    Store: {weight.storeId}
                  </p>
                  <p className="text-lg font-bold text-blue-600 mb-2">
                    {formatWeight(weight.newWeight)}
                  </p>
                  <p className="text-xs text-gray-500">
                    Last updated: {formatDate(weight.timestamp)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mishandled Events Section */}
        {activeTab === "mishandled" && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-semibold text-gray-800">
                Mishandled Events
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={fetchMishandledEvents}
                  className="flex items-center px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
                >
                  Refresh
                </button>
                {mishandledEvents.length > 0 && (
                  <button
                    onClick={fixMishandledEvents}
                    disabled={loading || resolving}
                    className="flex items-center px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors disabled:opacity-50"
                  >
                    {resolving ? (
                      <>
                        <div className="mr-2 w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Resolving Issues...
                      </>
                    ) : (
                      <>Fix All Mishandled Events</>
                    )}
                  </button>
                )}
              </div>
            </div>

            {mishandledEvents.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-600 text-lg">
                  No mishandled events found!
                </p>
                <p className="text-gray-500 text-sm">
                  All stock events are properly handled.
                </p>
              </div>
            ) : resolving ? (
              <div className="text-center py-8">
                <div className="flex items-center justify-center mb-4">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
                <p className="text-gray-600 text-lg">
                  Resolving mishandled events...
                </p>
                <p className="text-gray-500 text-sm">
                  Please wait while we correct the issues.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {mishandledEvents.map((event) => {
                  const status = fixingStatus[event._id];
                  const { diff = 0, direction = 0 } = event.mishandling || {};
                  const wouldBeFixed = event.newWeight - direction * diff;

                  return (
                    <div
                      key={event._id}
                      className="border border-red-200 rounded-lg p-4 bg-red-50"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-semibold text-lg text-gray-800">
                            {event.stockName}
                          </h3>
                          <p className="text-sm text-gray-600">
                            Shelf: {event.shelfId} | Store: {event.storeId}
                          </p>
                        </div>
                        {status && status.fixed && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            {checkmarkIcon}
                            Fixed
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                        <div className="bg-white p-3 rounded border">
                          <p className="text-xs text-gray-500 mb-1">
                            Current Weight
                          </p>
                          <p className="text-lg font-semibold text-red-600">
                            {formatWeight(event.newWeight)}
                          </p>
                        </div>

                        <div className="bg-white p-3 rounded border">
                          <p className="text-xs text-gray-500 mb-1">
                            Mishandling Amount
                          </p>
                          <p className="text-lg font-semibold text-orange-600">
                            {direction > 0 ? "+" : "-"}
                            {formatWeight(Math.abs(diff))}
                          </p>
                        </div>

                        <div className="bg-white p-3 rounded border">
                          <p className="text-xs text-gray-500 mb-1">
                            {status && status.fixed
                              ? "Fixed Weight"
                              : "Will Be Fixed To"}
                          </p>
                          <p className="text-lg font-semibold text-green-600">
                            {formatWeight(
                              status ? status.fixedWeight : wouldBeFixed
                            )}
                          </p>
                        </div>
                      </div>

                      {status && status.fixed && (
                        <div className="mt-3 p-3 bg-green-100 rounded border border-green-200">
                          <p className="text-sm text-green-800">
                            Event fixed successfully! Weight corrected from{" "}
                            {formatWeight(status.originalWeight)} to{" "}
                            {formatWeight(status.fixedWeight)}
                            (difference: {status.difference > 0 ? "+" : ""}
                            {formatWeight(status.difference)})
                          </p>
                        </div>
                      )}

                      <p className="text-xs text-gray-500 mt-2">
                        Event Time: {formatDate(event.timestamp)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
