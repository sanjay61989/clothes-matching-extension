(function (zsh) {
   zsh.createLogger = function createLogger(prefix) {
      return {
         log(...args) {
            console.log(prefix, ...args);
         },
         warn(...args) {
            console.warn(prefix, ...args);
         },
      };
   };

   zsh.logger = zsh.createLogger(zsh.LOG_PREFIX);
})(globalThis.ZSH);
