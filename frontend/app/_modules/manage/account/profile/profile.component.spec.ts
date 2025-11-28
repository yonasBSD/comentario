import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileComponent } from './profile.component';
import { provideMockApiGeneralService, provideMockAuthService, provideMockConfigService, provideMockPluginService, provideMockPrincipalService } from '../../../../_utils/_mocks.spec';

describe('ProfileComponent', () => {

    let component: ProfileComponent;
    let fixture: ComponentFixture<ProfileComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [ProfileComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockPluginService(),
                    provideMockAuthService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(ProfileComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
