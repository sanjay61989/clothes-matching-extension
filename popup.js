const { USER_MEASUREMENT_KEYS, USER_MEASUREMENT_UNIT } = globalThis.ZSH;

const status = document.getElementById('status');

function getNumber(id) {
   const value = Number(document.getElementById(id).value);
   return Number.isFinite(value) && value > 0 ? value : null;
}

async function loadMeasurements() {
   const saved = await chrome.storage.sync.get([
      ...USER_MEASUREMENT_KEYS,
      'measurementUnit',
   ]);

   USER_MEASUREMENT_KEYS.forEach((field) => {
      document.getElementById(field).value = saved[field] ?? '';
   });
}

document.getElementById('save').addEventListener('click', async () => {
   const measurements = USER_MEASUREMENT_KEYS.reduce((result, field) => {
      result[field] = getNumber(field);
      return result;
   }, {});

   measurements.measurementUnit = USER_MEASUREMENT_UNIT;

   const hasAllMeasurements = USER_MEASUREMENT_KEYS.every(
      (field) => measurements[field],
   );

   if (!hasAllMeasurements) {
      status.textContent = 'Enter all measurements in inches.';
      return;
   }

   await chrome.storage.sync.set(measurements);
   status.textContent = 'Saved (inches). Refresh Myntra page.';
});

loadMeasurements();
