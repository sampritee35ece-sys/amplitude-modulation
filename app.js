/**
 * Analog Communication Virtual Lab - Main Controller Application
 * Built with HTML5 Canvas, Web Audio API, and Vanilla JS.
 */

// Application State
let currentExpId = 'am';
let currentTabId = 'simulation';
let displayMode = 'osc'; // 'osc', 'spec', 'split'
let activeChA = 'TP1'; // Default: Message
let activeChB = 'TP3'; // Default: Modulated

// Oscilloscope settings
let timeDiv = 1.0; // ms / division (total screen = 10 * timeDiv ms)
let chAGain = 1.0; // Volts / division
let chBGain = 1.0; // Volts / division
let triggerMode = 'auto'; // 'auto', 'ch-a', 'ch-b', 'none'

// Simulation parameters
const sampleRate = 100000; // 100 kHz internal simulation sample rate
const dt = 1 / sampleRate;
const numSamples = 2048; // Buffer size for simulation
let timeArray = new Float32Array(numSamples);
let signals = {}; // Holds signal arrays for all test points

// Observations database (expId -> array of logged points)
let observations = {
  am: [],
  dsbsc: [],
  ssbsc: [],
  fm: [],
  pam: []
};

// Web Audio API State
let audioCtx = null;
let synthActive = false;
let carrierOsc = null;
let messageOsc = null;
let modGainNode = null;
let carrierGainNode = null;
let masterGainNode = null;

// Quiz State
let quizAnswers = {}; // questionIndex -> selectedOptionIndex

// Initialize the Application
window.addEventListener('DOMContentLoaded', () => {
  // Populate time array
  for (let i = 0; i < numSamples; i++) {
    timeArray[i] = i * dt;
  }
  
  // Set current date in report
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('report-date').innerText = new Date().toLocaleDateString('en-US', options);
  
  // Load Default Experiment
  loadExperiment(currentExpId);
  
  // Start the Animation/Render Loop
  requestAnimationFrame(renderLoop);
  
  // Connect Audio Toggle
  document.getElementById('btn-audio-toggle').addEventListener('click', toggleAudioSynth);
  
  // Sync input fields with report
  document.getElementById('student-name').addEventListener('input', (e) => {
    document.getElementById('report-student-name').innerText = e.target.value || 'Student User';
  });
  document.getElementById('student-roll').addEventListener('input', (e) => {
    document.getElementById('report-student-roll').innerText = e.target.value || 'AC-2026-001';
  });
});

