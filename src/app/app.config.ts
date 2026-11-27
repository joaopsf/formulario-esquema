import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core'

// Sem zone.js (padrão do Angular atual): a tela reage a signals e eventos do template.
export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners()],
}
