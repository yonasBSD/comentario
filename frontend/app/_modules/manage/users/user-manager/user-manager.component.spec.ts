import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserManagerComponent } from './user-manager.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockViewFilterSortService } from '../../../../_utils/_mocks.spec';

describe('UserManagerComponent', () => {

    let component: UserManagerComponent;
    let fixture: ComponentFixture<UserManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [UserManagerComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockViewFilterSortService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(UserManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
