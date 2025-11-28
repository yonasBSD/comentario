import { computed, Directive, ElementRef, inject, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs/operators';
import { EMPTY } from 'rxjs';

/**
 * Directive that "converts" Angular validation classes (ng-valid, ng-invalid) to Bootstrap validation classes
 * (is-valid, is-invalid).
 */
@Directive({
    selector: '[appValidatable]',
    host: {
        '[class.is-valid]':   'stateValid()',
        '[class.is-invalid]': 'stateInvalid()',
    },
})
export class ValidatableDirective {

    private readonly el = inject(ElementRef);
    private readonly classes = signal<string[]>([]);

    /** Observer monitoring changes in the host's class list. */
    private readonly observer = new MutationObserver(() => this.classes.set(Array.from(this.el.nativeElement.classList)));

    /**
     * Reference control or directive to take the validity state from. It has to provide properties `valid` and/or
     * `invalid`, which will then translate to classes `is-valid` and `is-invalid`, respectively.
     *
     * If not provided, the directive will use classes `ng-valid`/`ng-invalid` on the host element.
     */
    readonly validityFrom = input<AbstractControl | null>();

    /** Whether to apply validity classes only when the control is touched. */
    readonly validateUntouched = input(false);

    /** Signal that's triggered whenever the linked control changes status. */
    readonly controlStatus = toSignal(toObservable(this.validityFrom).pipe(switchMap(c => c?.statusChanges || EMPTY)));

    /** Whether the control state is to be taken into account at all. */
    readonly shouldValidate = computed<boolean>(() =>
        this.validateUntouched() || this.validityFrom()?.touched || this.classes().includes('ng-touched'));

    /**
     * Whether the control is in the valid state.
     */
    readonly stateValid = computed<boolean>(() =>
        this.shouldValidate() && (this.controlStatus() === 'VALID' || this.classes().includes('ng-valid')));

    /**
     * Whether the control is in the invalid state.
     */
    readonly stateInvalid = computed<boolean>(() =>
        this.shouldValidate() && (this.controlStatus() === 'INVALID' || this.classes().includes('ng-invalid')));

    constructor() {
        this.observer.observe(this.el.nativeElement, {attributes: true, attributeFilter: ['class']});
    }
}
