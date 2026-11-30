// Lets Node run the app's TypeScript directly and import extensionless paths ("./receiptParser")
// the way Vite does. Used by `npm test`.
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      if (specifier.startsWith('.') && !/\.\w+$/.test(specifier)) return next(specifier + '.ts', context);
      throw err;
    }
  },
});
