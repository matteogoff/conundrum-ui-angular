import { Component, InjectionToken, computed, inject, input } from '@angular/core';

/** What a cipher's catalog tells a reader about it (D-11). */
export interface CipherAbout {
  /** One sentence. The type list gives the same one as the type's `description`. */
  readonly summary: string;
  /** A short paragraph: what the cipher does, who used it and why it fell. */
  readonly description: string;
}

/**
 * The address of the docs site, ending in a slash. The host provides it through `provideCipherKit`. A remote served on
 * its own has none, and then there is no link.
 */
export const DOCS_URL = new InjectionToken<string>('DOCS_URL');

/** A few sentences about a cipher at the top of its form, with a link to its page on the docs site. */
@Component({
  selector: 'cipher-about',
  template: `
    <h3>{{ heading() }}</h3>
    <p>
      {{ about().description }}
      @if (link(); as href) {
        <a [href]="href" target="_blank" rel="noopener">Read more in the docs</a>
      }
    </p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; background: var(--panel); border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 10px; }
    h3 { margin: 0; font-size: 13px; }
    p { margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--muted); }
  `,
})
export class AboutComponent {
  private readonly docsUrl = inject(DOCS_URL, { optional: true });

  /** The panel's heading: "About" and the cipher's name. */
  readonly heading = input.required<string>();
  readonly about = input.required<CipherAbout>();
  /** The cipher's page on the docs site, as a path relative to the site. */
  readonly page = input('');

  protected readonly link = computed(() => (this.docsUrl && this.page() ? this.docsUrl + this.page() : null));
}
