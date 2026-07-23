import { debounced, Directive, input } from '@angular/core';

export type SpinnerSize = 'sm' | 'lg';

@Directive({
    selector: '[appSpinner]',
    host: {
        '[class.is-spinning-lg]':   'spinnerSize() === "lg" && show.value()',
        '[class.is-spinning-sm]':   'spinnerSize() === "sm" && show.value()',
        '[attr.data-spinner-text]': 'spinnerText()',
        '[attr.disabled]':          'show.value() || disable() ? "true" : undefined',
    },
})
export class SpinnerDirective {

    /** Whether the spinning animation is shown on the component. */
    readonly appSpinner = input(false);

    /** Whether to forcefully disable the component. This property must be used instead of the standard 'disabled' property. */
    readonly disable = input(false);

    /** The size of the spinner animation, default is 'sm'. */
    readonly spinnerSize = input<SpinnerSize>('sm');

    /** Text to display under the spinner, only when spinnerSize === 'lg'. */
    readonly spinnerText = input<string>();

    /** Whether to show the spinner on the host element. The spinner is shown after a short delay, and removed immediately. */
    readonly show = debounced(this.appSpinner, b => b ? new Promise<void>(resolve => setTimeout(resolve, 200)) : Promise.resolve());
}
