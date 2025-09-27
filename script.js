let csvData = null;
let eegChannels = [];
let ecgChannels = [];
let cmChannels = [];

document.addEventListener("DOMContentLoaded", function () {
  setupEventListeners();
});

function setupEventListeners() {
  document
    .getElementById("fileInput")
    .addEventListener("change", handleFileUpload);
  document.getElementById("scalingMode").addEventListener("change", updatePlot);
  document
    .getElementById("channelFilter")
    .addEventListener("change", updatePlot);
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    parseCSV(e.target.result);
  };
  reader.readAsText(file);
}

function parseCSV(csvText) {
  // Remove comment lines (lines starting with #)
  const lines = csvText.split("\n");
  const dataLines = lines.filter(
    (line) => !line.startsWith("#") && line.trim()
  );
  const cleanCSV = dataLines.join("\n");

  // Parse CSV using PapaParse library
  Papa.parse(cleanCSV, {
    header: true,
    dynamicTyping: true,
    complete: function (results) {
      csvData = results.data;
      categorizeChannels(results.meta.fields);
      showDataInfo();
      updatePlot();
    },
  });
}

function categorizeChannels(headers) {
  // Reset arrays
  eegChannels = [];
  ecgChannels = [];
  cmChannels = [];

  // Standard EEG electrode names
  const eegNames = [
    "P3",
    "C3",
    "F3",
    "Fz",
    "F4",
    "C4",
    "P4",
    "Cz",
    "A1",
    "Fp1",
    "Fp2",
    "T3",
    "T5",
    "O1",
    "O2",
    "F7",
    "F8",
    "A2",
    "Pz",
    "T4",
    "T6",
  ];

  headers.forEach(function (header) {
    if (header === "Time") {
      // Skip time column
    } else if (
      header.includes("LEOG") ||
      header.includes("REOG") ||
      header.startsWith("X1:") ||
      header.startsWith("X2:")
    ) {
      ecgChannels.push(header);
    } else if (header === "CM") {
      cmChannels.push(header);
    } else if (eegNames.includes(header)) {
      eegChannels.push(header);
    }
  });
}

function showDataInfo() {
  // Calculate basic stats
  const timeValues = csvData.map((row) => row.Time);
  const duration = Math.max(...timeValues) - Math.min(...timeValues);
  const sampleRate = csvData.length / duration;

  // Update info panel
  document.getElementById("dataSummary").innerHTML =
    `<strong>Samples:</strong> ${csvData.length}<br>
         <strong>Duration:</strong> ${duration.toFixed(2)} seconds<br>
         <strong>Sample Rate:</strong> ${sampleRate.toFixed(1)} Hz`;

  document.getElementById("channelInfo").innerHTML =
    `<strong>EEG:</strong> ${eegChannels.join(", ")}<br><br>
         <strong>ECG:</strong> ${ecgChannels.join(", ")}<br><br>
         <strong>CM:</strong> ${cmChannels.join(", ")}`;

  document.getElementById("infoPanel").style.display = "flex";
}

function updatePlot() {
  if (!csvData) return;

  const scalingMode = document.getElementById("scalingMode").value;
  const channelFilter = document.getElementById("channelFilter").value;

  // Get channels to plot
  let channelsToPlot = getChannelsToPlot(channelFilter);

  // Create plot traces
  const traces = [];
  channelsToPlot.forEach(function (channel) {
    const trace = createTrace(channel, scalingMode);
    traces.push(trace);
  });

  // Render plot
  renderPlot(traces, scalingMode);
}

function getChannelsToPlot(filter) {
  if (filter === "eeg") return eegChannels;
  if (filter === "ecg") return ecgChannels;
  if (filter === "cm") return cmChannels;
  return [...eegChannels, ...ecgChannels, ...cmChannels]; // all channels
}

function createTrace(channelName, scalingMode) {
  // Extract data for this channel
  const xValues = [];
  const yValues = [];

  csvData.forEach(function (row) {
    if (row.Time !== null && row[channelName] !== null) {
      xValues.push(row.Time);
      yValues.push(row[channelName]);
    }
  });

  // Apply scaling
  let processedY = yValues;
  if (scalingMode === "normalized") {
    const min = Math.min(...yValues);
    const max = Math.max(...yValues);
    const range = max - min;
    processedY = yValues.map((val) => (val - min) / range);
  }

  // Determine color and y-axis
  let color = "#1f77b4"; // blue for EEG
  let yaxis = "y";

  if (ecgChannels.includes(channelName)) {
    color = "#ff7f0e"; // orange for ECG
    if (scalingMode === "separate") yaxis = "y2";
  } else if (cmChannels.includes(channelName)) {
    color = "#2ca02c"; // green for CM
    if (scalingMode === "separate") yaxis = "y2";
  }

  return {
    x: xValues,
    y: processedY,
    type: "scatter",
    mode: "lines",
    name: channelName,
    line: { color: color },
    yaxis: yaxis,
  };
}

function renderPlot(traces, scalingMode) {
  const layout = {
    title: "EEG/ECG Data Visualization",
    xaxis: {
      title: "Time (seconds)",
      rangeslider: { visible: true },
    },
    yaxis: {
      title: "EEG Amplitude (μV)",
    },
    showlegend: true,
    margin: { r: 100 },
  };

  // Add second y-axis for separate scaling
  if (scalingMode === "separate") {
    layout.yaxis2 = {
      title: "ECG/CM Amplitude (mV)",
      side: "right",
      overlaying: "y",
    };
  }

  Plotly.newPlot("plotContainer", traces, layout, {
    responsive: true,
    displayModeBar: true,
  });
}
