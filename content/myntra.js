const {
   LOG_PREFIX,
   logger,
   getUserMeasurements,
   hasMeasurements,
   getRecommendedSize,
   getMyntraProductChart,
   logSizeChart,
   evaluateFit,
   logFitEvaluation,
   createRecommendation,
   setRecommendationState,
   updateRecommendationFromCurrentState,
   watchSizeSelectionChanges,
} = globalThis.ZSH;

console.log(`${LOG_PREFIX} Myntra content script loaded`, window.location.href);

async function init() {
   logger.log('init');

   try {
      const user = await getUserMeasurements();
      logger.log('Loaded user measurements', user);

      if (!hasMeasurements(user)) {
         createRecommendation('NOT FIT - add measurements', false);
         return;
      }

      const chartJson = await getMyntraProductChart();

      if (!chartJson) {
         createRecommendation('NOT FIT - size chart unavailable', false);
         return;
      }

      logSizeChart(user, chartJson);

      logger.log('[Myntra] Evaluating fit from chart JSON');
      const result = evaluateFit(user, chartJson);

      logFitEvaluation('Myntra', result);

      if (!result.recommendedSize) {
         createRecommendation(result.message, false, result.status);
         return;
      }

      setRecommendationState({
         user,
         productChart: chartJson,
         recommendedSize: result.recommendedSize,
      });
      updateRecommendationFromCurrentState();
      watchSizeSelectionChanges();
   } catch (error) {
      logger.warn('Unexpected error', error);
      createRecommendation('NOT FIT - error checking size', false);
   }
}

init();
