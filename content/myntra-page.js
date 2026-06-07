(function (zsh) {
   const { MYNTRA_SELECTORS, SIZE_CHART_WAIT_TIMEOUT_MS } = zsh;
   const {
      logger,
      normalizeLabel,
      parseMeasurementValue,
      inferComparisonMode,
   } = zsh;

   const SIZE_COLUMN_PRIORITY = ['brand_size', 'size', 'standard_size'];

   zsh.waitForElement = function waitForElement(
      selector,
      timeout = SIZE_CHART_WAIT_TIMEOUT_MS,
   ) {
      return new Promise((resolve, reject) => {
         const existing = document.querySelector(selector);

         if (existing) {
            resolve(existing);
            return;
         }

         const observer = new MutationObserver(() => {
            const element = document.querySelector(selector);

            if (element) {
               observer.disconnect();
               clearTimeout(timer);
               resolve(element);
            }
         });

         const timer = setTimeout(() => {
            observer.disconnect();
            reject(new Error(`Timed out waiting for ${selector}`));
         }, timeout);

         observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
         });
      });
   };

   function isSizeColumn(headerText) {
      const normalized = normalizeLabel(headerText);
      return (
         normalized === 'size' ||
         normalized === 'brand_size' ||
         normalized === 'standard_size'
      );
   }

   function parseSizeLabel(text) {
      return String(text).replace(/\s+/g, ' ').trim();
   }

   function isRowAvailable(row) {
      return !row.classList.contains('sizeChartWeb-disabled');
   }

   function getSizeColumn(columns) {
      return (
         SIZE_COLUMN_PRIORITY.map((key) =>
            columns.find((column) => column.key === key),
         ).find(Boolean) ?? columns.find((column) => column.isSize)
      );
   }

   function parseChartColumns(table) {
      const headerCells = [
         ...table.querySelectorAll(MYNTRA_SELECTORS.sizeChartHeader),
      ];

      if (!headerCells.length) {
         throw new Error('No size chart headers found');
      }

      return headerCells.map((header) => {
         const label = header.textContent.trim();
         const key = normalizeLabel(label);

         return {
            label,
            key,
            isSize: isSizeColumn(label),
            mode: inferComparisonMode(label),
         };
      });
   }

   function parseChartRow(row, columns, sizeColumn) {
      const cells = [...row.querySelectorAll(MYNTRA_SELECTORS.sizeChartCell)];

      if (!cells.length) {
         return null;
      }

      const measurements = {};
      const available = isRowAvailable(row);

      columns.forEach((column, index) => {
         const cell = cells[index];
         if (!cell) {
            return;
         }

         if (column.isSize) {
            const sizeLabel = parseSizeLabel(cell.textContent);

            if (sizeLabel) {
               measurements[column.key] = sizeLabel;
            }

            return;
         }

         const value = parseMeasurementValue(cell.textContent);

         if (value !== null) {
            measurements[column.key] = value;
         }
      });

      const size = String(measurements[sizeColumn.key] ?? '').trim();

      if (!size) {
         return null;
      }

      return {
         size,
         available,
         measurements,
      };
   }

   zsh.myntraSizeChartTableToJson = function myntraSizeChartTableToJson(table) {
      const columns = parseChartColumns(table);
      const sizeColumn = getSizeColumn(columns);

      if (!sizeColumn) {
         throw new Error('No size column found in chart');
      }

      const rows = [...table.querySelectorAll(MYNTRA_SELECTORS.sizeChartRow)];

      if (!rows.length) {
         throw new Error('No size chart rows found');
      }

      const sizes = {};
      const sizeOrder = [];
      const parsedRows = [];

      rows.forEach((row) => {
         const parsedRow = parseChartRow(row, columns, sizeColumn);

         if (!parsedRow) {
            return;
         }

         const rowEntry = {
            size: parsedRow.size,
            available: parsedRow.available,
            measurements: parsedRow.measurements,
         };

         parsedRows.push(rowEntry);
         sizes[parsedRow.size] = {
            ...parsedRow.measurements,
            available: parsedRow.available,
         };
         sizeOrder.push(parsedRow.size);
      });

      if (!sizeOrder.length) {
         throw new Error('No sizes parsed from chart');
      }

      return {
         columns,
         sizeColumnKey: sizeColumn.key,
         sizeOrder,
         sizes,
         rows: parsedRows,
      };
   };

   zsh.parseMyntraSizeChartTable = zsh.myntraSizeChartTableToJson;

   function isSizeChartVisible() {
      return Boolean(document.querySelector(MYNTRA_SELECTORS.sizeChartTable));
   }

   zsh.openMyntraSizeChart = async function openMyntraSizeChart() {
      if (isSizeChartVisible()) {
         logger.log('[Myntra] Size chart already visible');
         return false;
      }

      const button = await zsh.waitForElement(MYNTRA_SELECTORS.sizeChartButton);

      logger.log('[Myntra] Opening size chart');
      button.click();
      return true;
   };

   zsh.closeMyntraSizeChart = function closeMyntraSizeChart() {
      const closeButton = document.querySelector(
         MYNTRA_SELECTORS.sizeChartClose,
      );

      if (!closeButton) {
         logger.warn('[Myntra] Size chart close button not found');
         return;
      }

      logger.log('[Myntra] Closing size chart');
      closeButton.click();
   };

   zsh.getMyntraProductChart = async function getMyntraProductChart() {
      let chartWasOpened = false;

      try {
         chartWasOpened = await zsh.openMyntraSizeChart();

         const table = await zsh.waitForElement(
            MYNTRA_SELECTORS.sizeChartTable,
         );
         const chartJson = zsh.myntraSizeChartTableToJson(table);

         logger.log('[Myntra] Size chart JSON', chartJson);
         return chartJson;
      } catch (error) {
         logger.warn('[Myntra] Size chart unavailable', error.message);
         return null;
      } finally {
         if (chartWasOpened || isSizeChartVisible()) {
            zsh.closeMyntraSizeChart();
         }
      }
   };

})(globalThis.ZSH);