// Switch Active Experiment
function switchExperiment(expId) {
  if (synthActive) {
    stopAudioSynth();
  }
  
  currentExpId = expId;
  
  // Update Sidebar buttons
  document.querySelectorAll('.sidebar .exp-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  document.getElementById(`btn-${expId}`).classList.add('active');
  
  // Load experiment metadata and parameters
  loadExperiment(expId);
}

// Switch Content Tabs
function switchTab(tabId) {
  currentTabId = tabId;
  
  // Update Tab buttons
  document.querySelectorAll('.tabs .tab-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  document.getElementById(`tab-${tabId}`).classList.add('active');
  
  // Show active panel
  document.querySelectorAll('.tab-content .tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });
  document.getElementById(`content-${tabId}`).classList.add('active');
  
  // If report tab, refresh table
  if (tabId === 'report') {
    renderObservationTable();
  }
}

// Load Experiment Metadata & Build UI Controllers
function loadExperiment(expId) {
  const exp = window.experimentsData[expId];
  if (!exp) return;
  
  // Update Titles
  document.getElementById('experiment-title').innerText = exp.title;
  document.getElementById('experiment-subtitle').innerText = exp.aim;
  document.getElementById('report-experiment-title').innerText = exp.title;
  
  // Load Theory Manual tab content
  document.getElementById('manual-aim-content').innerHTML = `<p>${exp.aim}</p>`;
  document.getElementById('manual-theory-content').innerHTML = exp.theory;
  
  let procHtml = '<ol>';
  exp.procedure.forEach(step => {
    procHtml += `<li>${step}</li>`;
  });
  procHtml += '</ol>';
  document.getElementById('manual-procedure-content').innerHTML = procHtml;
  
  // Setup Block Diagram
  buildBlockDiagram(exp);
  
  // Setup Sliders & Controls in Sim Tab
  buildControls(exp);
  
  // Configure Default Channel Routing based on experiment
  if (expId === 'am') {
    activeChA = 'TP1'; // Message
    activeChB = 'TP3'; // AM Modulated
  } else if (expId === 'dsbsc') {
    activeChA = 'TP1'; // Message
    activeChB = 'TP3'; // DSB-SC Modulated
  } else if (expId === 'ssbsc') {
    activeChA = 'TP1'; // Message
    activeChB = 'TP2'; // SSB-SC Modulated
  } else if (expId === 'fm') {
    activeChA = 'TP1'; // Message
    activeChB = 'TP2'; // FM Modulated
  } else if (expId === 'pam') {
    activeChA = 'TP1'; // Analog Message
    activeChB = 'TP3'; // PAM Sampled
  }
  
  updateChannelRoutingSelectors();
  
  // Reset and load quiz
  loadQuiz(exp);
  
  // Update math variables & simulate
  runSimulation();
  
  // If audio is running, restart it with new structure
  if (synthActive) {
    startAudioSynth();
  }
}

// Build Block Diagram
function buildBlockDiagram(exp) {
  const container = document.getElementById('block-diagram-container');
  container.innerHTML = '';
  
  exp.blocks.forEach((block, idx) => {
    // Block container
    const blockEl = document.createElement('div');
    blockEl.className = `diagram-block ${block.type}-type`;
    blockEl.innerHTML = `
      <h4>${block.name}</h4>
      <p>${block.desc}</p>
    `;
    
    // Add test point if defined
    if (block.tp) {
      const tpEl = document.createElement('div');
      tpEl.className = 'test-point-node';
      
      const tpBtn = document.createElement('button');
      tpBtn.className = `test-point-btn ${activeChA === block.tp ? 'active-ch-a' : ''} ${activeChB === block.tp ? 'active-ch-b' : ''}`;
      tpBtn.innerText = block.tp;
      tpBtn.title = `Route ${block.name} signal to Oscilloscope`;
      tpBtn.id = `tp-btn-${block.tp}`;
      
      tpBtn.addEventListener('click', () => handleTestPointClick(block.tp));
      
      tpEl.appendChild(tpBtn);
      blockEl.appendChild(tpEl);
    }
    
    container.appendChild(blockEl);
    
    // Add arrow if not last block
    if (idx < exp.blocks.length - 1) {
      const arrowEl = document.createElement('div');
      arrowEl.className = 'diagram-arrow';
      arrowEl.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24">
          <path d="M5 12h14M13 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
      container.appendChild(arrowEl);
    }
  });
}

// Handle Test Point clicks on Block Diagram
function handleTestPointClick(tp) {
  // Cyclic selection:
  // 1. If TP is not on CH A and not on CH B -> route to CH B
  // 2. If TP is on CH B -> route to CH A (and clear from B)
  // 3. If TP is on CH A -> clear it (or set to default)
  if (activeChB === tp) {
    // Move to A
    activeChA = tp;
    activeChB = (activeChA === 'TP1') ? 'TP3' : 'TP1'; // swap safety
  } else if (activeChA === tp) {
    // Clear / reset to defaults
    resetChannelRouting();
  } else {
    // Set to B
    activeChB = tp;
  }
  
  updateChannelRoutingSelectors();
  updateBlockDiagramButtons();
}

function resetChannelRouting() {
  const exp = window.experimentsData[currentExpId];
  if (currentExpId === 'am' || currentExpId === 'dsbsc') {
    activeChA = 'TP1';
    activeChB = 'TP3';
  } else if (currentExpId === 'ssbsc' || currentExpId === 'fm') {
    activeChA = 'TP1';
    activeChB = 'TP2';
  } else if (currentExpId === 'pam') {
    activeChA = 'TP1';
    activeChB = 'TP3';
  }
}

// Update Block Diagram active classes
function updateBlockDiagramButtons() {
  document.querySelectorAll('.test-point-btn').forEach(btn => {
    const tp = btn.innerText;
    btn.className = 'test-point-btn'; // Reset
    if (activeChA === tp) {
      btn.classList.add('active-ch-a');
    } else if (activeChB === tp) {
      btn.classList.add('active-ch-b');
    }
  });
}

// Build Parameter controls sliders
function buildControls(exp) {
  const container = document.getElementById('parameters-console');
  container.innerHTML = '';
  
  // We structure them into cards based on function
  
  // CARD 1: Message Source
  const cardMsg = document.createElement('div');
  cardMsg.className = 'param-card message-card';
  cardMsg.innerHTML = `<h3>Message Signal Generator</h3>`;
  
  // CARD 2: Carrier Source (or sampling)
  const cardCarr = document.createElement('div');
  cardCarr.className = 'param-card carrier-card';
  cardCarr.innerHTML = `<h3>Carrier Signal Generator</h3>`;
  
  // CARD 3: Modulator / Demodulator Options
  const cardMod = document.createElement('div');
  cardMod.className = 'param-card mod-card';
  cardMod.innerHTML = `<h3>Modulator & Demodulator</h3>`;
  
  // Helper to add sliders
  function addSlider(card, id, label, min, max, step, unit, val) {
    const group = document.createElement('div');
    group.className = 'slider-group';
    group.innerHTML = `
      <div class="slider-header">
        <span>${label}</span>
        <span class="val" id="val-${id}">${val} ${unit}</span>
      </div>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">
    `;
    card.appendChild(group);
    
    // Connect listener
    setTimeout(() => {
      const slider = document.getElementById(id);
      if (slider) {
        slider.addEventListener('input', (e) => {
          document.getElementById(`val-${id}`).innerText = `${e.target.value} ${unit}`;
          runSimulation();
          if (synthActive) updateAudioSynthParameters();
        });
      }
    }, 0);
  }

  // Populate controls based on experiment
  if (exp.id === 'am') {
    addSlider(cardMsg, 'amMessageAmp', 'Message Amplitude (Am)', 0.0, 4.0, 0.1, 'V', exp.defaults.amMessageAmp);
    addSlider(cardMsg, 'amMessageFreq', 'Message Frequency (fm)', 50, 300, 10, 'Hz', exp.defaults.amMessageFreq);
    
    addSlider(cardCarr, 'amCarrierAmp', 'Carrier Amplitude (Ac)', 1.0, 5.0, 0.1, 'V', exp.defaults.amCarrierAmp);
    addSlider(cardCarr, 'amCarrierFreq', 'Carrier Frequency (fc)', 1000, 4000, 100, 'Hz', exp.defaults.amCarrierFreq);
    
    addSlider(cardMod, 'amRcTime', 'Diode LPF RC Constant (τ)', 0.02, 0.80, 0.01, 'ms', exp.defaults.amRcTime);
    
  } else if (exp.id === 'dsbsc') {
    addSlider(cardMsg, 'dsbscMessageAmp', 'Message Amplitude (Am)', 0.0, 4.0, 0.1, 'V', exp.defaults.dsbscMessageAmp);
    addSlider(cardMsg, 'dsbscMessageFreq', 'Message Frequency (fm)', 50, 300, 10, 'Hz', exp.defaults.dsbscMessageFreq);
    
    addSlider(cardCarr, 'dsbscCarrierAmp', 'Carrier Amplitude (Ac)', 1.0, 5.0, 0.1, 'V', exp.defaults.dsbscCarrierAmp);
    addSlider(cardCarr, 'dsbscCarrierFreq', 'Carrier Frequency (fc)', 1000, 4000, 100, 'Hz', exp.defaults.dsbscCarrierFreq);
    
    addSlider(cardMod, 'dsbscPhaseOffset', 'Coherent Detector Phase (φ)', 0, 180, 5, '°', exp.defaults.dsbscPhaseOffset);
    
  } else if (exp.id === 'ssbsc') {
    addSlider(cardMsg, 'ssbMessageAmp', 'Message Amplitude (Am)', 0.0, 4.0, 0.1, 'V', exp.defaults.ssbMessageAmp);
    addSlider(cardMsg, 'ssbMessageFreq', 'Message Frequency (fm)', 50, 300, 10, 'Hz', exp.defaults.ssbMessageFreq);
    
    addSlider(cardCarr, 'ssbCarrierAmp', 'Carrier Amplitude (Ac)', 1.0, 5.0, 0.1, 'V', exp.defaults.ssbCarrierAmp);
    addSlider(cardCarr, 'ssbCarrierFreq', 'Carrier Frequency (fc)', 1000, 4000, 100, 'Hz', exp.defaults.ssbCarrierFreq);
    
    // Sideband Selector Toggle
    const toggleGroup = document.createElement('div');
    toggleGroup.className = 'slider-group';
    toggleGroup.innerHTML = `
      <div class="slider-header">
        <span>Active Sideband</span>
      </div>
      <div class="toggle-group">
        <button class="toggle-btn active" id="btn-ssb-usb" onclick="setSsbType('usb')">Upper Sideband (USB)</button>
        <button class="toggle-btn" id="btn-ssb-lsb" onclick="setSsbType('lsb')">Lower Sideband (LSB)</button>
      </div>
    `;
    cardMod.appendChild(toggleGroup);
    
  } else if (exp.id === 'fm') {
    addSlider(cardMsg, 'fmMessageAmp', 'Message Amplitude (Am)', 0.0, 4.0, 0.1, 'V', exp.defaults.fmMessageAmp);
    addSlider(cardMsg, 'fmMessageFreq', 'Message Frequency (fm)', 50, 300, 10, 'Hz', exp.defaults.fmMessageFreq);
    
    addSlider(cardCarr, 'fmCarrierAmp', 'Carrier Amplitude (Ac)', 1.0, 5.0, 0.1, 'V', exp.defaults.fmCarrierAmp);
    addSlider(cardCarr, 'fmCarrierFreq', 'Carrier Frequency (fc)', 1000, 4000, 100, 'Hz', exp.defaults.fmCarrierFreq);
    
    addSlider(cardMod, 'fmDeviation', 'Frequency Deviation (Δf)', 100, 1000, 50, 'Hz', exp.defaults.fmDeviation);
    
  } else if (exp.id === 'pam') {
    addSlider(cardMsg, 'pamMessageAmp', 'Message Amplitude (Am)', 0.0, 4.0, 0.1, 'V', exp.defaults.pamMessageAmp);
    addSlider(cardMsg, 'pamMessageFreq', 'Message Frequency (fm)', 50, 300, 10, 'Hz', exp.defaults.pamMessageFreq);
    
    // Carrier card represents pulse generator in PAM
    cardCarr.innerHTML = `<h3>Sampling Pulse Generator</h3>`;
    addSlider(cardCarr, 'pamSamplingFreq', 'Sampling Frequency (fs)', 100, 2000, 50, 'Hz', exp.defaults.pamSamplingFreq);
    addSlider(cardCarr, 'pamPulseWidth', 'Pulse Duty Cycle', 5, 50, 5, '%', exp.defaults.pamPulseWidth);
    
    cardMod.innerHTML = `<h3>Demodulator Low Pass Filter</h3>`;
    addSlider(cardMod, 'pamCutoffFreq', 'Cutoff Frequency (fc)', 50, 1000, 25, 'Hz', exp.defaults.pamCutoffFreq);
  }
  
  container.appendChild(cardMsg);
  container.appendChild(cardCarr);
  container.appendChild(cardMod);
}

// Setter for SSB toggle
let activeSsbType = 'usb';
function setSsbType(type) {
  activeSsbType = type;
  document.getElementById('btn-ssb-usb').classList.toggle('active', type === 'usb');
  document.getElementById('btn-ssb-lsb').classList.toggle('active', type === 'lsb');
  runSimulation();
  if (synthActive) updateAudioSynthParameters();
}

// Build Channel Routing matrix selection buttons
function updateChannelRoutingSelectors() {
  const exp = window.experimentsData[currentExpId];
  if (!exp) return;
  
  const chAContainer = document.getElementById('ch-a-route-options');
  const chBContainer = document.getElementById('ch-b-route-options');
  
  chAContainer.innerHTML = '';
  chBContainer.innerHTML = '';
  
  exp.blocks.forEach(block => {
    if (!block.tp) return;
    
    // Channel A button
    const btnA = document.createElement('button');
    btnA.className = `route-btn ${activeChA === block.tp ? 'active-ch-a' : ''}`;
    btnA.innerText = block.tp;
    btnA.onclick = () => {
      activeChA = block.tp;
      updateChannelRoutingSelectors();
      updateBlockDiagramButtons();
      runSimulation();
    };
    chAContainer.appendChild(btnA);
    
    // Channel B button
    const btnB = document.createElement('button');
    btnB.className = `route-btn ${activeChB === block.tp ? 'active-ch-b' : ''}`;
    btnB.innerText = block.tp;
    btnB.onclick = () => {
      activeChB = block.tp;
      updateChannelRoutingSelectors();
      updateBlockDiagramButtons();
      runSimulation();
    };
    chBContainer.appendChild(btnB);
  });
  
  // Update text readouts
  const tpAName = exp.blocks.find(b => b.tp === activeChA)?.name || activeChA;
  const tpBName = exp.blocks.find(b => b.tp === activeChB)?.name || activeChB;
  document.getElementById('readout-ch-a').innerText = `${activeChA} (${tpAName})`;
  document.getElementById('readout-ch-b').innerText = `${activeChB} (${tpBName})`;
}

// Get numeric slider value
function getVal(id) {
  const slider = document.getElementById(id);
  return slider ? parseFloat(slider.value) : 0;
}

// Multi-stage LPF implementation
function applyMultiLPF(input, cutoff, fs) {
  const len = input.length;
  const output = new Float32Array(len);
  
  const rc = 1 / (2 * Math.PI * cutoff);
  const dtVal = 1 / fs;
  const alpha = dtVal / (rc + dtVal);
  
  // Stage 1
  let y1 = 0;
  const s1 = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    y1 = alpha * input[i] + (1 - alpha) * y1;
    s1[i] = y1;
  }
  
  // Stage 2
  let y2 = 0;
  const s2 = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    y2 = alpha * s1[i] + (1 - alpha) * y2;
    s2[i] = y2;
  }
  
  // Stage 3
  let y3 = 0;
  for (let i = 0; i < len; i++) {
    y3 = alpha * s2[i] + (1 - alpha) * y3;
    output[i] = y3;
  }
  
  return output;
}

// Main Simulation Engine
function runSimulation() {
  signals = {};
  
  if (currentExpId === 'am') {
    const Am = getVal('amMessageAmp');
    const fm = getVal('amMessageFreq');
    const Ac = getVal('amCarrierAmp');
    const fc = getVal('amCarrierFreq');
    const rcSetting = getVal('amRcTime'); // in ms
    
    const m = Ac > 0 ? Am / Ac : 0;
    
    // Waveform math
    const msg = new Float32Array(numSamples);
    const carr = new Float32Array(numSamples);
    const mod = new Float32Array(numSamples);
    
    for (let i = 0; i < numSamples; i++) {
      const t = timeArray[i];
      msg[i] = Am * Math.cos(2 * Math.PI * fm * t);
      carr[i] = Ac * Math.cos(2 * Math.PI * fc * t);
      mod[i] = Ac * (1 + m * Math.cos(2 * Math.PI * fm * t)) * Math.cos(2 * Math.PI * fc * t);
    }
    
    // Demodulator: Envelope Detector (Diode + RC)
    const demo = new Float32Array(numSamples);
    let capVoltage = 0;
    const rc = rcSetting * 0.001; // convert ms to seconds
    
    for (let i = 0; i < numSamples; i++) {
      const vin = mod[i];
      if (vin > capVoltage) {
        // Diode conducts and charges cap immediately
        capVoltage = vin;
      } else {
        // Diode off, cap discharges through R
        capVoltage -= (capVoltage / rc) * dt;
        if (capVoltage < 0) capVoltage = 0;
      }
      demo[i] = capVoltage;
    }
    
    // Remove DC Offset of envelope detector for clean display
    // DC offset is roughly Ac
    const demoAC = new Float32Array(numSamples);
    const filterRc = 0.02; // high pass filter to block DC
    const alphaHp = filterRc / (filterRc + dt);
    let prevIn = 0;
    let prevOut = 0;
    for (let i = 0; i < numSamples; i++) {
      demoAC[i] = alphaHp * (prevOut + demo[i] - prevIn);
      prevOut = demoAC[i];
      prevIn = demo[i];
    }
    
    signals['TP1'] = msg;
    signals['TP2'] = carr;
    signals['TP3'] = mod;
    signals['TP4'] = demoAC; // AC coupled envelope detector
    
    // Calculate measurements
    document.getElementById('meas-ch-a-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-ch-b-vpp').innerText = (Ac * (1 + m) * 2).toFixed(2) + ' V';
    document.getElementById('meas-mod-index').innerText = m.toFixed(2);
    document.getElementById('meas-bw').innerText = (fm * 2).toFixed(0) + ' Hz';
    
  } else if (currentExpId === 'dsbsc') {
    const Am = getVal('dsbscMessageAmp');
    const fm = getVal('dsbscMessageFreq');
    const Ac = getVal('dsbscCarrierAmp');
    const fc = getVal('dsbscCarrierFreq');
    const phi = getVal('dsbscPhaseOffset') * (Math.PI / 180); // Rad
    
    const msg = new Float32Array(numSamples);
    const carr = new Float32Array(numSamples);
    const mod = new Float32Array(numSamples);
    const coherentMult = new Float32Array(numSamples);
    
    for (let i = 0; i < numSamples; i++) {
      const t = timeArray[i];
      msg[i] = Am * Math.cos(2 * Math.PI * fm * t);
      carr[i] = Ac * Math.cos(2 * Math.PI * fc * t);
      mod[i] = msg[i] * Math.cos(2 * Math.PI * fc * t); // s(t) = m(t)*cos(wc t)
      coherentMult[i] = mod[i] * Math.cos(2 * Math.PI * fc * t + phi); // multiply local osc
    }
    
    // Filter the coherent multiplier to extract message
    // Low pass filter with 500 Hz cutoff
    const demo = applyMultiLPF(coherentMult, 500, sampleRate);
    
    // Amplify slightly to offset multiplier loss (0.5 factor)
    const demoAmp = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      demoAmp[i] = demo[i] * 2.0;
    }
    
    signals['TP1'] = msg;
    signals['TP2'] = carr;
    signals['TP3'] = mod;
    signals['TP4'] = coherentMult;
    signals['TP5'] = demoAmp;
    
    document.getElementById('meas-ch-a-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-ch-b-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-mod-index').innerText = 'Suppressed';
    document.getElementById('meas-bw').innerText = (fm * 2).toFixed(0) + ' Hz';
    
  } else if (currentExpId === 'ssbsc') {
    const Am = getVal('ssbMessageAmp');
    const fm = getVal('ssbMessageFreq');
    const Ac = getVal('ssbCarrierAmp');
    const fc = getVal('ssbCarrierFreq');
    const type = activeSsbType; // 'usb' or 'lsb'
    
    const msg = new Float32Array(numSamples);
    const mod = new Float32Array(numSamples);
    
    for (let i = 0; i < numSamples; i++) {
      const t = timeArray[i];
      msg[i] = Am * Math.cos(2 * Math.PI * fm * t);
      
      // Phase Shift Method: s(t) = Am*Ac*cos(wm t)*cos(wc t) -/+ Am*Ac*sin(wm t)*sin(wc t)
      const term1 = Am * Math.cos(2 * Math.PI * fm * t) * Math.cos(2 * Math.PI * fc * t);
      const term2 = Am * Math.sin(2 * Math.PI * fm * t) * Math.sin(2 * Math.PI * fc * t);
      
      if (type === 'usb') {
        mod[i] = term1 - term2; // USB is fc + fm
      } else {
        mod[i] = term1 + term2; // LSB is fc - fm
      }
    }
    
    // Coherent receiver multiplication
    const coherent = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      coherent[i] = mod[i] * Math.cos(2 * Math.PI * fc * i * dt);
    }
    const demo = applyMultiLPF(coherent, 500, sampleRate);
    const demoAmp = new Float32Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      demoAmp[i] = demo[i] * 2.0; // scale up
    }
    
    signals['TP1'] = msg;
    signals['TP2'] = mod;
    signals['TP3'] = demoAmp;
    
    document.getElementById('meas-ch-a-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-ch-b-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-mod-index').innerText = 'Suppressed';
    document.getElementById('meas-bw').innerText = fm.toFixed(0) + ' Hz'; // 1 sideband = fm bandwidth!
    
  } else if (currentExpId === 'fm') {
    const Am = getVal('fmMessageAmp');
    const fm = getVal('fmMessageFreq');
    const Ac = getVal('fmCarrierAmp');
    const fc = getVal('fmCarrierFreq');
    const deltaF = getVal('fmDeviation');
    
    const beta = fm > 0 ? deltaF / fm : 0;
    
    const msg = new Float32Array(numSamples);
    const mod = new Float32Array(numSamples);
    
    for (let i = 0; i < numSamples; i++) {
      const t = timeArray[i];
      msg[i] = Am * Math.cos(2 * Math.PI * fm * t);
      // FM: s(t) = Ac * cos(2*pi*fc*t + beta*sin(2*pi*fm*t))
      mod[i] = Ac * Math.cos(2 * Math.PI * fc * t + beta * Math.sin(2 * Math.PI * fm * t));
    }
    
    // Demodulator: Frequency discriminator (Derivative + Envelope Detector)
    const deriv = new Float32Array(numSamples);
    deriv[0] = 0;
    for (let i = 1; i < numSamples; i++) {
      // Numerical derivative scaled down to avoid huge V values
      deriv[i] = (mod[i] - mod[i-1]) / (dt * 15000); 
    }
    
    // Envelope detection on the derivative
    const demoRaw = new Float32Array(numSamples);
    let cap = 0;
    const rc = 0.15 * 0.001; // 0.15ms
    for (let i = 0; i < numSamples; i++) {
      const vin = Math.abs(deriv[i]); // full wave rectification
      if (vin > cap) {
        cap = vin;
      } else {
        cap -= (cap / rc) * dt;
        if (cap < 0) cap = 0;
      }
      demoRaw[i] = cap;
    }
    
    // HPF + scale to recover message
    const demoClean = new Float32Array(numSamples);
    const hpRc = 0.02;
    const hpAlpha = hpRc / (hpRc + dt);
    let pIn = 0;
    let pOut = 0;
    for (let i = 0; i < numSamples; i++) {
      demoClean[i] = hpAlpha * (pOut + demoRaw[i] - pIn);
      pOut = demoClean[i];
      pIn = demoRaw[i];
    }
    
    // Apply gain to match original message scale
    const demoScaled = new Float32Array(numSamples);
    const gainFactor = deltaF > 0 ? (Am / (deltaF / 500)) : 1;
    for (let i = 0; i < numSamples; i++) {
      demoScaled[i] = demoClean[i] * gainFactor * 0.8;
    }
    
    signals['TP1'] = msg;
    signals['TP2'] = mod;
    signals['TP3'] = demoScaled;
    
    const bwCarson = 2 * (deltaF + fm);
    
    document.getElementById('meas-ch-a-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-ch-b-vpp').innerText = (Ac * 2).toFixed(2) + ' V';
    document.getElementById('meas-mod-index').innerText = `β = ${beta.toFixed(2)}`;
    document.getElementById('meas-bw').innerText = bwCarson.toFixed(0) + ' Hz';
    
  } else if (currentExpId === 'pam') {
    const Am = getVal('pamMessageAmp');
    const fm = getVal('pamMessageFreq');
    const fs = getVal('pamSamplingFreq');
    const duty = getVal('pamPulseWidth') / 100; // Fraction
    const cutoff = getVal('pamCutoffFreq');
    
    const msg = new Float32Array(numSamples);
    const pulse = new Float32Array(numSamples);
    const sampled = new Float32Array(numSamples);
    
    const Ts = 1 / fs;
    
    for (let i = 0; i < numSamples; i++) {
      const t = timeArray[i];
      msg[i] = Am * Math.cos(2 * Math.PI * fm * t);
      
      // Pulse train: phase within period
      const phase = (t % Ts) / Ts;
      pulse[i] = phase < duty ? 1.0 : 0.0;
      
      // PAM Sampled: gate message with pulse train
      sampled[i] = msg[i] * pulse[i];
    }
    
    // LPF Reconstruction
    const recon = applyMultiLPF(sampled, cutoff, sampleRate);
    
    // Apply duty-cycle compensation gain
    const reconScaled = new Float32Array(numSamples);
    const gain = duty > 0 ? (1 / duty) : 1;
    for (let i = 0; i < numSamples; i++) {
      reconScaled[i] = recon[i] * gain;
    }
    
    signals['TP1'] = msg;
    signals['TP2'] = pulse;
    signals['TP3'] = sampled;
    signals['TP4'] = reconScaled;
    
    // Check for Nyquist rate aliasing
    const isAliased = fs < (2 * fm);
    const bwEst = isAliased ? "Overlap (Aliasing)" : (fm).toFixed(0) + ' Hz';
    
    document.getElementById('meas-ch-a-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    // Peak of PAM sampled signal is same as message peak
    document.getElementById('meas-ch-b-vpp').innerText = (Am * 2).toFixed(2) + ' V';
    document.getElementById('meas-mod-index').innerText = `fs = ${fs} Hz`;
    document.getElementById('meas-bw').innerText = bwEst;
  }
}

