import { Subject } from 'rxjs';
import { processingStatus, ProcessingStatus } from './processing-status';

describe('ProcessingStatus', () => {

    let ps: ProcessingStatus;
    let subj: Subject<void>;

    beforeEach(() => {
        ps = processingStatus();
        subj = new Subject<void>();
    });

    it('is created in inactive state', () => {
        expect(ps()).toBe(false);
    });

    it('is active on subscription processing and inactive after completion', async () => {
        subj
            .pipe(ps.processing())
            .subscribe({
                error:    () => assert.fail(),
                next:     () => expect(ps()).toBe(true),
                complete: () => expect(ps()).toBe(false),
            });

        // Right upon subscription active must already be true
        expect(ps()).toBe(true);

        // Issue multiple values
        for (let i = 0; i < 5; i++) {
            subj.next();
        }

        // Complete the observable
        subj.complete();
    });

    it('gets inactive on error', async () => {
        subj
            .pipe(ps.processing())
            .subscribe({
                error:    () => expect(ps()).toBe(false),
                next:     () => assert.fail(),
                complete: () => assert.fail(),
            });

        // Right upon subscription active must already be true
        expect(ps()).toBe(true);

        // Error the observable
        subj.error('ouch');
    });

    it('gets inactive on unsubscribe', () => {
        const sub = subj.pipe(ps.processing()).subscribe();

        // Right upon subscription active must already be true
        expect(ps()).toBe(true);

        // Terminate the subscription
        sub.unsubscribe();
        expect(ps()).toBe(false);
    });
});
