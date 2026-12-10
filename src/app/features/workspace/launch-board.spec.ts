import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Launch, LaunchBoard } from './launch-board';

describe('Agenda de lanzamientos', () => {
  const net = '2026-12-10T19:10:00Z';
  const scheduled: Launch = { id: '01', code: 'mission-01', net, precision: 'MIN', name: 'Misión Uno' };
  const unconfirmed: Launch = { id: '02', code: 'mission-02', net, precision: 'MONTH', rocket: 'Vehículo Dos' };

  it('mantiene una tarjeta seleccionada y actualiza la vista al elegir otra misión', async () => {
    TestBed.configureTestingModule({ imports: [LaunchBoard], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LaunchBoard);
    fixture.componentRef.setInput('launches', [scheduled, unconfirmed]);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const button = page.querySelectorAll<HTMLButtonElement>('.agenda-button')[1];

    expect(page.querySelector('.featured h3')?.textContent).toBe('Misión Uno');
    button.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.featured h3')?.textContent).toBe('Vehículo Dos');
    expect(page.querySelector('.featured .mission-date')?.textContent).toContain('Fecha por confirmar');
    expect(page.querySelector('.featured time')).toBeNull();
  });
});