// Update Oscilloscope Knobs settings
function updateOscSettings() {
  timeDiv = parseFloat(document.getElementById('dial-time-div').value);
  chAGain = parseFloat(document.getElementById('dial-ch-a-gain').value);
  chBGain = parseFloat(document.getElementById('dial-ch-b-gain').value);
  triggerMode = document.getElementById('select-trigger').value;
  
  // Update text readouts
  document.getElementById('readout-time-div').innerText = timeDiv.toFixed(1) + ' ms/div';
  document.getElementById('readout-ch-a-gain').innerText = chAGain.toFixed(1) + ' V/div';
  document.getElementById('readout-ch-b-gain').innerText = chBGain.toFixed(1) + ' V/div';
}

// Set Display Mode (Osc, Spectrum, Split)
function setDisplayMode(mode) {
  displayMode = mode;
  document.getElementById('btn-mode-osc').classList.toggle('active', mode === 'osc');
  document.getElementById('btn-mode-spec').classList.toggle('active', mode === 'spec');
  document.getElementById('btn-mode-split').classList.toggle('active', mode === 'split');
}

// Dynamic reset button
function resetParams() {
  const exp = window.experimentsData[currentExpId];
  if (!exp) return;
  
  // Re-load defaults
  loadExperiment(currentExpId);
  updateOscSettings();
}

