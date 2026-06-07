globalThis.ZSH = globalThis.ZSH || {};

const ZSH = globalThis.ZSH;

ZSH.LOG_PREFIX = '[Size Helper]';

ZSH.USER_MEASUREMENT_UNIT = 'in';
ZSH.MIGHT_FIT_TOLERANCE_IN = 1;

ZSH.USER_MEASUREMENT_KEYS = [
   'chest',
   'waist',
   'shoulder',
   'inseam',
   'outseam',
];

// Body-fit chart columns → saved popup measurement key.
ZSH.MYNTRA_COLUMN_KEYS = {
   chest: 'chest', // Chest (in)
   waist: 'waist', // Waist (in)
   inseam: 'inseam', // Inseam Length (in)
};

// Garment spec columns — shown in chart JSON, not used for fit checks.
ZSH.GARMENT_INFO_COLUMN_KEYS = [
   'front_length', // Front Length (in)
   'back_length',
   'garment_length',
   'garment_front_length',
   'body_length',
   'across_shoulder', // Across Shoulder (in)
   'across_back',
   'garment_shoulder',
];

ZSH.MEASUREMENT_ALIASES = {
   chest: [
      'chest', // Chest (in)
      'bust',
      'to_fit_chest',
      'garment_chest',
   ],
   waist: ['waist', 'to_fit_waist', 'garment_waist'],
   shoulder: [
      'shoulder',
      'shoulders',
      'across_shoulder', // Across Shoulder (in)
      'to_fit_shoulder',
      'garment_shoulder',
      'across_back',
   ],
   inseam: ['inseam', 'inseam_length', 'garment_inseam'],
   outseam: [
      'outseam',
      'outseam_length',
      'outside_leg',
      'front_length', // Front Length (in)
      'back_length',
      'garment_length',
      'garment_front_length',
      'body_length',
   ],
};

ZSH.MYNTRA_SELECTORS = {
   sizeChartButton: 'button.size-buttons-show-size-chart',
   sizeChartClose: 'button.sizeChartWeb-close',
   sizeChartTable: 'table.sizeChartWeb-tableNew',
   sizeChartRow: 'tbody tr.sizeChartWeb-newRow',
   sizeChartCell: 'td.sizeChartWeb-newCell',
   sizeChartHeader: 'thead th.sizeChartWeb-cell-title',
   sizeRadio: 'input[type="radio"]',
   sizeChangeTargets: 'input[type="radio"], label.common-customRadio',
};

ZSH.RESULT_BOX_ID = 'size-helper-result';
ZSH.SIZE_CHANGE_DEBOUNCE_MS = 250;
ZSH.SIZE_CHART_WAIT_TIMEOUT_MS = 8000;
