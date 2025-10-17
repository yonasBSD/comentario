import { TestBed } from '@angular/core/testing';
import { ViewFilterSortService } from './view-filter-sort.service';
import { mockLocalSettingService } from '../_utils/_mocks.spec';

describe('ViewFilterSortService', () => {

    let service: ViewFilterSortService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                mockLocalSettingService(),
            ],
        });
        service = TestBed.inject(ViewFilterSortService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