// FFT implementation (Cooley-Tukey Radix-2)
function runFFT(re, im) {
  const n = re.length;
  if (n <= 1) return;
  
  const reEven = new Float32Array(n / 2);
  const imEven = new Float32Array(n / 2);
  const reOdd = new Float32Array(n / 2);
  const imOdd = new Float32Array(n / 2);
  
  for (let i = 0; i < n / 2; i++) {
    reEven[i] = re[2 * i];
    imEven[i] = im[2 * i];
    reOdd[i] = re[2 * i + 1];
    imOdd[i] = im[2 * i + 1];
  }
  
  runFFT(reEven, imEven);
  runFFT(reOdd, imOdd);
  
  for (let k = 0; k < n / 2; k++) {
    const theta = -2 * Math.PI * k / n;
    const cosVal = Math.cos(theta);
    const sinVal = Math.sin(theta);
    
    const tRe = reOdd[k] * cosVal - imOdd[k] * sinVal;
    const tIm = reOdd[k] * sinVal + imOdd[k] * cosVal;
    
    re[k] = reEven[k] + tRe;
    im[k] = imEven[k] + tIm;
    re[k + n / 2] = reEven[k] - tRe;
    im[k + n / 2] = imEven[k] - tIm;
  }
}

// Find trigger index for oscilloscope tracing stability
function getTriggerIndex(dataArray, mode) {
  if (mode === 'none') return 0;
  
  // Find zero crossing with positive slope
  // Search in first half of buffer to leave space for drawing
  const searchLimit = numSamples / 2;
  const threshold = 0.05;
  
  for (let i = 1; i < searchLimit; i++) {
    if (dataArray[i-1] < 0 && dataArray[i] >= 0 && (dataArray[i] - dataArray[i-1]) > threshold) {
      return i;
    }
  }
  
  return 0; // Fallback
}

