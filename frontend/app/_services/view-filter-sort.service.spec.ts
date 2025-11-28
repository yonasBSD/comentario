import { TestBed } from '@angular/core/testing';
import { ViewFilterSortService } from './view-filter-sort.service';
import { provideMockLocalSettingService } from '../_utils/_mocks.spec';

describe('ViewFilterSortService', () => {

    let service: ViewFilterSortService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideMockLocalSettingService(),
            ],
        });
        service = TestBed.inject(ViewFilterSortService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
