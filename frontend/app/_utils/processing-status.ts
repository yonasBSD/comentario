import { Signal, signal, WritableSignal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

/**
 * Processing status holder that allows to show a spinner while an Observable is live.
 */
export interface ProcessingStatus extends Signal<boolean> {

    /**
     * Operator function that sets the value of this instance to true upon subscription and back to false when the
     * subscription is completed or errored.
     */
    processing<T>(): (observable: Observable<T>) => Observable<T>;

    /** Subscribe to the provided observable and return its first emitted result, while keeping the status active. */
    asPromise<T>(o: Observable<T>): Promise<T>;
}

/**
 * Creates and returns a new instance of ProcessingStatus.
 */
export function processingStatus(): ProcessingStatus {
    const fn = signal(false) as ProcessingStatus & WritableSignal<boolean>;
    fn.processing = () =>
        (observable: Observable<any>) =>
            new Observable<any>((subscriber) => {
                fn.set(true);
                const subscription = observable.subscribe({
                    next: value => subscriber.next(value),
                    error: err => {
                        fn.set(false);
                        subscriber.error(err);
                    },
                    complete: () => {
                        fn.set(false);
                        subscriber.complete();
                    },
                });

                return () => {
                    subscription.unsubscribe();
                    fn.set(false);
                };
            });
    fn.asPromise = (o: Observable<any>) => firstValueFrom(o.pipe(fn.processing()));
    return fn;
}