// MAIN RENDER LOOP (Animates oscilloscope screen)
function renderLoop() {
  // Always run simulation to ensure slider values are updated
  runSimulation();
  
  const canvas = document.getElementById('oscilloscope-canvas');
  const ctx = canvas.getContext('2d');
  
  const w = canvas.width;
  const h = canvas.height;
  
  // Clear screen
  ctx.fillStyle = '#030406';
  ctx.fillRect(0, 0, w, h);
  
  if (displayMode === 'osc') {
    drawOscilloscope(ctx, 0, 0, w, h);
  } else if (displayMode === 'spec') {
    drawSpectrumAnalyzer(ctx, 0, 0, w, h);
  } else if (displayMode === 'split') {
    // Draw Split Screen
    drawOscilloscope(ctx, 0, 0, w, h / 2 - 5);
    drawSpectrumAnalyzer(ctx, 0, h / 2 + 5, w, h / 2 - 5);
    
    // Draw partition line
    ctx.strokeStyle = '#1F243E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h/2);
    ctx.lineTo(w, h/2);
    ctx.stroke();
  }
  
  requestAnimationFrame(renderLoop);
}

// Draw Oscilloscope Grid and Traces
function drawOscilloscope(ctx, x, y, width, height) {
  // Draw Background Grid
  ctx.strokeStyle = 'rgba(0, 242, 254, 0.06)';
  ctx.lineWidth = 1;
  
  const numDivX = 10;
  const numDivY = 8;
  const dx = width / numDivX;
  const dy = height / numDivY;
  
  // Draw vertical grids
  for (let i = 0; i <= numDivX; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * dx, y);
    ctx.lineTo(x + i * dx, y + height);
    ctx.stroke();
  }
  
  // Draw horizontal grids
  for (let i = 0; i <= numDivY; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + i * dy);
    ctx.lineTo(x + width, y + i * dy);
    ctx.stroke();
  }
  
  // Draw axis center ticks (ticks in 5ths of a division)
  ctx.strokeStyle = 'rgba(0, 242, 254, 0.15)';
  ctx.beginPath();
  // Center Y axis ticks
  const midY = y + height / 2;
  for (let i = 0; i < width; i += dx / 5) {
    ctx.moveTo(x + i, midY - 4);
    ctx.lineTo(x + i, midY + 4);
  }
  // Center X axis ticks
  const midX = x + width / 2;
  for (let i = 0; i < height; i += dy / 5) {
    ctx.moveTo(midX - 4, y + i);
    ctx.lineTo(midX + 4, y + i);
  }
  ctx.stroke();
  
  // Draw Waves
  const dataA = signals[activeChA];
  const dataB = signals[activeChB];
  
  if (!dataA || !dataB) return;
  
  // Trigger index
  let trigIdx = 0;
  if (triggerMode === 'ch-a') {
    trigIdx = getTriggerIndex(dataA, 'ch-a');
  } else if (triggerMode === 'ch-b') {
    trigIdx = getTriggerIndex(dataB, 'ch-b');
  } else if (triggerMode === 'auto') {
    trigIdx = getTriggerIndex(dataA, 'auto');
  }
  
  // Time scale mapping
  // We want to show (10 * timeDiv) milliseconds across the screen width
  // Total duration on screen in seconds = 10 * timeDiv * 0.001
  const tScreen = 10 * timeDiv * 0.001;
  const samplesOnScreen = Math.floor(tScreen / dt);
  
  // Draw Channel A (Cyan Trace)
  drawTrace(ctx, dataA, trigIdx, samplesOnScreen, chAGain, '#00F2FE', x, y, width, height);
  
  // Draw Channel B (Pink Trace)
  drawTrace(ctx, dataB, trigIdx, samplesOnScreen, chBGain, '#FF007F', x, y, width, height);
}

// Draw a single wave trace on canvas
function drawTrace(ctx, data, startIdx, numSamplesOnScreen, voltsDiv, strokeColor, x, y, width, height) {
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = strokeColor;
  ctx.shadowBlur = 4;
  
  ctx.beginPath();
  
  const midY = y + height / 2;
  
  // mapping factor
  // grid height corresponds to 8 divisions (which represent 8 * voltsDiv Volts total)
  // pixel Y = midY - (value / voltsDiv) * dy
  const scaleY = (height / 8) / voltsDiv; 
  
  for (let col = 0; col < width; col++) {
    // Map column pixel index to sample index in buffer
    const sampleIdx = startIdx + Math.floor((col / width) * numSamplesOnScreen);
    if (sampleIdx >= data.length) break;
    
    const val = data[sampleIdx];
    const py = midY - val * scaleY;
    
    // clip within drawing bounds
    const pyClamped = Math.max(y, Math.min(y + height, py));
    
    if (col === 0) {
      ctx.moveTo(x + col, pyClamped);
    } else {
      ctx.lineTo(x + col, pyClamped);
    }
  }
  
  ctx.stroke();
  
  // Reset shadows to avoid performance hits
  ctx.shadowBlur = 0;
}

