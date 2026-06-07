(function (zsh) {
   const { RESULT_BOX_ID, MYNTRA_SELECTORS, SIZE_CHANGE_DEBOUNCE_MS } = zsh;
   const { logger, evaluateFit } = zsh;

   const LOADER_ID = 'zsh-loader';

   const state = {
      user: null,
      productChart: null,
      recommendedSize: null,
      updateTimer: null,
      loaderTimer: null,
   };

   // ── Loader ────────────────────────────────────────────────────────────────

   zsh.showLoader = function showLoader() {
      let loader = document.getElementById(LOADER_ID);

      if (!loader) {
         loader = document.createElement('div');
         loader.id = LOADER_ID;

         if (!document.getElementById('zsh-loader-styles')) {
            const style = document.createElement('style');
            style.id = 'zsh-loader-styles';
            style.textContent = `
               @keyframes zsh-spin {
                  to { transform: rotate(360deg); }
               }
               @keyframes zsh-fade-out {
                  from { opacity: 1; }
                  to   { opacity: 0; pointer-events: none; }
               }
               #${LOADER_ID} {
                  position: fixed;
                  top: 20px;
                  right: 20px;
                  z-index: 999999;
                  display: flex;
                  align-items: center;
                  gap: 10px;
                  padding: 10px 14px;
                  background: #1a1a2e;
                  color: #e0e0e0;
                  font-size: 13px;
                  font-weight: 600;
                  font-family: Arial, sans-serif;
                  border-radius: 6px;
                  box-shadow: 0 4px 14px rgba(0,0,0,0.3);
               }
               #${LOADER_ID}.zsh-hiding {
                  animation: zsh-fade-out 0.4s ease forwards;
               }
               #${LOADER_ID} .zsh-spinner {
                  width: 16px;
                  height: 16px;
                  border: 2px solid rgba(255,255,255,0.2);
                  border-top-color: #ffffff;
                  border-radius: 50%;
                  animation: zsh-spin 0.7s linear infinite;
                  flex-shrink: 0;
               }
            `;
            document.head.appendChild(style);
         }

         loader.innerHTML = `<span class="zsh-spinner"></span><span>Checking fit…</span>`;
         document.body.appendChild(loader);
      }

      loader.classList.remove('zsh-hiding');
      loader.style.display = 'flex';
      clearTimeout(state.loaderTimer);

      logger.log('Loader shown');
   };

   zsh.hideLoader = function hideLoader(delay = 0) {
      const loader = document.getElementById(LOADER_ID);
      if (!loader) return;

      clearTimeout(state.loaderTimer);
      state.loaderTimer = setTimeout(() => {
         loader.classList.add('zsh-hiding');
         setTimeout(() => {
            if (loader.parentNode) loader.parentNode.removeChild(loader);
         }, 400);
         logger.log('Loader hidden');
      }, delay);
   };

   // ── Recommendation ────────────────────────────────────────────────────────

   zsh.createRecommendation = function createRecommendation(
      text,
      isFit,
      status = isFit ? 'fit' : 'notFit',
   ) {
      let box = document.getElementById(RESULT_BOX_ID);

      if (!box) {
         box = document.createElement('div');
         box.id = RESULT_BOX_ID;
         document.body.appendChild(box);
      }

      box.style.display = '';
      box.style.position = 'fixed';
      box.style.top = '20px';
      box.style.right = '20px';
      box.style.zIndex = '999999';
      box.style.padding = '12px 14px';
      box.style.background =
         status === 'mightFit' ? '#b26a00' : isFit ? '#087f23' : '#b00020';
      box.style.color = '#fff';
      box.style.fontSize = '15px';
      box.style.fontWeight = '700';
      box.style.borderRadius = '6px';
      box.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.25)';
      box.style.fontFamily = 'Arial, sans-serif';
      box.textContent = text;

      logger.log('Updated recommendation badge', { text, isFit });
   };

   zsh.getRecommendationMessage = function getRecommendationMessage(result) {
      logger.log('Evaluating recommendation message', result);
      if (result.status === 'fit' && result.recommendedSize) {
         return `FIT - ${result.recommendedSize}`;
      }

      return result.message;
   };

   zsh.updateRecommendationFromCurrentState =
      function updateRecommendationFromCurrentState() {
         const { user, productChart } = state;

         if (!user || !productChart) {
            return;
         }

         // Hide existing badge immediately
         const existingBox = document.getElementById(RESULT_BOX_ID);
         if (existingBox) existingBox.style.display = 'none';

         zsh.showLoader();

         const result = evaluateFit(user, productChart);
         state.recommendedSize = result.recommendedSize;
         zsh.logFitEvaluation('Myntra', result);

         // Start loader fade, show badge once fade completes
         zsh.hideLoader();
         setTimeout(() => {
            zsh.createRecommendation(
               zsh.getRecommendationMessage(result),
               result.isFit,
               result.status,
            );
         }, 400);
      };

   // ── Watchers ──────────────────────────────────────────────────────────────

   zsh.watchSizeSelectionChanges = function watchSizeSelectionChanges() {
      document.addEventListener('change', (event) => {
         if (!event.target.closest(MYNTRA_SELECTORS.sizeChangeTargets)) {
            return;
         }

         zsh.showLoader();

         clearTimeout(state.updateTimer);
         state.updateTimer = setTimeout(
            zsh.updateRecommendationFromCurrentState,
            SIZE_CHANGE_DEBOUNCE_MS,
         );
      });

      logger.log('Watching Myntra size selection changes');
   };

   zsh.setRecommendationState = function setRecommendationState({
      user,
      productChart,
      recommendedSize,
   }) {
      state.user = user;
      state.productChart = productChart;
      state.recommendedSize = recommendedSize;

      logger.log('Recommendation state updated', {
         recommendedSize,
         availableSizes: productChart.sizeOrder,
         columns: productChart.columns.map((column) => column.label),
      });
   };
})(globalThis.ZSH);
