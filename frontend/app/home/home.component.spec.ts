import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeComponent } from './home.component';
import { provideMockActivatedRoute, provideMockAuthService, provideMockConfigService, provideMockPrincipalService } from '../_testing/_mocks';
import { RouterModule } from '@angular/router';

describe('HomeComponent', () => {

    let component: HomeComponent;
    let fixture: ComponentFixture<HomeComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                RouterModule.forRoot([{path: 'auth/login', component: HomeComponent}]),
                HomeComponent,
            ],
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
