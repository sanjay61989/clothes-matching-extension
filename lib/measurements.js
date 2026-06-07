(function (zsh) {
   const {
      USER_MEASUREMENT_KEYS,
      MEASUREMENT_ALIASES,
      MYNTRA_COLUMN_KEYS,
      GARMENT_INFO_COLUMN_KEYS,
      MIGHT_FIT_TOLERANCE_IN,
   } = zsh;

   zsh.getUserMeasurements = async function getUserMeasurements() {
      return chrome.storage.sync.get([
         ...USER_MEASUREMENT_KEYS,
         'measurementUnit',
      ]);
   };

   zsh.hasMeasurements = function hasMeasurements(user) {
      return USER_MEASUREMENT_KEYS.every((key) => {
         const value = user[key];
         return Number.isFinite(value) && value > 0;
      });
   };

   zsh.normalizeLabel = function normalizeLabel(label) {
      return label
         .trim()
         .toLowerCase()
         .replace(/\([^)]*\)/g, '')
         .replace(/^to\s+fit\s+/i, '')
         .replace(/[^a-z0-9]+/g, '_')
         .replace(/^_+|_+$/g, '');
   };

   zsh.parseMeasurementValue = function parseMeasurementValue(text) {
      const normalized = String(text).replace(',', '.').trim();
      const match = normalized.match(/-?\d+(?:\.\d+)?/);
      return match ? Number(match[0]) : null;
   };

   zsh.inferComparisonMode = function inferComparisonMode(headerLabel) {
      const normalized = zsh.normalizeLabel(headerLabel);

      if (
         normalized.includes('length') ||
         normalized.includes('inseam') ||
         normalized.includes('outseam')
      ) {
         return 'min_garment';
      }

      return 'max_body';
   };

   zsh.isGarmentInfoColumn = function isGarmentInfoColumn(columnKey) {
      return GARMENT_INFO_COLUMN_KEYS?.includes(columnKey) ?? false;
   };

   zsh.matchUserMeasurementKey = function matchUserMeasurementKey(columnKey) {
      if (zsh.isGarmentInfoColumn(columnKey)) {
         return null;
      }

      const myntraKey = MYNTRA_COLUMN_KEYS?.[columnKey];

      if (myntraKey) {
         return myntraKey;
      }

      for (const userKey of USER_MEASUREMENT_KEYS) {
         const aliases = MEASUREMENT_ALIASES[userKey] ?? [userKey];

         if (aliases.includes(columnKey)) {
            return userKey;
         }
      }

      return null;
   };

   zsh.getComparableMeasurements = function getComparableMeasurements(
      user,
      sizeMeasurements,
      columns,
   ) {
      return columns.reduce((comparable, column) => {
         if (column.isSize) {
            return comparable;
         }

         const userKey = zsh.matchUserMeasurementKey(column.key);
         const productValue = sizeMeasurements[column.key];

         if (!userKey || !Number.isFinite(productValue)) {
            return comparable;
         }

         const userValue = user[userKey];

         if (!Number.isFinite(userValue)) {
            return comparable;
         }

         comparable.push({
            userKey,
            columnKey: column.key,
            userValue,
            productValue,
            mode: column.mode,
         });

         return comparable;
      }, []);
   };

   zsh.measurementPasses = function measurementPasses({
      userValue,
      productValue,
      mode,
   }) {
      if (mode === 'min_garment') {
         return productValue >= userValue;
      }

      return userValue <= productValue;
   };

   zsh.getMeasurementMissBy = function getMeasurementMissBy({
      userValue,
      productValue,
   }) {
      return Math.max(0, userValue - productValue);
   };

   zsh.buildSizeFitChecks = function buildSizeFitChecks(
      user,
      sizeMeasurements,
      columns,
   ) {
      const checks = zsh
         .getComparableMeasurements(user, sizeMeasurements, columns)
         .map((measurement) => {
            const pass = zsh.measurementPasses(measurement);
            const missBy = zsh.getMeasurementMissBy(measurement);

            return {
               userKey: measurement.userKey,
               columnKey: measurement.columnKey,
               userValue: measurement.userValue,
               chartValue: measurement.productValue,
               mode: measurement.mode,
               rule:
                  measurement.mode === 'min_garment'
                     ? 'chart >= user'
                     : 'user <= chart',
               pass,
               missBy,
               nearPass: !pass && missBy <= MIGHT_FIT_TOLERANCE_IN,
            };
         });
      const fits = checks.length > 0 && checks.every((check) => check.pass);

      return {
         checks,
         fits,
         mightFit:
            checks.length > 0 &&
            !fits &&
            checks.every((check) => check.pass || check.nearPass),
      };
   };

   zsh.doesSizeFit = function doesSizeFit(user, sizeMeasurements, columns) {
      return zsh.buildSizeFitChecks(user, sizeMeasurements, columns).fits;
   };

   zsh.doesSizeMightFit = function doesSizeMightFit(
      user,
      sizeMeasurements,
      columns,
   ) {
      return zsh.buildSizeFitChecks(user, sizeMeasurements, columns).mightFit;
   };

   zsh.getSizeFitScore = function getSizeFitScore(size, fitChecks, index) {
      const numericSize = Number(size);

      return {
         size,
         fits: fitChecks.fits,
         mightFit: fitChecks.mightFit,
         totalDifference: fitChecks.checks.reduce(
            (total, check) =>
               total + Math.abs(check.userValue - check.chartValue),
            0,
         ),
         totalMissBy: fitChecks.checks.reduce(
            (total, check) => total + check.missBy,
            0,
         ),
         numericSize: Number.isFinite(numericSize) ? numericSize : null,
         index,
      };
   };

   zsh.compareSizeFitScores = function compareSizeFitScores(a, b) {
      if (a.fits !== b.fits) {
         return a.fits ? -1 : 1;
      }

      if (a.totalMissBy !== b.totalMissBy) {
         return a.totalMissBy - b.totalMissBy;
      }

      if (a.numericSize !== null && b.numericSize !== null) {
         return a.numericSize - b.numericSize;
      }

      if (a.totalDifference !== b.totalDifference) {
         return a.totalDifference - b.totalDifference;
      }

      return a.index - b.index;
   };

   zsh.getBestSizeByFit = function getBestSizeByFit(user, productChart, type) {
      const { sizes, sizeOrder, columns } = productChart;

      const candidates = sizeOrder
         .map((size, index) => {
            const sizeMeasurements = sizes[size];

            if (!zsh.isSizeAvailable(sizeMeasurements)) {
               return null;
            }

            const fitChecks = zsh.buildSizeFitChecks(
               user,
               sizeMeasurements,
               columns,
            );

            if (type === 'fit' && !fitChecks.fits) {
               return null;
            }

            if (type === 'mightFit' && !fitChecks.mightFit) {
               return null;
            }

            return zsh.getSizeFitScore(size, fitChecks, index);
         })
         .filter(Boolean)
         .sort(zsh.compareSizeFitScores);

      return candidates[0]?.size ?? null;
   };

   zsh.isSizeAvailable = function isSizeAvailable(sizeMeasurements) {
      return sizeMeasurements?.available !== false;
   };

   zsh.logSizeChart = function logSizeChart(user, productChart) {
      const { logger } = zsh;
      const { columns, sizes, sizeOrder } = productChart;

      logger.log('[Size Chart] JSON', productChart);

      logger.log('[Size Chart] Columns', {
         columns: columns.map((column) => ({
            label: column.label,
            key: column.key,
            mode: column.mode,
            usedForFit: !column.isSize && !zsh.isGarmentInfoColumn(column.key),
            userKey: column.isSize
               ? null
               : zsh.matchUserMeasurementKey(column.key),
         })),
      });

      logger.log('[Size Chart] Rows', {
         sizeOrder,
         sizes,
      });

      logger.log('[Size Chart] User measurements', {
         unit: user.measurementUnit,
         values: USER_MEASUREMENT_KEYS.reduce((result, key) => {
            result[key] = user[key];
            return result;
         }, {}),
      });

      const perSize = sizeOrder.map((size) => ({
         size,
         ...zsh.buildSizeFitChecks(user, sizes[size], columns),
      }));
      const scoredSizes = sizeOrder
         .map((size, index) => {
            const fitChecks = zsh.buildSizeFitChecks(
               user,
               sizes[size],
               columns,
            );

            return zsh.getSizeFitScore(size, fitChecks, index);
         })
         .sort(zsh.compareSizeFitScores);

      logger.log('[Size Chart] Per-size fit checks', perSize);
      logger.log('[Size Chart] Ranked size scores', scoredSizes);

      const recommendedSize = zsh.getRecommendedSize(user, productChart);
      const mightFitSize = zsh.getMightFitSize(user, productChart);

      logger.log('[Size Chart] Recommended size', {
         recommendedSize,
         mightFitSize,
      });
   };

   zsh.getRecommendedSize = function getRecommendedSize(user, productChart) {
      return zsh.getBestSizeByFit(user, productChart, 'fit');
   };

   zsh.getMightFitSize = function getMightFitSize(user, productChart) {
      return zsh.getBestSizeByFit(user, productChart, 'mightFit');
   };

   zsh.evaluateFit = function evaluateFit(user, productChart) {
      const { sizeOrder } = productChart;
      const recommendedSize = zsh.getRecommendedSize(user, productChart);
      const mightFitSize = recommendedSize
         ? null
         : zsh.getMightFitSize(user, productChart);

      if (!recommendedSize) {
         if (mightFitSize) {
            return {
               isFit: false,
               status: 'mightFit',
               message: `MIGHT FIT - ${mightFitSize}`,
               recommendedSize: mightFitSize,
               selectedSize: null,
               availableSizes: sizeOrder,
            };
         }

         return {
            isFit: false,
            status: 'notFit',
            message: 'NOT FIT - outside chart',
            recommendedSize: null,
            selectedSize: null,
            availableSizes: sizeOrder,
         };
      }

      return {
         isFit: true,
         status: 'fit',
         message: `FIT - ${recommendedSize}`,
         recommendedSize,
         selectedSize: null,
         availableSizes: sizeOrder,
      };
   };

   zsh.logFitEvaluation = function logFitEvaluation(source, result) {
      zsh.logger.log(`[${source}] ${result.isFit ? 'FIT' : 'NOT FIT'}`, result);
   };
})(globalThis.ZSH);
