import { effect, inject, Injectable, signal } from '@angular/core';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DomainSelectorService } from './domain-selector.service';
import { ApiGeneralService } from '../../../../generated-api';

@Injectable({
    providedIn: 'root',
})
export class CommentService {

    private readonly api = inject(ApiGeneralService);
    private readonly domainMeta = inject(DomainSelectorService).domainMetaSignal;

    /** Number of comments pending moderation for the current domain. */
    readonly countPending = signal(0);

    constructor() {
        effect(() => this.refresh());
    }

    /**
     * Trigger a reload of the comment count.
     */
    refresh() {
        // Reset the counter to zero unless the user is a domain owner/moderator/superuser
        const meta = this.domainMeta();
        if (!meta?.canModerateDomain) {
            this.countPending.set(0);
        } else {
            this.api.commentCount(meta.domain!.id!, undefined, undefined, false, true, false, false)
                // Do not let error seep through
                .pipe(catchError(() => of(0)))
                .subscribe(n => this.countPending.set(n));
        }
    }
}
