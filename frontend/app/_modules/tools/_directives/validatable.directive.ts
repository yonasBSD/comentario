import { computed, Directive, effect, ElementRef, inject, input, OnDestroy, signal } from '@angular/core';
import { AbstractControl, FormControlStatus, StatusChangeEvent, TouchedChangeEvent } from '@angular/forms';
import { Subscription } from 'rxjs';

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
export class ValidatableDirective implements OnDestroy {

    /** Signal reflecting the host's classes. */
    private readonly classes = signal<string[]>([]);

    /** Observer monitoring changes in the host's class list. */
    private readonly observer = new MutationObserver(mm =>
        mm.forEach(m => this.classes.set(Array.from((m.target as HTMLElement).classList))));

    /** Signal reflecting the validityFrom's touched state. */
    private readonly vfTouched = signal<boolean | undefined>(undefined);

    /** Signal reflecting the validityFrom's validity state. */
    private readonly vfStatus = signal<FormControlStatus | undefined>(undefined);

    /**
     * Reference control to take the validity state from, which is taken from the the `events` observable. If not
     * provided, the directive will use classes `ng-valid`/`ng-invalid` on the host element.
     */
    readonly validityFrom = input<AbstractControl | null>();

    /** Whether to apply validity classes only when the control is touched. */
    readonly validateUntouched = input(false);

    /** Whether the control state is to be taken into account at all. */
    readonly shouldValidate = computed<boolean>(() =>
        this.validateUntouched() || this.vfTouched() || this.classes().includes('ng-touched'));

    /**
     * Whether the control is in the valid state.
     */
    readonly stateValid = computed<boolean>(() =>
        this.shouldValidate() && (this.vfStatus() === 'VALID' || this.classes().includes('ng-valid')));

    /**
     * Whether the control is in the invalid state.
     */
    readonly stateInvalid = computed<boolean>(() =>
        this.shouldValidate() && (this.vfStatus() === 'INVALID' || this.classes().includes('ng-invalid')));

    private vfSub?: Subscription;

    constructor() {
        // Start the observer
        this.observer.observe(inject(ElementRef).nativeElement, {attributes: true, attributeFilter: ['class']});
        effect(() => {
            // If there's a reference control
            const c = this.validityFrom();
            if (c) {
                // (Re)subscribe to its events
                this.vfSub?.unsubscribe();
                this.vfSub = c.events.subscribe(evt => {
                    // Update the control state signal depending on the event
                    if (evt instanceof StatusChangeEvent) {
                        this.vfStatus.set(evt.status);
                    } else if (evt instanceof TouchedChangeEvent) {
                        this.vfTouched.set(evt.touched);
                    }
                });
            }

            // Initialise or remove the related values
            this.vfStatus.set(c?.status);
            this.vfTouched.set(c?.touched);
        });
    }

    ngOnDestroy(): void {
        this.vfSub?.unsubscribe();
        this.observer.disconnect();
    }
}
