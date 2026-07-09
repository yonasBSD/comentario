import { linkedSignal, ResourceRef, ResourceSnapshot, Signal, WritableSignal } from '@angular/core';

/**
 * "Safe" version of the given resource's value, which returns the `undefined` if the resource has errored.
 */
export function resValue<R>(r: ResourceRef<R>): R | undefined;
export function resValue<R>(r: ResourceRef<R>, defaultValue: NonNullable<R>): NonNullable<R>;
export function resValue<R>(r: ResourceRef<R>, defaultValue?: R): R | undefined {
    return r.hasValue() ? (r.value() ?? defaultValue) : defaultValue;
}

/**
 * Create a writable signal from a resource snapshot, which will contain an array of elements (E). The array gets
 * cleaned up on the first page, or appended to on any page beyond the first.
 * @param snapshot Input resource snapshot signal.
 * @param pageNum Page number signal.
 * @param extractor Extractor routine that converts the snapshot's value into a data array.
 */
export const paged = <S, E>(snapshot: Signal<ResourceSnapshot<S>>, pageNum: Signal<number>, extractor: (s: S) => (E[] | undefined)): WritableSignal<E[]> =>
    linkedSignal<ResourceSnapshot<S>, E[]>({
        source:      snapshot,
        computation: (snap, prev) => {
            const r: E[] = [];

            // Reset the list on the first page, otherwise reuse the existing list unless there was an error
            if (pageNum() > 1 && prev && prev.source.status !== 'error') {
                r.push(...prev.value);
            }

            // Append the current value if loading has finished
            if (snap.status === 'resolved' && snap.value) {
                const vs = extractor(snap.value);
                if (vs?.length) {
                    r.push(...vs);
                }
            }
            return r;
        },
    });
