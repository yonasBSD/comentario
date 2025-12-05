import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserEditComponent } from './user-edit.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockPrincipalService } from '../../../../_utils/_mocks.spec';

describe('UserEditComponent', () => {

    let component: UserEditComponent;
    let fixture: ComponentFixture<UserEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [UserEditComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(UserEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
