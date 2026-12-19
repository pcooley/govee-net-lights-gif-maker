'use strict';

const lightModels = new Map([
  ['H6811', { width: 40, height: 12, name: 'Net Lights', product: 'Govee Outdoor Net Lights', listedSize: '2.8 × 9.4 ft', panelSize: [9.4, 2.8], feet: 9.4, calibrated: true, storage: 'netlight-studio-h6811-v1' }],
  ['H6810', { width: 20, height: 12, name: 'Net Lights', product: 'Govee Outdoor Net Lights', listedSize: '2.8 × 4.7 ft', panelSize: [4.7, 2.8], feet: 4.7, storage: 'netlight-studio-h6810-v1' }],
  ['H70B1', { width: 20, height: 26, name: 'Curtain Lights', curtain: true }],
  ['H70B3', { width: 20, height: 26, name: 'Curtain Lights 2', listedSize: '4.9 × 6.6 ft', panelSize: [4.9, 6.6], curtain: true }],
  ['H70B4', { width: 40, height: 26, name: 'Curtain Lights 2', listedSize: '9.8 × 6.6 ft', panelSize: [9.8, 6.6], curtain: true }],
  ['H70B5', { width: 60, height: 26, name: 'Curtain Lights 2', listedSize: '14.8 × 6.6 ft', panelSize: [14.8, 6.6], curtain: true }],
  ['H70B6', { width: 30, height: 32, name: 'Curtain Lights Pro', curtain: true }],
  ['H70B8', { width: 32, height: 48, name: 'Lightwall', curtain: true }],
  ['H70BC', { width: 20, height: 20, name: 'Netflix Curtain', curtain: true }]
]);

function lightProductName(id) {
  const profile = lightModels.get(id);
  return profile.product || 'Govee ' + profile.name;
}

function lightModelOption(id) {
  const profile = lightModels.get(id);
  const size = profile.listedSize || profile.width + ' × ' + profile.height + ' px';
  return lightProductName(id) + ' · ' + size + ' [' + id + ']';
}

function lightModelSummary(id) {
  const profile = lightModels.get(id);
  const size = profile.panelSize ? profile.panelSize[0] + ' ft wide × ' + profile.panelSize[1] + ' ft high · ' : '';
  return lightProductName(id) + ' [' + id + '] · ' + size +
    'Animation canvas: ' + profile.width + ' × ' + profile.height + ' pixels (' + (profile.width * profile.height) + ' total)' +
    (profile.curtain ? ' · Experimental profile' : '');
}

if (typeof module === 'object' && module.exports) module.exports = lightModels;
