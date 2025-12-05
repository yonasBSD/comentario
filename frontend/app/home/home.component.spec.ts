import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeComponent } from './home.component';
import { provideMockActivatedRoute, provideMockAuthService, provideMockConfigService, provideMockPrincipalService } from '../_utils/_mocks.spec';

describe('HomeComponent', () => {

    let component: HomeComponent;
    let fixture: ComponentFixture<HomeComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [HomeComponent],
                providers: [
                    provideMockConfigService(),
                    provideMockAuthService(),
                    provideMockActivatedRoute(),
                    provideMockPrincipalService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(HomeComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
