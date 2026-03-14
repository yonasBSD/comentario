import { Subject } from 'rxjs';
import { ProcessingStatus } from './processing-status';

describe('ProcessingStatus', () => {

    let ps: ProcessingStatus;
    let subj: Subject<void>;

    beforeEach(() => {
        ps = new ProcessingStatus();
        subj = new Subject<void>();
    });

    it('is created in inactive state', () => {
        expect(ps.active).toBe(false);
    });

    it('is active on subscription processing and inactive after completion', async () => {
        subj
            .pipe(ps.processing())
            .subscribe({
                error:    () => assert.fail(),
                next:     () => expect(ps.active).toBe(true),
                complete: () => expect(ps.active).toBe(false),
            });

        // Right upon subscription active must already be true
        expect(ps.active).toBe(true);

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
                error:    () => expect(ps.active).toBe(false),
                next:     () => assert.fail(),
                complete: () => assert.fail(),
            });

        // Right upon subscription active must already be true
        expect(ps.active).toBe(true);

        // Error the observable
        subj.error('ouch');
    });

    it('gets inactive on unsubscribe', () => {
        const sub = subj.pipe(ps.processing()).subscribe();

        // Right upon subscription active must already be true
        expect(ps.active).toBe(true);

        // Terminate the subscription
        sub.unsubscribe();
        expect(ps.active).toBe(false);
    });
});
