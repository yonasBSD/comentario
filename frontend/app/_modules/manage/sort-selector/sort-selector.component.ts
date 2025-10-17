import { Component, computed, contentChildren, input } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faArrowDownShortWide, faArrowUpShortWide, IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { Sort } from '../_models/sort';
import { SortPropertyComponent } from './sort-property/sort-property.component';

@Component({
    selector: 'app-sort-selector',
    templateUrl: './sort-selector.component.html',
    imports: [
        FaIconComponent,
        NgbDropdownModule,
    ],
})
export class SortSelectorComponent {

    /** Sort instance specifying the sort options. */
    readonly sort = input.required<Sort<string>>();

    readonly items = contentChildren(SortPropertyComponent);

    /** Title of the currently selected item. */
    readonly itemTitle = computed<string>(() => {
        const s = this.sort().spec();
        return s && this.items().find(i => i.by() === s.property)?.label() || '';
    });

    /** Icon of the currently selected item. */
    readonly itemIcon = computed<IconDefinition>(() => this.sort().spec().descending ? faArrowUpShortWide : faArrowDownShortWide);

    /**
     * Handles a click on the sort button.
     */
    applyProperty(p: SortPropertyComponent) {
        this.sort().apply(p.by());
    }
}
