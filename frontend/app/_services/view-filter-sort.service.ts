import { debounced, effect, inject, Service, Signal, WritableSignal } from '@angular/core';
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
@Service()
export class ViewFilterSortService {

    private readonly localSettingSvc = inject(LocalSettingService);

    /**
     * Create a filter signal for the current view based on an existing filter and sort models.
     * @param key Key used to store and retrieve view config to/from the storage.
     * @param model Filter model.
     * @param sort Optional sort object used to order the view.
     */
    filterSignal<F extends Record<string, any>>(key: string, model: WritableSignal<F>, sort?: Sort<string>): Signal<F> {
        // Restore the view settings
        this.restoreView(key, model, sort);

        // Create a filter signal that responds to form value changes with a delay
        const fs = debounced(model, 500);

        // Save the last used view config on filter/sort changes
        effect(() => this.storeView(key, fs.value, sort));
        return fs.value;
    }

    /**
     * Store view settings.
     * @param key Key to retrieve from the storage.
     * @param model Filter model to store.
     * @param sort Optional sort object to store.
     */
    private storeView<F extends Record<string, any>, S extends string>(key: string, model: Signal<F>, sort?: Sort<S>): void {
        this.localSettingSvc.storeValue<ViewConfig<F, S>>(key, {filter: model(), sort: sort?.spec()});
    }

    /**
     * Restore view settings.
     * @param key Key to retrieve from the storage.
     * @param model Filter model to restore.
     * @param sort Optional sort object to restore. If omitted, nothing is restored.
     */
    private restoreView<F extends Record<string, any>, S extends string>(key: string, model: WritableSignal<F>, sort?: Sort<S>): void {
        // Load the view config, ignoring unless anything is restored
        const vc = this.localSettingSvc.restoreValue<ViewConfig<F, S>>(key);

        // Restore the filter form's control values, if any
        if (vc?.filter) {
            model.set(
                Object.entries(model())
                    .reduce((acc, [k, v]) => {
                            (acc as any)[k] = vc.filter![k] ?? v;
                            return acc;
                        },
                        {} as F));
        }

        // Restore sort, if any
        if (sort && vc?.sort) {
            sort.setSpec(vc.sort);
        }
    }
}