// Draw Spectrum Analyzer Layout
function drawSpectrumAnalyzer(ctx, x, y, width, height) {
  // Grid lines
  ctx.strokeStyle = 'rgba(57, 255, 20, 0.06)';
  ctx.lineWidth = 1;
  
  const numDivX = 10;
  const numDivY = 8;
  const dx = width / numDivX;
  const dy = height / numDivY;
  
  for (let i = 0; i <= numDivX; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * dx, y);
    ctx.lineTo(x + i * dx, y + height);
    ctx.stroke();
  }
  for (let i = 0; i <= numDivY; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + i * dy);
    ctx.lineTo(x + width, y + i * dy);
    ctx.stroke();
  }
  
  // Compute FFT of the Modulated Signal
  // Modulated signal TP is TP3 for AM/DSBSC/PAM, and TP2 for SSBSC/FM
  let targetTp = 'TP3';
  if (currentExpId === 'ssbsc' || currentExpId === 'fm') {
    targetTp = 'TP2';
  }
  
  const modData = signals[targetTp];
  if (!modData) return;
  
  // Prepare arrays of size 1024 for Radix-2 FFT
  const fftSize = 1024;
  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  
  // Apply a Hanning window to improve spectrum resolution
  for (let i = 0; i < fftSize; i++) {
    const windowVal = 0.5 * (1 - Math.cos(2 * Math.PI * i / (fftSize - 1)));
    re[i] = modData[i] * windowVal;
    im[i] = 0;
  }
  
  runFFT(re, im);
  
  // Calculate magnitude spectrum
  const mag = new Float32Array(fftSize / 2);
  let maxMag = 0.001; // Avoid divide by zero
  for (let i = 0; i < fftSize / 2; i++) {
    mag[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
    if (mag[i] > maxMag) maxMag = mag[i];
  }
  
  // Display zoom limit: 0 to 6000 Hz
  // Internally sampleRate = 100 kHz. Nyquist = 50 kHz.
  // 1024 points represent 100 kHz. Each bin = 100000 / 1024 = 97.65 Hz.
  // We want to show up to 6000 Hz. Max bin = 6000 / 97.65 = 61.5.
  const displayMaxFreq = 6000;
  const maxBin = Math.floor(displayMaxFreq / (sampleRate / fftSize));
  
  // Plot the Spectrum
  ctx.strokeStyle = '#39FF14'; // Neon Green Trace
  ctx.shadowColor = '#39FF14';
  ctx.shadowBlur = 3;
  ctx.lineWidth = 2;
  
  ctx.beginPath();
  
  const bottomY = y + height - 20; // leaves space for labels
  const plotHeight = height - 40;
  
  // Draw fill under spectrum
  const points = [];
  
  for (let col = 0; col < width; col++) {
    // Map X pixel index to FFT bin
    const binIdx = (col / width) * maxBin;
    const lowerBin = Math.floor(binIdx);
    const upperBin = Math.ceil(binIdx);
    const weight = binIdx - lowerBin;
    
    // Linear interpolation
    const val = mag[lowerBin] * (1 - weight) + mag[upperBin] * weight;
    
    // Normalize and scale
    const norm = val / maxMag;
    
    // Logarithmic scale or linear? Let's use linear since it makes sideband ratios easily visible for students!
    const py = bottomY - norm * plotHeight;
    points.push({px: x + col, py: py});
  }
  
  ctx.moveTo(points[0].px, points[0].py);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].px, points[i].py);
  }
  ctx.stroke();
  
  // Fill under trace
  ctx.fillStyle = 'rgba(57, 255, 20, 0.04)';
  ctx.beginPath();
  ctx.moveTo(points[0].px, bottomY);
  for (let i = 0; i < points.length; i++) {
    ctx.lineTo(points[i].px, points[i].py);
  }
  ctx.lineTo(points[points.length - 1].px, bottomY);
  ctx.closePath();
  ctx.fill();
  
  ctx.shadowBlur = 0; // Reset shadow
  
  // Draw Frequency ticks and labels at the bottom Y
  ctx.fillStyle = 'rgba(57, 255, 20, 0.7)';
  ctx.font = '10px JetBrains Mono';
  ctx.textAlign = 'center';
  
  for (let f = 0; f <= displayMaxFreq; f += 1000) {
    const px = x + (f / displayMaxFreq) * width;
    
    // Tick mark
    ctx.strokeStyle = 'rgba(57, 255, 20, 0.4)';
    ctx.beginPath();
    ctx.moveTo(px, bottomY);
    ctx.lineTo(px, bottomY + 5);
    ctx.stroke();
    
    // Text label
    const txt = f === 0 ? 'DC' : (f / 1000).toFixed(0) + ' kHz';
    ctx.fillText(txt, px, bottomY + 16);
  }
}

