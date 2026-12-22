import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { PreviewComponent } from './app/preview.component';

// Only when this remote is served on its own. The app loads ./Plugin instead.
bootstrapApplication(PreviewComponent, {
  providers: [provideZoneChangeDetection({ eventCoalescing: true })],
}).catch((err) => console.error(err));
