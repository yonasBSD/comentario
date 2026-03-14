import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CurrentUserBadgeComponent } from './current-user-badge.component';
import { provideMockPrincipalService } from '../../../../_testing/_mocks';

describe('CurrentUserBadgeComponent', () => {

    let component: CurrentUserBadgeComponent;
    let fixture: ComponentFixture<CurrentUserBadgeComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CurrentUserBadgeComponent],
            providers: [
                provideMockPrincipalService(),
            ],
        })
            .compileComponents();
        fixture = TestBed.createComponent(CurrentUserBadgeComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
