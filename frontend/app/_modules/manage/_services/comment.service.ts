import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { DomainSelectorService } from './domain-selector.service';
import { ApiGeneralService } from '../../../../generated-api';
import { resValue } from '../../../_utils/resource';

@Service()
export class CommentService {

    private readonly api = inject(ApiGeneralService);
    private readonly domainMeta = inject(DomainSelectorService).domainMeta;

    /** Resource for the number of comments pending moderation for the current domain. */
    private rsCount = rxResource({
        params: () => this.domainMeta() ? {meta: this.domainMeta()!} : undefined,
        stream: ({params}) =>
            params.meta.canModerateDomain ?
                this.api.commentCount(params.meta.domain!.id!, undefined, undefined, false, true, false, false) :
                of(0),
    });

    /** Number of comments pending moderation for the current domain. */
    readonly countPending = computed(() => resValue(this.rsCount, 0));

    /**
     * Trigger a reload of the comment count.
     */
    refresh() {
        this.rsCount.reload();
    }
}
