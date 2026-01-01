// ========================================
// CONFIGURATION
// ========================================
const CONFIG = {
  SERVICE_UUID: '4fafc201-1fb5-459e-8fcc-c5c9c331914b',
  CHAR_UUID_CONTROL: 'beb5483e-36e1-4688-b7f5-ea07361b26a8',
  
  // LED STRIPS configuration - must match ESP32
  ledStrips: [
    { id: 0, name: 'Front Left Door', pos: { top: '20%', left: '10%' } },
    { id: 1, name: 'Front Right Door', pos: { top: '20%', right: '10%' } },
    { id: 2, name: 'Rear Left Door', pos: { top: '70%', left: '10%' } },
    { id: 3, name: 'Rear Right Door', pos: { top: '70%', right: '10%' } },
    { id: 4, name: 'Dashboard', pos: { top: '5%', left: '50%', transform: 'translateX(-50%)' } },
    { id: 5, name: 'Center Console', pos: { top: '45%', left: '50%', transform: 'translateX(-50%)' } },
    { id: 6, name: 'Footwell Left', pos: { bottom: '20%', left: '25%' } },
    { id: 7, name: 'Footwell Right', pos: { bottom: '20%', right: '25%' } },
    { id: 8, name: 'Trunk', pos: { bottom: '5%', left: '50%', transform: 'translateX(-50%)' } }
  ],
  
  // Preset colors
  presets: {
    warm: '#ff8c42',
    cool: '#4a90e2',
    sunset: '#ff6b35',
    ocean: '#00a896',
    forest: '#02c39a',
    neon: '#ff006e'
  },
  
  // Zone mappings
  zones: {
    all: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    front: [0, 1, 4],
    rear: [2, 3, 8],
    left: [0, 2, 6],
    right: [1, 3, 7],
    center: [4, 5]
  }
};

// ========================================
// GAMMA CORRECTION
// ========================================
const GAMMA_TABLE = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  GAMMA_TABLE[i] = Math.floor(Math.pow(i / 255.0, 2.8) * 255 + 0.5);
}

function gammaCorrect(r, g, b) {
  return {
    r: GAMMA_TABLE[r],
    g: GAMMA_TABLE[g],
    b: GAMMA_TABLE[b]
  };
}

// ========================================
// STATE
// ========================================
const state = {
  device: null,
  characteristic: null,
  isConnected: false,
  currentZone: 'all',
  selectedStrip: null,
  stripColors: new Array(CONFIG.ledStrips.length).fill('#000000')
};

// ========================================
// DOM ELEMENTS
// ========================================
const elements = {
  connectBtn: document.getElementById('connectBtn'),
  disconnectBtn: document.getElementById('disconnectBtn'),
  controls: document.getElementById('controls'),
  status: document.getElementById('status'),
  errorMessage: document.getElementById('errorMessage'),
  debugLog: document.getElementById('debugLog'),
  brightnessSlider: document.getElementById('brightness'),
  brightnessValue: document.getElementById('brightnessValue'),
  offBtn: document.getElementById('offBtn'),
  carOutline: document.getElementById('carOutline'),
  colorPickerOverlay: document.getElementById('colorPickerOverlay'),
  colorPicker: document.getElementById('colorPicker'),
  pickerHeader: document.getElementById('pickerHeader'),
  applyColor: document.getElementById('applyColor'),
  cancelPicker: document.getElementById('cancelPicker'),
  zoneBtns: document.querySelectorAll('.zone-btn'),
  presetBtns: document.querySelectorAll('.preset-btn'),
  prLDBtn:document.querySelector('prLD-btn')
};

// ========================================
// UTILITY FUNCTIONS
// ========================================
function log(message, isError = false) {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`[${timestamp}] ${message}`);
  
  elements.debugLog.classList.add('show');
  const entry = document.createElement('div');
  entry.style.color = isError ? '#ff6b6b' : '#999';
  entry.textContent = `[${timestamp}] ${message}`;
  elements.debugLog.appendChild(entry);
  elements.debugLog.scrollTop = elements.debugLog.scrollHeight;
  
  if (elements.debugLog.children.length > 50) {
    elements.debugLog.removeChild(elements.debugLog.firstChild);
  }
}

