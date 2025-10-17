import { effect, inject, Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, startWith } from 'rxjs/operators';
import { FormGroup } from '@angular/forms';
import { Sort, SortSpec } from '../_modules/manage/_models/sort';
import { LocalSettingService } from './local-setting.service';

/**
 * Abstract base storable view config, comprised of a filter and an optional sort.
 */
export interface ViewConfig<F extends Record<string, any>, S extends string> {
    /** Filter settings. */
    filter?: F;
    /** Sort spec. */
    sort?: SortSpec<S>;
}

/**
 * Service that facilitates view filtering (using a filter form) and sorting.
 */
@Injectable({
    providedIn: 'root',
})
export class ViewFilterSortService {

    private readonly localSettingSvc = inject(LocalSettingService);

    /**
     * Create a filter signal for the current view. Must be invoked in an injection context.
     * @param key Key used to store and retrieve view config to/from the storage.
     * @param form Filter form.
     * @param sort Optional sort object used to order the view.
     */
    filterSignal<F extends Record<string, any>>(key: string, form: FormGroup, sort?: Sort<string>): Signal<F> {
        // Restore the view settings
        this.restoreView(key, form, sort);

        // Create a filter signal that responds to form value changes
        const fs = toSignal(
            form.valueChanges.pipe(
                // Postpone filter changes by the typing delay
                debounceTime(500),
                // Initial value
                startWith(form.value),
                // Compare filter values (by serialising them)
                distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b))));

        // Save the last used view config on filter/sort changes
        effect(() => this.storeView(key, fs, sort));
        return fs;
    }


    /**
     * Store view settings.
     * @param key Key to retrieve from the storage.
     * @param fs Signal that provides filter values.
     * @param sort Optional sort object to store.
     */
    private storeView<F extends Record<string, any>, S extends string>(key: string, fs: Signal<F>, sort?: Sort<S>): void {
        this.localSettingSvc.storeValue<ViewConfig<F, S>>(key, {filter: fs(), sort: sort?.spec()});
    }

    /**
     * Restore view settings.
     * @param key Key to retrieve from the storage.
     * @param filterForm Filter form group to restore.
     * @param sort Optional sort object to restore. If omitted, nothing is restored.
     */
    private restoreView<F extends Record<string, any>, S extends string>(key: string, filterForm: FormGroup, sort?: Sort<S>): void {
        // Load the view config, ignoring unless anything is restored
        const vc = this.localSettingSvc.restoreValue<ViewConfig<F, S>>(key);

        // Restore the filter form's control values, if any
        if (vc?.filter) {
            filterForm.patchValue(
                Object.keys(filterForm.controls)
                    .reduce((acc, key) => {
                            const v = vc.filter![key];
                            if (v !== undefined) {
                                acc[key] = v;
                            }
                            return acc;
                        },
                        {} as Record<string, any>),
                {emitEvent: false});
        }

        // Restore sort, if any
        if (sort && vc?.sort) {
            sort.setSpec(vc.sort);
        }
    }
}
