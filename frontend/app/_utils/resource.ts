import { linkedSignal, ResourceSnapshot, Signal, WritableSignal } from '@angular/core';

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
