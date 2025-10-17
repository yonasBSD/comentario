import { signal } from '@angular/core';

/** Sort specification, consisting of a property and a sort direction. */
export interface SortSpec<P extends string> {
    /** Sort property name. */
    property: P;
    /** Whether to sort ascending (false) or descending (true). */
    descending: boolean;
}

export class Sort<P extends string> {

    /** Sort specification signal. */
    readonly spec = signal<SortSpec<P>>(
        {property: this.defaultProperty, descending: this.defaultDescending},
        {equal: (a, b) => a.property === b.property && a.descending === b.descending});

    constructor(
        /** Allowed sort property names. */
        readonly allowedProps: P[],
        /** Default sort property. */
        readonly defaultProperty: P,
        /** Default descending value. */
        readonly defaultDescending: boolean,
    ) {}

    /**
     * Flip sort direction if the property is the same, otherwise switch to the given property.
     */
    apply(property: string | null | undefined): void {
        const ss = this.spec();
        this.setSpec({property, descending: property === ss.property && !ss.descending});
    }

    /**
     * Validate and update the sort to the given values.
     */
    setSpec(ss: {property: string | null | undefined, descending: boolean | null | undefined} | null | undefined) {
        this.spec.set(
            // Fall back to defaults if the spec doesn't look good
            !ss || !ss.property || !this.valid(ss.property) || typeof ss.descending !== 'boolean' ?
                {property: this.defaultProperty, descending: this.defaultDescending} :
            ss as SortSpec<P>);
    }

    /**
     * Validate the passed property name.
     * @param s Property name to validate.
     * @private
     */
    private valid(s: string): s is P {
        return (this.allowedProps as string[]).includes(s);
    }
}