function showError(message) {
  if (message) {
    elements.errorMessage.textContent = message;
    elements.errorMessage.classList.add('show');
    setTimeout(() => elements.errorMessage.classList.remove('show'), 8000);
  } else {
    elements.errorMessage.classList.remove('show');
  }
}

function updateUI() {
  elements.connectBtn.style.display = state.isConnected ? 'none' : 'block';
  elements.controls.classList.toggle('active', state.isConnected);
  elements.status.textContent = state.isConnected ? 'Connected' : 'Disconnected';
  elements.status.className = 'status ' + (state.isConnected ? 'connected' : 'disconnected');
}

function resetConnection() {
  state.device = null;
  state.characteristic = null;
  state.isConnected = false;
  updateUI();
}

// ========================================
// LED STRIP VISUALIZATION
// ========================================
function generateLEDStrips() {
  elements.carOutline.innerHTML = '';
  
  CONFIG.ledStrips.forEach((strip) => {
    const stripEl = document.createElement('div');
    stripEl.className = 'led-position';
    stripEl.dataset.strip = strip.id;
    stripEl.innerHTML = `<div style="font-size:9px;text-align:center;line-height:1.2">${strip.name.split(' ').join('<br>')}</div>`;
    
    Object.assign(stripEl.style, strip.pos);
    
    stripEl.addEventListener('click', () => openColorPicker(strip.id));
    elements.carOutline.appendChild(stripEl);
  });
}

function updateStripVisual(index, color) {
  const stripEl = document.querySelector(`[data-strip="${index}"]`);
  if (stripEl) {
    stripEl.style.background = `radial-gradient(circle, ${color} 0%, rgba(0,0,0,0.8) 100%)`;
    stripEl.style.borderColor = color;
    stripEl.style.color = '#fff';
    stripEl.style.textShadow = `0 0 10px ${color}`;
    stripEl.classList.add('active');
  }
}

// ========================================
// COLOR PICKER
// ========================================
function openColorPicker(stripIndex) {
  state.selectedStrip = stripIndex;
  const strip = CONFIG.ledStrips.find(s => s.id === stripIndex);
  elements.pickerHeader.textContent = strip ? strip.name : `Strip ${stripIndex + 1}`;
  elements.colorPicker.value = state.stripColors[stripIndex];
  elements.colorPickerOverlay.classList.add('show');
}

function closeColorPicker() {
  elements.colorPickerOverlay.classList.remove('show');
  state.selectedStrip = null;
}

// ========================================
// BLE COMMUNICATION
// ========================================
async function sendCommand(data) {
  if (!state.isConnected || !state.characteristic) return false;

  try {
    await state.characteristic.writeValueWithoutResponse(data);
    return true;
  } catch (error) {
    log(`❌ Send failed: ${error.message}`, true);
    return false;
  }
}

async function setStripColor(stripIndex, hexColor) {
  const r = parseInt(hexColor.substr(1, 2), 16);
  const g = parseInt(hexColor.substr(3, 2), 16);
  const b = parseInt(hexColor.substr(5, 2), 16);
  
  const corrected = gammaCorrect(r, g, b);
  
  const data = new Uint8Array([0x01, stripIndex, corrected.r, corrected.g, corrected.b]);
  const strip = CONFIG.ledStrips.find(s => s.id === stripIndex);
  log(`Setting ${strip ? strip.name : 'Strip ' + stripIndex} with gamma correction`);
  return await sendCommand(data);
}

async function setZoneColor(zone, hexColor) {
  const r = parseInt(hexColor.substr(1, 2), 16);
  const g = parseInt(hexColor.substr(3, 2), 16);
  const b = parseInt(hexColor.substr(5, 2), 16);
  const corrected = gammaCorrect(r, g, b);
  
  const indices = CONFIG.zones[zone] || [];
  
  for (const i of indices) {
    if (i < CONFIG.ledStrips.length) {
      state.stripColors[i] = hexColor;
      updateStripVisual(i, hexColor);
      await setStripColor(i, hexColor);
      await new Promise(r => setTimeout(r, 100));
    }
  }
}

async function setBrightness(value) {
  const data = new Uint8Array([0x04, value]);
  log(`Setting brightness to ${Math.round((value / 255) * 100)}%`);
  return await sendCommand(data);
}