// Log current parameters and measurements to Lab Report Table
function logObservation() {
  const exp = window.experimentsData[currentExpId];
  if (!exp) return;
  
  // Build dynamic observation entry
  let entry = {
    id: Date.now(),
    timestamp: new Date().toLocaleTimeString()
  };
  
  if (currentExpId === 'am') {
    const Am = getVal('amMessageAmp');
    const fm = getVal('amMessageFreq');
    const Ac = getVal('amCarrierAmp');
    const fc = getVal('amCarrierFreq');
    const m = Am / Ac;
    
    entry.data = {
      'Am (V)': Am.toFixed(1),
      'fm (Hz)': fm,
      'Ac (V)': Ac.toFixed(1),
      'fc (Hz)': fc,
      'Mod. Index (m)': m.toFixed(2),
      'CH B Peak Vpp': (Ac * (1 + m) * 2).toFixed(2),
      'Observed BW': (fm * 2) + ' Hz'
    };
  } else if (currentExpId === 'dsbsc') {
    const Am = getVal('dsbscMessageAmp');
    const fm = getVal('dsbscMessageFreq');
    const Ac = getVal('dsbscCarrierAmp');
    const fc = getVal('dsbscCarrierFreq');
    const phi = getVal('dsbscPhaseOffset');
    const rxVpp = (Am * Math.cos(phi * Math.PI / 180) * 2);
    
    entry.data = {
      'Am (V)': Am.toFixed(1),
      'fm (Hz)': fm,
      'Ac (V)': Ac.toFixed(1),
      'fc (Hz)': fc,
      'Phase φ (°)': phi,
      'Demod. Vpp (V)': Math.abs(rxVpp).toFixed(2),
      'Null Effect?': phi === 90 ? 'YES (Null)' : 'NO'
    };
  } else if (currentExpId === 'ssbsc') {
    const Am = getVal('ssbMessageAmp');
    const fm = getVal('ssbMessageFreq');
    const Ac = getVal('ssbCarrierAmp');
    const fc = getVal('ssbCarrierFreq');
    const type = activeSsbType.toUpperCase();
    
    entry.data = {
      'Am (V)': Am.toFixed(1),
      'fm (Hz)': fm,
      'Ac (V)': Ac.toFixed(1),
      'fc (Hz)': fc,
      'Sideband': type,
      'BW (Hz)': fm,
      'Envelope shape': 'Flat Constant'
    };
  } else if (currentExpId === 'fm') {
    const Am = getVal('fmMessageAmp');
    const fm = getVal('fmMessageFreq');
    const Ac = getVal('fmCarrierAmp');
    const fc = getVal('fmCarrierFreq');
    const deltaF = getVal('fmDeviation');
    const beta = deltaF / fm;
    
    entry.data = {
      'Am (V)': Am.toFixed(1),
      'fm (Hz)': fm,
      'fc (Hz)': fc,
      'Deviation Δf (Hz)': deltaF,
      'Mod. Index β': beta.toFixed(2),
      'BW (Carson\'s)': (2 * (deltaF + fm)) + ' Hz'
    };
  } else if (currentExpId === 'pam') {
    const Am = getVal('pamMessageAmp');
    const fm = getVal('pamMessageFreq');
    const fs = getVal('pamSamplingFreq');
    const cutoff = getVal('pamCutoffFreq');
    
    const Nyquist = 2 * fm;
    const isAliased = fs < Nyquist;
    
    entry.data = {
      'Am (V)': Am.toFixed(1),
      'fm (Hz)': fm,
      'fs (Hz)': fs,
      'Nyquist Rate': Nyquist + ' Hz',
      'Aliasing?': isAliased ? 'YES (fs < 2fm)' : 'NO (fs >= 2fm)',
      'LPF Cutoff fc': cutoff + ' Hz'
    };
  }
  
  // Add to active experiment list
  observations[currentExpId].push(entry);
  
  // Show quick notification toast or visual feedback
  const logBtn = document.getElementById('btn-log-data');
  const oldText = logBtn.innerHTML;
  logBtn.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg> <span>Logged Successfully!</span>`;
  logBtn.style.background = 'linear-gradient(135deg, var(--color-success) 0%, #00b894 100%)';
  setTimeout(() => {
    logBtn.innerHTML = oldText;
    logBtn.style.background = '';
  }, 1000);
}

// Render Observation Table HTML
function renderObservationTable() {
  const headersRow = document.getElementById('obs-table-headers');
  const body = document.getElementById('obs-table-body');
  
  headersRow.innerHTML = '';
  body.innerHTML = '';
  
  const list = observations[currentExpId];
  
  if (list.length === 0) {
    body.innerHTML = `
      <tr class="empty-row">
        <td colspan="10" style="text-align: center; color: var(--text-muted); padding: 24px;">
          No records logged yet. Go to the "Interactive Simulation" tab and click "Record Observation".
        </td>
      </tr>
    `;
    return;
  }
  
  // Get keys from first item's data to draw headers
  const sampleEntry = list[0].data;
  
  // Add time and columns
  headersRow.innerHTML = `<th>Time Logged</th>`;
  for (let key in sampleEntry) {
    headersRow.innerHTML += `<th>${key}</th>`;
  }
  headersRow.innerHTML += `<th>Action</th>`;
  
  // Add rows
  list.forEach(entry => {
    let rowHtml = `<tr><td>${entry.timestamp}</td>`;
    for (let key in entry.data) {
      rowHtml += `<td>${entry.data[key]}</td>`;
    }
    rowHtml += `<td><button class="btn-clear-danger" style="padding: 2px 6px; font-size: 0.75rem;" onclick="deleteObservation(${entry.id})">Delete</button></td></tr>`;
    body.innerHTML += rowHtml;
  });
}

// Delete a single logged row
function deleteObservation(id) {
  observations[currentExpId] = observations[currentExpId].filter(e => e.id !== id);
  renderObservationTable();
}

// Clear all logged rows for current experiment
function clearObservations() {
  if (confirm('Are you sure you want to clear all observations logged for this experiment?')) {
    observations[currentExpId] = [];
    renderObservationTable();
  }
}

// ================= AUDIO SYNTHESIZER ENGINE =================
// Web Audio API has to be initialized inside a user gesture
function initAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function toggleAudioSynth() {
  initAudioContext();
  
  const btn = document.getElementById('btn-audio-toggle');
  if (synthActive) {
    stopAudioSynth();
    btn.innerHTML = `
      <svg class="icon" viewBox="0 0 24 24" width="20" height="20">
        <path fill="currentColor" d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
      </svg>
      <span>Audio Synth: OFF</span>
    `;
    btn.classList.remove('active-audio');
  } else {
    startAudioSynth();
    btn.innerHTML = `
      <svg class="icon" viewBox="0 0 24 24" width="20" height="20">
        <path fill="currentColor" d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
      </svg>
      <span>Audio Synth: ON</span>
    `;
    btn.classList.add('active-audio');
  }
}

// Start Synthesizer audio node graph
function startAudioSynth() {
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  
  stopAudioSynth(); // Safety clear
  
  synthActive = true;
  
  // Create Nodes
  carrierOsc = audioCtx.createOscillator();
  messageOsc = audioCtx.createOscillator();
  modGainNode = audioCtx.createGain();
  carrierGainNode = audioCtx.createGain();
  masterGainNode = audioCtx.createGain();
  
  // Set default master volume to a safe level (0.15)
  masterGainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
  masterGainNode.connect(audioCtx.destination);
  
  // Connect and program nodes according to Experiment
  if (currentExpId === 'am') {
    const Am = getVal('amMessageAmp');
    const fm = getVal('amMessageFreq');
    const Ac = getVal('amCarrierAmp');
    const fc = getVal('amCarrierFreq');
    const m = Ac > 0 ? Am / Ac : 0;
    
    // Audible scale
    // True RF is MHz, carrier scale is kHz. Let's scale carrier down to 500-1000 Hz, message to 100-300 Hz.
    const audioFc = fc / 3; 
    const audioFm = fm;
    
    // Set oscillator types
    carrierOsc.type = 'sine';
    messageOsc.type = 'sine';
    
    // AM Graph: Message modulates CarrierGainNode amplitude
    // s(t) = Ac(1 + m*cos(wm t)) * cos(wc t)
    // carrierOsc -> carrierGainNode -> masterGainNode -> out
    // messageOsc -> modGainNode -> carrierGainNode.gain
    
    carrierOsc.frequency.setValueAtTime(audioFc, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(audioFm, audioCtx.currentTime);
    
    // Carrier offset (Ac)
    carrierGainNode.gain.setValueAtTime(0.5, audioCtx.currentTime); // scaled default DC
    
    // Message amplitude (Ac * m)
    modGainNode.gain.setValueAtTime(0.5 * m, audioCtx.currentTime);
    
    // Connect message oscillator to carrier gain level
    messageOsc.connect(modGainNode);
    modGainNode.connect(carrierGainNode.gain);
    
    carrierOsc.connect(carrierGainNode);
    carrierGainNode.connect(masterGainNode);
    
  } else if (currentExpId === 'dsbsc') {
    const Am = getVal('dsbscMessageAmp');
    const fm = getVal('dsbscMessageFreq');
    const Ac = getVal('dsbscCarrierAmp');
    const fc = getVal('dsbscCarrierFreq');
    
    const audioFc = fc / 3;
    const audioFm = fm;
    
    carrierOsc.type = 'sine';
    messageOsc.type = 'sine';
    
    // DSB-SC: s(t) = m(t) * c(t)
    // In Web Audio, we can multiply signals using AudioParams or a GainNode.
    // Connect carrierOsc to carrierGainNode. Connect messageOsc to carrierGainNode.gain.
    // The default gain of carrierGainNode is 0 (no carrier transmitted).
    // The modulation amplitude controls the message wave envelope.
    carrierOsc.frequency.setValueAtTime(audioFc, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(audioFm, audioCtx.currentTime);
    
    carrierGainNode.gain.setValueAtTime(0.0, audioCtx.currentTime); // Carrier suppressed!
    modGainNode.gain.setValueAtTime(0.6 * (Am / 4.0), audioCtx.currentTime); // Message amplitude
    
    messageOsc.connect(modGainNode);
    modGainNode.connect(carrierGainNode.gain);
    
    carrierOsc.connect(carrierGainNode);
    carrierGainNode.connect(masterGainNode);
    
  } else if (currentExpId === 'ssbsc') {
    const Am = getVal('ssbMessageAmp');
    const fm = getVal('ssbMessageFreq');
    const fc = getVal('ssbCarrierFreq');
    const type = activeSsbType;
    
    // In SSB-SC, a single tone message produces a single sideband frequency: fc + fm or fc - fm.
    // It sounds like a single pure tone.
    const sidebandFreq = type === 'usb' ? (fc / 3 + fm) : (fc / 3 - fm);
    
    carrierOsc.type = 'sine';
    carrierOsc.frequency.setValueAtTime(sidebandFreq, audioCtx.currentTime);
    
    carrierOsc.connect(masterGainNode);
    
    // Start only carrier osc
    carrierOsc.start();
    return; // skips double start at bottom
    
  } else if (currentExpId === 'fm') {
    const Am = getVal('fmMessageAmp');
    const fm = getVal('fmMessageFreq');
    const Ac = getVal('fmCarrierAmp');
    const fc = getVal('fmCarrierFreq');
    const deltaF = getVal('fmDeviation');
    
    const audioFc = fc / 3;
    const audioFm = fm;
    // Scale deviation to match the scaled down carrier
    const audioDeltaF = deltaF / 3; 
    
    carrierOsc.type = 'sine';
    messageOsc.type = 'sine';
    
    // FM Graph: messageOsc modulates carrierOsc frequency directly
    // messageOsc -> modGainNode -> carrierOsc.frequency
    carrierOsc.frequency.setValueAtTime(audioFc, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(audioFm, audioCtx.currentTime);
    
    // Gain node value is the peak frequency deviation in Hz
    modGainNode.gain.setValueAtTime(audioDeltaF, audioCtx.currentTime);
    
    messageOsc.connect(modGainNode);
    modGainNode.connect(carrierOsc.frequency);
    
    carrierOsc.connect(masterGainNode);
    
  } else if (currentExpId === 'pam') {
    const Am = getVal('pamMessageAmp');
    const fm = getVal('pamMessageFreq');
    const fs = getVal('pamSamplingFreq');
    const duty = getVal('pamPulseWidth') / 100;
    
    // For PAM sampling, we gate a message tone (representing the reconstructed tone) or the sampled sound.
    // Let's play a message tone at fm, gated by a square wave oscillator at fs with variable duty cycle!
    // This creates the actual buzzy, sampled PAM sound!
    carrierOsc.type = 'sine'; // Message carrier
    carrierOsc.frequency.setValueAtTime(fm * 2, audioCtx.currentTime); // scaled fm
    
    // Message gating node
    messageOsc.type = 'square'; // Gating clock at fs
    messageOsc.frequency.setValueAtTime(fs, audioCtx.currentTime);
    
    // Scale duty cycle in Web Audio (approximated)
    carrierGainNode.gain.setValueAtTime(0.0, audioCtx.currentTime);
    modGainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    
    messageOsc.connect(modGainNode);
    modGainNode.connect(carrierGainNode.gain);
    
    carrierOsc.connect(carrierGainNode);
    carrierGainNode.connect(masterGainNode);
  }
  
  // Start oscillators
  carrierOsc.start();
  if (messageOsc && currentExpId !== 'ssbsc') {
    messageOsc.start();
  }
}

// Stop Web Audio nodes safely
function stopAudioSynth() {
  synthActive = false;
  
  if (carrierOsc) {
    try { carrierOsc.stop(); } catch(e){}
    carrierOsc = null;
  }
  if (messageOsc) {
    try { messageOsc.stop(); } catch(e){}
    messageOsc = null;
  }
  if (modGainNode) {
    modGainNode.disconnect();
    modGainNode = null;
  }
  if (carrierGainNode) {
    carrierGainNode.disconnect();
    carrierGainNode = null;
  }
  if (masterGainNode) {
    masterGainNode.disconnect();
    masterGainNode = null;
  }
}

// Dynamically update synthesizer frequencies when sliders move
function updateAudioSynthParameters() {
  if (!synthActive || !audioCtx) return;
  
  if (currentExpId === 'am') {
    const Am = getVal('amMessageAmp');
    const fm = getVal('amMessageFreq');
    const Ac = getVal('amCarrierAmp');
    const fc = getVal('amCarrierFreq');
    const m = Ac > 0 ? Am / Ac : 0;
    
    carrierOsc.frequency.setValueAtTime(fc / 3, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(fm, audioCtx.currentTime);
    modGainNode.gain.setValueAtTime(0.5 * m, audioCtx.currentTime);
    
  } else if (currentExpId === 'dsbsc') {
    const Am = getVal('dsbscMessageAmp');
    const fm = getVal('dsbscMessageFreq');
    const fc = getVal('dsbscCarrierFreq');
    
    carrierOsc.frequency.setValueAtTime(fc / 3, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(fm, audioCtx.currentTime);
    modGainNode.gain.setValueAtTime(0.6 * (Am / 4.0), audioCtx.currentTime);
    
  } else if (currentExpId === 'ssbsc') {
    const fm = getVal('ssbMessageFreq');
    const fc = getVal('ssbCarrierFreq');
    const type = activeSsbType;
    const sidebandFreq = type === 'usb' ? (fc / 3 + fm) : (fc / 3 - fm);
    carrierOsc.frequency.setValueAtTime(sidebandFreq, audioCtx.currentTime);
    
  } else if (currentExpId === 'fm') {
    const fm = getVal('fmMessageFreq');
    const fc = getVal('fmCarrierFreq');
    const deltaF = getVal('fmDeviation');
    
    carrierOsc.frequency.setValueAtTime(fc / 3, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(fm, audioCtx.currentTime);
    modGainNode.gain.setValueAtTime(deltaF / 3, audioCtx.currentTime);
    
  } else if (currentExpId === 'pam') {
    const fm = getVal('pamMessageFreq');
    const fs = getVal('pamSamplingFreq');
    
    carrierOsc.frequency.setValueAtTime(fm * 2, audioCtx.currentTime);
    messageOsc.frequency.setValueAtTime(fs, audioCtx.currentTime);
  }
}

// ================= QUIZ ASSESSMENT SYSTEM =================
function loadQuiz(exp) {
  const container = document.getElementById('quiz-questions-box');
  container.innerHTML = '';
  
  const summaryBox = document.getElementById('quiz-summary');
  summaryBox.style.display = 'none';
  
  quizAnswers = {};
  
  exp.quiz.forEach((q, qIdx) => {
    const qCard = document.createElement('div');
    qCard.className = 'quiz-question-card';
    qCard.id = `quiz-q-${qIdx}`;
    
    const qText = document.createElement('div');
    qText.className = 'quiz-q-text';
    qText.innerText = `${qIdx + 1}. ${q.question}`;
    qCard.appendChild(qText);
    
    const optionsList = document.createElement('div');
    optionsList.className = 'quiz-options-list';
    
    q.options.forEach((opt, optIdx) => {
      const optBtn = document.createElement('button');
      optBtn.className = 'option-btn';
      optBtn.innerText = opt;
      optBtn.id = `opt-${qIdx}-${optIdx}`;
      optBtn.onclick = () => selectQuizOption(qIdx, optIdx);
      
      optionsList.appendChild(optBtn);
    });
    
    qCard.appendChild(optionsList);
    container.appendChild(qCard);
  });
  
  // Submit Button
  const submitContainer = document.createElement('div');
  submitContainer.style.textAlign = 'center';
  submitContainer.id = 'quiz-submit-container';
  submitContainer.innerHTML = `
    <button class="btn-primary-large" style="margin: 0 auto;" onclick="gradeQuiz()">Submit Quiz Answers</button>
  `;
  container.appendChild(submitContainer);
}

function selectQuizOption(qIdx, optIdx) {
  const exp = window.experimentsData[currentExpId];
  if (!exp) return;
  
  // Record choice
  quizAnswers[qIdx] = optIdx;
  
  // Highlight visually
  exp.quiz[qIdx].options.forEach((opt, idx) => {
    const btn = document.getElementById(`opt-${qIdx}-${idx}`);
    btn.classList.toggle('selected', idx === optIdx);
  });
}

function gradeQuiz() {
  const exp = window.experimentsData[currentExpId];
  if (!exp) return;
  
  let score = 0;
  let total = exp.quiz.length;
  
  // Check that all questions are answered
  for (let i = 0; i < total; i++) {
    if (quizAnswers[i] === undefined) {
      alert(`Please answer Question ${i + 1} before submitting.`);
      return;
    }
  }
  
  // Disable option clicks and show answers
  exp.quiz.forEach((q, qIdx) => {
    const userAns = quizAnswers[qIdx];
    const correctAns = q.correct;
    
    q.options.forEach((opt, optIdx) => {
      const btn = document.getElementById(`opt-${qIdx}-${optIdx}`);
      btn.disabled = true;
      btn.classList.remove('selected');
      
      if (optIdx === correctAns) {
        btn.classList.add('correct-ans');
      } else if (optIdx === userAns) {
        btn.classList.add('wrong-ans');
      }
    });
    
    // Append explanation if wrong
    const qCard = document.getElementById(`quiz-q-${qIdx}`);
    const expl = document.createElement('div');
    expl.className = 'quiz-explanation';
    expl.innerHTML = `<strong>Explanation:</strong> ${q.explanation}`;
    qCard.appendChild(expl);
    
    if (userAns === correctAns) {
      score++;
    }
  });
  
  // Hide Submit
  document.getElementById('quiz-submit-container').style.display = 'none';
  
  // Show performance summary
  const summaryBox = document.getElementById('quiz-summary');
  summaryBox.style.display = 'flex';
  
  const scoreVal = document.getElementById('quiz-score-val');
  scoreVal.innerText = `${score} / ${total}`;
  
  const percentage = document.getElementById('quiz-percentage');
  const pct = Math.round((score / total) * 100);
  percentage.innerText = `${pct}%`;
  
  const comment = document.getElementById('quiz-comment');
  if (pct === 100) {
    comment.innerText = 'Perfect Score! You fully understand the laboratory concepts.';
    comment.style.color = 'var(--color-success)';
  } else if (pct >= 66) {
    comment.innerText = 'Good job! You have a solid grasp of this experiment.';
    comment.style.color = 'var(--accent-cyan)';
  } else {
    comment.innerText = 'Keep studying the theory and review the manuals before trying again.';
    comment.style.color = 'var(--color-danger)';
  }
}

function restartQuiz() {
  const exp = window.experimentsData[currentExpId];
  if (exp) {
    loadQuiz(exp);
  }
}

// Global scope export for HTML event bindings
window.switchExperiment = switchExperiment;
window.switchTab = switchTab;
window.resetParams = resetParams;
window.updateOscSettings = updateOscSettings;
window.setDisplayMode = setDisplayMode;
window.logObservation = logObservation;
window.clearObservations = clearObservations;
window.deleteObservation = deleteObservation;
window.setSsbType = setSsbType;
window.gradeQuiz = gradeQuiz;
window.restartQuiz = restartQuiz;