async function turnOffAll() {
  const data = new Uint8Array([0x05]);
  log('Turning off all strips');
  
  for (let i = 0; i < CONFIG.ledStrips.length; i++) {
    state.stripColors[i] = '#000000';
    const stripEl = document.querySelector(`[data-strip="${i}"]`);
    if (stripEl) {
      stripEl.style.background = 'rgba(40,40,40,0.8)';
      stripEl.style.borderColor = 'rgba(255,255,255,0.3)';
      stripEl.classList.remove('active');
    }
  }
  
  return await sendCommand(data);
}

// ========================================
// BLE CONNECTION
// ========================================
function onDisconnected() {
  log('Device disconnected', true);
  showError('Connection lost — please reconnect.');
  resetConnection();
}

async function connect() {
  try {
    log('🔍 Scanning for vehicle system...');
    
    state.device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [CONFIG.SERVICE_UUID] }],
      optionalServices: [CONFIG.SERVICE_UUID]
    });
    
    log(`✓ Found: ${state.device.name || 'Vehicle System'}`);

    state.device.removeEventListener('gattserverdisconnected', onDisconnected);
    state.device.addEventListener('gattserverdisconnected', onDisconnected);

    log('🔌 Establishing connection...');
    const server = await state.device.gatt.connect();
    const service = await server.getPrimaryService(CONFIG.SERVICE_UUID);
    state.characteristic = await service.getCharacteristic(CONFIG.CHAR_UUID_CONTROL);
    
    log('✓ Connection established');
    await new Promise(r => setTimeout(r, 500));

    state.isConnected = true;
    updateUI();
    showError('');
    generateLEDStrips();
    
    log('✅ Vehicle lighting system online');
    log(`Controlling ${CONFIG.ledStrips.length} LED strips`);
    
  } catch (error) {
    log(`❌ Connection failed: ${error.message}`, true);
    showError('Connection failed: ' + error.message);
    resetConnection();
  }
}

async function disconnect() {
  if (state.device && state.device.gatt.connected) {
    state.device.gatt.disconnect();
  }
  resetConnection();
}

// ========================================
// EVENT LISTENERS
// ========================================
function initEventListeners() {
  // Connection
  elements.connectBtn.addEventListener('click', connect);
  elements.disconnectBtn.addEventListener('click', disconnect);
  
  // Color picker
  elements.applyColor.addEventListener('click', () => {
    if (state.selectedStrip !== null) {
      const color = elements.colorPicker.value;
      state.stripColors[state.selectedStrip] = color;
      updateStripVisual(state.selectedStrip, color);
      setStripColor(state.selectedStrip, color);
      closeColorPicker();
    }
  });
  
  elements.cancelPicker.addEventListener('click', closeColorPicker);
  
  elements.colorPickerOverlay.addEventListener('click', (e) => {
    if (e.target === elements.colorPickerOverlay) closeColorPicker();
  });
  
  // Brightness
  elements.brightnessSlider.addEventListener('input', (e) => {
    const value = parseInt(e.target.value);
    const percent = Math.round((value / 255) * 100);
    elements.brightnessValue.textContent = `${percent}%`;
    setBrightness(value);
  });
  
  // Off button
  elements.offBtn.addEventListener('click', turnOffAll);
  
  // Zone selection
  elements.zoneBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      elements.zoneBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.currentZone = btn.dataset.zone;
      log(`Selected zone: ${state.currentZone}`);
    });
  });
  
  // Presets
  elements.presetBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const preset = btn.dataset.preset;
      const color = CONFIG.presets[preset];
      log(`Applying ${preset} preset to ${state.currentZone}`);
      await setZoneColor(state.currentZone, color);
    });
  });
}

// ========================================
// INITIALIZATION
// ========================================
function init() {
  // Set initial brightness display
  elements.brightnessValue.textContent = `${Math.round((elements.brightnessSlider.value / 255) * 100)}%`;
  
  // Check Web Bluetooth support
  if (!navigator.bluetooth) {
    showError('Web Bluetooth not supported. Use Chrome or Edge.');
    elements.connectBtn.disabled = true;
    return;
  }
  
  // Initialize event listeners
  initEventListeners();
  
  log('🚀 Vehicle lighting system ready');
}

// Start the app
init();